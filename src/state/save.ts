// Єдине місце, що знає формат сейву та де він лежить (IndexedDB).
import { leagues, registerCustomTeams, teams } from '../data';
import { countryOf } from '../data/countries';
import { eventDef, isEventId } from '../data/events';
import { MAX_TEAMS, MIN_TEAMS } from '../domain/custom';
import { squadOf } from '../domain/rotation';
import { syncFifa } from '../domain/ratings';
import { scheduleId } from '../domain/schedule';
import type { CustomTournament, EventState, EventSummary, GameRecord, GameState, Match, Season, SeasonSummary, Tie } from '../domain/types';
import { customTeamsOf, initialState } from './reducer';
import { addCopy, listCopies, readSlots, slotKey, STORAGE_KEY } from './slots';
import { idbStore, localStore, type Store } from './storage';

/** Ключ відкритої гри; міняється лише перезавантаженням застосунку. */
let activeKey = STORAGE_KEY;
let activeSlot = 'main';

export const currentSlot = () => activeSlot;

/** Автокопія перед дією, яку хочеться вміти відкотити. */
export const snapshot = (state: GameState, label: string) => addCopy(activeSlot, serialize(state, 0), label);

/** Копія раз на добу під час запуску. */
export async function dailySnapshot(state: GameState): Promise<void> {
  const [newest] = await listCopies(activeSlot);
  if (!newest || Date.now() - newest.at > 24 * 60 * 60 * 1000) await snapshot(state, 'Щоденна копія');
}

const APP = 'football-manager';
/** 2: Кубок, Суперкубок, архів. 3: матчі в архіві, сила команд. 4: кілька країн і кубків, конструктор. 5: участь конструктора в статистиці, стислі матчі. 6: турніри збірних, єврокубки, рейтинги, стислі архіви. 7: склади ліг за сезонами, переходи між дивізіонами, рейтинги з нуля. 8: усі асоціації УЄФА, обране, стислі матчі сезонів, реальний жереб єврокубків 2026/27. */
const VERSION = 9;


export function serialize(state: GameState, indent = 2): string {
  const packed = {
    ...state,
    seasons: Object.fromEntries(Object.entries(state.seasons).map(([id, s]) => [id, packMatches(s, s.teamIds)])),
    customs: state.customs.map((t) => packMatches(t, t.teamIds)),
    history: state.history.map(packGames),
    events: Object.fromEntries(Object.entries(state.events).map(([id, e]) => [id, mapGroupStages(e, (s) => packMatches(s, (s.groups as string[][]).flat()))])),
    eventHistory: state.eventHistory.map(packGames),
  };
  return JSON.stringify({ app: APP, version: VERSION, savedAt: new Date().toISOString(), state: packed }, null, indent);
}

// Великий турнір — це десятки тисяч матчів, тому матч зберігається масивом
// [тур, номер господарів, номер гостей, голи, голи, id?]; номери — у списку команд турніру.
function packMatches<T extends { matches: Match[] }>(t: T, teamIds: readonly string[]) {
  const index = new Map(teamIds.map((id, i) => [id, i]));
  return {
    ...t,
    matches: t.matches.map((m) => {
      const row = [m.round, index.get(m.homeId), index.get(m.awayId), m.homeGoals, m.awayGoals];
      return m.id === scheduleId(m.round, m.homeId, m.awayId) ? row : [...row, m.id];
    }),
  };
}

function unpackMatches(t: unknown, teamIds?: unknown): unknown {
  const ids = teamIds ?? (isObject(t) ? t.teamIds : null);
  if (!isObject(t) || !Array.isArray(t.matches) || !Array.isArray(ids)) return t;
  return {
    ...t,
    matches: t.matches.map((row) => {
      if (!Array.isArray(row)) return row;
      const [round, home, away, homeGoals, awayGoals, id] = row;
      const homeId = ids[home];
      const awayId = ids[away];
      return { id: id ?? scheduleId(round, homeId, awayId), round, homeId, awayId, homeGoals, awayGoals };
    }),
  };
}

/** Застосовує fn до етапів турніру з групами; плей-оф малий і зберігається як є. */
function mapGroupStages(event: unknown, fn: (stage: Obj & { matches: Match[] }) => unknown): unknown {
  if (!isObject(event) || !isObject(event.stages)) return event;
  const stages = Object.entries(event.stages).map(([id, s]) => [id, isObject(s) && s.kind === 'groups' ? fn(s as never) : s]);
  return { ...event, stages: Object.fromEntries(stages) };
}

