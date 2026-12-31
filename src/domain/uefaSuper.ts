// Суперкубок УЄФА: переможці Ліги чемпіонів і Ліги Європи сезону грають один матч на нейтральному полі.
import { eventDef } from '../data/events';
import { emptyTie, winnerOf } from './cup';
import { eventWinner } from './event';
import type { GameRecord, GameState, Tie } from './types';

function winnerIn(state: GameState, id: 'ucl' | 'uel', year: number): string | null {
  const event = state.events[id];
  if (event?.edition === year) return eventWinner(eventDef(id), event);
  return state.eventHistory.find((s) => s.eventId === id && s.edition === year)?.winnerId ?? null;
}

/** Пара за підсумками сезону year (зіграний рахунок лишається, доки учасники ті самі). null — ще немає обох переможців. */
export function uefaSuperTie(state: GameState, year: number): Tie | null {
  const home = winnerIn(state, 'ucl', year);
  const away = winnerIn(state, 'uel', year);
  if (!home || !away) return null;
  const saved = state.superCups?.[year];
  return saved && saved.homeId === home && saved.awayId === away ? saved : emptyTie(home, away);
}

export const uefaSuperWinner = (tie: Tie | null) => (tie ? winnerOf(tie) : null);

/** Зіграні Суперкубки: вони відкривають наступний сезон. */
export function uefaSuperGames(state: GameState): (GameRecord & { year: number })[] {
  return Object.keys(state.superCups ?? {}).flatMap((key) => {
    const year = Number(key);
    const t = state.superCups![key];
    if (!t.homeId || !t.awayId || t.homeGoals === null || t.awayGoals === null) return [];
    return [
      { year: year + 1, competition: 'euro' as const, round: 0, stage: 'Суперкубок УЄФА', homeId: t.homeId, awayId: t.awayId, homeGoals: t.homeGoals, awayGoals: t.awayGoals, homePens: t.homePens, awayPens: t.awayPens },
    ];
  });
}

/** Сезони, за які є пара Суперкубка, від новішого. */
export function uefaSuperYears(state: GameState): number[] {
  const years = [...state.eventHistory.map((s) => s.edition), ...Object.values(state.events).map((e) => e.edition)];
  return [...new Set(years)].filter((y) => uefaSuperTie(state, y)).sort((a, b) => b - a);
}
