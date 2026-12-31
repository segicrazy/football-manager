// Дії з турнірами збірних і єврокубками та перерахунок рейтингів після кожної зміни.
import { countryTable, latestCountryYear, uefaSnapshot } from '../domain/countryRanking';
import { eventDef, EVENTS } from '../data/events';
import { autoAll, type RandomScore } from '../domain/autoplay';
import {
  canDrawStage,
  createEvent,
  emptyEntries,
  eventGames,
  eventRunnerUp,
  eventWinner,
  isStageDone,
  isStageLocked,
  isStageUsed,
  removeStage,
  stageRounds,
  syncThirdPlace,
  type DrawContext,
  type EventDef, dependentStages } from '../domain/event';
import { NATIONS_LEAGUE, nextLeagues } from '../data/nationsLeague';
import { allocate, type CupId } from '../domain/access';
import { addEvent } from '../domain/countryRanking';
import { winnerOf, emptyTie } from '../domain/cup';
import { euroPoints, fifaPoints, SNAPSHOT_RULES, syncFifa, uefaTotals } from '../domain/ratings';
import type { EuroEntries, EventState, GameState, GroupsStage, Stage } from '../domain/types';
import { getTeam } from '../data';
import { reduceCup, type Action } from './reducer';

export type EventOp =
  | { type: 'draw'; stage: string }
  /** Скасовує жереб етапу разом з усіма наступними. */
  | { type: 'undraw'; stage: string }
  | { type: 'setRound'; stage: string; round: number }
  | { type: 'score'; stage: string; id: string; side: 'home' | 'away'; goals: number | null }
  | { type: 'clearScore'; stage: string; id: string }
  | { type: 'autoScore'; stage: string; ids: string[] }
  | { type: 'clearRound'; stage: string; round: number }
  | { type: 'autoStage'; stage: string }
  /** Стерти результати етапу, лишивши жереб; пізніші етапи скасовуються. */
  | { type: 'clearStage'; stage: string }
  /** Будь-яка кубкова дія над етапом плей-оф. */
  | { type: 'cup'; stage: string; action: Extract<Action, { cupId: string }> }
  | { type: 'autoQualifying' }
  | { type: 'autoAll' }
  /** Без відбору: учасники фінального турніру за рейтингом. */
  | { type: 'enableQualifying' }
  /** Дограє відбори інших єврокубків, яких чекає етап, і проводить його жереб. */
  | { type: 'drawAfter'; stage: string }
  | { type: 'fillByRating' }
  | { type: 'entries'; entries: EuroEntries }
  /** Учасники всіх ще не розіграних єврокубків за підсумками ліг і квотами країн. */
  | { type: 'fillFromLeagues' }
  | { type: 'reset' }
  | { type: 'newEdition' }
  /** Новий сезон усіх трьох єврокубків із учасниками за підсумками ліг. */
  | { type: 'newEuroSeason' };

export interface EventAction {
  type: 'event';
  id: string;
  op: EventOp;
}

export const eventOf = (state: GameState, id: string): EventState => state.events[id] ?? createEvent(eventDef(id));

/** Рейтинг для посіву. Бали стартують з нуля, тому до них додається вага сили команди. */
export function seedRating(state: GameState, def: EventDef): (id: string) => number {
  const totals = def.kind === 'euro' ? uefaTotals(state) : null;
  return (id) => (totals ? (totals[id] ?? 0) + getTeam(id).strength / 4 : fifaPoints(state, id) + getTeam(id).strength * 10);
}

/** Переможені пари раунду кваліфікації іншого єврокубка того самого сезону. */
function dropped(state: GameState, eventId: string, round: number): string[] {
  const stage = eventOf(state, eventId).stages.q;
  if (stage?.kind !== 'cup') return [];
  return stage.cup.rounds[round].flatMap((t) => {
    const winner = winnerOf(t);
    return winner ? [winner === t.homeId ? t.awayId! : t.homeId!] : [];
  });
}

