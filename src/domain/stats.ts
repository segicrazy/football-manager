import { getLeague } from '../data';
// Статистика за всі сезони: поточні сезони всіх країн плюс архів. Турніри конструктора входять, лише якщо це ввімкнено.
import { countryOf } from '../data/countries';
import { eventDef } from '../data/events';
import { eventGames } from './event';
import { uefaSuperGames } from './uefaSuper';
import { isDerby } from './review';
import { leagueRounds } from './split';
import { cupGames, seasonGames, seasonLeague } from './season';
import type { Result } from './standings';
import type { Competition, CustomTournament, GameRecord, GameState, SeasonSummary } from './types';

export interface GameEntry extends GameRecord {
  /** Ліга реального сезону, id турніру конструктора, збірних чи єврокубка. */
  tournamentId: string;
  startYear: number;
}

export interface StatsFilter {
  competition: 'all' | Competition;
  /** 'current' — поточний сезон активної ліги, число — рік початку сезону. */
  season: 'all' | 'current' | number;
  /** id ліги (усі турніри країни) чи турніру конструктора; без значення — усі. */
  tournament?: string;
}

export interface TeamStats {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  /** 3 за перемогу, 1 за нічию — у всіх турнірах разом. */
  points: number;
}

const emptyStats = (): TeamStats => ({ played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, goalDiff: 0, points: 0 });

const included = (state: GameState) => state.customs.filter((c) => c.includeInStats);

/** Власні команди, що потрапляють у статистику разом зі своїми турнірами. */
export const statsOwnTeams = (state: GameState) => included(state).flatMap((c) => c.teams);

function customGames(t: CustomTournament): GameRecord[] {
  if (t.cup) return cupGames(t.cup, t.name);
  const games: GameRecord[] = [];
  for (const { round, homeId, awayId, homeGoals, awayGoals } of [...t.matches].sort((a, b) => a.round - b.round)) {
    if (homeGoals === null || awayGoals === null) continue;
    games.push({ competition: 'league', round, stage: `${t.name} · тур ${round}`, homeId, awayId, homeGoals, awayGoals, homePens: null, awayPens: null });
  }
  return games;
}

export function allGames(state: GameState): GameEntry[] {
  const stamp = (games: GameRecord[], tournamentId: string, startYear: number) =>
    games.map((g) => ({ ...g, tournamentId, startYear }));
  // В архіві без списку матчів окремо збережений лише Суперкубок.
  const superCupOnly = ({ superCup: t }: SeasonSummary): GameRecord[] =>
    t && t.homeId && t.awayId && t.homeGoals !== null && t.awayGoals !== null
      ? [
          {
            competition: 'supercup',
            round: 0,
            homeId: t.homeId,
            awayId: t.awayId,
            homeGoals: t.homeGoals,
            awayGoals: t.awayGoals,
            homePens: t.homePens,
            awayPens: t.awayPens,
          },
        ]
      : [];
  return [
    ...state.history.flatMap((s) => stamp(s.games ?? superCupOnly(s), s.leagueId, s.startYear)),
    ...Object.values(state.seasons).flatMap((s) =>
      stamp(seasonGames(seasonLeague(s), s), s.leagueId, s.startYear),
    ),
    ...included(state).flatMap((t) => stamp(customGames(t), t.id, t.startYear)),
    ...state.eventHistory.flatMap((s) => stamp(s.games, s.eventId, s.edition)),
    ...Object.values(state.events).flatMap((e) => stamp(eventGames(eventDef(e.id), e), e.id, e.edition)),
    ...uefaSuperGames(state).map(({ year, ...g }) => ({ ...g, tournamentId: 'usc', startYear: year })),
  ];
}

/**
 * Умовна дата матчу: рік плюс частка сезону. Календарних дат у застосунку немає, тому тур ліги,
 * раунд кубка та етап єврокубка порівнюються за тим, яку частину свого турніру вони займають.
 */
