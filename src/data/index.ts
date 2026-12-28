// Реєстр бази: будь-який JSON у teams/ чи leagues/ підхоплюється автоматично.
import type { League, Team } from '../domain/types';
import { europeLeagues, europeTeams } from './europe';
import { nations } from './nations';
import { englandTeams } from './teams/england';

const teamFiles = import.meta.glob<Team[]>('./teams/*.json', { eager: true, import: 'default' });
const leagueFiles = import.meta.glob<League>('./leagues/*.json', { eager: true, import: 'default' });

export const leagues: ReadonlyMap<string, League> = new Map(
  [...Object.values(leagueFiles), ...europeLeagues].map((l) => [l.id, l]),
);

/** Справжні логотипи є для клубів вищих ліг; решта має кольорову емблему. */
const withLogo = new Set([...leagues.values()].flatMap((l) => l.teamIds));

export const clubs: readonly Team[] = [
  ...Object.values(teamFiles)
    .flat()
    .map((t) => ({ country: 'ukraine', ...t })),
  ...englandTeams,
  ...europeTeams,
].map((t) => (withLogo.has(t.id) ? { ...t, logo: `logos/${t.id}.webp` } : t));

/** Клуби та збірні бази; без власних команд конструктора. */
export const teams: ReadonlyMap<string, Team> = new Map([...clubs, ...nations].map((t) => [t.id, t]));

export { nations };

export const DEFAULT_LEAGUE_ID = 'ukr-premier';

/** Власні команди турнірів конструктора; оновлюється зі стану гри. */
let custom = new Map<string, Team>();

export function registerCustomTeams(list: readonly Team[]): void {
  custom = new Map(list.map((t) => [t.id, t]));
}

export function getTeam(id: string): Team {
  const team = teams.get(id) ?? custom.get(id);
  if (!team) throw new Error(`Невідома команда: ${id}`);
  return team;
}

export const nameOf = (id: string): string => getTeam(id).name;

export function getLeague(id: string): League {
  const league = leagues.get(id);
  if (!league) throw new Error(`Невідома ліга: ${id}`);
  return league;
}
