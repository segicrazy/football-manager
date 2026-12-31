// Шанси на титул, єврокубки та виліт: багаторазово догравши решту матчів, і те, що вже вирішено математично.
import type { Rng } from './random';
import { generateScore } from './simulate';
import type { StandingRow } from './standings';
import type { Match, Zone } from './types';

export interface LeagueState {
  /** Поточна таблиця. */
  rows: readonly StandingRow[];
  matches: readonly Match[];
  /** Скільки турів має бути всього: другий етап може бути ще не розписаний. */
  rounds: number;
  zones: readonly Zone[];
}

export interface Chance {
  teamId: string;
  title: number;
  europe: number;
  relegation: number;
}

export type Mark = 'champion' | 'relegated';

const EUROPE = new Set(['champions', 'qualification', 'europe', 'conference', 'knockout']);
const left = (m: Match) => m.homeGoals === null || m.awayGoals === null;
const scheduled = ({ matches, rounds }: LeagueState) => matches.length > 0 && Math.max(...matches.map((m) => m.round)) >= rounds;

/** Скільки місць унизу таблиці означають прямий виліт. */
const dropPlaces = (zones: readonly Zone[]) => zones.filter((z) => z.id === 'relegation').reduce((sum, z) => sum + z.to - z.from + 1, 0);

/**
 * Достроковий чемпіон і достроково вибулі — лише те, що вже не змінити жодним результатом
 * (без припущень про додаткові показники).
 */
export function marks(league: LeagueState): Map<string, Mark> {
  const found = new Map<string, Mark>();
  const open = league.matches.filter(left);
  if (!scheduled(league) || !league.rows.some((r) => r.played)) return found;
  const reach = new Map(league.rows.map((r) => [r.teamId, r.points]));
  for (const m of open) for (const id of [m.homeId, m.awayId]) reach.set(id, (reach.get(id) ?? 0) + 3);
  const [first, ...rest] = league.rows;
  // Після поділу на групи лідера верхньої не наздожене ніхто з нижньої.
  const contenders = rest.filter((r) => (r.group ?? 0) === (first.group ?? 0));
  if (!open.length || contenders.every((r) => reach.get(r.teamId)! < first.points)) found.set(first.teamId, 'champion');
  const drop = dropPlaces(league.zones);
  if (!drop) return found;
  const safe = league.rows.length - drop;
  league.rows.forEach((row, i) => {
    const doomed = open.length ? league.rows.filter((other) => other.points > reach.get(row.teamId)!).length >= safe : i >= safe;
    if (doomed) found.set(row.teamId, 'relegated');
  });
  return found;
}

/** Мала швидка випадковість із зерном: цифри не «стрибають», доки не змінились результати. */
function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function chances(league: LeagueState, strength: (id: string) => number, runs = 2000): Chance[] {
  const { rows, zones } = league;
  const n = rows.length;
  const index = new Map(rows.map((r, i) => [r.teamId, i]));
  const open = league.matches.filter((m) => left(m) && index.has(m.homeId) && index.has(m.awayId));
  const games = open.map((m) => [index.get(m.homeId)!, index.get(m.awayId)!, strength(m.homeId), strength(m.awayId)] as const);
  const europe = new Set(zones.filter((z) => EUROPE.has(z.id)).flatMap((z) => Array.from({ length: z.to - z.from + 1 }, (_, i) => z.from + i)));
  const drop = dropPlaces(zones);
  const tally = rows.map(() => [0, 0, 0]);
  const rng = seeded(rows.reduce((sum, r) => sum * 31 + r.points * 7 + r.goalsFor, open.length));
  const total = open.length ? runs : 1;
  const points = new Array<number>(n);
  const diff = new Array<number>(n);
  const scored = new Array<number>(n);
  for (let run = 0; run < total; run++) {
    rows.forEach((r, i) => {
      points[i] = r.points;
      diff[i] = r.goalDiff;
      scored[i] = r.goalsFor;
    });
    for (const [home, away, a, b] of games) {
      const [h, g] = generateScore(a, b, rng);
      diff[home] += h - g;
      diff[away] += g - h;
      scored[home] += h;
      scored[away] += g;
      if (h > g) points[home] += 3;
      else if (h < g) points[away] += 3;
      else {
        points[home]++;
        points[away]++;
      }
    }
    const luck = rows.map(() => rng());
    const order = rows.map((_, i) => i);
    // Зіграна ліга вже впорядкована за своїми правилами.
    if (games.length)
      order.sort((a, b) => (rows[a].group ?? 0) - (rows[b].group ?? 0) || points[b] - points[a] || diff[b] - diff[a] || scored[b] - scored[a] || luck[a] - luck[b]);
    order.forEach((team, i) => {
      if (i === 0) tally[team][0]++;
      if (europe.has(i + 1)) tally[team][1]++;
      if (i >= n - drop) tally[team][2]++;
    });
  }
  return rows.map((r, i) => ({ teamId: r.teamId, title: (tally[i][0] / total) * 100, europe: (tally[i][1] / total) * 100, relegation: (tally[i][2] / total) * 100 }));
}

/** «<1%» і «>99%» чесніші за 0 та 100, доки нічого не вирішено. */
export const percent = (value: number) => (value === 0 || value === 100 ? `${value}%` : value < 1 ? '<1%' : value > 99 ? '>99%' : `${Math.round(value)}%`);
