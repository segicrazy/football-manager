// Статистика за всі сезони: поточні сезони всіх країн плюс архів. Турніри конструктора входять, лише якщо це ввімкнено.
import { getLeague } from '../data';
import { cupGames, seasonGames } from './season';
import type { Competition, CustomTournament, GameRecord, GameState, SeasonSummary } from './types';

export interface GameEntry extends GameRecord {
  /** Ліга реального сезону або id турніру конструктора. */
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
      stamp(seasonGames(getLeague(s.leagueId), s), s.leagueId, s.startYear),
    ),
    ...included(state).flatMap((t) => stamp(customGames(t), t.id, t.startYear)),
  ];
}

/** Архіви без списку матчів (створені раніше): з них відомі лише підсумки. */
export const summaryOnlySeasons = (state: GameState): SeasonSummary[] => state.history.filter((s) => !s.games);

/** Роки всіх сезонів, від новішого. */
export function seasonYears(state: GameState): number[] {
  const years = [...state.history, ...Object.values(state.seasons), ...included(state)].map((s) => s.startYear);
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
