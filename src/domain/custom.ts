// Турніри конструктора: створення та зони таблиці.
import { createBracket } from './cup';
import { newId, type Rng } from './random';
import { generateSchedule } from './schedule';
import type { Category, CustomTournament, Team, Zone } from './types';

export const MIN_TEAMS = 2;
export const MAX_TEAMS = 64;

export interface CustomDraft {
  name: string;
  category: Category;
  format: 'league' | 'cup';
  legs: 1 | 2;
  teamIds: string[];
  /** Власні команди; зберігаються лише ті, що є в teamIds. */
  teams: Team[];
  zonesTop: number;
  zonesBottom: number;
}

const clamp = (value: number, max: number) => Math.min(Math.max(0, Math.floor(value) || 0), max);

/** null, якщо учасників замало або забагато. */
export function createCustom(draft: CustomDraft, rng: Rng = Math.random): CustomTournament | null {
  const teamIds = [...new Set(draft.teamIds)];
  if (teamIds.length < MIN_TEAMS || teamIds.length > MAX_TEAMS) return null;
  const league = draft.format === 'league';
  const zonesTop = league ? clamp(draft.zonesTop, teamIds.length) : 0;
  return {
    id: `custom-${newId()}`,
    name: draft.name.trim().slice(0, 60) || 'Мій турнір',
    category: draft.category,
    format: draft.format,
    legs: draft.legs,
    teamIds,
    teams: draft.teams.filter((t) => teamIds.includes(t.id)),
    zonesTop,
    zonesBottom: league ? clamp(draft.zonesBottom, teamIds.length - zonesTop) : 0,
    currentRound: 1,
    matches: league ? generateSchedule(teamIds, rng, draft.legs) : [],
    cup: league ? null : createBracket(teamIds, draft.legs, rng),
  };
}

export function customZones(t: CustomTournament): Zone[] {
  const zones: Zone[] = [];
  const n = t.teamIds.length;
  if (t.zonesTop) zones.push({ id: 'champions', from: 1, to: t.zonesTop, label: 'Єврокубки / підвищення' });
  if (t.zonesBottom) zones.push({ id: 'relegation', from: n - t.zonesBottom + 1, to: n, label: 'Виліт / пониження' });
  return zones;
}
