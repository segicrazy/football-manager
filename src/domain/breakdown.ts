// Статистика команди окремо по турнірах.
import { getLeague } from '../data';
import { COUNTRIES } from '../data/countries';
import { eventDef, isEventId } from '../data/events';
import type { GameEntry } from './stats';

export interface Line {
  name: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
}

/** Порядок рядків: чемпіонат, кубки, єврокубки, збірні, інше. */
const ORDER: Record<GameEntry['competition'], number> = { league: 0, cup: 1, supercup: 2, euro: 3, national: 4, friendly: 5 };

function tournamentName(g: GameEntry): string {
  if (g.competition === 'euro' || g.competition === 'national') {
    if (g.tournamentId === 'usc') return 'Суперкубок УЄФА';
    if (isEventId(g.tournamentId)) return eventDef(g.tournamentId).name;
  }
  const country = COUNTRIES.find((c) => c.leagueId === g.tournamentId);
  if (g.competition === 'league') return country ? getLeague(country.leagueId).name : 'Турніри конструктора';
  if (g.competition === 'cup') return 'Кубки країни';
  if (g.competition === 'supercup') return 'Суперкубки країни';
  return 'Товариські матчі';
}

/** Рядок на кожен турнір, де команда грала. */
export function breakdown(games: readonly GameEntry[], teamId: string): Line[] {
  const lines = new Map<string, Line & { order: number }>();
  for (const g of games) {
    const home = g.homeId === teamId;
    if (!home && g.awayId !== teamId) continue;
    const name = tournamentName(g);
    const line = lines.get(name) ?? { name, order: ORDER[g.competition], played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0 };
    const scored = home ? g.homeGoals : g.awayGoals;
    const conceded = home ? g.awayGoals : g.homeGoals;
    line.played++;
    line.goalsFor += scored;
    line.goalsAgainst += conceded;
    line[scored > conceded ? 'won' : scored === conceded ? 'drawn' : 'lost']++;
    lines.set(name, line);
  }
  return [...lines.values()].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'uk')).map(({ order: _order, ...line }) => line);
}
