// Книга рекордів: рахується з архіву та поточних сезонів, окремо нічого не зберігає.
import { getLeague, getTeam } from '../data';
import { COUNTRIES } from '../data/countries';
import { isLeagueComplete, seasonLabel, seasonLeague, seasonTable } from './season';
import { orderedGames, type GameEntry } from './stats';
import type { StandingRow } from './standings';
import type { GameState } from './types';

export interface RecordEntry {
  id: 'win' | 'unbeaten' | 'points' | 'goals' | 'goalfest' | 'winstreak' | 'defence';
  icon: string;
  title: string;
  /** Що порівнюємо: більше — краще. */
  value: number;
  teamId: string;
  text: string;
}

/** «Де і коли» матчу: ліга, кубок країни, єврокубок, збірні чи турнір конструктора. */
function occasion(g: GameEntry): string {
  const country = COUNTRIES.find((c) => c.leagueId === g.tournamentId);
  const league = country && getLeague(country.leagueId).name;
  const name =
    g.competition === 'league'
      ? (league ?? g.stage ?? '')
      : [country?.name, g.stage ?? (g.competition === 'supercup' ? 'Суперкубок' : '')].filter(Boolean).join(' · ');
  return `${name} ${seasonLabel(g.startYear)}`;
}

/** Матчі — з усіх турнірів (конструктор — лише врахований у статистиці); очки, голи й захист — за чемпіонатами. */
export function records(state: GameState): RecordEntry[] {
  const best = new Map<RecordEntry['id'], RecordEntry>();
  const offer = (record: RecordEntry) => {
    if (record.value > (best.get(record.id)?.value ?? 0)) best.set(record.id, record);
  };

  const runs = new Map<string, number>();
  const wins = new Map<string, number>();
  for (const g of orderedGames(state)) {
    const score = () => {
      const pens = g.homePens !== null && g.awayPens !== null ? ` (пен. ${g.homePens}:${g.awayPens})` : '';
      return `${getTeam(g.homeId).name} ${g.homeGoals}:${g.awayGoals}${pens} ${getTeam(g.awayId).name} · ${occasion(g)}`;
    };
    const total = g.homeGoals + g.awayGoals;
    if (total >= 6 && total > (best.get('goalfest')?.value ?? 0)) {
      offer({ id: 'goalfest', icon: '🎆', title: 'Найрезультативніший матч', value: total, teamId: g.homeGoals >= g.awayGoals ? g.homeId : g.awayId, text: score() });
    }
    const margin = Math.abs(g.homeGoals - g.awayGoals);
    const value = margin * 100 + total;
    if (margin >= 3 && value > (best.get('win')?.value ?? 0)) {
      offer({ id: 'win', icon: '💥', title: 'Найбільша перемога', value, teamId: g.homeGoals > g.awayGoals ? g.homeId : g.awayId, text: score() });
    }
    // Серії — в межах сезону, по всіх турнірах команди разом.
    for (const [teamId, scored, conceded] of [[g.homeId, g.homeGoals, g.awayGoals], [g.awayId, g.awayGoals, g.homeGoals]] as const) {
      const key = `${teamId}:${g.startYear}`;
      const run = scored < conceded ? 0 : (runs.get(key) ?? 0) + 1;
      runs.set(key, run);
      const streak = scored > conceded ? (wins.get(key) ?? 0) + 1 : 0;
      wins.set(key, streak);
      const when = `${getTeam(teamId).name}, сезон ${seasonLabel(g.startYear)}`;
      if (streak >= 4) offer({ id: 'winstreak', icon: '🔥', title: 'Найдовша переможна серія', value: streak, teamId, text: `Перемог поспіль: ${streak} · ${when}` });
      if (run >= 5) offer({ id: 'unbeaten', icon: '🛡', title: 'Найдовша серія без поразок', value: run, teamId, text: `${run} матчів · ${when}` });
    }
  }

  const scan = (leagueId: string, year: number, table: StandingRow[]) => {
    const when = `${getLeague(leagueId).name} ${seasonLabel(year)}`;
    for (const row of table) {
      // Менше — краще, тому порівнюємо обернене число; надто короткі сезони не рахуються.
      if (row.played >= 20) {
        offer({ id: 'defence', icon: '🧱', title: 'Найкращий захист', value: 1000 - row.goalsAgainst, teamId: row.teamId, text: `Пропущено ${row.goalsAgainst} за ${row.played} матчів · ${when}` });
      }
      offer({ id: 'points', icon: '📈', title: 'Найбільше очок за сезон', value: row.points, teamId: row.teamId, text: `${row.points} очок за ${row.played} матчів · ${when}` });
      offer({ id: 'goals', icon: '⚽', title: 'Найбільше голів за сезон', value: row.goalsFor, teamId: row.teamId, text: `${row.goalsFor} голів · ${when}` });
    }
  };

  for (const s of state.history) if (s.leagueComplete) scan(s.leagueId, s.startYear, s.table);
  for (const season of Object.values(state.seasons)) {
    if (!season.matches.some((m) => m.homeGoals !== null)) continue;
    const league = seasonLeague(season);
    if (isLeagueComplete(league, season)) scan(season.leagueId, season.startYear, seasonTable(league, season));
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
