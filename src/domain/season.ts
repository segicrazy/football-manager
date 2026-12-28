// Підсумки сезону: чемпіон, Суперкубок, зіграні матчі, запис в архів.
import { getLeague, nameOf } from '../data';
import { countryOf } from '../data/countries';
import { cupRunnerUp, cupWinner, emptyTie, finalRound, winnerOf } from './cup';
import { isFirstStageDone, isLegacy, isSecondStage, splitStandings } from './split';
import { computeStandings, type StandingRow } from './standings';
import type { Cup, GameRecord, League, Match, Season, SeasonSummary, Tie } from './types';

/** Чи зіграно всі матчі ліги в legs кіл. */
export function isScheduleComplete(teams: number, matches: readonly Match[], legs = 2): boolean {
  // Та сама пара «господар — гість» рахується не більше разів, ніж вона можлива за legs кіл.
  const limit = Math.ceil(legs / 2);
  const played = new Map<string, number>();
  for (const m of matches) {
    if (m.homeGoals === null || m.awayGoals === null) continue;
    const key = `${m.homeId}>${m.awayId}`;
    played.set(key, Math.min(limit, (played.get(key) ?? 0) + 1));
  }
  return [...played.values()].reduce((a, b) => a + b, 0) >= (legs * teams * (teams - 1)) / 2;
}

/** Ліга зі складом конкретного сезону. */
export const seasonLeague = (season: Season): League => ({ ...getLeague(season.leagueId), teamIds: season.teamIds });

export function isLeagueComplete(league: League, season: Season): boolean {
  const { matches } = season;
  const scored = (m: Match) => m.homeGoals !== null && m.awayGoals !== null;
  if (!league.split) return isScheduleComplete(league.teamIds.length, matches, league.legs);
  if (isLegacy(league, matches)) return matches.every(scored);
  return isFirstStageDone(league, matches) && matches.some(isSecondStage) && matches.every((m) => !isSecondStage(m) || scored(m));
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

export const mainCup = (season: Season): Cup => season.cups[countryOf(season.leagueId).cups[0].id];

/** Матч Суперкубка з урахуванням збереженого рахунку (лише якщо учасники ті самі). */
export function superCupTie(season: Season, table: StandingRow[]): Tie | null {
  // Суперкубок чотирьох — це окрема сітка серед кубків сезону.
  if (countryOf(season.leagueId).superCup?.format !== 'match') return null;
  const pair = season.superPair ?? season.superAuto ?? superCupPair(table, cupWinner(mainCup(season)));
  if (!pair) return null;
  const [homeId, awayId] = pair;
  const saved = season.superCup;
  return saved && saved.homeId === homeId && saved.awayId === awayId ? saved : emptyTie(homeId, awayId);
}

export const seasonTable = (league: League, season: Season): StandingRow[] =>
  league.split && season.matches.some(isSecondStage)
    ? splitStandings(league, season.matches, nameOf)
    : computeStandings(league.teamIds, season.matches, nameOf, league.tiebreak);

/** Зіграні матчі кубка; двоматчеве протистояння дає два записи. */
export function cupGames(cup: Cup, cupName: string, competition: 'cup' | 'supercup' = 'cup'): GameRecord[] {
  const games: GameRecord[] = [];
  cup.rounds.forEach((ties, round) =>
    ties.forEach((t) => {
      const { homeId, awayId } = t;
      if (homeId === null || awayId === null) return;
      const stage = `${cupName} · ${cup.names[round]}`;
      const add = (home: string, away: string, h: number, a: number, pens: [number | null, number | null]) =>
        games.push({ competition, round, stage, homeId: home, awayId: away, homeGoals: h, awayGoals: a, homePens: pens[0], awayPens: pens[1] });
      const second = t.legs === 2 && t.homeGoals2 != null && t.awayGoals2 != null;
      if (t.homeGoals !== null && t.awayGoals !== null) {
        add(homeId, awayId, t.homeGoals, t.awayGoals, t.legs === 2 ? [null, null] : [t.homePens, t.awayPens]);
      }
      // Відповідь грають у гостей першого матчу.
      if (second) add(awayId, homeId, t.awayGoals2!, t.homeGoals2!, [t.awayPens, t.homePens]);
    }),
  );
  return games;
}

/** Усі матчі сезону з повністю введеним рахунком. */
export function seasonGames(league: League, season: Season): GameRecord[] {
  const games: GameRecord[] = [];
  const add = (competition: GameRecord['competition'], round: number, m: Match | Tie, pens: [number | null, number | null] = [null, null]) => {
    const { homeId, awayId, homeGoals, awayGoals } = m;
    if (homeId === null || awayId === null || homeGoals === null || awayGoals === null) return;
    games.push({ competition, round, homeId, awayId, homeGoals, awayGoals, homePens: pens[0], awayPens: pens[1] });
  };

  [...season.matches].sort((a, b) => a.round - b.round).forEach((m) => add('league', m.round, m));
  const { cups, superCup } = countryOf(season.leagueId);
  cups.forEach((def) => games.push(...cupGames(season.cups[def.id], def.tab)));
  if (superCup?.format === 'four') games.push(...cupGames(season.cups[superCup.id], 'Суперкубок', 'supercup'));
  if (season.cups.playoff) games.push(...cupGames(season.cups.playoff, 'Перехідні матчі'));
  const superTie = superCupTie(season, seasonTable(league, season));
  if (superTie) add('supercup', 0, superTie, [superTie.homePens, superTie.awayPens]);
  return games;
}

/** null, якщо в сезоні нічого не зіграно — такий в архів не пишемо. */
export function summarizeSeason(league: League, season: Season): SeasonSummary | null {
  const games = seasonGames(league, season);
  if (games.length === 0) return null;

  const table = seasonTable(league, season);
  const { cups: [, ...others], superCup } = countryOf(season.leagueId);
  const four = superCup?.format === 'four' ? season.cups[superCup.id] : null;
  const tie = four ? four.rounds[finalRound(four)][0] : superCupTie(season, table);
  const superWinner = tie && winnerOf(tie);
  return {
    leagueId: season.leagueId,
    startYear: season.startYear,
    leagueComplete: isLeagueComplete(league, season),
    championId: table.some((r) => r.played > 0) ? table[0].teamId : null,
    cupWinnerId: cupWinner(mainCup(season)),
    cupFinalistId: cupRunnerUp(mainCup(season)),
    ...(others.length > 0 && {
      otherCups: Object.fromEntries(others.map((def) => [def.id, cupWinner(season.cups[def.id])])),
    }),
    superCup: tie && superWinner ? { ...tie, winnerId: superWinner } : null,
    ...(season.rotation && { moved: season.rotation }),
    table,
    games,
  };
}

/**
 * Перший тур, де бракує матчів або рахунків; якщо все зіграно — останній.
 */
export function firstUnfinishedRound(teams: number, matches: readonly Match[], rounds: number, fullRounds = rounds): number {
  for (let round = 1; round <= rounds; round++) {
    const list = matches.filter((m) => m.round === round);
    // У турах другого етапу пар буває менше, тому там досить, щоб вони були.
    if (list.length < (round <= fullRounds ? Math.floor(teams / 2) : 1) || list.some((m) => m.homeGoals === null || m.awayGoals === null)) return round;
  }
  return rounds;
}

export const seasonLabel = (startYear: number) => `${startYear}/${String((startYear + 1) % 100).padStart(2, '0')}`;
