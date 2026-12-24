// Реєстр бази: будь-який JSON у teams/ чи leagues/ підхоплюється автоматично.
import type { League, Team } from '../domain/types';

const teamFiles = import.meta.glob<Team[]>('./teams/*.json', { eager: true, import: 'default' });
const leagueFiles = import.meta.glob<League>('./leagues/*.json', { eager: true, import: 'default' });

export const teams: ReadonlyMap<string, Team> = new Map(
  Object.values(teamFiles)
    .flat()
    .map((t) => [t.id, t]),
);

export const leagues: ReadonlyMap<string, League> = new Map(Object.values(leagueFiles).map((l) => [l.id, l]));

export const DEFAULT_LEAGUE_ID = 'ukr-premier';

export function getTeam(id: string): Team {
  const team = teams.get(id);
  if (!team) throw new Error(`Невідома команда: ${id}`);
  return team;
}

export function getLeague(id: string): League {
  const league = leagues.get(id);
  if (!league) throw new Error(`Невідома ліга: ${id}`);
  return league;
}