// Архівні матчі: команди й назви турнірів — у словниках, матч — рядок чисел.
function packGames<T extends { games?: GameRecord[] }>(summary: T) {
  if (!summary.games) return summary;
  const teamIds: string[] = [];
  const stages: string[] = [];
  const numbers = new Map<string, number>();
  const index = (list: string[], prefix: string, value: string) => {
    const key = prefix + value;
    if (!numbers.has(key)) numbers.set(key, list.push(value) - 1);
    return numbers.get(key)!;
  };
  const rows = summary.games.map((g) => [
    COMPETITIONS.indexOf(g.competition),
    g.round,
    index(teamIds, 't:', g.homeId),
    index(teamIds, 't:', g.awayId),
    g.homeGoals,
    g.awayGoals,
    ...(g.stage === undefined ? [-1] : [index(stages, 's:', g.stage)]),
    ...(g.homePens === null ? [] : [g.homePens, g.awayPens]),
  ]);
  return { ...summary, games: { teamIds, stages, rows } };
}

function unpackGames(summary: unknown): unknown {
  if (!isObject(summary) || !isObject(summary.games)) return summary;
  const { teamIds, stages, rows } = summary.games;
  if (!Array.isArray(teamIds) || !Array.isArray(stages) || !Array.isArray(rows)) return summary;
  const games = rows.map((row) => {
    if (!Array.isArray(row)) return row;
    const [competition, round, home, away, homeGoals, awayGoals, stage, homePens = null, awayPens = null] = row;
    const game = { competition: COMPETITIONS[competition], round, homeId: teamIds[home], awayId: teamIds[away], homeGoals, awayGoals, homePens, awayPens };
    return stage === -1 ? game : { ...game, stage: stages[stage] };
  });
  return { ...summary, games };
}

type Obj = Record<string, unknown>;
const isObject = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isGoals = (v: unknown) => v === null || (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 99);
const isRound = (v: unknown) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 2 * MAX_TEAMS;
/** Власні команди сейву, який зараз перевіряється. */
let customIds = new Set<string>();
const isTeam = (v: unknown) => typeof v === 'string' && (teams.has(v) || customIds.has(v));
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
    [v.homeGoals, v.awayGoals, v.homePens, v.awayPens].every(isGoals) &&
    (v.legs === undefined || (v.legs === 2 && isGoals(v.homeGoals2) && isGoals(v.awayGoals2)))
  );
}

// Порядок — частина формату сейву: нові типи лише в кінець.
const COMPETITIONS: GameRecord['competition'][] = ['league', 'cup', 'supercup', 'friendly', 'euro', 'national'];

const isGame = (v: unknown) =>
  isObject(v) &&
  COMPETITIONS.includes(v.competition as GameRecord['competition']) &&
  Number.isInteger(v.round) &&
  isTeam(v.homeId) &&
  isTeam(v.awayId) &&
  v.homeId !== v.awayId &&
  [v.homeGoals, v.awayGoals].every((g) => g !== null && isGoals(g)) &&
  [v.homePens, v.awayPens].every(isGoals);

const isCup = (v: unknown) =>
  isObject(v) &&
  Array.isArray(v.rounds) &&
  v.rounds.length > 0 &&
  v.rounds.every((ties) => Array.isArray(ties) && ties.length > 0 && ties.every(isTie)) &&
  Array.isArray(v.entrants) &&
  v.entrants.length === v.rounds.length &&
  v.entrants.every((list) => Array.isArray(list) && list.every(isTeam)) &&
  Array.isArray(v.names) &&
  v.names.length === v.rounds.length &&
  v.names.every((n) => typeof n === 'string') &&
  typeof v.redraw === 'boolean' &&
  (v.slots === undefined ||
    (Array.isArray(v.slots) && v.slots.every((list) => list === null || (Array.isArray(list) && list.every(Number.isInteger)))));

const isTeamData = (v: unknown) =>
  isObject(v) &&
  typeof v.id === 'string' &&
  typeof v.name === 'string' &&
  typeof v.code === 'string' &&
  Number.isInteger(v.strength) &&
  (v.strength as number) >= 1 &&
  (v.strength as number) <= 100 &&
  Array.isArray(v.colors) &&
  v.colors.length === 2 &&
  v.colors.every((c) => typeof c === 'string');

