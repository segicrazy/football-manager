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
  /** Група другого етапу, 0 — верхня. */
  group?: number;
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

  // Мікротаблиці груп з однаковими очками — за один прохід: враховуються лише матчі між рівними.
  const points = new Map(rows.map((r) => [r.teamId, r.points]));
  const mini = tally(
    teamIds,
    matches.filter((m) => points.get(m.homeId) === points.get(m.awayId)),
  );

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

/** Результати останніх зіграних матчів кожної команди, від старішого до новішого. */
export function teamForms(matches: readonly Match[], limit = 5): Map<string, Result[]> {
  const forms = new Map<string, Result[]>();
  const push = (teamId: string, diff: number) => {
    const list = forms.get(teamId) ?? [];
    list.push(diff > 0 ? 'W' : diff < 0 ? 'L' : 'D');
    if (list.length > limit) list.shift();
    forms.set(teamId, list);
  };
  for (const m of [...matches].sort((a, b) => a.round - b.round)) {
    if (m.homeGoals === null || m.awayGoals === null) continue;
    push(m.homeId, m.homeGoals - m.awayGoals);
    push(m.awayId, m.awayGoals - m.homeGoals);
  }
  return forms;
}

export const teamForm = (teamId: string, matches: readonly Match[], limit = 5): Result[] =>
  teamForms(matches, limit).get(teamId) ?? [];

export type TableSplit = 'home' | 'away' | 'last5';

/** Таблиця лише домашніх, лише виїзних матчів або за п'ятьма останніми матчами кожної команди. */
export function computeSplit(teamIds: readonly string[], matches: readonly Match[], split: TableSplit, nameOf: (id: string) => string = (id) => id): StandingRow[] {
  const rows = new Map(teamIds.map((id) => [id, emptyRow(id)]));
  const played = matches.filter((m) => m.homeGoals !== null && m.awayGoals !== null).sort((a, b) => b.round - a.round);
  const count = (teamId: string, scored: number, conceded: number) => {
    const row = rows.get(teamId);
    if (!row || (split === 'last5' && row.played >= 5)) return;
    row.played++;
    row.goalsFor += scored;
    row.goalsAgainst += conceded;
    row.goalDiff += scored - conceded;
    row.points += scored > conceded ? 3 : scored === conceded ? 1 : 0;
    row[scored > conceded ? 'won' : scored === conceded ? 'drawn' : 'lost']++;
  };
  for (const m of played) {
    if (split !== 'away') count(m.homeId, m.homeGoals!, m.awayGoals!);
    if (split !== 'home') count(m.awayId, m.awayGoals!, m.homeGoals!);
  }
  return [...rows.values()].sort((a, b) => b.points - a.points || b.goalDiff - a.goalDiff || b.goalsFor - a.goalsFor || nameOf(a.teamId).localeCompare(nameOf(b.teamId), 'uk'));
}