/** Чи дограні етапи інших турнірів, з яких сюди спускаються клуби; інакше — назва того, що треба дограти. */
export function waitingFor(state: GameState, id: string, stageId: string): string | null {
  const stage = eventDef(id).stages.find((s) => s.id === stageId);
  const edition = eventOf(state, id).edition;
  const missing = stage?.external?.find(([other, otherStage]) => {
    const event = eventOf(state, other);
    return event.edition !== edition || !event.entries?.withQualifying || !isStageDone(event.stages[otherStage]);
  });
  return missing ? `${eventDef(missing[0]).name}: кваліфікація` : null;
}

/** Етапи інших турнірів, складені з учасників цього етапу. */
function dependants(state: GameState, id: string, stageId: string): [eventId: string, stageId: string][] {
  const edition = eventOf(state, id).edition;
  return EVENTS.flatMap((def) =>
    def.stages
      .filter((s) => s.external?.some(([e, x]) => e === id && x === stageId))
      .filter((s) => state.events[def.id]?.edition === edition && state.events[def.id].stages[s.id])
      .map((s): [string, string] => [def.id, s.id]),
  );
}

export const isLockedByOthers = (state: GameState, id: string, stageId: string) => dependants(state, id, stageId).length > 0;

/** Прибирає з інших турнірів усе, що спиралося на ці етапи. */
function dropDependants(state: GameState, id: string, stageIds: string[]): GameState {
  return stageIds
    .flatMap((stageId) => dependants(state, id, stageId))
    .reduce((next, [eventId, stageId]) => {
      const cleared = dropDependants(next, eventId, [stageId]);
      return { ...cleared, events: { ...cleared.events, [eventId]: removeStage(eventDef(eventId), eventOf(cleared, eventId), stageId) } };
    }, state);
}

const setStage = (event: EventState, id: string, stage: Stage): EventState => ({ ...event, stages: { ...event.stages, [id]: stage } });

/** Дописує рахунки лише там, де їх зовсім немає. */
function autoGroups(stage: GroupsStage, randomScore: RandomScore, include: (id: string, round: number) => boolean): GroupsStage {
  return {
    ...stage,
    matches: stage.matches.map((m) => {
      if ((m.homeGoals !== null && m.awayGoals !== null) || !include(m.id, m.round)) return m;
      const [home, away] = randomScore(m.homeId, m.awayId);
      return { ...m, homeGoals: m.homeGoals ?? home, awayGoals: m.awayGoals ?? away };
    }),
  };
}

const autoStage = (stage: Stage, randomScore: RandomScore): Stage =>
  stage.kind === 'cup' ? { kind: 'cup', cup: autoAll(stage.cup, randomScore) } : autoGroups(stage, randomScore, () => true);

function reduceStage(event: EventState, stage: Stage, op: EventOp & { stage: string }, randomScore: RandomScore): EventState {
  if (op.type === 'autoStage') return setStage(event, op.stage, autoStage(stage, randomScore));
  if (stage.kind === 'cup') {
    if (op.type !== 'cup') return event;
    const cup = reduceCup(stage.cup, op.action, randomScore);
    return cup === stage.cup ? event : setStage(event, op.stage, { kind: 'cup', cup });
  }

  const update = (next: Partial<GroupsStage>) => setStage(event, op.stage, { ...stage, ...next });
  const wipe = { homeGoals: null, awayGoals: null };
  switch (op.type) {
    case 'score':
      return update({
        matches: stage.matches.map((m) => (m.id === op.id ? { ...m, [op.side === 'home' ? 'homeGoals' : 'awayGoals']: op.goals } : m)),
      });
    case 'clearScore':
      return update({ matches: stage.matches.map((m) => (m.id === op.id ? { ...m, ...wipe } : m)) });
    case 'clearRound':
      return update({ matches: stage.matches.map((m) => (m.round === op.round ? { ...m, ...wipe } : m)) });
    case 'autoScore': {
      const ids = new Set(op.ids);
      return setStage(event, op.stage, autoGroups(stage, randomScore, (id) => ids.has(id)));
    }
    default:
      return event;
  }
}

/**
 * Вмикає кваліфікацію в усіх трьох єврокубках сезону edition: жереби й результати стираються,
 * учасники беруться за підсумками ліг. Дограний старіший розіграш спершу йде в архів.
 */
