// Книга рекордів: рахується з архіву та поточних сезонів, окремо нічого не зберігає.
import { getLeague, getTeam } from '../data';
import { isLeagueComplete, seasonGames, seasonLabel, seasonLeague, seasonTable } from './season';
import type { StandingRow } from './standings';
import type { GameRecord, GameState } from './types';

export interface RecordEntry {
  id: 'win' | 'unbeaten' | 'points' | 'goals' | 'goalfest' | 'winstreak' | 'defence';
  icon: string;
  title: string;
  /** Що порівнюємо: більше — краще. */
  value: number;
  teamId: string;
  text: string;
}

export function records(state: Pick<GameState, 'seasons' | 'history'>): RecordEntry[] {
  const best = new Map<RecordEntry['id'], RecordEntry>();
  const offer = (record: RecordEntry) => {
    if (record.value > (best.get(record.id)?.value ?? 0)) best.set(record.id, record);
  };

  const scan = (leagueId: string, year: number, games: GameRecord[], table: StandingRow[], complete: boolean) => {
    const when = `${getLeague(leagueId).name} ${seasonLabel(year)}`;
    const runs = new Map<string, number>();
    const wins = new Map<string, number>();
    for (const g of games) {
      const total = g.homeGoals + g.awayGoals;
      if (total >= 6) {
        offer({
          id: 'goalfest',
          icon: '🎆',
          title: 'Найрезультативніший матч',
          value: total,
          teamId: g.homeGoals >= g.awayGoals ? g.homeId : g.awayId,
          text: `${getTeam(g.homeId).name} ${g.homeGoals}:${g.awayGoals} ${getTeam(g.awayId).name} · ${when}`,
        });
      }
      const margin = Math.abs(g.homeGoals - g.awayGoals);
      if (margin >= 3) {
        const winner = g.homeGoals > g.awayGoals ? g.homeId : g.awayId;
        offer({
          id: 'win',
          icon: '💥',
          title: 'Найбільша перемога',
          value: margin * 100 + g.homeGoals + g.awayGoals,
          teamId: winner,
          text: `${getTeam(g.homeId).name} ${g.homeGoals}:${g.awayGoals} ${getTeam(g.awayId).name} · ${when}`,
        });
      }
      if (g.competition !== 'league') continue;
      for (const [teamId, lost] of [[g.homeId, g.homeGoals < g.awayGoals], [g.awayId, g.awayGoals < g.homeGoals]] as const) {
        const run = lost ? 0 : (runs.get(teamId) ?? 0) + 1;
        runs.set(teamId, run);
        const won = teamId === g.homeId ? g.homeGoals > g.awayGoals : g.awayGoals > g.homeGoals;
        const streak = won ? (wins.get(teamId) ?? 0) + 1 : 0;
        wins.set(teamId, streak);
        if (streak >= 4) offer({ id: 'winstreak', icon: '🔥', title: 'Найдовша переможна серія', value: streak, teamId, text: `Перемог поспіль: ${streak} · ${when}` });
        if (run >= 5) offer({ id: 'unbeaten', icon: '🛡', title: 'Найдовша серія без поразок', value: run, teamId, text: `${run} матчів · ${when}` });
      }
    }
    if (!complete) return;
    for (const row of table) {
      // Менше — краще, тому порівнюємо обернене число; надто короткі сезони не рахуються.
      if (row.played >= 20) {
        offer({ id: 'defence', icon: '🧱', title: 'Найкращий захист', value: 1000 - row.goalsAgainst, teamId: row.teamId, text: `Пропущено ${row.goalsAgainst} за ${row.played} матчів · ${when}` });
      }
      offer({ id: 'points', icon: '📈', title: 'Найбільше очок за сезон', value: row.points, teamId: row.teamId, text: `${row.points} очок за ${row.played} матчів · ${when}` });
      offer({ id: 'goals', icon: '⚽', title: 'Найбільше голів за сезон', value: row.goalsFor, teamId: row.teamId, text: `${row.goalsFor} голів · ${when}` });
    }
  };

  for (const s of state.history) scan(s.leagueId, s.startYear, s.games ?? [], s.table, s.leagueComplete);
  for (const season of Object.values(state.seasons)) {
    if (!season.matches.some((m) => m.homeGoals !== null)) continue;
    const league = seasonLeague(season);
    const complete = isLeagueComplete(league, season);
    scan(season.leagueId, season.startYear, seasonGames(league, season), complete ? seasonTable(league, season) : [], complete);
  }
  return (['win', 'unbeaten', 'points', 'goals', 'goalfest', 'winstreak', 'defence'] as const).flatMap((id) => best.get(id) ?? []);
}

/** Перші чемпіони ліг за час гри. */
export function firstChampions(history: GameState['history']): { leagueId: string; year: number; teamId: string }[] {
  const first = new Map<string, { leagueId: string; year: number; teamId: string }>();
  for (const s of history) {
    if (s.leagueComplete && s.championId && !first.has(s.leagueId)) first.set(s.leagueId, { leagueId: s.leagueId, year: s.startYear, teamId: s.championId });
  }
  return [...first.values()];
}
