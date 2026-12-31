import { uefaSnapshot } from '../domain/countryRanking';
import { uefaSuperTie } from '../domain/uefaSuper';
import { honours } from '../domain/honours';
import { clubs, DEFAULT_LEAGUE_ID, getLeague, getTeam, nameOf, registerCustomTeams } from '../data';
import { COUNTRIES, countryOf, createSuperFour, superFour } from '../data/countries';
import { autoAll, autoPensTie, autoRound, autoScoreTie, type RandomScore } from '../domain/autoplay';
import * as cups from '../domain/cup';
import { createCustom, restartCustom, type CustomDraft } from '../domain/custom';
import { newId } from '../domain/random';
import { drawRound, generateSchedule, roundCount } from '../domain/schedule';
import { cupWeek, EURO_KNOCKOUT, EURO_MATCHDAYS, EURO_QUALIFYING, leagueWeek, WEEKS } from '../domain/calendar';
import { judge, objectiveFor, START_CONFIDENCE, reputationOf, startReputation } from '../domain/career';
import { EVENTS } from '../data/events';
import { eventOf, type EventOp } from './events';
import { developSquad, formEdges } from '../domain/form';
import { isDerby } from '../domain/review';
import { isLegacy, isSecondStage, leagueRounds, syncSecondStage } from '../domain/split';
import { drawRotation, finishRotation, squadOf, topSquad } from '../domain/rotation';
import { isLeagueComplete, seasonLeague, seasonTable, summarizeSeason, superCupPair, superCupTie } from '../domain/season';
import { generatePenalties, generateScore } from '../domain/simulate';
import type { Cup, CustomTournament, GameState, Match, Season, SeasonSummary, Tie } from '../domain/types';
import { reduceEvent, type EventAction } from './events';

export type Action =
  | { type: 'openCountry'; leagueId: string }
  | { type: 'openCustom'; id: string }
  | { type: 'createCustom'; draft: CustomDraft }
  | { type: 'deleteCustom'; id: string }
  | { type: 'resetCustom' }
  /** Стерти всі результати поточного сезону однієї ліги; календар лишається. */
  | { type: 'clearLeague'; leagueId: string }
  /** Повернути одну лігу на сезон year: він і пізніші зникають з архіву. */
  | { type: 'rewindLeague'; leagueId: string; year: number }
  /** Прибрати один запис архіву, не чіпаючи поточний сезон. */
  | { type: 'deleteSeason'; leagueId: string; year: number }
  | { type: 'setCustomStats'; id: string; value: boolean }
  | { type: 'cupSetLegs'; cupId: string; round: number; legs: 1 | 2 }
  | { type: 'setRound'; round: number }
  | { type: 'addMatch'; homeId: string; awayId: string }
  | { type: 'updatePair'; id: string; homeId: string; awayId: string }
  | { type: 'removeMatch'; id: string }
  | { type: 'setScore'; id: string; side: 'home' | 'away'; goals: number | null }
  | { type: 'clearScore'; id: string }
  | { type: 'autoScore'; ids: string[] }
  | { type: 'generateSchedule' }
  | { type: 'drawRound' }
  | { type: 'clearRound'; removePairs: boolean }
  // cupId вказує кубок країни; у турнірі конструктора кубок один і cupId ігнорується.
  | { type: 'cupSetPair'; cupId: string; round: number; slot: number; homeId: string | null; awayId: string | null }
  | { type: 'cupSetScore'; cupId: string; round: number; slot: number; field: cups.ScoreField; value: number | null }
  | { type: 'cupClear'; cupId: string; round: number; slot: number }
  | { type: 'cupAutoScore'; cupId: string; round: number; slot: number }
  | { type: 'cupAutoPens'; cupId: string; round: number; slot: number }
  | { type: 'cupAutoRound'; cupId: string; round: number }
  | { type: 'cupAutoAll'; cupId: string }
  | { type: 'cupDraw'; cupId: string; round: number }
  | { type: 'cupClearRound'; cupId: string; round: number; removePairs: boolean }
  /** Усі раунди кубка одразу. */
  | { type: 'cupReset'; cupId: string }
  | { type: 'superSetPair'; pair: [string, string] | null }
  | { type: 'superSetScore'; field: cups.ScoreField; value: number | null }
  | { type: 'superClear' }
  | { type: 'superAutoScore' }
  | { type: 'superAutoPens' }
  | { type: 'uefaSuperScore'; year: number; field: cups.ScoreField; value: number | null }
  | { type: 'uefaSuperAuto'; year: number }
  | { type: 'uefaSuperPens'; year: number }
  | { type: 'uefaSuperClear'; year: number }
  /** Переможець нагороди року, обраний з п'ятірки. */
  /** Очолити збірну паралельно з клубом; null — залишити її. */
  | { type: 'coachNation'; teamId: string | null }
  | { type: 'award'; kind: 'clubs' | 'nations'; year: number; teamId: string }
  | { type: 'setStrength'; teamId: string; value: number | null }
  /** Фіксує вильоти й підвищення та складає стики. */
  | { type: 'endSeason' }
  | { type: 'cancelRotation' }
  | { type: 'newSeason' }
  | { type: 'toggleFavorite'; countryId: string }
  /** Дограє незіграні тури й кубки всіх країн, крім закріплених зірочкою. */
  | { type: 'simulateAll' }
  /** Нові єврокубки за підсумками ліг і наступний сезон усіх дограних чемпіонатів, крім обраних. */
  | { type: 'newEuropeanSeason' }
  /** Зіграти наступний тиждень календаря (або всі до кінця) — крім обраних країн. */
  | { type: 'advanceWeek'; toEnd?: boolean }
  | { type: 'startCareer'; teamId: string }
  | { type: 'finishCareerSeason' }
  | { type: 'quitCareer' }
  | EventAction
  | { type: 'load'; state: GameState };