function withQualifying(state: GameState, from: number, randomScore: RandomScore): GameState {
  // Сезон найсвіжішого з трьох: назад у минуле кубки не повертаються.
  const edition = Math.max(from, ...EVENTS.filter((e) => e.kind === 'euro').map((e) => eventOf(state, e.id).edition));
  let next = state;
  for (const def of EVENTS.filter((e) => e.kind === 'euro')) {
    const event = eventOf(next, def.id);
    if (event.edition < edition && eventWinner(def, event)) next = reduceEvent(next, { type: 'event', id: def.id, op: { type: 'newEdition' } }, randomScore);
    else if (Object.keys(event.stages).length) next = reduceEvent(next, { type: 'event', id: def.id, op: { type: 'reset' } }, randomScore);
  }
  const { entries } = allocate(next, edition);
  const events = { ...next.events };
  for (const cup of Object.keys(entries) as CupId[]) {
    events[cup] = { ...createEvent(eventDef(cup), edition), entries: { ...entries[cup], withQualifying: true }, stages: {} };
  }
  return { ...next, events };
}

const standing = (state: GameState) =>
  JSON.stringify([uefaTotals(state), countryTable(state, latestCountryYear(state)).map((r) => [r.id, r.total])]);

/** Тур, до якого належить дія: рейтинги порівнюються зі станом перед ним. */
function markOf(event: EventState, op: EventOp): string {
  const base = `${event.id}:${event.edition}:`;
  if (!('stage' in op)) return `${base}${op.type}:${Date.now()}`;
  const stage = event.stages[op.stage];
  const round =
    op.type === 'cup' && 'round' in op.action
      ? op.action.round
      : op.type === 'clearRound'
        ? op.round
        : op.type === 'score' || op.type === 'clearScore'
          ? stage?.kind === 'groups' && stage.matches.find((m) => m.id === op.id)?.round
          : op.type === 'autoScore'
            ? stage?.kind === 'groups' && stage.matches.find((m) => m.id === op.ids[0])?.round
            : `${op.type}:${Date.now()}`;
  return `${base}${op.stage}:${round}`;
}

