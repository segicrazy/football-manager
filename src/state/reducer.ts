import { DEFAULT_LEAGUE_ID, getLeague, getTeam } from '../data';
import * as cups from '../domain/cup';
import { newId } from '../domain/random';
import { drawRound, generateSchedule } from '../domain/schedule';
import { seasonTable, summarizeSeason, superCupTie } from '../domain/season';
import { generatePenalties, generateScore } from '../domain/simulate';
import type { Cup, GameState, Match, Season, Tie } from '../domain/types';

export type Action =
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
  | { type: 'cupSetPair'; round: number; slot: number; homeId: string | null; awayId: string | null }
  | { type: 'cupSetScore'; round: number; slot: number; field: cups.ScoreField; value: number | null }
  | { type: 'cupClear'; round: number; slot: number }
  | { type: 'cupAutoScore'; round: number; slot: number }
  | { type: 'cupAutoPens'; round: number; slot: number }
  | { type: 'cupAutoRound'; round: number }
  | { type: 'cupDraw'; round: number }
  | { type: 'cupClearRound'; round: number; removePairs: boolean }
  | { type: 'superSetPair'; pair: [string, string] | null }
  | { type: 'superSetScore'; field: cups.ScoreField; value: number | null }
  | { type: 'superClear' }
  | { type: 'superAutoScore' }
  | { type: 'superAutoPens' }
  | { type: 'setStrength'; teamId: string; value: number | null }
  | { type: 'newSeason' }
  | { type: 'load'; state: GameState };

export function createSeason(leagueId: string, startYear = getLeague(leagueId).startYear): Season {
  return { leagueId, startYear, currentRound: 1, matches: [], cup: cups.createCup(), superCup: null, superPair: null };
}

export function initialState(): GameState {
  return {
    activeLeagueId: DEFAULT_LEAGUE_ID,
    seasons: { [DEFAULT_LEAGUE_ID]: createSeason(DEFAULT_LEAGUE_ID) },
    history: [],
    strengths: {},
  };
}

export function totalRounds(season: Season): number {
  const n = getLeague(season.leagueId).teamIds.length;
  const regular = 2 * (n % 2 ? n : n - 1);
  return Math.max(regular, ...season.matches.map((m) => m.round));
}

/** Чи вільні обидві команди в турі (exceptId — матч, який зараз редагують). */
export function canPair(season: Season, round: number, homeId: string, awayId: string, exceptId?: string): boolean {
  if (homeId === awayId) return false;
  return !season.matches.some(
    (m) => m.round === round && m.id !== exceptId && [m.homeId, m.awayId].some((id) => id === homeId || id === awayId),
  );
}

/** Сила з урахуванням ручної зміни. */
export const strengthOf = (state: Pick<GameState, 'strengths'>, teamId: string): number =>
  state.strengths[teamId] ?? getTeam(teamId).strength;

type RandomScore = (homeId: string, awayId: string, neutral?: boolean) => [number, number];

const nameOf = (id: string) => getTeam(id).name;

/** Авто-рахунок пари; фінал грається на нейтральному полі. */
function autoScoreTie(cup: Cup, round: number, slot: number, randomScore: RandomScore): Cup {
  const { homeId, awayId } = cup.rounds[round][slot];
  if (!homeId || !awayId) return cup;
  const [homeGoals, awayGoals] = randomScore(homeId, awayId, round === cups.FINAL);
  return cups.setScore(cup, round, slot, { homeGoals, awayGoals, homePens: null, awayPens: null });
}

function autoPensTie(cup: Cup, round: number, slot: number): Cup {
  if (!cups.isDraw(cup.rounds[round][slot])) return cup;
  const [homePens, awayPens] = generatePenalties();
  return cups.setScore(cup, round, slot, { homePens, awayPens });
}

