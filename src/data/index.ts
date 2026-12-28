// Реєстр бази: будь-який JSON у teams/ чи leagues/ підхоплюється автоматично.
import type { League, Team, Zone, ZoneId } from '../domain/types';
import { europeLeagues, europeTeams } from './europe';
import { europe2Leagues, europe2Teams } from './europe2';
import { nations as listedNations } from './nations';
// Сили за рейтингами Elo: clubelo.com (клуби) та eloratings.net (збірні), грудень 2026.
import strengths from './strengths.json';
import { englandTeams } from './teams/england';
import { ASSOCIATIONS } from './coefficients';
import uefa from './uefa.json';
import { FORMATS } from './formats';
import { leaguePlaces } from '../domain/berths';

const teamFiles = import.meta.glob<Team[]>('./teams/*.json', { eager: true, import: 'default' });
const leagueFiles = import.meta.glob<League>('./leagues/*.json', { eager: true, import: 'default' });

/** Місце країни в стартовій таблиці коефіцієнтів. */
const rankOf = new Map(
  [...ASSOCIATIONS]
    .sort((a, b) => b.points.reduce((s, v) => s + v, 0) - a.points.reduce((s, v) => s + v, 0))
    .map((a, i) => [a.id, i + 1]),
);

type Row = [id: string, name: string, code: string, strength: number, color: string, second: string];

/** Зони таблиці нових ліг випливають із квот країни та правил вильоту. */
function zonesFor(country: (typeof uefa.countries)[number]): Zone[] {
  const places = leaguePlaces(rankOf.get(country.id)!);
  const size = country.top.length;
  const bottom = size - country.relegation - country.playoff;
  const zones: Zone[] = [];
  let from = 1;
  const add = (id: ZoneId, count: number, label: string) => {
    const to = Math.min(from + count - 1, bottom);
    if (to >= from) zones.push({ id, from, to, label });
    from = to + 1;
  };
  add('champions', places.ucl, 'Ліга чемпіонів');
  add('europe', places.uel, 'Ліга Європи');
  add('conference', places.uecl, 'Ліга конференцій');
  if (country.playoff) zones.push({ id: 'playoff', from: bottom + 1, to: bottom + country.playoff, label: 'Перехідні матчі' });
  if (country.relegation) zones.push({ id: 'relegation', from: size - country.relegation + 1, to: size, label: 'Виліт' });
  return zones;
}

const addedLeagues: League[] = uefa.countries.map((c) => ({
  id: `${c.id}-league`,
  name: c.league,
  country: c.id,
  startYear: 2026,
  teamIds: c.top.map((row) => row[0] as string),
  legs: c.legs,
  zones: zonesFor(c),
  tiebreak: 'goals',
}));

const addedTeams: Team[] = uefa.countries.flatMap((c) =>
  [c.top, c.second].flatMap((list, level) =>
    (list as unknown as Row[]).map(([id, name, code, strength, color, other]) => ({
      id,
      name,
      code,
      strength,
      colors: [color, other] as [string, string],
      country: c.id,
      division: `${c.id}${level + 1}`,
    })),
  ),
);

export const leagues: ReadonlyMap<string, League> = new Map(
  [...Object.values(leagueFiles), ...europeLeagues, ...europe2Leagues, ...addedLeagues].map((l) => [l.id, { ...l, ...FORMATS[l.country] }]),
);

/** Справжні логотипи є для клубів вищих ліг; решта має кольорову емблему. */
const withLogo = new Set([
  ...[...Object.values(leagueFiles), ...europeLeagues, ...europe2Leagues].flatMap((l) => l.teamIds),
  ...uefa.logos,
]);

const TOP = new Set(['uk1', 'pl', 'es1', 'de1', 'it1', 'fr1', 'pt1', 'ne1', 'be1', 'tr1', 'cz1']);
const SECOND = new Set(['uk2', 'ch', 'es2', 'de2', 'it2', 'fr2', 'pt2', 'ne2', 'be2', 'tr2', 'cz2']);
const tierOf = (division = '') => (TOP.has(division) ? 1 : SECOND.has(division) ? 2 : 3);
uefa.countries.forEach((c) => {
  TOP.add(`${c.id}1`);
  SECOND.add(`${c.id}2`);
});

const rated = (t: Team): Team => ({ ...t, strength: (strengths as Record<string, number>)[t.id] ?? t.strength });

export const nations: readonly Team[] = listedNations.map(rated);

export const clubs: readonly Team[] = [
  ...Object.values(teamFiles)
    .flat()
    .map((t) => ({ country: 'ukraine', division: 'uk1', ...t })),
  ...englandTeams,
  ...europeTeams,
  ...europe2Teams,
  ...addedTeams,
].map((t) => ({ ...rated(t), tier: tierOf(t.division), ...(withLogo.has(t.id) && { logo: `logos/${t.id}.webp` }) }));

/** Клуби та збірні бази; без власних команд конструктора. */
export const teams: ReadonlyMap<string, Team> = new Map([...clubs, ...nations].map((t) => [t.id, t]));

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
