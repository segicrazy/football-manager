import { newId, shuffle, type Rng } from './random';
import type { Match } from './types';

const match = (round: number, homeId: string, awayId: string): Match => ({
  id: newId(),
  round,
  homeId,
  awayId,
  homeGoals: null,
  awayGoals: null,
});

/** Ідентифікатор матчу з календаря: виводиться з туру й пари, тож у сейві його не зберігають. */
export const scheduleId = (round: number, homeId: string, awayId: string) => `${round}:${homeId}>${awayId}`;

/** Кількість турів: коло — це n−1 тур (для непарної кількості n). */
export const roundCount = (teams: number, legs: number) => legs * (teams % 2 ? teams : teams - 1);

/** Календар "кожен з кожним" (круговий метод) в одне чи два кола. */
export function generateSchedule(teamIds: readonly string[], rng: Rng = Math.random, legs = 2): Match[] {
  const ids: (string | null)[] = shuffle(teamIds, rng);
  if (ids.length % 2) ids.push(null); // непарна кількість: хтось пропускає тур
  const n = ids.length;
  const firstLeg: Match[] = [];

  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < n / 2; i++) {
      const a = ids[i];
      const b = ids[n - 1 - i];
      if (a === null || b === null) continue;
      // Чергування господарів дає кожному майже порівну домашніх і виїзних.
      const swap = i === 0 ? r % 2 === 1 : i % 2 === 1;
      firstLeg.push(match(r + 1, swap ? b : a, swap ? a : b));
    }
    ids.splice(1, 0, ids.pop()!);
  }

  // Парні кола — дзеркальні: господарі міняються місцями.
  const all = Array.from({ length: legs }, (_, leg) =>
    firstLeg.map((m) => (leg % 2 ? match(m.round + leg * (n - 1), m.awayId, m.homeId) : match(m.round + leg * (n - 1), m.homeId, m.awayId))),
  ).flat();
  return all.map((m) => ({ ...m, id: scheduleId(m.round, m.homeId, m.awayId) }));
}

/**
 * Жеребкування одного туру: розбиває вільні команди на пари, не повторюючи
 * матчі (господар–гість), які вже є в календарі. Наявні пари туру не чіпає.
 */
export function drawRound(
  teamIds: readonly string[],
  matches: readonly Match[],
  round: number,
  rng: Rng = Math.random,
  legs = 2,
): Match[] {
  const busy = new Set(matches.filter((m) => m.round === round).flatMap((m) => [m.homeId, m.awayId]));
  const free = shuffle(
    teamIds.filter((id) => !busy.has(id)),
    rng,
  );
  const count = new Map<string, number>();
  for (const m of matches) count.set(`${m.homeId}>${m.awayId}`, (count.get(`${m.homeId}>${m.awayId}`) ?? 0) + 1);
  const meetings = (a: string, b: string) => (count.get(`${a}>${b}`) ?? 0) + (count.get(`${b}>${a}`) ?? 0);
  const homeCount = (id: string) => matches.filter((m) => m.homeId === id).length;

  let steps = 0;
  const pair = (rest: string[]): [string, string][] | null => {
    if (rest.length < 2) return [];
    if (++steps > 20000) return null;
    const [a, ...others] = rest;
    const candidates = others.filter((b) => meetings(a, b) < legs).sort((x, y) => meetings(a, x) - meetings(a, y));
    for (const b of candidates) {
      const tail = pair(others.filter((id) => id !== b));
      if (tail) return [[a, b], ...tail];
    }
    return null;
  };

  // При непарній кількості вільних команд хтось один відпочиває.
  let pairs: [string, string][] | null = null;
  if (free.length % 2) {
    for (let i = 0; i < free.length && !pairs; i++) pairs = pair(free.filter((_, j) => j !== i));
  } else {
    pairs = pair(free);
  }

  return (pairs ?? []).map(([a, b]) => {
    const aTaken = count.get(`${a}>${b}`) ?? 0;
    const bTaken = count.get(`${b}>${a}`) ?? 0;
    const bHosts = aTaken > bTaken || (aTaken === bTaken && homeCount(b) < homeCount(a));
    return bHosts ? match(round, b, a) : match(round, a, b);
  });
}
