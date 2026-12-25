import type { Match, Tiebreak } from './types';

export interface StandingRow {
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
}

export type Result = 'W' | 'D' | 'L';

const emptyRow = (teamId: string): StandingRow => ({
  teamId,
  played: 0,
  won: 0,
  drawn: 0,
  lost: 0,
  goalsFor: 0,
  goalsAgainst: 0,
  goalDiff: 0,
  points: 0,
});

function tally(teamIds: readonly string[], matches: readonly Match[]): Map<string, StandingRow> {
  const rows = new Map(teamIds.map((id) => [id, emptyRow(id)]));

  const apply = (row: StandingRow, scored: number, conceded: number) => {
    row.played++;
    row.goalsFor += scored;
    row.goalsAgainst += conceded;
    row.goalDiff += scored - conceded;
    if (scored > conceded) {
      row.won++;
      row.points += 3;
    } else if (scored === conceded) {
      row.drawn++;
      row.points += 1;
    } else {
      row.lost++;
    }
  };

  for (const m of matches) {
    const home = rows.get(m.homeId);
    const away = rows.get(m.awayId);
    if (!home || !away || m.homeGoals === null || m.awayGoals === null) continue;
    apply(home, m.homeGoals, m.awayGoals);
    apply(away, m.awayGoals, m.homeGoals);
  }
  return rows;
}

/**
 * Таблиця завжди обчислюється з матчів. При рівності очок:
 * 'h2h' (УПЛ) — очки → різниця → забиті в матчах між рівними, далі загальна різниця → забиті → назва;
 * 'goals' (АПЛ) — загальна різниця → забиті, далі очні зустрічі → назва.
 */
export function computeStandings(
  teamIds: readonly string[],
  matches: readonly Match[],
  nameOf: (id: string) => string = (id) => id,
  tiebreak: Tiebreak = 'h2h',
): StandingRow[] {
  const rows = [...tally(teamIds, matches).values()];

  // Мікротаблиця для кожної групи команд з однаковими очками.
  const mini = new Map<string, StandingRow>();
  for (const points of new Set(rows.map((r) => r.points))) {
    const group = rows.filter((r) => r.points === points).map((r) => r.teamId);
    for (const [id, row] of tally(group, matches)) mini.set(id, row);
  }

  return rows.sort((a, b) => {
    const x = mini.get(a.teamId)!;
    const y = mini.get(b.teamId)!;
    return (
      b.points - a.points ||
      (tiebreak === 'goals' ? b.goalDiff - a.goalDiff || b.goalsFor - a.goalsFor : 0) ||
      y.points - x.points ||
      y.goalDiff - x.goalDiff ||
      y.goalsFor - x.goalsFor ||
      b.goalDiff - a.goalDiff ||
      b.goalsFor - a.goalsFor ||
      nameOf(a.teamId).localeCompare(nameOf(b.teamId), 'uk')
    );
  });
}

/** Результати останніх зіграних матчів команди, від старішого до новішого. */
export function teamForm(teamId: string, matches: readonly Match[], limit = 5): Result[] {
  return matches
    .filter((m) => (m.homeId === teamId || m.awayId === teamId) && m.homeGoals !== null && m.awayGoals !== null)
    .sort((a, b) => a.round - b.round)
    .slice(-limit)
    .map((m) => {
      const diff = (m.homeGoals! - m.awayGoals!) * (m.homeId === teamId ? 1 : -1);
      return diff > 0 ? 'W' : diff < 0 ? 'L' : 'D';
    });
}