export function reduceEvent(state: GameState, { id, op }: EventAction, randomScore: RandomScore): GameState {
  const def = eventDef(id);
  const current = eventOf(state, id);
  const mark = markOf(current, op);

  /** Записує турнір і узгоджує з ним рейтинги. */
  const commit = (from: GameState, changed: EventState, moment = mark): GameState => {
    const event = syncThirdPlace(def, changed);
    if (def.kind === 'national') {
      const synced = syncFifa(event, from.fifa.points);
      const events = { ...from.events, [id]: synced.event };
      if (synced.points === from.fifa.points) return { ...from, events };
      const before = from.fifa.mark === moment ? from.fifa.before : from.fifa.points;
      return { ...from, events, fifa: { points: synced.points, before, mark: moment } };
    }
    const next = { ...from, events: { ...from.events, [id]: event } };
    // Той самий тур — знімок «до» лишається.
    if (from.uefa.mark === moment && from.uefa.rules === SNAPSHOT_RULES) return next;
    // Країновий коефіцієнт росте й там, де клубні бали не змінюються (кваліфікація), тому дивимось на обидва.
    if (standing(from) === standing(next)) return next;
    return { ...next, uefa: { ...from.uefa, ...uefaSnapshot(from), mark: moment } };
  };

  const draw = (from: GameState, stageId: string): GameState => {
    const event = eventOf(from, id);
    const stageDef = def.stages.find((s) => s.id === stageId);
    if (!stageDef || !canDrawStage(def, event, stageDef) || waitingFor(from, id, stageId)) return from;
    const ctx: DrawContext = { event, rating: seedRating(from, def), rng: Math.random, dropped: (other, round) => dropped(from, other, round), champions: () => eventOf(from, 'ucl').entries?.champions ?? [] };
    return commit(from, setStage(event, stageId, stageDef.draw(ctx)));
  };

  const neutral: RandomScore = (home, away) => randomScore(home, away, true);
  const scoreFor = (stageId: string) => (def.stages.find((s) => s.id === stageId)?.neutral ? neutral : randomScore);

  /** Спершу дограє кваліфікації турнірів, звідки сюди спускаються клуби. */
  const prepare = (from: GameState, stageIds: string[]): GameState =>
    def.stages
      .filter((s) => stageIds.includes(s.id))
      .flatMap((s) => s.external ?? [])
      .reduce((s, [other]) => reduceEvent(s, { type: 'event', id: other, op: { type: 'autoQualifying' } }, randomScore), from);

  /** Жеребкує й дограє етапи один за одним; введене вручну лишається. */
  const play = (from: GameState, stageIds: string[]): GameState =>
    stageIds.reduce((s, stageId) => {
      const drawn = draw(s, stageId);
      const event = eventOf(drawn, id);
      const stage = event.stages[stageId];
      if (!stage || isStageDone(stage) || isStageLocked(def, event, stageId) || isLockedByOthers(drawn, id, stageId)) return drawn;
      return commit(drawn, setStage(event, stageId, autoStage(stage, scoreFor(stageId))));
    }, prepare(from, stageIds));

  switch (op.type) {
    case 'draw':
      return draw(state, op.stage);

    case 'clearStage': {
      const stage = current.stages[op.stage];
      if (!stage) return state;
      const later = dependentStages(def, op.stage);
      const cleared = dropDependants(state, id, [op.stage, ...later]);
      const events = eventOf(cleared, id);
      const stages = Object.fromEntries(Object.entries(events.stages).filter(([key]) => !later.includes(key)));
      const wiped: Stage =
        stage.kind === 'groups'
          ? { ...stage, round: 1, matches: stage.matches.map((m) => ({ ...m, homeGoals: null, awayGoals: null })) }
          : {
              kind: 'cup',
              cup: { ...stage.cup, rounds: stage.cup.rounds.map((ties, r) => ties.map((t) => (r === 0 ? emptyTie(t.homeId, t.awayId, t.legs) : emptyTie(null, null, t.legs)))) },
            };
      return commit(cleared, { ...events, stages: { ...stages, [op.stage]: wiped } });
    }

    case 'undraw':
      return current.stages[op.stage] ? commit(dropDependants(state, id, [op.stage]), removeStage(def, current, op.stage)) : state;

    case 'setRound': {
      const stage = current.stages[op.stage];
      if (stage?.kind !== 'groups') return state;
      const round = Math.min(Math.max(1, op.round), stageRounds(stage));
      return { ...state, events: { ...state.events, [id]: setStage(current, op.stage, { ...stage, round }) } };
    }

    case 'autoQualifying':
      return play(state, def.stages.filter((s) => s.section === 'qualifying' && isStageUsed(current, s)).map((s) => s.id));

    case 'autoAll':
      return play(state, def.stages.filter((s) => isStageUsed(current, s)).map((s) => s.id));

    case 'drawAfter':
      return draw(prepare(state, [op.stage]), op.stage);

    case 'enableQualifying':
      return def.kind === 'euro' ? withQualifying(state, current.edition, randomScore) : state;

    case 'fillByRating': {
      if (!def.fieldByRating) return state;
      const field = def.fieldByRating({ event: current, rating: seedRating(state, def), rng: Math.random, dropped: () => [] });
      // Зіграний відбір більше не діє: його бали в рейтингу теж повертаються.
      return commit(state, { ...current, stages: {}, field });
    }

    case 'entries': {
      if (Object.keys(current.stages).length) return state;
      const events = { ...state.events, [id]: { ...current, entries: op.entries } };
      // Кваліфікації пов'язані спусканням клубів, тому перемикач діє на всі три єврокубки.
      if (op.entries.withQualifying && !current.entries?.withQualifying) {
        return withQualifying({ ...state, events }, current.edition, randomScore);
      }
      if (op.entries.withQualifying !== current.entries?.withQualifying) {
        for (const other of EVENTS.filter((e) => e.kind === 'euro' && e.id !== id)) {
          const event = eventOf(state, other.id);
          if (!Object.keys(event.stages).length) events[other.id] = { ...event, entries: { ...emptyEntries(), withQualifying: op.entries.withQualifying } };
        }
      }
      return { ...state, events };
    }

    case 'fillFromLeagues': {
      if (def.kind !== 'euro' || Object.keys(current.stages).length) return state;
      const { entries } = allocate(state, current.edition);
      const events = { ...state.events };
      for (const cup of Object.keys(entries) as CupId[]) {
        const event = eventOf(state, cup);
        if (!Object.keys(event.stages).length) events[cup] = { ...event, entries: entries[cup] };
      }
      return { ...state, events };
    }

    case 'reset':
      {
        const fresh = { ...createEvent(def, current.edition), ...(current.leagues && { leagues: current.leagues }) };
        // Реальний жереб першого сезону не повертається, якщо обрано кваліфікацію.
        const stages = current.entries?.withQualifying ? {} : fresh.stages;
        return commit(dropDependants(state, id, Object.keys(current.stages)), { ...fresh, stages, entries: current.entries, rated: current.rated });
      }

    case 'newEuroSeason': {
      const cups = EVENTS.filter((e) => e.kind === 'euro');
      const editions = new Set(cups.map((e) => eventOf(state, e.id).edition));
      if (editions.size !== 1 || cups.some((e) => !eventWinner(e, eventOf(state, e.id)))) return state;
      const next = cups.reduce((s, e) => reduceEvent(s, { type: 'event', id: e.id, op: { type: 'newEdition' } }, randomScore), state);
      return reduceEvent(next, { type: 'event', id: 'ucl', op: { type: 'fillFromLeagues' } }, randomScore);
    }

    case 'newEdition': {
      // Недограні матчі Ліги націй (переходи) дограються самі: від них залежить склад ліг.
      if (id === NATIONS_LEAGUE && eventWinner(def, current) && def.stages.some((s) => !s.thirdPlaceOf && !isStageDone(current.stages[s.id]))) {
        const finished = reduceEvent(state, { type: 'event', id, op: { type: 'autoAll' } }, randomScore);
        return reduceEvent(finished, { type: 'event', id, op }, randomScore);
      }
      const games = eventGames(def, current);
      const next = createEvent(def, current.edition + def.cycle);
      if (id === NATIONS_LEAGUE) next.leagues = nextLeagues(current);
      if (next.entries) next.entries = { ...emptyEntries(), withQualifying: current.entries!.withQualifying };
      const summary = {
        eventId: id,
        edition: current.edition,
        winnerId: eventWinner(def, current),
        runnerUpId: eventRunnerUp(def, current),
        games,
      };
      const eventHistory = games.length ? [...state.eventHistory, summary] : state.eventHistory;
      const events = { ...state.events, [id]: next };
      if (def.kind === 'national') return { ...state, events, eventHistory };
      // Бали завершеного єврокубка лишаються в коефіцієнті окремо від турніру.
      const season = { ...state.uefa.seasons[current.edition] };
      for (const [team, points] of Object.entries(euroPoints(current))) season[team] = (season[team] ?? 0) + points;
      const seasons = { ...state.uefa.seasons, [current.edition]: season };
      const countries = { ...state.uefa.countries, [current.edition]: addEvent(state.uefa.countries[current.edition] ?? {}, current) };
      return { ...state, events, eventHistory, uefa: { seasons, countries, ...uefaSnapshot(state), mark } };
    }

    default: {
      const stage = current.stages[op.stage];
      if (!stage || isStageLocked(def, current, op.stage) || isLockedByOthers(state, id, op.stage)) return state;
      const next = reduceStage(current, stage, op, scoreFor(op.stage));
      return next === current ? state : commit(state, next);
    }
  }
}

/** Клуби, зайняті в інших єврокубках: один клуб — один турнір. */
export function clubsElsewhere(state: GameState, id: string): Map<string, string> {
  return new Map(
    EVENTS.filter((e) => e.kind === 'euro' && e.id !== id).flatMap((e) => {
      const entries = state.events[e.id]?.entries;
      return entries ? [...entries.main, ...entries.qualifying].map((team) => [team, e.name] as const) : [];
    }),
  );
}