function isCustom(v: unknown): v is CustomTournament {
  return (
    isObject(v) &&
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    (v.category === 'clubs' || v.category === 'national') &&
    (v.format === 'league' || v.format === 'cup') &&
    (v.legs === 1 || v.legs === 2) &&
    Array.isArray(v.teamIds) &&
    v.teamIds.length >= MIN_TEAMS &&
    v.teamIds.length <= MAX_TEAMS &&
    v.teamIds.every(isTeam) &&
    Number.isInteger(v.zonesTop) &&
    Number.isInteger(v.zonesBottom) &&
    typeof v.includeInStats === 'boolean' &&
    Number.isInteger(v.startYear) &&
    isRound(v.currentRound) &&
    Array.isArray(v.matches) &&
    v.matches.every(isMatch) &&
    (v.format === 'cup' ? isCup(v.cup) : v.cup === null)
  );
}

const isRotation = (v: unknown) => v === null || (isObject(v) && isTeamList(v.relegated) && isTeamList(v.promoted));

/** Усі сітки сезону: кубки країни та Суперкубок чотирьох. */
function cupIds(leagueId: string): string[] {
  const { cups, superCup } = countryOf(leagueId);
  return [...cups.map((c) => c.id), ...(superCup?.format === 'four' ? [superCup.id] : [])];
}

function isSeason(v: unknown, leagueId: string): v is Season {
  return (
    isObject(v) &&
    v.leagueId === leagueId &&
    leagues.has(leagueId) &&
    Number.isInteger(v.startYear) &&
    isRound(v.currentRound) &&
    Array.isArray(v.matches) &&
    v.matches.every(isMatch) &&
    isTeamList(v.teamIds) &&
    isRotation(v.rotation) &&
    isObject(v.cups) &&
    (v.cups.playoff === undefined || isCup(v.cups.playoff)) &&
    cupIds(leagueId).every((id) => isCup((v.cups as Obj)[id])) &&
    (v.superCup === null || isTie(v.superCup)) &&
    (v.superPair === null || isPair(v.superPair)) &&
    (v.superAuto === null || isPair(v.superAuto))
  );
}

const isCareer = (v: unknown) =>
  isObject(v) &&
  isTeam(v.teamId) &&
  [v.year, v.target, v.confidence].every(Number.isInteger) &&
  typeof v.fired === 'boolean' &&
  isTeamList(v.offers) &&
  (v.reputation === undefined || Number.isInteger(v.reputation)) &&
  (v.nationId === undefined || isTeam(v.nationId)) &&
  Array.isArray(v.seasons) &&
  v.seasons.every((s) => isObject(s) && isTeam(s.teamId) && [s.year, s.place, s.size, s.target].every(Number.isInteger));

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
    (v.ratings === undefined || isObject(v.ratings)) &&
    (v.games === undefined || (Array.isArray(v.games) && v.games.every(isGame))) &&
    Array.isArray(v.table) &&
    v.table.every((r) => isObject(r) && isTeam(r.teamId) && ROW_NUMBERS.every((k) => Number.isInteger(r[k])))
  );
}

const isTeamList = (v: unknown) => Array.isArray(v) && v.every(isTeam);
const isPoints = (v: unknown) => isObject(v) && Object.entries(v).every(([id, points]) => isTeam(id) && Number.isFinite(points));

const isStage = (v: unknown) =>
  isObject(v) &&
  (v.kind === 'groups'
    ? Array.isArray(v.groups) && v.groups.every(isTeamList) && Array.isArray(v.matches) && v.matches.every(isMatch) && isRound(v.round)
    : v.kind === 'cup' && isCup(v.cup));

function isEvent(v: unknown, id: string): v is EventState {
  if (!isObject(v) || v.id !== id || !isEventId(id) || !isObject(v.stages) || !isObject(v.rated)) return false;
  const known = new Set(eventDef(id).stages.map((s) => s.id));
  const { entries } = v;
  return (
    Number.isInteger(v.edition) &&
    Object.entries(v.stages).every(([stage, data]) => known.has(stage) && isStage(data)) &&
    (v.field === null || isTeamList(v.field)) &&
    (v.leagues === undefined || (Array.isArray(v.leagues) && v.leagues.length === 4 && v.leagues.every(isTeamList))) &&
    (eventDef(id).kind === 'euro'
      ? isObject(entries) && isTeamList(entries.main) && isTeamList(entries.qualifying) && typeof entries.withQualifying === 'boolean' && (entries.champions === undefined || isTeamList(entries.champions))
      : entries === null) &&
    Object.values(v.rated).every(
      (r) => Array.isArray(r) && r.length === 5 && isTeam(r[0]) && isTeam(r[1]) && Number.isFinite(r[2]) && Number.isFinite(r[3]) && typeof r[4] === 'string',
    )
  );
}

