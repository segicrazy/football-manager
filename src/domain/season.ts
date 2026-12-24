// Підсумки сезону: чемпіон, Суперкубок, зіграні матчі, запис в архів.
import { cupWinner, emptyTie, winnerOf } from './cup';
import { computeStandings, type StandingRow } from './standings';
import type { GameRecord, League, Season, SeasonSummary, Tie } from './types';

/** Чи зіграно кожну пару "господар–гість". */
export function isLeagueComplete(league: League, season: Season): boolean {
  const played = new Set(
    season.matches.filter((m) => m.homeGoals !== null && m.awayGoals !== null).map((m) => `${m.homeId}>${m.awayId}`),
  );
  const n = league.teamIds.length;
  return played.size >= n * (n - 1);
}

/**
 * Автоматичні учасники Суперкубка: чемпіон (або поточний лідер) проти володаря Кубка;
 * якщо це одна команда — проти другого місця. null, доки нема кого зводити.
 */
export function superCupPair(table: StandingRow[], cupWinnerId: string | null): [string, string] | null {
  if (!cupWinnerId || table.length < 2 || table[0].played === 0) return null;
  const champion = table[0].teamId;
  return champion === cupWinnerId ? [champion, table[1].teamId] : [champion, cupWinnerId];
}

/** Матч Суперкубка з урахуванням збереженого рахунку (лише якщо учасники ті самі). */
export function superCupTie(season: Season, table: StandingRow[]): Tie | null {
  const pair = season.superPair ?? superCupPair(table, cupWinner(season.cup));
  if (!pair) return null;
  const [homeId, awayId] = pair;
  const saved = season.superCup;
  return saved && saved.homeId === homeId && saved.awayId === awayId ? saved : emptyTie(homeId, awayId);
}

export const seasonTable = (league: League, season: Season, nameOf?: (id: string) => string): StandingRow[] =>
  computeStandings(league.teamIds, season.matches, nameOf);

/** Усі матчі сезону з повністю введеним рахунком. */
export function seasonGames(league: League, season: Season, nameOf?: (id: string) => string): GameRecord[] {
  const games: GameRecord[] = [];
  const add = (
    competition: GameRecord['competition'],
    round: number,
    m: { homeId: string | null; awayId: string | null; homeGoals: number | null; awayGoals: number | null },
    pens: [number | null, number | null] = [null, null],
  ) => {
    const { homeId, awayId, homeGoals, awayGoals } = m;
    if (homeId === null || awayId === null || homeGoals === null || awayGoals === null) return;
    games.push({ competition, round, homeId, awayId, homeGoals, awayGoals, homePens: pens[0], awayPens: pens[1] });
  };

  [...season.matches].sort((a, b) => a.round - b.round).forEach((m) => add('league', m.round, m));
  season.cup.rounds.forEach((ties, r) => ties.forEach((t) => add('cup', r, t, [t.homePens, t.awayPens])));
  const superTie = superCupTie(season, seasonTable(league, season, nameOf));
  if (superTie) add('supercup', 0, superTie, [superTie.homePens, superTie.awayPens]);
  return games;
}

/** null, якщо в сезоні нічого не зіграно — такий в архів не пишемо. */
export function summarizeSeason(league: League, season: Season, nameOf?: (id: string) => string): SeasonSummary | null {
  const games = seasonGames(league, season, nameOf);
  if (games.length === 0) return null;

  const table = seasonTable(league, season, nameOf);
  const tie = superCupTie(season, table);
  const superWinner = tie && winnerOf(tie);
  return {
    leagueId: season.leagueId,
    startYear: season.startYear,
    leagueComplete: isLeagueComplete(league, season),
    championId: table.some((r) => r.played > 0) ? table[0].teamId : null,
    cupWinnerId: cupWinner(season.cup),
    superCup: tie && superWinner ? { ...tie, winnerId: superWinner } : null,
    table,
    games,
  };
}

/**
 * Перший тур, де бракує матчів або рахунків; якщо все зіграно — останній.
 */
export function firstUnfinishedRound(league: League, season: Season, rounds: number): number {
  const perRound = Math.floor(league.teamIds.length / 2);
  for (let round = 1; round <= rounds; round++) {
    const matches = season.matches.filter((m) => m.round === round);
    if (matches.length < perRound || matches.some((m) => m.homeGoals === null || m.awayGoals === null)) return round;
  }
  return rounds;
}

export const seasonLabel = (startYear: number) => `${startYear}/${String((startYear + 1) % 100).padStart(2, '0')}`;
