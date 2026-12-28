// Двоетапна ліга: другий етап — кола всередині груп, склад яких виводиться з таблиці першого.
import { generateSchedule, roundCount, scheduleId } from './schedule';
import { computeStandings, type StandingRow } from './standings';
import type { League, Match } from './types';

/** Матчі другого етапу впізнаються за id; решта з «пізніх» турів — зі старих календарів. */
const PREFIX = 's';
export const isSecondStage = (m: Match) => m.id.startsWith(PREFIX);

export const firstStageRounds = (league: League) => roundCount(league.teamIds.length, league.legs ?? 2);

/** Старий сезон, складений до появи поділу: дограється за своїм календарем. */
export const isLegacy = (league: League, matches: readonly Match[]) =>
  !!league.split && matches.some((m) => m.round > firstStageRounds(league) && !isSecondStage(m));

export function leagueRounds(league: League): number {
  const extra = Math.max(0, ...(league.split ?? []).map((g) => (g.legs ? roundCount(g.size, g.legs) : 0)));
  return firstStageRounds(league) + extra;
}

const scored = (m: Match) => m.homeGoals !== null && m.awayGoals !== null;

export function isFirstStageDone(league: League, matches: readonly Match[]): boolean {
  const first = matches.filter((m) => !isSecondStage(m));
  const teams = league.teamIds.length;
  return first.filter(scored).length >= ((league.legs ?? 2) * teams * (teams - 1)) / 2;
}

function groups(league: League, matches: readonly Match[], nameOf: (id: string) => string): string[][] {
  const table = computeStandings(league.teamIds, matches.filter((m) => !isSecondStage(m)), nameOf, league.tiebreak);
  let from = 0;
  return league.split!.map((g) => table.slice(from, (from += g.size)).map((r) => r.teamId));
}

/** Додає другий етап, щойно дограно перший, і прибирає незіграний, якщо перший знову відкрито. */
export function syncSecondStage(league: League, matches: Match[], nameOf: (id: string) => string): Match[] {
  if (!league.split || isLegacy(league, matches)) return matches;
  const second = matches.filter(isSecondStage);
  if (second.some(scored)) return matches;
  if (!isFirstStageDone(league, matches)) return second.length ? matches.filter((m) => !isSecondStage(m)) : matches;

  const wanted = groups(league, matches, nameOf);
  const present = new Set(second.flatMap((m) => [m.homeId, m.awayId]));
  const fits =
    second.length > 0 && second.every((m) => wanted.some((g, i) => league.split![i].legs && g.includes(m.homeId) && g.includes(m.awayId))) && present.size > 0;
  if (fits) return matches;

  const offset = firstStageRounds(league);
  const added = wanted.flatMap((ids, i) =>
    league.split![i].legs
      ? generateSchedule(ids, Math.random, league.split![i].legs).map((m) => ({
          ...m,
          round: m.round + offset,
          id: PREFIX + scheduleId(m.round + offset, m.homeId, m.awayId),
        }))
      : [],
  );
  return [...matches.filter((m) => !isSecondStage(m)), ...added];
}

/** Таблиця другого етапу: група вища за наступну незалежно від очок. */
export function splitStandings(league: League, matches: readonly Match[], nameOf: (id: string) => string): StandingRow[] {
  const total = new Map(computeStandings(league.teamIds, matches, nameOf, league.tiebreak).map((r, i) => [r.teamId, { row: r, order: i }]));
  const first = new Map(computeStandings(league.teamIds, matches.filter((m) => !isSecondStage(m)), nameOf, league.tiebreak).map((r) => [r.teamId, r]));
  return groups(league, matches, nameOf).flatMap((ids, i) => {
    const { half } = league.split![i];
    return ids
      .map((id) => {
        const { row, order } = total.get(id)!;
        const earned = first.get(id)!.points;
        const cut = half ? earned - (half === 'up' ? Math.ceil(earned / 2) : Math.floor(earned / 2)) : 0;
        return { row: { ...row, points: row.points - cut, group: i }, order };
      })
      .sort((a, b) => b.row.points - a.row.points || a.order - b.order)
      .map((x) => x.row);
  });
}