const isEventSummary = (v: unknown): v is EventSummary =>
  isObject(v) &&
  typeof v.eventId === 'string' &&
  isEventId(v.eventId) &&
  Number.isInteger(v.edition) &&
  isTeamOrNull(v.winnerId) &&
  isTeamOrNull(v.runnerUpId) &&
  Array.isArray(v.games) &&
  v.games.every(isGame);

const hasRatings = (state: Obj) => {
  const { fifa, uefa } = state;
  return (
    isObject(fifa) &&
    isPoints(fifa.points) &&
    (fifa.before === null || isPoints(fifa.before)) &&
    typeof fifa.mark === 'string' &&
    isObject(uefa) &&
    isObject(uefa.seasons) &&
    isObject(uefa.countries) &&
    Object.values(uefa.seasons).every(isPoints) &&
    (uefa.before === null || isPoints(uefa.before)) &&
    typeof uefa.mark === 'string'
  );
};

/** Доповнює сейв версії 1 (лише чемпіонат) полями версії 2. */
function migrateV1(state: unknown): unknown {
  if (!isObject(state) || !isObject(state.seasons)) return state;
  const seasons = Object.fromEntries(
    Object.entries(state.seasons).map(([id, s]) => [id, isObject(s) ? { ...s, cup: { rounds: [] }, superCup: null } : s]),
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

/** Версія 3 → 4: кубок стає одним із кубків країни, з'являється конструктор. */
function migrateV3(state: unknown): unknown {
  if (!isObject(state) || !isObject(state.seasons)) return state;
  const seasons = Object.fromEntries(
    Object.entries(state.seasons).map(([id, s]) => {
      if (!isObject(s) || !leagues.has(id)) return [id, s];
      const { cup, ...rest } = s;
      const [def] = countryOf(id).cups;
      const fresh = def.create({ squad: (division) => squadOf({}, division) });
      // Порожній rounds лишає версія 1: там кубка ще не було.
      const rounds = isObject(cup) && Array.isArray(cup.rounds) && cup.rounds.length ? cup.rounds : fresh.rounds;
      return [id, { ...rest, cups: { [def.id]: { ...fresh, rounds } }, superAuto: null }];
    }),
  );
  return { ...state, seasons, activeCustomId: null, customs: [] };
}

/** Версія 4 → 5: турніри конструктора за замовчуванням не входять у статистику. */
function migrateV4(state: unknown): unknown {
  if (!isObject(state) || !Array.isArray(state.customs)) return state;
  const customs = state.customs.map((c) => (isObject(c) ? { ...c, includeInStats: false, startYear: 2026 } : c));
  return { ...state, customs };
}

/** Версія 5 → 6: турнірів збірних, єврокубків і рейтингів ще не було. */
function migrateV5(state: unknown): unknown {
  if (!isObject(state)) return state;
  const { events, eventHistory, fifa, uefa } = initialState();
  return { ...state, events, eventHistory, fifa, uefa };
}

/** Версія 6 → 7: склад ліги зберігається в сезоні; рейтинг ФІФА рахується з нуля з уже зіграних матчів. */
function migrateV6(state: unknown): unknown {
  if (!isObject(state) || !isObject(state.seasons) || !isObject(state.uefa)) return state;
  const seasons = Object.fromEntries(
    Object.entries(state.seasons).map(([id, s]) => [id, isObject(s) && leagues.has(id) ? { ...s, teamIds: leagues.get(id)!.teamIds, rotation: null } : s]),
  );
  const events = isObject(state.events)
    ? Object.fromEntries(Object.entries(state.events).map(([id, e]) => [id, isObject(e) ? { ...e, rated: {} } : e]))
    : state.events;
  return { ...state, seasons, events, moves: {}, fifa: { points: {}, before: null, mark: '' }, uefa: { ...state.uefa, countries: {}, before: null, mark: '' } };
}

/** Чи введено в етапі хоч один рахунок. */
const hasScore = (stage: unknown) => {
  if (!isObject(stage)) return false;
  const games = isObject(stage.cup) ? (stage.cup.rounds as unknown[]).flat() : (stage.matches as unknown[]);
  return Array.isArray(games) && games.some((g) => (Array.isArray(g) ? g[3] !== null : isObject(g) && g.homeGoals !== null));
};

/**
 * Версія 7 → 8: з'явилося обране, а квоти єврокубків змінилися. Нерозпочаті розіграші прибираються,
 * щоб 2026/27 отримав реальний жереб; розпочаті лишаються як є.
 */
function migrateV7(state: unknown): unknown {
  if (!isObject(state) || !isObject(state.events)) return state;
  const events = Object.entries(state.events).flatMap(([id, e]) => {
    if (!isEventId(id) || eventDef(id).kind !== 'euro' || !isObject(e) || !isObject(e.stages)) return [[id, e]];
    if (Object.values(e.stages).some(hasScore)) return [[id, e]];
    return e.edition === 2026 ? [] : [[id, { ...e, stages: {}, entries: { main: [], qualifying: [], withQualifying: true } }]];
  });
  return { ...state, events: Object.fromEntries(events), favorites: [] };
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
  if (![1, 2, 3, 4, 5, 6, 7, 8, VERSION].includes(data.version as number)) throw new Error('Непідтримувана версія сейву.');
  const version = data.version as number;
  let state = data.state;
  if (version === 1) state = migrateV1(state);
  if (version <= 2) state = migrateV2(state);
  if (version <= 3) state = migrateV3(state);
  if (version <= 4) state = migrateV4(state);
  if (version <= 5) state = migrateV5(state);
  if (version <= 6) state = migrateV6(state);
  if (version <= 7) state = migrateV7(state);
  // Версія 8 → 9: сила клубів ще не змінювалась між сезонами.
  if (version <= 8 && isObject(state)) state = { ...state, drift: {}, calendar: { year: 2026, week: 0 }, career: null };
  if (isObject(state) && isObject(state.seasons)) {
    state = { ...state, seasons: Object.fromEntries(Object.entries(state.seasons).map(([id, s]) => [id, unpackMatches(s)])) };
  }
  if (isObject(state) && Array.isArray(state.customs)) state = { ...state, customs: state.customs.map((t) => unpackMatches(t)) };
  if (isObject(state) && Array.isArray(state.history)) state = { ...state, history: state.history.map(unpackGames) };
  if (isObject(state) && Array.isArray(state.eventHistory)) state = { ...state, eventHistory: state.eventHistory.map(unpackGames) };
  if (isObject(state) && isObject(state.events)) {
    const events = Object.entries(state.events).map(([id, e]) => [
      id,
      mapGroupStages(e, (s) => unpackMatches(s, Array.isArray(s.groups) ? s.groups.flat() : null)),
    ]);
    state = { ...state, events: Object.fromEntries(events) };
  }

  const customs = isObject(state) && Array.isArray(state.customs) ? state.customs : [];
  const own = customs.flatMap((c) => (isObject(c) && Array.isArray(c.teams) ? c.teams : []));
  if (!own.every(isTeamData)) throw new Error('Сейв пошкоджений: некоректні власні команди.');
  customIds = new Set(own.map((t) => (t as { id: string }).id));
  if (
    !isObject(state) ||
    typeof state.activeLeagueId !== 'string' ||
    !isObject(state.seasons) ||
    !Object.hasOwn(state.seasons, state.activeLeagueId) ||
    !Object.entries(state.seasons).every(([id, s]) => isSeason(s, id)) ||
    !Array.isArray(state.customs) ||
    !state.customs.every(isCustom) ||
    !(state.activeCustomId === null || state.customs.some((c) => c.id === state.activeCustomId)) ||
    !Array.isArray(state.history) ||
    !state.history.every(isSummary) ||
    !isObject(state.events) ||
    !Object.entries(state.events).every(([id, e]) => isEvent(e, id)) ||
    !Array.isArray(state.eventHistory) ||
    !state.eventHistory.every(isEventSummary) ||
    !hasRatings(state) ||
    !(
      state.awards === undefined ||
      (isObject(state.awards) && [state.awards.clubs, state.awards.nations].every((list) => isObject(list) && Object.values(list).every((id) => typeof id === 'string' && isTeam(id))))
    ) ||
    !(state.superCups === undefined || (isObject(state.superCups) && Object.values(state.superCups).every(isTie))) ||
    !isObject(state.strengths) ||
    !isObject(state.calendar) ||
    !Number.isInteger(state.calendar.year) ||
    !Number.isInteger(state.calendar.week) ||
    !(state.career === null || isCareer(state.career)) ||
    !isObject(state.drift) ||
    !Object.entries(state.drift).every(([id, v]) => teams.has(id) && Number.isInteger(v)) ||
    !Array.isArray(state.favorites) ||
    !state.favorites.every((id) => typeof id === 'string') ||
    !isObject(state.moves) ||
    !Object.entries(state.moves).every(([id, division]) => teams.has(id) && typeof division === 'string') ||
    !Object.entries(state.strengths).every(
      ([id, v]) => isTeam(id) && Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 100,
    )
  ) {
    throw new Error('Сейв пошкоджений або містить невідомі команди.');
  }
  // Рейтинг ФІФА старих сейвів перераховується з нуля за матчами поточних турнірів.
  return version <= 6 ? rerate(state as unknown as GameState) : (state as unknown as GameState);
}

function rerate(state: GameState): GameState {
  let points: Record<string, number> = {};
  const events = Object.fromEntries(
    Object.entries(state.events).map(([id, event]) => {
      if (eventDef(id).kind !== 'national') return [id, event];
      const synced = syncFifa(event, points);
      points = synced.points;
      return [id, synced.event];
    }),
  );
  return { ...state, events, fifa: { points, before: null, mark: '' } };
}

/** Позначка в localStorage: сейв уже живе в IndexedDB. */
const MOVED_KEY = `${APP}:in-indexeddb`;

export interface Stores {
  main: Store;
  /** Сюди писали попередні версії застосунку; лишається, якщо IndexedDB недоступна. */
  legacy: Store;
}

const browserStores: Stores = { main: idbStore, legacy: localStore };

export interface Loaded {
  state: GameState;
  /** false — IndexedDB недоступна, прогрес пишеться в localStorage. */
  indexed: boolean;
}

/** Помилки localStorage (вимкнений, переповнений) не повинні зупиняти гру. */
const quietly = <T>(promise: Promise<T>) => promise.catch(() => null);

/**
 * Читає сейв з IndexedDB, а якщо там ще порожньо — зі старого місця в localStorage.
 * Кидає Error, коли сейв уже переїхав, але базу не вдається відкрити: інакше стара копія
 * видавалася б за поточний прогрес.
 */
export async function loadState(stores: Stores = browserStores): Promise<Loaded> {
  let indexed = true;
  let text: string | null = null;
  try {
    activeSlot = (await readSlots(stores.main)).active;
    activeKey = slotKey(activeSlot);
    text = (await stores.main.get(activeKey)) || null;
  } catch (error) {
    if (await quietly(stores.legacy.get(MOVED_KEY))) throw error;
    console.error('IndexedDB недоступна', error);
    indexed = false;
    activeSlot = 'main';
    activeKey = STORAGE_KEY;
  }
  // Старе місце в localStorage стосується лише першої гри.
  if (activeSlot === 'main') text ??= await quietly(stores.legacy.get(STORAGE_KEY));
  if (!text) return { state: initialState(), indexed };

  const target = indexed ? stores.main : stores.legacy;
  try {
    const state = deserialize(text);
    registerCustomTeams(customTeamsOf(state));
    const { version } = JSON.parse(text);
    if (version !== VERSION) await quietly(target.set(`${activeKey}:v${version}-backup`, text));
    return { state, indexed };
  } catch (error) {
    console.error('Не вдалося прочитати сейв', error);
    // Копія зіпсованого сейву, щоб автозбереження його не затерло.
    await quietly(target.set(`${activeKey}:broken`, text));
    return { state: initialState(), indexed };
  }
}

export async function storeState(state: GameState, indexed: boolean, stores: Stores = browserStores): Promise<boolean> {
  try {
    // Без відступів: архів із матчами росте.
    await (indexed ? stores.main : stores.legacy).set(activeKey, serialize(state, 0));
  } catch (error) {
    console.error('Не вдалося зберегти', error);
    return false;
  }
  if (indexed && activeKey === STORAGE_KEY) await quietly(stores.legacy.set(MOVED_KEY, '1'));
  return true;
}

/** Розмір сейву в байтах. */
export const saveSize = (state: GameState) => new Blob([serialize(state, 0)]).size;

export function downloadSave(state: GameState): void {
  const url = URL.createObjectURL(new Blob([serialize(state)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `football-save-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
