// Усі здобуті трофеї за сезонами та все, що з них виводиться: дублі, династії, зала слави, нагороди року.
import { getTeam } from '../data';
import { COUNTRIES } from '../data/countries';
import { eventDef } from '../data/events';
import { cupWinner } from './cup';
import { eventGames, eventRunnerUp, eventWinner } from './event';
import { isLeagueComplete, seasonLeague, seasonTable, summarizeSeason } from './season';
import type { StandingRow } from './standings';
import type { GameRecord, GameState } from './types';
import { uefaSuperTie, uefaSuperWinner, uefaSuperYears } from './uefaSuper';

export type HonourKind = 'league' | 'cup' | 'supercup' | 'ucl' | 'uel' | 'uecl' | 'usc' | 'world-cup' | 'continental' | 'nations';

export interface Honour {
  year: number;
  teamId: string;
  kind: HonourKind;
  name: string;
  leagueId?: string;
  /** Головний кубок країни — разом із чемпіонством дає дубль. */
  main?: boolean;
}

const EURO_IDS = ['ucl', 'uel', 'uecl'] as const;
const isEuroKind = (kind: string): boolean => (EURO_IDS as readonly string[]).includes(kind);
const eventKind = (id: string): HonourKind => (isEuroKind(id) || id === 'world-cup' || id === 'nations' ? (id as HonourKind) : 'continental');

interface LeagueYear {
  leagueId: string;
  year: number;
  championId: string | null;
  table: StandingRow[];
}

/** Дограні чемпіонати: архів і поточні сезони. */
export function leagueYears(state: GameState): LeagueYear[] {
  const past = state.history.filter((s) => s.leagueComplete).map((s) => ({ leagueId: s.leagueId, year: s.startYear, championId: s.championId, table: s.table }));
  const current = Object.values(state.seasons).flatMap((season) => {
    const league = seasonLeague(season);
    if (!isLeagueComplete(league, season)) return [];
    const table = seasonTable(league, season);
    return [{ leagueId: season.leagueId, year: season.startYear, championId: table[0]?.teamId ?? null, table }];
  });
  return [...past, ...current].sort((a, b) => a.year - b.year);
}

export function honours(state: GameState): Honour[] {
  const list: Honour[] = [];
  const add = (teamId: string | null | undefined, year: number, kind: HonourKind, name: string, extra: Partial<Honour> = {}) => {
    if (teamId) list.push({ teamId, year, kind, name, ...extra });
  };
  for (const s of leagueYears(state)) add(s.championId, s.year, 'league', 'Чемпіонство', { leagueId: s.leagueId });
  // Кубки й Суперкубки зараховуються, щойно зіграний фінал, навіть коли ліга ще триває.
  for (const country of COUNTRIES) {
    const cup = (teamId: string | null | undefined, year: number, index: number) => add(teamId, year, 'cup', 'Кубок', { leagueId: country.leagueId, main: index === 0 });
    const supercup = (teamId: string | null | undefined, year: number) => add(teamId, year, 'supercup', 'Суперкубок', { leagueId: country.leagueId });
    for (const s of state.history.filter((s) => s.leagueId === country.leagueId)) {
      country.cups.forEach((def, i) => cup(i === 0 ? s.cupWinnerId : s.otherCups?.[def.id], s.startYear, i));
      supercup(s.superCup?.winnerId, s.startYear);
    }
    const season = state.seasons[country.leagueId];
    if (season) {
      country.cups.forEach((def, i) => cup(cupWinner(season.cups[def.id]), season.startYear, i));
      supercup(summarizeSeason(seasonLeague(season), season)?.superCup?.winnerId, season.startYear);
    }
  }
  for (const s of state.eventHistory) add(s.winnerId, s.edition, eventKind(s.eventId), eventDef(s.eventId).name);
  for (const e of Object.values(state.events)) add(eventWinner(eventDef(e.id), e), e.edition, eventKind(e.id), eventDef(e.id).name);
  for (const year of uefaSuperYears(state)) add(uefaSuperWinner(uefaSuperTie(state, year)), year, 'usc', 'Суперкубок УЄФА');
  return list;
}

export interface Double {
  teamId: string;
  year: number;
  /** Требл — дубль плюс єврокубок того ж сезону. */
  treble: boolean;
}