/** Пара Суперкубка перед стартом сезону: за минулим сезоном або реальна стартова. */
function openingPair(leagueId: string, previous?: SeasonSummary): [string, string] | null {
  const { superCup } = countryOf(leagueId);
  if (superCup?.format !== 'match' || superCup.timing !== 'start') return null;
  return (previous && superCupPair(previous.table, previous.cupWinnerId)) ?? superCup.initialPair ?? null;
}

export function createSeason(
  leagueId: string,
  startYear = getLeague(leagueId).startYear,
  previous?: SeasonSummary,
  moves: Record<string, string> = {},
): Season {
  const { cups: defs, superCup } = countryOf(leagueId);
  const ctx = { previous, squad: (division: string) => squadOf(moves, division) };
  const bracket =
    superCup?.format === 'four'
      ? { [superCup.id]: createSuperFour(previous ? superFour(previous) : superCup.initial) }
      : {};
  return {
    leagueId,
    startYear,
    currentRound: 1,
    teamIds: topSquad(leagueId, moves),
    rotation: null,
    matches: [],
    cups: { ...Object.fromEntries(defs.map((def) => [def.id, def.create(ctx)])), ...bracket },
    superCup: null,
    superPair: null,
    superAuto: openingPair(leagueId, previous),
  };
}

export function initialState(): GameState {
  return {
    activeLeagueId: DEFAULT_LEAGUE_ID,
    activeCustomId: null,
    favorites: [],
    seasons: { [DEFAULT_LEAGUE_ID]: createSeason(DEFAULT_LEAGUE_ID) },
    customs: [],
    history: [],
    strengths: {},
    drift: {},
    calendar: { year: 2026, week: 0 },
    career: null,
    moves: {},
    events: {},
    eventHistory: [],
    fifa: { points: {}, before: null, mark: '' },
    uefa: { seasons: {}, countries: {}, before: null, mark: '' },
  };
}

export const activeCustom = (state: GameState): CustomTournament | null =>
  state.customs.find((c) => c.id === state.activeCustomId) ?? null;

export const customTeamsOf = (state: GameState) => state.customs.flatMap((c) => c.teams);

export function totalRounds(season: Season): number {
  const n = season.teamIds.length;
  const league = { ...getLeague(season.leagueId), teamIds: season.teamIds };
  const base = isLegacy(league, season.matches) ? roundCount(n, league.legs ?? 2) : leagueRounds(league);
  return Math.max(base, ...season.matches.map((m) => m.round));
}

export function customRounds(t: CustomTournament): number {
  return Math.max(roundCount(t.teamIds.length, t.legs), ...t.matches.map((m) => m.round));
}

/** Чи вільні обидві команди в турі (exceptId — матч, який зараз редагують). */
export function canPair(matches: readonly Match[], round: number, homeId: string, awayId: string, exceptId?: string): boolean {
  if (homeId === awayId) return false;
  return !matches.some(
    (m) => m.round === round && m.id !== exceptId && [m.homeId, m.awayId].some((id) => id === homeId || id === awayId),
  );
}

/** Сила з урахуванням ручної зміни. */
export const baseStrength = (state: Pick<GameState, 'drift'>, teamId: string): number =>
  Math.min(99, Math.max(5, getTeam(teamId).strength + (state.drift[teamId] ?? 0)));

/** Введена вручну сила має пріоритет над тією, що склалась за сезони. */
export const strengthOf = (state: Pick<GameState, 'strengths' | 'drift'>, teamId: string): number =>
  state.strengths[teamId] ?? baseStrength(state, teamId);