function reduceCup(season: Season, action: Action, randomScore: RandomScore): Season {
  const { cup } = season;
  const withCup = (next: Cup): Season => (next === cup ? season : { ...season, cup: next });

  switch (action.type) {
    case 'cupSetPair':
      return withCup(cups.setPair(cup, action.round, action.slot, action.homeId, action.awayId));
    case 'cupSetScore':
      return withCup(cups.setScore(cup, action.round, action.slot, { [action.field]: action.value }));
    case 'cupClear':
      return withCup(cups.setScore(cup, action.round, action.slot, { homeGoals: null, awayGoals: null }));
    case 'cupAutoScore':
      return withCup(autoScoreTie(cup, action.round, action.slot, randomScore));
    case 'cupAutoPens':
      return withCup(autoPensTie(cup, action.round, action.slot));
    case 'cupAutoRound': {
      // Дограє порожні пари та пенальті там, де нічия; введене вручну не чіпає.
      let next = cup;
      for (let slot = 0; slot < cups.ROUND_SIZES[action.round]; slot++) {
        if (!cups.hasScore(next.rounds[action.round][slot])) next = autoScoreTie(next, action.round, slot, randomScore);
        const tie = next.rounds[action.round][slot];
        if (tie.homePens === null && tie.awayPens === null) next = autoPensTie(next, action.round, slot);
      }
      return withCup(next);
    }
    case 'cupDraw':
      return withCup(cups.drawCupRound(cup, action.round, getLeague(season.leagueId).teamIds));
    case 'cupClearRound':
      return withCup(cups.clearRound(cup, action.round, action.removePairs));
    default:
      return season;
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

  const tie = superCupTie(season, seasonTable(getLeague(season.leagueId), season, nameOf));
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

function reduceSeason(season: Season, action: Action, randomScore: RandomScore): Season {
  const update = (fn: (m: Match) => Match): Season => ({ ...season, matches: season.matches.map(fn) });
  const round = season.currentRound;

  switch (action.type) {
    case 'setRound':
      return { ...season, currentRound: Math.min(Math.max(1, action.round), totalRounds(season)) };

    case 'addMatch': {
      const { homeId, awayId } = action;
      if (!canPair(season, round, homeId, awayId)) return season;
      const added: Match = { id: newId(), round, homeId, awayId, homeGoals: null, awayGoals: null };
      return { ...season, matches: [...season.matches, added] };
    }

    case 'updatePair': {
      const { id, homeId, awayId } = action;
      const old = season.matches.find((m) => m.id === id);
      if (!old || !canPair(season, old.round, homeId, awayId, id)) return season;
      if (old.homeId === homeId && old.awayId === awayId) return season;
      // Інші команди — старий рахунок уже не має сенсу; зміна місць його розвертає.
      const swapped = old.homeId === awayId && old.awayId === homeId;
      const homeGoals = swapped ? old.awayGoals : null;
      const awayGoals = swapped ? old.homeGoals : null;
      return update((m) => (m.id === id ? { ...m, homeId, awayId, homeGoals, awayGoals } : m));
    }

    case 'removeMatch':
      return { ...season, matches: season.matches.filter((m) => m.id !== action.id) };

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
      return { ...season, currentRound: 1, matches: generateSchedule(getLeague(season.leagueId).teamIds) };

    case 'drawRound': {
      const added = drawRound(getLeague(season.leagueId).teamIds, season.matches, round);
      return { ...season, matches: [...season.matches, ...added] };
    }

    case 'clearRound':
      return action.removePairs
        ? { ...season, matches: season.matches.filter((m) => m.round !== round) }
        : update((m) => (m.round === round ? { ...m, homeGoals: null, awayGoals: null } : m));

    default:
      return season;
  }
}

export function reducer(state: GameState, action: Action): GameState {
  if (action.type === 'load') return action.state;
  if (action.type === 'setStrength') {
    const { teamId, value } = action;
    const strengths = { ...state.strengths };
    // null або значення з бази прибирає ручну зміну.
    if (value === null || value === getTeam(teamId).strength) delete strengths[teamId];
    else strengths[teamId] = Math.min(100, Math.max(1, Math.round(value)));
    return { ...state, strengths };
  }

  const id = state.activeLeagueId;
  const season = state.seasons[id];
  const withSeason = (next: Season): GameState =>
    next === season ? state : { ...state, seasons: { ...state.seasons, [id]: next } };
  const randomScore: RandomScore = (homeId, awayId, neutral = false) =>
    generateScore(strengthOf(state, homeId), strengthOf(state, awayId), Math.random, neutral);

  if (action.type === 'newSeason') {
    const summary = summarizeSeason(getLeague(id), season, nameOf);
    return {
      ...withSeason(createSeason(id, season.startYear + 1)),
      history: summary ? [...state.history, summary] : state.history,
    };
  }
  if (action.type.startsWith('cup')) return withSeason(reduceCup(season, action, randomScore));
  if (action.type.startsWith('super')) return withSeason(reduceSuperCup(season, action, randomScore));
  return withSeason(reduceSeason(season, action, randomScore));
}