export function doubles(list: readonly Honour[]): Double[] {
  return list
    .filter((h) => h.kind === 'league')
    .flatMap((h) => {
      const same = list.filter((x) => x.teamId === h.teamId && x.year === h.year);
      return same.some((x) => x.kind === 'cup' && x.main) ? [{ teamId: h.teamId, year: h.year, treble: same.some((x) => isEuroKind(x.kind)) }] : [];
    })
    .sort((a, b) => b.year - a.year || Number(b.treble) - Number(a.treble));
}

export interface Run {
  teamId: string;
  /** Ліга або 'ucl'. */
  competition: string;
  from: number;
  to: number;
  titles: number;
}

/** Переможці кожної ліги та Ліги чемпіонів за роками. */
function champions(list: readonly Honour[]): Map<string, Map<number, string>> {
  const byCompetition = new Map<string, Map<number, string>>();
  for (const h of list) {
    const key = h.kind === 'league' ? h.leagueId! : h.kind === 'ucl' ? 'ucl' : null;
    if (!key) continue;
    const years = byCompetition.get(key) ?? new Map<number, string>();
    years.set(h.year, h.teamId);
    byCompetition.set(key, years);
  }
  return byCompetition;
}

/** Серії титулів поспіль (від двох), найдовші згори. */
export function streaks(list: readonly Honour[]): Run[] {
  const found: Run[] = [];
  for (const [competition, years] of champions(list)) {
    let run: Run | null = null;
    for (const year of [...years.keys()].sort((a, b) => a - b)) {
      const teamId = years.get(year)!;
      if (run && run.teamId === teamId && run.to === year - 1) {
        run.to = year;
        run.titles++;
      } else found.push((run = { teamId, competition, from: year, to: year, titles: 1 }));
    }
  }
  return found.filter((r) => r.titles > 1).sort((a, b) => b.titles - a.titles || b.to - a.to);
}

/** Династія: три титули поспіль або чотири за п'ять сезонів. */
export function dynasties(list: readonly Honour[]): Run[] {
  const found: Run[] = [];
  for (const [competition, years] of champions(list)) {
    for (const teamId of new Set(years.values())) {
      const own = [...years].filter(([, id]) => id === teamId).map(([y]) => y).sort((a, b) => a - b);
      const marked = new Set<number>();
      own.forEach((year, i) => {
        const inRow = own[i + 2] === year + 2;
        const inFive = own[i + 3] !== undefined && own[i + 3] - year <= 4;
        if (inRow) [0, 1, 2].forEach((k) => marked.add(own[i + k]));
        if (inFive) [0, 1, 2, 3].forEach((k) => marked.add(own[i + k]));
      });
      // Сусідні вікна зливаються в одну династію.
      let run: Run | null = null;
      for (const year of [...marked].sort((a, b) => a - b)) {
        if (run && year - run.to <= 2) {
          run.to = year;
          run.titles++;
        } else found.push((run = { teamId, competition, from: year, to: year, titles: 1 }));
      }
    }
  }
  return found.sort((a, b) => b.titles - a.titles || b.to - a.to);
}

export interface Wait {
  teamId: string;
  competition: string;
  /** Скільки сезонів між титулами (або від останнього титулу). */
  seasons: number;
  year: number;
}

/** Найдовше очікування: перерване новим титулом і те, що триває. */
export function waits(list: readonly Honour[]): { broken: Wait[]; running: Wait[] } {
  const broken: Wait[] = [];
  const running: Wait[] = [];
  for (const [competition, years] of champions(list)) {
    const sorted = [...years.keys()].sort((a, b) => a - b);
    const last = new Map<string, number>();
    for (const year of sorted) {
      const teamId = years.get(year)!;
      const before = last.get(teamId);
      if (before !== undefined && year - before > 1) broken.push({ teamId, competition, seasons: year - before - 1, year });
      last.set(teamId, year);
    }
    for (const [teamId, year] of last) {
      const seasons = sorted.at(-1)! - year;
      if (seasons > 0) running.push({ teamId, competition, seasons, year });
    }
  }
  const order = (a: Wait, b: Wait) => b.seasons - a.seasons || b.year - a.year;
  return { broken: broken.sort(order), running: running.sort(order) };
}

/** Клуби й збірні за кількістю трофеїв. */
export function mostTitled(list: readonly Honour[]): { teamId: string; total: number; leagues: number; euro: number }[] {
  const rows = new Map<string, { teamId: string; total: number; leagues: number; euro: number }>();
  for (const h of list) {
    const row = rows.get(h.teamId) ?? { teamId: h.teamId, total: 0, leagues: 0, euro: 0 };
    row.total++;
    if (h.kind === 'league') row.leagues++;
    if (isEuroKind(h.kind)) row.euro++;
    rows.set(h.teamId, row);
  }
  return [...rows.values()].sort((a, b) => b.total - a.total || b.euro - a.euro || b.leagues - a.leagues);
}

