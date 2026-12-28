// Поступова зміна сили клубів між сезонами та невеликий вплив поточної форми.
import { teams } from '../data';
import type { StandingRow } from './standings';
import { teamForms } from './standings';
import type { Rng } from './random';
import type { Match } from './types';

/** Наскільки сила може відійти від стартової. */
const LIMIT = 10;

/** Очікуване місце — за поточною силою; хто зіграв краще, трохи міцнішає. За сезон зміна не більша за 2. */
export function developSquad(
  table: readonly StandingRow[],
  drift: Readonly<Record<string, number>>,
  rng: Rng = Math.random,
): Record<string, number> {
  const strength = (id: string) => (teams.get(id)?.strength ?? 50) + (drift[id] ?? 0);
  const expected = new Map([...table].sort((a, b) => strength(b.teamId) - strength(a.teamId)).map((r, i) => [r.teamId, i]));
  const step = Math.max(3, table.length / 4);
  const next = { ...drift };
  table.forEach((row, place) => {
    const id = row.teamId;
    const old = next[id] ?? 0;
    let delta = Math.max(-2, Math.min(2, Math.round((expected.get(id)! - place) / step)));
    if (place === 0 && delta < 1) delta = rng() < 0.5 ? 1 : delta;
    // Без великих успіхів чи провалів клуб повільно повертається до свого рівня.
    if (delta === 0 && old !== 0 && rng() < 0.3) delta = -Math.sign(old);
    if (delta === 0 && rng() < 0.15) delta = rng() < 0.5 ? -1 : 1;
    const value = Math.max(-LIMIT, Math.min(LIMIT, old + delta));
    if (value) next[id] = value;
    else delete next[id];
  });
  return next;
}

/** Бонус форми в очках сили: пʼять перемог поспіль дають +1.5, пʼять поразок — −1.5. */
export function formEdges(matches: readonly Match[]): Map<string, number> {
  const value = { W: 0.3, D: 0, L: -0.3 };
  return new Map([...teamForms(matches)].map(([id, form]) => [id, form.reduce((sum, r) => sum + value[r], 0)]));
}
