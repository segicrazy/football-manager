// Квоти єврокубків за місцем країни в таблиці коефіцієнтів (список доступу 2024–2027)
// та розстановка клубів за підсумками ліг.
import { teams } from '../data';
import { COUNTRIES, type CountryDef } from '../data/countries';
import { eventDef } from '../data/events';
import { countryTable } from './countryRanking';
import { eventWinner } from './event';
import { squadOf } from './rotation';
import { isLeagueComplete, seasonLeague, summarizeSeason } from './season';
import type { EuroEntries, GameState, SeasonSummary } from './types';

import { championsSlots, conferenceSlots, europaSlots, type Slot } from './berths';

export { championsSlots, conferenceSlots, europaSlots, type Slot };

export type CupId = 'ucl' | 'uel' | 'uecl';

/**
 * Нові учасники кожного турніру: прямо в основний етап і по раундах кваліфікації (1Q, 2Q, 3Q, плей-оф).
 * Решту місць заповнюють клуби, що вибувають з вищого турніру (див. TRANSFERS у data/events.ts).
 */
export const CAPACITY: Record<CupId, { main: number; rounds: number[] }> = {
  ucl: { main: 29, rounds: [30, 15, 5, 4] },
  uel: { main: 13, rounds: [18, 7, 3, 5] },
  uecl: { main: 0, rounds: [52, 54, 0, 5] },
};

interface Result {
  country: CountryDef;
  rank: number;
  /** Місця чемпіонату від першого. */
  order: string[];
  summary: SeasonSummary | null;
}

/** Останній дограний сезон країни; якщо такого немає — клуби за силою. */
function resultOf(state: GameState, country: CountryDef, rank: number): Result {
  const season = state.seasons[country.leagueId];
  const current = season && isLeagueComplete(seasonLeague(season), season) ? summarizeSeason(seasonLeague(season), season) : null;
  const summary = current ?? state.history.findLast((s) => s.leagueId === country.leagueId && s.leagueComplete) ?? null;
  const squad = squadOf(state.moves, country.top);
  const order = summary
    ? summary.table.map((r) => r.teamId)
    : squad.sort((a, b) => teams.get(b)!.strength - teams.get(a)!.strength);
  return { country, rank, order, summary };
}

/** Володар єврокубка попереднього сезону, якщо він зіграний у застосунку. */
function holderOf(state: GameState, id: CupId, season: number): string | null {
  const event = state.events[id];
  if (event?.edition === season - 1) return eventWinner(eventDef(id), event);
  return state.eventHistory.findLast((s) => s.eventId === id && s.edition === season - 1)?.winnerId ?? null;
}

export interface Allocation {
  entries: Record<CupId, EuroEntries>;
  /** Країни без дограного сезону: їхні клуби взято за силою. */
  estimated: string[];
}

export function allocate(state: GameState, season: number): Allocation {
  const table = countryTable(state, season - 1);
  const results = table.flatMap((row) => {
    const country = COUNTRIES.find((c) => c.id === row.id);
    return country ? [resultOf(state, country, row.rank)] : [];
  });
  const used = new Set<string>();
  const buckets: Record<CupId, Map<Slot, string[]>> = { ucl: new Map(), uel: new Map(), uecl: new Map() };
  const put = (cup: CupId, slot: Slot, id: string) => {
    used.add(id);
    const list = buckets[cup].get(slot);
    if (list) list.push(id);
    else buckets[cup].set(slot, [id]);
  };
  const next = (r: Result) => r.order.find((id) => !used.has(id));
  const give = (cup: CupId, slot: Slot, id: string | null | undefined) => {
    if (id && !used.has(id)) put(cup, slot, id);
  };

  // Володарі єврокубків отримують місця понад квоту країни.
  give('ucl', 'main', holderOf(state, 'ucl', season));
  give('ucl', 'main', holderOf(state, 'uel', season));
  give('uel', 'main', holderOf(state, 'uecl', season));

  const champions: string[] = [];
  for (const r of results) {
    championsSlots(r.rank).forEach((slot, i) => {
      const id = next(r);
      if (i === 0 && id) champions.push(id);
      give('ucl', slot, id);
    });
  }
  // Два додаткові місця — країнам з найкращим минулим сезоном.
  const best = [...table].sort((a, b) => b.seasons[4] - a.seasons[4]).slice(0, 2);
  for (const { id } of best) {
    const r = results.find((x) => x.country.id === id);
    if (r) give('ucl', 'main', next(r));
  }
  /** Володар Кубка, а якщо він уже кудись пройшов — наступний за таблицею. */
  const cupPlace = (cup: CupId, slot: Slot | null, r: Result) => {
    if (slot === null) return;
    const winner = r.summary?.cupWinnerId;
    give(cup, slot, winner && !used.has(winner) ? winner : next(r));
  };
  for (const r of results) {
    const slots = europaSlots(r.rank);
    cupPlace('uel', slots.cup, r);
    for (const slot of slots.league) give('uel', slot, next(r));
  }
  for (const r of results) {
    const slots = conferenceSlots(r.rank);
    cupPlace('uecl', slots.cup, r);
    // В Англії місце шостої команди дістається володарю Кубка ліги.
    const leagueCup = r.summary?.otherCups?.['eng-efl-cup'];
    slots.league.forEach((slot, i) => give('uecl', slot, i === 0 && leagueCup && !used.has(leagueCup) ? leagueCup : next(r)));
  }

  // Місця країн, яких немає в застосунку, дістаються наступним за таблицею клубам.
  const queues = results.map((r) => [...r.order]);
  const spare: string[] = [];
  while (queues.some((q) => q.length)) {
    for (const queue of queues) {
      const id = queue.shift();
      if (id) spare.push(id);
    }
  }
  const lower = COUNTRIES.flatMap((c) => squadOf(state.moves, c.second))
    .filter((id) => !teams.get(id)!.reserve)
    .sort((a, b) => teams.get(b)!.strength - teams.get(a)!.strength);
  const pool = [...spare, ...lower];
  let at = 0;
  const take = () => {
    while (used.has(pool[at])) at++;
    used.add(pool[at]);
    return pool[at];
  };

  const build = (cup: CupId): EuroEntries => {
    const { main: size, rounds } = CAPACITY[cup];
    const bucket = buckets[cup];
    const main = [...(bucket.get('main') ?? [])];
    // Зайві учасники спускаються на раунд нижче.
    let carry = main.splice(size);
    const lists = rounds.map(() => [] as string[]);
    for (let r = rounds.length - 1; r >= 0; r--) {
      const list = [...carry, ...(bucket.get(r) ?? [])];
      lists[r] = list.splice(0, rounds[r]);
      carry = list;
    }
    carry.forEach((id) => used.delete(id));
    while (main.length < size) main.push(take());
    for (let r = rounds.length - 1; r >= 0; r--) while (lists[r].length < rounds[r]) lists[r].push(take());
    return { main, qualifying: lists.flat(), withQualifying: true, ordered: true };
  };

  return {
    entries: { ucl: { ...build('ucl'), champions }, uel: build('uel'), uecl: build('uecl') },
    estimated: results.filter((r) => !r.summary).map((r) => r.country.name),
  };
}
