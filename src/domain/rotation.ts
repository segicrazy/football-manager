// Перехід клубів між дивізіонами: прямий виліт і підвищення, стики.
import { clubs, getLeague, teams } from '../data';
import { countryOf } from '../data/countries';
import { createCup, emptyTie, winnerOf } from './cup';
import type { Rng } from './random';
import type { StandingRow } from './standings';
import type { Cup, Rotation, Season, ZoneId } from './types';

export const PLAYOFF_NAME = 'Перехідні матчі';

/** Клуби, що зараз грають у дивізіоні. moves — ті, хто його вже міняв. */
export const squadOf = (moves: Record<string, string>, division: string): string[] =>
  clubs.filter((c) => (moves[c.id] ?? c.division) === division).map((c) => c.id);

/** Склад вищої ліги на старті сезону; поки ніхто не переходив — у порядку з бази. */
export function topSquad(leagueId: string, moves: Record<string, string>): string[] {
  const league = getLeague(leagueId);
  const current = squadOf(moves, countryOf(leagueId).top);
  const known = league.teamIds.filter((id) => current.includes(id));
  return [...known, ...current.filter((id) => !known.includes(id))];
}

const placesOf = (leagueId: string, table: readonly StandingRow[], zone: ZoneId) =>
  getLeague(leagueId)
    .zones.filter((z) => z.id === zone)
    .flatMap((z) => table.slice(z.from - 1, z.to).map((r) => r.teamId));

/** Випадковий вибір із вагою: сильніший клуб другого дивізіону має більше шансів. */
function weightedPick(ids: readonly string[], count: number, rng: Rng): string[] {
  const pool = [...ids];
  const floor = Math.min(...pool.map((id) => teams.get(id)!.strength));
  const picked: string[] = [];
  while (picked.length < count && pool.length) {
    const weights = pool.map((id) => (teams.get(id)!.strength - floor + 3) ** 2);
    let at = rng() * weights.reduce((a, b) => a + b, 0);
    let i = weights.findIndex((w) => (at -= w) < 0);
    if (i < 0) i = pool.length - 1;
    picked.push(...pool.splice(i, 1));
  }
  return picked;
}

/** Визначає, хто вилітає й підіймається напряму, та складає стики. */
export function drawRotation(season: Season, table: readonly StandingRow[], moves: Record<string, string>, rng: Rng = Math.random): { rotation: Rotation; playoff: Cup | null } {
  const { second } = countryOf(season.leagueId);
  const candidates = squadOf(moves, second).filter((id) => !teams.get(id)!.reserve);
  // Претендентів може бути менше, ніж місць: тоді вибувають лише найгірші, а стиків стільки, на скільки вистачає.
  const down = placesOf(season.leagueId, table, 'relegation');
  const relegated = down.slice(Math.max(0, down.length - candidates.length));
  const defenders = placesOf(season.leagueId, table, 'playoff').slice(0, candidates.length - relegated.length);
  const picked = weightedPick(candidates, relegated.length + defenders.length, rng);
  const promoted = picked.slice(0, relegated.length);
  // Вищий у таблиці захисник місця дістає слабшого претендента.
  const challengers = picked.slice(relegated.length).sort((a, b) => teams.get(a)!.strength - teams.get(b)!.strength);
  if (!defenders.length) return { rotation: { relegated, promoted }, playoff: null };

  const playoff = createCup([{ name: PLAYOFF_NAME, size: defenders.length, legs: 2, entrants: [...challengers, ...defenders] }]);
  // Претендент приймає перший матч.
  playoff.rounds[0] = defenders.map((id, i) => emptyTie(challengers[i], id, 2));
  return { rotation: { relegated, promoted }, playoff };
}

/** Остаточні переходи з урахуванням стиків; null — стики ще не дограні. */
export function finishRotation(season: Season, moves: Record<string, string>): { rotation: Rotation; moves: Record<string, string> } | null {
  if (!season.rotation) return null;
  const relegated = [...season.rotation.relegated];
  const promoted = [...season.rotation.promoted];
  for (const tie of season.cups.playoff?.rounds[0] ?? []) {
    const winner = winnerOf(tie);
    if (!winner) return null;
    if (winner === tie.homeId) {
      promoted.push(tie.homeId);
      relegated.push(tie.awayId!);
    }
  }
  const { top, second } = countryOf(season.leagueId);
  const next = { ...moves };
  const move = (id: string, division: string) => {
    if (teams.get(id)!.division === division) delete next[id];
    else next[id] = division;
  };
  relegated.forEach((id) => move(id, second));
  promoted.forEach((id) => move(id, top));
  return { rotation: { relegated, promoted }, moves: next };
}
