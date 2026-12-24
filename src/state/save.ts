// Єдине місце, що знає формат сейву та де він лежить (зараз localStorage; IndexedDB — за потреби).
import { leagues, teams } from '../data';
import { createCup, ROUND_SIZES } from '../domain/cup';
import type { GameState, Match, Season, SeasonSummary, Tie } from '../domain/types';
import { initialState } from './reducer';

const APP = 'football-manager';
/** 2: Кубок, Суперкубок, архів. 3: матчі в архіві, сила команд, ручна пара Суперкубка. */
const VERSION = 3;
const STORAGE_KEY = `${APP}:save`;

export function serialize(state: GameState, indent = 2): string {
  return JSON.stringify({ app: APP, version: VERSION, savedAt: new Date().toISOString(), state }, null, indent);
}

type Obj = Record<string, unknown>;
const isObject = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isGoals = (v: unknown) => v === null || (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 99);
const isRound = (v: unknown) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 200;
const isTeam = (v: unknown) => typeof v === 'string' && teams.has(v);
const isTeamOrNull = (v: unknown) => v === null || isTeam(v);
const isPair = (v: unknown) => Array.isArray(v) && v.length === 2 && v.every(isTeam) && v[0] !== v[1];

function isMatch(v: unknown): v is Match {
  return (
    isObject(v) &&
    typeof v.id === 'string' &&
    isRound(v.round) &&
    isTeam(v.homeId) &&
    isTeam(v.awayId) &&
    v.homeId !== v.awayId &&
    isGoals(v.homeGoals) &&
    isGoals(v.awayGoals)
  );
}

function isTie(v: unknown): v is Tie {
  return (
    isObject(v) &&
    isTeamOrNull(v.homeId) &&
    isTeamOrNull(v.awayId) &&
    (v.homeId === null || v.homeId !== v.awayId) &&
    [v.homeGoals, v.awayGoals, v.homePens, v.awayPens].every(isGoals)
  );
}

const COMPETITIONS = ['league', 'cup', 'supercup', 'friendly'];

const isGame = (v: unknown) =>
  isObject(v) &&
  COMPETITIONS.includes(v.competition as string) &&
  Number.isInteger(v.round) &&
  isTeam(v.homeId) &&
  isTeam(v.awayId) &&
  v.homeId !== v.awayId &&
  [v.homeGoals, v.awayGoals].every((g) => g !== null && isGoals(g)) &&
  [v.homePens, v.awayPens].every(isGoals);

const isCup = (v: unknown) =>
  isObject(v) &&
  Array.isArray(v.rounds) &&
  v.rounds.length === ROUND_SIZES.length &&
  v.rounds.every((ties, i) => Array.isArray(ties) && ties.length === ROUND_SIZES[i] && ties.every(isTie));

function isSeason(v: unknown, leagueId: string): v is Season {
  return (
    isObject(v) &&
    v.leagueId === leagueId &&
    leagues.has(leagueId) &&
    Number.isInteger(v.startYear) &&
    isRound(v.currentRound) &&
    Array.isArray(v.matches) &&
    v.matches.every(isMatch) &&
    isCup(v.cup) &&
    (v.superCup === null || isTie(v.superCup)) &&
    (v.superPair === null || isPair(v.superPair))
  );
}

const ROW_NUMBERS = ['played', 'won', 'drawn', 'lost', 'goalsFor', 'goalsAgainst', 'goalDiff', 'points'];

function isSummary(v: unknown): v is SeasonSummary {
  return (
    isObject(v) &&
    typeof v.leagueId === 'string' &&
    leagues.has(v.leagueId) &&
    Number.isInteger(v.startYear) &&
    typeof v.leagueComplete === 'boolean' &&
    isTeamOrNull(v.championId) &&
    isTeamOrNull(v.cupWinnerId) &&
    (v.superCup === null || (isObject(v.superCup) && isTeam(v.superCup.winnerId) && isTie(v.superCup))) &&
    (v.games === undefined || (Array.isArray(v.games) && v.games.every(isGame))) &&
    Array.isArray(v.table) &&
    v.table.every((r) => isObject(r) && isTeam(r.teamId) && ROW_NUMBERS.every((k) => Number.isInteger(r[k])))
  );
}

/** Доповнює сейв версії 1 (лише чемпіонат) полями версії 2. */
function migrateV1(state: unknown): unknown {
  if (!isObject(state) || !isObject(state.seasons)) return state;
  const seasons = Object.fromEntries(
    Object.entries(state.seasons).map(([id, s]) => [id, isObject(s) ? { ...s, cup: createCup(), superCup: null } : s]),
  );
  return { ...state, seasons, history: [] };
}

/** Версія 2 → 3: сила команд і ручна пара Суперкубка; перемикач правил прибрано. */
function migrateV2(state: unknown): unknown {
  if (!isObject(state) || !isObject(state.seasons)) return state;
  const { rules: _removed, ...rest } = state;
  const seasons = Object.fromEntries(
    Object.entries(state.seasons).map(([id, s]) => [id, isObject(s) ? { ...s, superPair: null } : s]),
  );
  return { ...rest, seasons, strengths: {} };
}

/** Розбирає сейв; кидає Error із зрозумілим текстом, якщо файл не підходить. */
export function deserialize(text: string): GameState {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Файл не є коректним JSON.');
  }
  if (!isObject(data) || data.app !== APP) throw new Error('Це не сейв футбольного менеджера.');
  if (![1, 2, VERSION].includes(data.version as number)) throw new Error('Непідтримувана версія сейву.');
  let state = data.state;
  if (data.version === 1) state = migrateV1(state);
  if (data.version !== VERSION) state = migrateV2(state);
  if (
    !isObject(state) ||
    typeof state.activeLeagueId !== 'string' ||
    !isObject(state.seasons) ||
    !Object.hasOwn(state.seasons, state.activeLeagueId) ||
    !Object.entries(state.seasons).every(([id, s]) => isSeason(s, id)) ||
    !Array.isArray(state.history) ||
    !state.history.every(isSummary) ||
    !isObject(state.strengths) ||
    !Object.entries(state.strengths).every(
      ([id, v]) => teams.has(id) && Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 100,
    )
  ) {
    throw new Error('Сейв пошкоджений або містить невідомі команди.');
  }
  return state as unknown as GameState;
}

/** Відкладає копію старого чи зіпсованого сейву, щоб автозбереження його не затерло. */
function backup(suffix: string, text: string) {
  try {
    localStorage.setItem(`${STORAGE_KEY}:${suffix}`, text);
  } catch {
    /* сховище недоступне або переповнене */
  }
}

export function loadState(): GameState {
  let text: string | null = null;
  try {
    text = localStorage.getItem(STORAGE_KEY);
    if (text) {
      const state = deserialize(text);
      const { version } = JSON.parse(text);
      if (version !== VERSION) backup(`v${version}-backup`, text);
      return state;
    }
  } catch (error) {
    console.error('Не вдалося прочитати сейв', error);
    if (text) backup('broken', text);
  }
  return initialState();
}

export function storeState(state: GameState): boolean {
  try {
    // Без відступів: архів із матчами росте, а місце в localStorage обмежене.
    localStorage.setItem(STORAGE_KEY, serialize(state, 0));
    return true;
  } catch (error) {
    console.error('Не вдалося зберегти', error);
    return false;
  }
}

export function downloadSave(state: GameState): void {
  const url = URL.createObjectURL(new Blob([serialize(state)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `football-save-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