export function reduceCup(cup: Cup, action: Action, randomScore: RandomScore): Cup {
  switch (action.type) {
    case 'cupSetPair':
      return cups.setPair(cup, action.round, action.slot, action.homeId, action.awayId);
    case 'cupSetScore':
      return cups.setScore(cup, action.round, action.slot, { [action.field]: action.value });
    case 'cupClear': {
      const tie = cup.rounds[action.round][action.slot];
      const patch = { homeGoals: null, awayGoals: null, ...(tie.legs === 2 && { homeGoals2: null, awayGoals2: null }) };
      return cups.setScore(cup, action.round, action.slot, patch);
    }
    case 'cupAutoScore':
      return autoScoreTie(cup, action.round, action.slot, randomScore);
    case 'cupAutoPens':
      return autoPensTie(cup, action.round, action.slot);
    case 'cupAutoRound':
      return autoRound(cup, action.round, randomScore);
    case 'cupAutoAll':
      return autoAll(cup, randomScore);
    case 'cupSetLegs':
      return cups.setLegs(cup, action.round, action.legs);
    case 'cupDraw':
      return cups.drawCupRound(cup, action.round);
    case 'cupClearRound':
      return cups.clearRound(cup, action.round, action.removePairs);
    case 'cupReset':
      return cups.resetCup(cup);
    default:
      return cup;
  }
}

function reduceSuperCup(season: Season, action: Action, randomScore: RandomScore): Season {
  if (action.type === 'superSetPair') {
    const { pair } = action;
    if (pair && pair[0] === pair[1]) return season;
    const old = season.superCup;
    // Та сама пара з обміном місць — рахунок розвертається.
    const swapped = pair && old && old.homeId === pair[1] && old.awayId === pair[0];
    const superCup = swapped
      ? {
          homeId: pair[0],
          awayId: pair[1],
          homeGoals: old.awayGoals,
          awayGoals: old.homeGoals,
          homePens: old.awayPens,
          awayPens: old.homePens,
        }
      : old;
    return { ...season, superPair: pair, superCup };
  }

  const tie = superCupTie(season, seasonTable(seasonLeague(season), season));
  if (!tie || !tie.homeId || !tie.awayId) return season;

  const save = (patch: Partial<Tie>): Season => {
    const next = { ...tie, ...patch };
    if (!cups.isDraw(next)) {
      next.homePens = null;
      next.awayPens = null;
    }
    return { ...season, superCup: next };
  };

  switch (action.type) {
    case 'superSetScore':
      return save({ [action.field]: action.value });
    case 'superClear':
      return save({ homeGoals: null, awayGoals: null });
    case 'superAutoScore': {
      const [homeGoals, awayGoals] = randomScore(tie.homeId, tie.awayId, true);
      return save({ homeGoals, awayGoals, homePens: null, awayPens: null });
    }
    case 'superAutoPens': {
      if (!cups.isDraw(tie)) return season;
      const [homePens, awayPens] = generatePenalties();
      return save({ homePens, awayPens });
    }
    default:
      return season;
  }
}

/** Ліга країни чи конструктора: календар і поточний тур. */
interface LeagueData {
  matches: Match[];
  currentRound: number;
}

function reduceLeague<T extends LeagueData>(
  data: T,
  teamIds: readonly string[],
  legs: number,
  action: Action,
  randomScore: RandomScore,
): T {
  const update = (fn: (m: Match) => Match): T => ({ ...data, matches: data.matches.map(fn) });
  const round = data.currentRound;

  switch (action.type) {
    case 'setRound': {
      const rounds = Math.max(roundCount(teamIds.length, legs), ...data.matches.map((m) => m.round));
      return { ...data, currentRound: Math.min(Math.max(1, action.round), rounds) };
    }

    case 'addMatch': {
      const { homeId, awayId } = action;
      if (!canPair(data.matches, round, homeId, awayId)) return data;
      const added: Match = { id: newId(), round, homeId, awayId, homeGoals: null, awayGoals: null };
      return { ...data, matches: [...data.matches, added] };
    }

    case 'updatePair': {
      const { id, homeId, awayId } = action;
      const old = data.matches.find((m) => m.id === id);
      if (!old || !canPair(data.matches, old.round, homeId, awayId, id)) return data;
      if (old.homeId === homeId && old.awayId === awayId) return data;
      // Інші команди — старий рахунок уже не має сенсу; зміна місць його розвертає.
      const swapped = old.homeId === awayId && old.awayId === homeId;
      const homeGoals = swapped ? old.awayGoals : null;
      const awayGoals = swapped ? old.homeGoals : null;
      return update((m) => (m.id === id ? { ...m, homeId, awayId, homeGoals, awayGoals } : m));
    }

    case 'removeMatch':
      return { ...data, matches: data.matches.filter((m) => m.id !== action.id) };

    case 'setScore': {
      const key = action.side === 'home' ? 'homeGoals' : 'awayGoals';
      return update((m) => (m.id === action.id ? { ...m, [key]: action.goals } : m));
    }

    case 'clearScore':
      return update((m) => (m.id === action.id ? { ...m, homeGoals: null, awayGoals: null } : m));

    case 'autoScore': {
      const ids = new Set(action.ids);
      // Форма рахується за матчами, зіграними до натискання.
      const form = formEdges(data.matches);
      return update((m) => {
        if (!ids.has(m.id)) return m;
        const [home, away] = randomScore(m.homeId, m.awayId, false, (form.get(m.homeId) ?? 0) - (form.get(m.awayId) ?? 0));
        // Наполовину введений рахунок дописуємо, а введену половину лишаємо.
        const half = (m.homeGoals === null) !== (m.awayGoals === null);
        return { ...m, homeGoals: half ? (m.homeGoals ?? home) : home, awayGoals: half ? (m.awayGoals ?? away) : away };
      });
    }

    case 'generateSchedule':
      return { ...data, currentRound: 1, matches: generateSchedule(teamIds, Math.random, legs) };

    case 'drawRound': {
      const added = drawRound(teamIds, data.matches, round, Math.random, legs);
      return { ...data, matches: [...data.matches, ...added] };
    }

    case 'clearRound':
      return action.removePairs
        ? { ...data, matches: data.matches.filter((m) => m.round !== round) }
        : update((m) => (m.round === round ? { ...m, homeGoals: null, awayGoals: null } : m));

    default:
      return data;
  }
}