/** Чемпіони без жодної поразки. */
export const invincibles = (state: GameState) =>
  leagueYears(state)
    .filter((s) => s.table[0]?.played >= 10 && s.table[0].lost === 0)
    .map((s) => ({ teamId: s.table[0].teamId, leagueId: s.leagueId, year: s.year, points: s.table[0].points }));

// ── Нагороди року ───────────────────────────────────────────────────────────

const CLUB_VALUE: Partial<Record<HonourKind, number>> = { ucl: 12, uel: 7, uecl: 5, usc: 1.5, cup: 2, supercup: 0.5 };
const NATION_VALUE: Partial<Record<HonourKind, number>> = { 'world-cup': 14, continental: 8, nations: 5 };

const isNation = (teamId: string) => getTeam(teamId).confederation !== undefined;

/** П'ятірка за очками: трофеї плюс форма (очки за гру). */
function topFive(score: Map<string, number>): string[] {
  return [...score]
    .sort((a, b) => b[1] - a[1] || getTeam(b[0]).strength - getTeam(a[0]).strength)
    .slice(0, 5)
    .map(([id]) => id);
}

export function clubCandidates(state: GameState, year: number): string[] {
  const list = honours(state).filter((h) => h.year === year && !isNation(h.teamId));
  if (!list.length) return [];
  const score = new Map<string, number>();
  const plus = (id: string, v: number) => score.set(id, (score.get(id) ?? 0) + v);
  // Чемпіонство сильнішої ліги важить більше — за силою чемпіона.
  for (const h of list) plus(h.teamId, h.kind === 'league' ? getTeam(h.teamId).strength / 12 : (CLUB_VALUE[h.kind] ?? 0));
  for (const d of doubles(list)) plus(d.teamId, d.treble ? 6 : 2);
  for (const s of leagueYears(state).filter((s) => s.year === year)) {
    for (const row of s.table) if (score.has(row.teamId) && row.played) plus(row.teamId, (row.points / row.played) * 2);
  }
  return topFive(score);
}

export function nationCandidates(state: GameState, year: number): string[] {
  const events = [
    ...state.eventHistory.filter((s) => s.edition === year && eventDef(s.eventId).kind === 'national').map((s) => ({ id: s.eventId, winner: s.winnerId, second: s.runnerUpId, games: s.games as GameRecord[] })),
    ...Object.values(state.events)
      .filter((e) => e.edition === year && eventDef(e.id).kind === 'national')
      .map((e) => ({ id: e.id, winner: eventWinner(eventDef(e.id), e), second: eventRunnerUp(eventDef(e.id), e), games: eventGames(eventDef(e.id), e) })),
  ].filter((e) => e.winner);
  const score = new Map<string, number>();
  const plus = (id: string, v: number) => score.set(id, (score.get(id) ?? 0) + v);
  const form = new Map<string, [number, number]>();
  for (const e of events) {
    const value = NATION_VALUE[eventKind(e.id)] ?? 0;
    plus(e.winner!, value);
    if (e.second) plus(e.second, value / 2);
    for (const g of e.games) {
      for (const [id, own, rival] of [[g.homeId, g.homeGoals, g.awayGoals], [g.awayId, g.awayGoals, g.homeGoals]] as const) {
        const [points, played] = form.get(id) ?? [0, 0];
        form.set(id, [points + (own > rival ? 3 : own === rival ? 1 : 0), played + 1]);
      }
    }
  }
  // П'ятірку доповнюють команди з найкращою формою; один переможний матч ще нічого не доводить.
  for (const [id, [points, played]] of form) if (score.has(id) || played >= 4) plus(id, (points / played) * 2);
  return topFive(score);
}

export type AwardKind = 'clubs' | 'nations';

export const candidates = (state: GameState, kind: AwardKind, year: number) => (kind === 'clubs' ? clubCandidates(state, year) : nationCandidates(state, year));

/** Роки, за які вже є з кого обирати, від новішого. */
export function awardYears(list: readonly Honour[], kind: AwardKind): number[] {
  const wanted = kind === 'clubs' ? (h: Honour) => !isNation(h.teamId) : (h: Honour) => isNation(h.teamId);
  return [...new Set(list.filter(wanted).map((h) => h.year))].sort((a, b) => b - a);
}