function gameDates(state: GameState, games: readonly GameEntry[]): number[] {
  const nameOf = (g: GameEntry) => `${g.tournamentId}:${g.startYear}:${g.competition}:${g.stage?.split(' · ')[0] ?? ''}`;
  const totals = new Map<string, number>();
  const seen = new Map<string, number>();
  for (const g of games) {
    const key = nameOf(g);
    totals.set(key, Math.max(totals.get(key) ?? 1, g.round + 1));
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  for (const s of Object.values(state.seasons)) {
    const { cups, superCup } = countryOf(s.leagueId);
    const prefix = `${s.leagueId}:${s.startYear}:`;
    totals.set(`${prefix}league:`, leagueRounds({ ...getLeague(s.leagueId), teamIds: s.teamIds }) + 1);
    cups.forEach((c) => totals.set(`${prefix}cup:${c.tab}`, s.cups[c.id].rounds.length));
    if (superCup?.format === 'four') totals.set(`${prefix}supercup:Суперкубок`, 1000);
  }
  const order = new Map<string, number>();
  return games.map((g) => {
    const key = nameOf(g);
    // Етапи турнірів збірних і єврокубків ідуть у списку підряд.
    if (g.competition === 'national' || g.competition === 'euro') {
      const n = (order.get(key) ?? 0) + 1;
      order.set(key, n);
      return g.startYear + (g.competition === 'national' ? -1 : 0) + n / (seen.get(key)! + 1);
    }
    if (g.competition === 'supercup') {
      const { superCup } = countryOf(g.tournamentId);
      return g.startYear + (superCup?.format === 'match' && superCup.timing === 'end' ? 0.999 : g.round / 1000);
    }
    return g.startYear + (g.competition === 'league' ? g.round : g.round + 1) / (totals.get(key)! + 1);
  });
}

/** Матчі всіх турнірів і сезонів у порядку проведення. */
export function orderedGames(state: GameState, games: GameEntry[] = allGames(state)): GameEntry[] {
  const dates = gameDates(state, games);
  return games
    .map((game, i) => ({ game, date: dates[i] }))
    .sort((a, b) => a.date - b.date)
    .map(({ game }) => game);
}

export interface FormGame {
  game: GameEntry;
  result: Result;
}

/** Усі зіграні матчі команди в усіх турнірах і сезонах, від старішого до новішого. */
export function teamHistory(state: GameState, teamId: string): GameEntry[] {
  return orderedGames(state, allGames(state).filter((g) => g.homeId === teamId || g.awayId === teamId));
}

/** Підсумок дербі команди; null — дербі вона ще не грала. */
export function derbyTotals(games: readonly GameRecord[], teamId: string) {
  const list = games.filter((g) => isDerby(g.homeId, g.awayId));
  if (!list.length) return undefined;
  const total = { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0 };
  for (const g of list) {
    const home = g.homeId === teamId;
    const scored = home ? g.homeGoals : g.awayGoals;
    const conceded = home ? g.awayGoals : g.homeGoals;
    total.played++;
    total[scored > conceded ? 'won' : scored < conceded ? 'lost' : 'drawn']++;
    total.goalsFor += scored;
    total.goalsAgainst += conceded;
  }
  return total;
}

/** Останні матчі команди в усіх турнірах, від старішого до новішого. */
export function recentGames(state: GameState, teamId: string, limit = 5): FormGame[] {
  return teamHistory(state, teamId)
    .slice(-limit)
    .map((game) => {
      const diff = (game.homeGoals - game.awayGoals) * (game.homeId === teamId ? 1 : -1);
      return { game, result: diff > 0 ? 'W' : diff < 0 ? 'L' : 'D' };
    });
}

/** Архіви без списку матчів (створені раніше): з них відомі лише підсумки. */
export const summaryOnlySeasons = (state: GameState): SeasonSummary[] => state.history.filter((s) => !s.games);

/** Роки всіх сезонів, від новішого. */
export function seasonYears(state: GameState): number[] {
  const years = [
    ...[...state.history, ...Object.values(state.seasons), ...included(state)].map((s) => s.startYear),
    ...[...state.eventHistory, ...Object.values(state.events).filter((e) => Object.keys(e.stages).length)].map((e) => e.edition),
  ];
  return [...new Set(years)].sort((a, b) => b - a);
}

/** Переможець за основним рахунком; серія пенальті для статистики — нічия. */
function addResult(stats: TeamStats, scored: number, conceded: number) {
  stats.played++;
  if (scored > conceded) stats.won++;
  else if (scored < conceded) stats.lost++;
  else stats.drawn++;
  stats.goalsFor += scored;
  stats.goalsAgainst += conceded;
  stats.goalDiff += scored - conceded;
  stats.points += scored > conceded ? 3 : scored === conceded ? 1 : 0;
}

export function computeTeamStats(
  state: GameState,
  teamIds: readonly string[],
  filter: StatsFilter,
): Map<string, TeamStats> {
  const year = filter.season === 'current' ? state.seasons[state.activeLeagueId].startYear : filter.season;
  const inSeason = (startYear: number) => year === 'all' || startYear === year;
  const inTournament = (id: string) => !filter.tournament || filter.tournament === 'all' || filter.tournament === id;
  const inCompetition = (c: Competition) => filter.competition === 'all' || filter.competition === c;
  const result = new Map(teamIds.map((id) => [id, emptyStats()]));

  const addGame = (homeId: string, awayId: string, homeGoals: number, awayGoals: number) => {
    const home = result.get(homeId);
    const away = result.get(awayId);
    if (home) addResult(home, homeGoals, awayGoals);
    if (away) addResult(away, awayGoals, homeGoals);
  };

  for (const g of allGames(state)) {
    if (inSeason(g.startYear) && inCompetition(g.competition) && inTournament(g.tournamentId)) addGame(g.homeId, g.awayId, g.homeGoals, g.awayGoals);
  }

  // Матчів чемпіонату в таких архівах немає — беремо підсумки з таблиці.
  for (const s of summaryOnlySeasons(state)) {
    if (!inSeason(s.startYear) || !inCompetition('league') || !inTournament(s.leagueId)) continue;
    for (const row of s.table) {
      const stats = result.get(row.teamId);
      if (!stats) continue;
      for (const key of Object.keys(stats) as (keyof TeamStats)[]) stats[key] += row[key];
    }
  }
  return result;
}

export interface HeadToHead {
  /** Від новіших до старіших. */
  games: GameEntry[];
  a: TeamStats;
  b: TeamStats;
  biggestWinA: GameEntry | null;
  biggestWinB: GameEntry | null;
}

export function headToHead(state: GameState, a: string, b: string): HeadToHead {
  const games = allGames(state)
    .filter((g) => (g.homeId === a && g.awayId === b) || (g.homeId === b && g.awayId === a))
    // Стабільне сортування: спершу за сезоном, усередині — у порядку проведення, новіші вгорі.
    .sort((x, y) => x.startYear - y.startYear)
    .reverse();

  const statsA = emptyStats();
  const statsB = emptyStats();
  let bestA: GameEntry | null = null;
  let bestB: GameEntry | null = null;
  const margin = (g: GameEntry) => Math.abs(g.homeGoals - g.awayGoals);
  const winner = (g: GameEntry) =>
    g.homeGoals === g.awayGoals ? null : g.homeGoals > g.awayGoals ? g.homeId : g.awayId;
  // Більша перемога — за різницею, далі за кількістю голів.
  const bigger = (g: GameEntry, best: GameEntry | null) =>
    !best ||
    margin(g) > margin(best) ||
    (margin(g) === margin(best) && g.homeGoals + g.awayGoals > best.homeGoals + best.awayGoals);

  for (const g of games) {
    const aHome = g.homeId === a;
    addResult(statsA, aHome ? g.homeGoals : g.awayGoals, aHome ? g.awayGoals : g.homeGoals);
    addResult(statsB, aHome ? g.awayGoals : g.homeGoals, aHome ? g.homeGoals : g.awayGoals);
    if (winner(g) === a && bigger(g, bestA)) bestA = g;
    if (winner(g) === b && bigger(g, bestB)) bestB = g;
  }
  return { games, a: statsA, b: statsB, biggestWinA: bestA, biggestWinB: bestB };
}