/** Дії з матчами ліги сезону з урахуванням другого етапу. */
function reduceSeasonLeague(season: Season, action: Action, randomScore: RandomScore): Season {
  const league = seasonLeague(season);
  const legs = league.legs ?? 2;
  if (!league.split) return reduceLeague(season, season.teamIds, legs, action, randomScore);

  if (action.type === 'setRound') {
    return { ...season, currentRound: Math.min(Math.max(1, action.round), totalRounds(season)) };
  }
  const next = reduceLeague(season, season.teamIds, legs, action, randomScore);
  if (next === season || action.type === 'generateSchedule') return next;
  // Коли другий етап уже грають, результати першого не змінюються.
  if (season.matches.some((m) => isSecondStage(m) && (m.homeGoals !== null || m.awayGoals !== null))) {
    const after = new Map(next.matches.map((m) => [m.id, m]));
    const first = season.matches.filter((m) => !isSecondStage(m));
    const same = (m: Match) => {
      const x = after.get(m.id);
      return x && x.homeId === m.homeId && x.awayId === m.awayId && x.homeGoals === m.homeGoals && x.awayGoals === m.awayGoals;
    };
    const added = next.matches.filter((m) => !isSecondStage(m)).length > first.length;
    if (!first.every(same) || added) return season;
  }
  return { ...next, matches: syncSecondStage(league, next.matches, nameOf) };
}

function reduceCustom(t: CustomTournament, action: Action, randomScore: RandomScore): CustomTournament {
  if (action.type === 'resetCustom') return restartCustom(t);
  if (action.type.startsWith('cup')) {
    if (!t.cup) return t;
    const cup = reduceCup(t.cup, action, randomScore);
    return cup === t.cup ? t : { ...t, cup };
  }
  return t.format === 'league' ? reduceLeague(t, t.teamIds, t.legs, action, randomScore) : t;
}

/** Дограє сезон однієї країни тими самими діями, що й кнопки «Авто»; введене вручну лишається. */
function simulateCountry(state: GameState, leagueId: string): GameState {
  let next = reducer(state, { type: 'openCountry', leagueId });
  const season = () => next.seasons[leagueId];
  const act = (action: Action) => (next = reducer(next, action));

  if (!season().rotation && !isLeagueComplete(seasonLeague(season()), season())) {
    if (!season().matches.length) act({ type: 'generateSchedule' });
    else {
      // Частину турів складено вручну — дожеребковуємо решту.
      for (let round = 1; round <= totalRounds(season()); round++) {
        act({ type: 'setRound', round });
        act({ type: 'drawRound' });
      }
    }
    const playAll = () => act({ type: 'autoScore', ids: season().matches.filter((m) => m.homeGoals === null || m.awayGoals === null).map((m) => m.id) });
    playAll();
    // У двоетапній лізі після першого етапу з'являються матчі другого.
    if (!isLeagueComplete(seasonLeague(season()), season())) playAll();
  }
  for (const cupId of Object.keys(season().cups)) if (cupId !== 'playoff') act({ type: 'cupAutoAll', cupId });
  const tie = superCupTie(season(), seasonTable(seasonLeague(season()), season()));
  if (tie?.homeId && tie.awayId && countryOf(leagueId).superCup?.format === 'match') {
    if (tie.homeGoals === null || tie.awayGoals === null) act({ type: 'superAutoScore' });
    act({ type: 'superAutoPens' });
  }
  return next;
}

/** Переходить у наступний сезон дограної ліги; стики, якщо вони є, дограються. */
function rollCountry(state: GameState, leagueId: string): GameState {
  const season = state.seasons[leagueId];
  if (!season || !isLeagueComplete(seasonLeague(season), season)) return state;
  let next: GameState = { ...state, activeLeagueId: leagueId, activeCustomId: null };
  next = reducer(next, { type: 'newSeason' });
  if (next.seasons[leagueId].startYear === season.startYear) {
    next = reducer(next, { type: 'cupAutoAll', cupId: 'playoff' });
    next = reducer(next, { type: 'newSeason' });
  }
  return next;
}

