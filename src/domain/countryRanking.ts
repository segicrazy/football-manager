// Коефіцієнти країн УЄФА: справжня база до 2025/26, далі — лише матчі, зіграні в застосунку.
import { teams } from '../data';
import { ASSOCIATIONS, FIRST_YEAR, LAST_REAL_YEAR } from '../data/coefficients';
import { EVENTS } from '../data/events';
import { euroPoints, SNAPSHOT_RULES, uefaTotals } from './ratings';
import type { EventState, GameState } from './types';

/** Сума балів клубів країни та кількість її клубів у сезоні. */
type Tally = Record<string, [points: number, clubs: number]>;

const EURO_IDS = EVENTS.filter((e) => e.kind === 'euro').map((e) => e.id);

/** Додає до підсумку сезону один розіграш єврокубка. */
export function addEvent(tally: Tally, event: EventState): Tally {
  if (!event.entries || !Object.keys(event.stages).length) return tally;
  const next: Tally = { ...tally };
  const points = euroPoints(event, true);
  // Клуб рахується там, де вступив; бали після спускання в інший турнір додаються без повторного обліку.
  const entered = new Set([...event.entries.main, ...event.entries.qualifying]);
  for (const id of new Set([...entered, ...Object.keys(points)])) {
    const country = teams.get(id)!.country!;
    const [sum, count] = next[country] ?? [0, 0];
    next[country] = [sum + (points[id] ?? 0), count + (entered.has(id) ? 1 : 0)];
  }
  return next;
}

/** Сезонні коефіцієнти країн: сума балів клубів, поділена на їх кількість. */
function seasonValues(state: GameState, year: number): Record<string, number> {
  let tally: Tally = {};
  const stored = state.uefa.countries[year];
  if (stored) tally = stored;
  for (const id of EURO_IDS) {
    const event = state.events[id];
    if (event?.edition === year) tally = addEvent(tally, event);
  }
  return Object.fromEntries(Object.entries(tally).map(([country, [sum, count]]) => [country, count ? Math.round((sum / count) * 1000) / 1000 : 0]));
}

/** Останній сезон, за який у застосунку є бали країн. */
export function latestCountryYear(state: GameState): number {
  const years = [...Object.keys(state.uefa.countries).map(Number), ...EURO_IDS.flatMap((id) => {
    const event = state.events[id];
    return event && Object.keys(event.stages).length ? [event.edition] : [];
  })];
  return Math.max(LAST_REAL_YEAR, ...years);
}

export interface CountryRow {
  id: string;
  name: string;
  rank: number;
  /** П'ять сезонів вікна, від старішого. */
  seasons: number[];
  total: number;
  /** Зміна місця після останнього туру чи перерахунку. */
  move: number;
}

/** Таблиця за п'ять сезонів, що закінчуються сезоном lastYear. */
export function countryTable(state: GameState, lastYear: number): CountryRow[] {
  const years = Array.from({ length: 5 }, (_, i) => lastYear - 4 + i);
  const earned = new Map(years.filter((y) => y > LAST_REAL_YEAR).map((y) => [y, seasonValues(state, y)]));
  const rows = ASSOCIATIONS.map(({ id, name, points }, base) => {
    const seasons = years.map((y) => (y > LAST_REAL_YEAR ? (earned.get(y)![id] ?? 0) : (points[y - FIRST_YEAR] ?? 0)));
    return { id, name, base, seasons, total: Math.round(seasons.reduce((s, v) => s + v, 0) * 1000) / 1000 };
  }).sort((x, y) => y.total - x.total || x.base - y.base);
  const previous = state.uefa.rules === SNAPSHOT_RULES ? state.uefa.countryRanks : null;
  return rows.map(({ base: _base, ...row }, i) => ({ ...row, rank: i + 1, move: previous?.[row.id] ? previous[row.id] - (i + 1) : 0 }));
}

/** Знімок клубного й країнового рейтингів: стрілочки показують зміну саме від нього. */
export function uefaSnapshot(state: GameState) {
  return {
    before: uefaTotals(state),
    countryRanks: Object.fromEntries(countryTable(state, latestCountryYear(state)).map((r) => [r.id, r.rank])),
    rules: SNAPSHOT_RULES,
  };
}

/** Сума сезонних коефіцієнтів за всі зіграні в застосунку сезони. */
export function countryAllTime(state: GameState): { id: string; name: string; rank: number; total: number; seasons: number }[] {
  const years = Array.from({ length: latestCountryYear(state) - LAST_REAL_YEAR }, (_, i) => LAST_REAL_YEAR + 1 + i);
  const earned = years.map((y) => seasonValues(state, y)).filter((v) => Object.keys(v).length);
  return ASSOCIATIONS.map(({ id, name }) => ({
    id,
    name,
    total: Math.round(earned.reduce((sum, v) => sum + (v[id] ?? 0), 0) * 1000) / 1000,
    seasons: earned.filter((v) => v[id]).length,
  }))
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total)
    .map((r, i) => ({ ...r, rank: i + 1 }));
}
