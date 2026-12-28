import { DEFAULT_LEAGUE_ID, getLeague, getTeam, registerCustomTeams, teams } from '../data';
import { COUNTRIES, countryOf, createSuperFour, superFour } from '../data/countries';
import { autoAll, autoPensTie, autoRound, autoScoreTie, type RandomScore } from '../domain/autoplay';
import * as cups from '../domain/cup';
import { createCustom, restartCustom, type CustomDraft } from '../domain/custom';
import { newId } from '../domain/random';
import { drawRound, generateSchedule, roundCount } from '../domain/schedule';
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
  | { type: 'superSetPair'; pair: [string, string] | null }
  | { type: 'superSetScore'; field: cups.ScoreField; value: number | null }
  | { type: 'superClear' }
  | { type: 'superAutoScore' }
  | { type: 'superAutoPens' }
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
  return Math.max(roundCount(n, getLeague(season.leagueId).legs ?? 2), ...season.matches.map((m) => m.round));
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
export const strengthOf = (state: Pick<GameState, 'strengths'>, teamId: string): number =>
  state.strengths[teamId] ?? getTeam(teamId).strength;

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
      return update((m) => {
        if (!ids.has(m.id)) return m;
        const [homeGoals, awayGoals] = randomScore(m.homeId, m.awayId);
        return { ...m, homeGoals, awayGoals };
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
    act({ type: 'autoScore', ids: season().matches.filter((m) => m.homeGoals === null || m.awayGoals === null).map((m) => m.id) });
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

export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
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
      const base = teams.get(teamId)?.strength ?? getTeam(teamId).strength;
      if (value === null || value === base) delete strengths[teamId];
      else strengths[teamId] = Math.min(100, Math.max(1, Math.round(value)));
      return { ...state, strengths };
    }

    default:
  }

  const randomScore: RandomScore = (homeId, awayId, neutral = false) =>
    generateScore(strengthOf(state, homeId), strengthOf(state, awayId), Math.random, neutral);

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
      history: summary ? [...state.history, summary] : state.history,
    };
  }
  if (action.type.startsWith('cup')) {
    const { cupId } = action as { cupId: string };
    const cup = season.cups[cupId];
    if (!cup) return state;
    const next = reduceCup(cup, action, randomScore);
    return next === cup ? state : withSeason({ ...season, cups: { ...season.cups, [cupId]: next } });
  }
  if (action.type.startsWith('super')) return withSeason(reduceSuperCup(season, action, randomScore));
  // Склади на наступний сезон уже визначені за цією таблицею — вона не змінюється.
  if (season.rotation && action.type !== 'setRound') return state;
  return withSeason(reduceLeague(season, season.teamIds, league.legs ?? 2, action, randomScore));
}