/** Поточний рік клубного сезону — за Лігою чемпіонів. */
export const clubYear = (state: GameState) => eventOf(state, 'ucl').edition;

export const calendarWeek = (state: GameState) => (state.calendar.year === clubYear(state) ? state.calendar.week : 0);

/** Дограє все, що за календарем припадає на тиждень week і раніше. */
function playCountryWeek(state: GameState, leagueId: string, week: number, year: number, own: boolean): GameState {
  const existing = state.seasons[leagueId];
  // Ліга клубу кар'єри грається, навіть коли відстала від єврокубків.
  const skip = (start: number) => start !== year && !(own && start < year);
  if (existing && skip(existing.startYear)) return state;
  let next = reducer(state, { type: 'openCountry', leagueId });
  const season = () => next.seasons[leagueId];
  const act = (action: Action) => (next = reducer(next, action));
  if (skip(season().startYear) || season().rotation) return state;

  if (!season().matches.length) act({ type: 'generateSchedule' });
  // Другий прохід потрібен двоетапним лігам: після першого етапу з'являються нові тури.
  for (let pass = 0; pass < 2; pass++) {
    const total = totalRounds(season());
    const due = season().matches.filter((m) => (m.homeGoals === null || m.awayGoals === null) && leagueWeek(m.round, total) <= week);
    if (due.length) act({ type: 'autoScore', ids: due.map((m) => m.id) });
  }
  for (const [cupId, cup] of Object.entries(season().cups)) {
    if (cupId === 'playoff') continue;
    cup.rounds.forEach((_, round) => {
      if (cupWeek(round, cup.rounds.length) <= week) act({ type: 'cupAutoRound', cupId, round });
    });
  }
  if (week >= WEEKS && countryOf(leagueId).superCup?.format === 'match') {
    const tie = superCupTie(season(), seasonTable(seasonLeague(season()), season()));
    if (tie && (tie.homeGoals === null || tie.awayGoals === null)) act({ type: 'superAutoScore' });
    if (tie) act({ type: 'superAutoPens' });
  }
  const current = season().matches.find((m) => m.homeGoals === null);
  act({ type: 'setRound', round: current?.round ?? totalRounds(season()) });
  return next;
}

function playEuroWeek(state: GameState, week: number, year: number): GameState {
  let next = state;
  const cups = EVENTS.filter((e) => e.kind === 'euro');
  // Кваліфікації трьох турнірів пов'язані, тому йдуть раунд за раундом разом.
  const run = (id: string, op: EventOp) => (next = reducer(next, { type: 'event', id, op }));
  const event = (id: string) => eventOf(next, id);
  // Ліга Європи й Ліга конференцій чекають вибулих із Ліги чемпіонів, тому до кінця
  // кваліфікації потижнево грає лише вона, а решта догравається разом наприкінці серпня.
  const qualified = week >= EURO_QUALIFYING[EURO_QUALIFYING.length - 1];
  for (const { id } of cups) {
    if (event(id).edition !== year || !event(id).entries?.qualifying.length) continue;
    if (qualified) run(id, { type: 'autoQualifying' });
    else if (id === 'ucl') {
      if (!event(id).stages.q) run(id, { type: 'draw', stage: 'q' });
      EURO_QUALIFYING.forEach((at, round) => {
        if (at <= week && event(id).stages.q) run(id, { type: 'cup', stage: 'q', action: { type: 'cupAutoRound', cupId: 'q', round } });
      });
    }
  }
  for (const { id } of cups) {
    if (event(id).edition !== year || week < EURO_QUALIFYING[3] + 1) continue;
    if (!event(id).stages.l) run(id, { type: 'draw', stage: 'l' });
    const league = event(id).stages.l;
    if (league?.kind === 'groups') {
      const ids = league.matches.filter((m) => (m.homeGoals === null || m.awayGoals === null) && (EURO_MATCHDAYS[m.round - 1] ?? WEEKS) <= week).map((m) => m.id);
      if (ids.length) run(id, { type: 'autoScore', stage: 'l', ids });
    }
    if (week < EURO_KNOCKOUT[0]) continue;
    if (!event(id).stages.ko) run(id, { type: 'draw', stage: 'ko' });
    EURO_KNOCKOUT.forEach((at, round) => {
      const ko = event(id).stages.ko;
      if (at <= week && ko?.kind === 'cup' && round < ko.cup.rounds.length) run(id, { type: 'cup', stage: 'ko', action: { type: 'cupAutoRound', cupId: 'ko', round } });
    });
  }
  return next;
}

function advanceWeek(state: GameState, toEnd: boolean): GameState {
  const year = clubYear(state);
  const week = toEnd ? WEEKS : Math.min(WEEKS, calendarWeek(state) + 1);
  // Обрані країни гравець веде сам; клуб кар'єри грає за календарем.
  const career = state.career ? getTeam(state.career.teamId).country : undefined;
  const played = COUNTRIES.filter((c) => c.id === career || !state.favorites.includes(c.id));
  let next = played.reduce((s, c) => playCountryWeek(s, c.leagueId, week, year, c.id === career), state);
  next = playEuroWeek(next, week, year);
  return { ...next, calendar: { year, week }, activeLeagueId: state.activeLeagueId, activeCustomId: state.activeCustomId };
}

export const careerLeague = (teamId: string) => COUNTRIES.find((c) => c.id === getTeam(teamId).country)!;

function careerTarget(state: GameState, teamId: string): number {
  const country = careerLeague(teamId);
  const rivals = state.seasons[country.leagueId]?.teamIds ?? createSeason(country.leagueId, clubYear(state), undefined, state.moves).teamIds;
  return objectiveFor(teamId, rivals, (id) => strengthOf(state, id));
}

function finishCareerSeason(state: GameState): GameState {
  const career = state.career!;
  const { leagueId } = careerLeague(career.teamId);
  const season = state.seasons[leagueId];
  const current = season?.startYear === career.year && isLeagueComplete(seasonLeague(season), season);
  const table = current
    ? seasonTable(seasonLeague(season), season)
    : state.history.find((s) => s.leagueId === leagueId && s.startYear === career.year && s.leagueComplete)?.table;
  if (!table) return state;
  const rolled = current ? rollCountry(state, leagueId) : state;
  const place = table.findIndex((r) => r.teamId === career.teamId) + 1;
  // Клуб, якого немає у вищій лізі, не виконав ціль.
  // Кубки клубу та турніри збірної за цей сезон теж піднімають репутацію.
  const trophies = honours(state).filter(
    (h) => h.kind !== 'league' && ((h.teamId === career.teamId && h.year === career.year) || (h.teamId === career.nationId && h.year === career.year + 1)),
  ).length;
  const judged = judge(career, place || table.length + 1, table.length, place === 1, Math.random, trophies);
  const after = { ...rolled, activeLeagueId: state.activeLeagueId, activeCustomId: state.activeCustomId };
  return { ...after, career: { ...judged, year: career.year + 1, target: careerTarget(after, career.teamId) } };
}

function clearLeague(state: GameState, leagueId: string): GameState {
  const season = state.seasons[leagueId];
  if (!season) return state;
  const previous = state.history.find((s) => s.leagueId === leagueId && s.startYear === season.startYear - 1);
  const matches = season.matches.filter((m) => !isSecondStage(m)).map((m) => ({ ...m, homeGoals: null, awayGoals: null }));
  const fresh = { ...createSeason(leagueId, season.startYear, previous, state.moves), matches };
  return { ...state, seasons: { ...state.seasons, [leagueId]: fresh } };
}

function rewindLeague(state: GameState, leagueId: string, year: number): GameState {
  const gone = state.history.filter((s) => s.leagueId === leagueId && s.startYear >= year).sort((a, b) => b.startYear - a.startYear);
  const history = state.history.filter((s) => !gone.includes(s));
  const { id: countryId, top, second } = countryOf(leagueId);
  const squad = clubs.filter((c) => c.country === countryId).map((c) => c.id);
  const moves = { ...state.moves };
  const drift = { ...state.drift };
  if (year <= getLeague(leagueId).startYear) {
    // Перший сезон: склади й сили — як на старті.
    for (const id of squad) {
      delete moves[id];
      delete drift[id];
    }
  } else {
    // Переходи між дивізіонами відкочуються від найновішого сезону.
    const move = (id: string, division: string) => {
      if (getTeam(id).division === division) delete moves[id];
      else moves[id] = division;
    };
    for (const s of gone) {
      s.moved?.relegated.forEach((id) => move(id, top));
      s.moved?.promoted.forEach((id) => move(id, second));
    }
    const ratings = gone.at(-1)?.ratings ?? {};
    for (const [id, rating] of Object.entries(ratings)) {
      if (state.strengths[id] === undefined) drift[id] = rating - getTeam(id).strength;
    }
  }
  const start = Math.max(year, getLeague(leagueId).startYear);
  const previous = history.find((s) => s.leagueId === leagueId && s.startYear === start - 1);
  const seasons = { ...state.seasons, [leagueId]: createSeason(leagueId, start, previous, moves) };
  const career = state.career && getTeam(state.career.teamId).country === countryId ? { ...state.career, year: start } : state.career;
  return { ...state, seasons, history, moves, drift, career };
}

function playUefaSuper(state: GameState, action: Extract<Action, { year: number; type: `uefaSuper${string}` }>): GameState {
  const tie = uefaSuperTie(state, action.year);
  if (!tie?.homeId || !tie.awayId) return state;
  const save = (next: Tie): GameState => ({ ...state, superCups: { ...state.superCups, [action.year]: next }, uefa: { ...state.uefa } });
  if (action.type === 'uefaSuperClear') return save(cups.emptyTie(tie.homeId, tie.awayId));
  if (action.type === 'uefaSuperScore') return save({ ...tie, [action.field]: action.value, ...(action.field.endsWith('Goals') && { homePens: null, awayPens: null }) });
  if (action.type === 'uefaSuperPens') {
    if (tie.homeGoals === null || tie.homeGoals !== tie.awayGoals) return state;
    const [homePens, awayPens] = generatePenalties();
    return save({ ...tie, homePens, awayPens });
  }
  const [homeGoals, awayGoals] = generateScore(strengthOf(state, tie.homeId), strengthOf(state, tie.awayId), Math.random, true);
  const [homePens, awayPens] = homeGoals === awayGoals ? generatePenalties() : [null, null];
  return save({ ...tie, homeGoals, awayGoals, homePens, awayPens });
}

/** Одна кнопка грає кілька турнірів — стрілочки показують зміну від стану перед усією дією. */
function asOneUpdate(before: GameState, after: GameState): GameState {
  let next = after;
  if (after.uefa !== before.uefa) next = { ...next, uefa: { ...after.uefa, ...uefaSnapshot(before) } };
  if (after.fifa !== before.fifa) next = { ...next, fifa: { ...after.fifa, before: before.fifa.points } };
  return next;
}

export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'uefaSuperScore':
    case 'uefaSuperAuto':
    case 'uefaSuperPens':
    case 'uefaSuperClear':
      return asOneUpdate(state, playUefaSuper(state, action));

    case 'award': {
      const awards = state.awards ?? { clubs: {}, nations: {} };
      return { ...state, awards: { ...awards, [action.kind]: { ...awards[action.kind], [action.year]: action.teamId } } };
    }

    case 'toggleFavorite': {
      const { countryId } = action;
      const favorites = state.favorites.includes(countryId) ? state.favorites.filter((id) => id !== countryId) : [...state.favorites, countryId];
      return { ...state, favorites };
    }

    case 'newEuropeanSeason': {
      // Спершу єврокубки: квоти беруться з таблиць сезону, який щойно завершився.
      const drawn = reducer(state, { type: 'event', id: 'ucl', op: { type: 'newEuroSeason' } });
      if (drawn === state) return state;
      const next = COUNTRIES.filter((c) => !state.favorites.includes(c.id)).reduce((s, c) => rollCountry(s, c.leagueId), drawn);
      return { ...next, activeLeagueId: state.activeLeagueId, activeCustomId: state.activeCustomId };
    }

    case 'clearLeague':
      return clearLeague(state, action.leagueId);

    case 'rewindLeague':
      return rewindLeague(state, action.leagueId, action.year);

    case 'deleteSeason':
      return { ...state, history: state.history.filter((s) => !(s.leagueId === action.leagueId && s.startYear === action.year)) };

    case 'advanceWeek':
      return asOneUpdate(state, advanceWeek(state, !!action.toEnd));

    case 'startCareer': {
      const old = state.career;
      const country = careerLeague(action.teamId);
      const open = reducer(state, { type: 'openCountry', leagueId: country.leagueId });
      return {
        ...open,
        activeLeagueId: state.activeLeagueId,
        activeCustomId: state.activeCustomId,
        career: {
          teamId: action.teamId,
          year: open.seasons[country.leagueId].startYear,
          target: careerTarget(open, action.teamId),
          confidence: START_CONFIDENCE,
          fired: false,
          offers: [],
          seasons: old?.seasons ?? [],
          reputation: old ? reputationOf(old) : startReputation(action.teamId),
          ...(old?.nationId && { nationId: old.nationId }),
        },
      };
    }

    case 'finishCareerSeason':
      return state.career ? finishCareerSeason(state) : state;

    case 'coachNation':
      return state.career ? { ...state, career: { ...state.career, nationId: action.teamId ?? undefined } } : state;

    case 'quitCareer':
      return { ...state, career: null };

    case 'simulateAll': {
      const next = COUNTRIES.filter((c) => !state.favorites.includes(c.id)).reduce((s, c) => simulateCountry(s, c.leagueId), state);
      return { ...next, activeLeagueId: state.activeLeagueId, activeCustomId: state.activeCustomId };
    }

    case 'load':
      registerCustomTeams(customTeamsOf(action.state));
      return action.state;

    case 'openCountry': {
      const id = action.leagueId;
      const seasons = state.seasons[id] ? state.seasons : { ...state.seasons, [id]: createSeason(id, undefined, undefined, state.moves) };
      return { ...state, activeLeagueId: id, activeCustomId: null, seasons };
    }

    case 'openCustom':
      return state.customs.some((c) => c.id === action.id) ? { ...state, activeCustomId: action.id } : state;

    case 'createCustom': {
      // Спершу реєструємо власні команди: вони потрібні вже під час створення.
      registerCustomTeams([...customTeamsOf(state), ...action.draft.teams]);
      const created = createCustom(action.draft, Math.random, state.seasons[state.activeLeagueId].startYear);
      return created ? { ...state, customs: [...state.customs, created], activeCustomId: created.id } : state;
    }

    case 'setCustomStats':
      return {
        ...state,
        customs: state.customs.map((c) => (c.id === action.id ? { ...c, includeInStats: action.value } : c)),
      };

    case 'deleteCustom': {
      const removed = state.customs.find((c) => c.id === action.id);
      if (!removed) return state;
      const gone = new Set(removed.teams.map((t) => t.id));
      return {
        ...state,
        customs: state.customs.filter((c) => c !== removed),
        activeCustomId: state.activeCustomId === removed.id ? null : state.activeCustomId,
        strengths: Object.fromEntries(Object.entries(state.strengths).filter(([id]) => !gone.has(id))),
      };
    }

    case 'setStrength': {
      const { teamId, value } = action;
      const strengths = { ...state.strengths };
      // null або значення з бази прибирає ручну зміну.
      const base = baseStrength(state, teamId);
      if (value === null || value === base) delete strengths[teamId];
      else strengths[teamId] = Math.min(100, Math.max(1, Math.round(value)));
      return { ...state, strengths };
    }

    default:
  }

  const randomScore: RandomScore = (homeId, awayId, neutral = false, edge = 0) => {
    const home = strengthOf(state, homeId);
    const away = strengthOf(state, awayId);
    // У дербі різниця в класі трохи менше вирішує.
    const diff = (home - away) * (isDerby(homeId, awayId) ? 0.8 : 1) + edge;
    const middle = (home + away) / 2;
    return generateScore(middle + diff / 2, middle - diff / 2, Math.random, neutral);
  };

  if (action.type === 'event') return reduceEvent(state, action, randomScore);

  const custom = activeCustom(state);
  if (custom) {
    const next = reduceCustom(custom, action, randomScore);
    return next === custom ? state : { ...state, customs: state.customs.map((c) => (c === custom ? next : c)) };
  }

  const id = state.activeLeagueId;
  const season = state.seasons[id];
  const league = seasonLeague(season);
  const withSeason = (next: Season): GameState =>
    next === season ? state : { ...state, seasons: { ...state.seasons, [id]: next } };

  const rotate = () => {
    const drawn = drawRotation(season, seasonTable(league, season), state.moves);
    const cups = drawn.playoff ? { ...season.cups, playoff: drawn.playoff } : season.cups;
    return { ...season, rotation: drawn.rotation, cups };
  };

  if (action.type === 'endSeason') {
    return !season.rotation && isLeagueComplete(league, season) ? withSeason(rotate()) : state;
  }

  if (action.type === 'cancelRotation') {
    if (!season.rotation) return state;
    const { playoff: _removed, ...cups } = season.cups;
    return withSeason({ ...season, rotation: null, cups });
  }

  if (action.type === 'newSeason') {
    let ending = season;
    // Дограну лігу не можна покинути без переходів; зі стиками спершу треба їх зіграти.
    if (!ending.rotation && isLeagueComplete(league, season)) {
      ending = rotate();
      if (ending.cups.playoff) return withSeason(ending);
    }
    const finished = finishRotation(ending, state.moves);
    if (ending.rotation && !finished) return state;
    const summary = summarizeSeason(league, finished ? { ...ending, rotation: finished.rotation } : ending);
    const moves = finished?.moves ?? state.moves;
    return {
      ...withSeason(createSeason(id, season.startYear + 1, summary ?? undefined, moves)),
      moves,
      drift: summary?.leagueComplete ? developSquad(summary.table, state.drift) : state.drift,
      history: summary ? [...state.history, { ...summary, ratings: Object.fromEntries(summary.table.map((r) => [r.teamId, strengthOf(state, r.teamId)])) }] : state.history,
    };
  }
  if (action.type.startsWith('cup')) {
    const { cupId } = action as { cupId: string };
    const cup = season.cups[cupId];
    if (!cup) return state;
    // Кубок країни повертається точно до стану на початку сезону.
    const next =
      action.type === 'cupReset'
        ? createSeason(id, season.startYear, state.history.find((s) => s.leagueId === id && s.startYear === season.startYear - 1), state.moves).cups[cupId]
        : reduceCup(cup, action, randomScore);
    return next === cup ? state : withSeason({ ...season, cups: { ...season.cups, [cupId]: next } });
  }
  if (action.type.startsWith('super')) return withSeason(reduceSuperCup(season, action, randomScore));
  // Склади на наступний сезон уже визначені за цією таблицею — вона не змінюється.
  if (season.rotation && action.type !== 'setRound') return state;
  return withSeason(reduceSeasonLeague(season, action, randomScore));
}
