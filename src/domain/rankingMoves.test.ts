import { describe, expect, it } from 'vitest';
import { initialState, reducer, type Action } from '../state/reducer';
import type { EventOp } from '../state/events';
import { eventOf } from '../state/events';
import { countryTable, latestCountryYear } from './countryRanking';
import { uefaRanking } from './ratings';
import type { GameState } from './types';

const act = (state: GameState, id: string, op: EventOp) => reducer(state, { type: 'event', id, op } as Action);
const countries = (s: GameState) => countryTable(s, latestCountryYear(s));

/** Зіграти один тур основного етапу ЛЧ. */
function playRound(state: GameState, round: number): GameState {
  const league = eventOf(state, 'ucl').stages.l;
  if (league?.kind !== 'groups') throw new Error();
  return act(state, 'ucl', { type: 'autoScore', stage: 'l', ids: league.matches.filter((m) => m.round === round).map((m) => m.id) });
}

describe('ranking arrows', () => {
  it('compares with the table before the latest matchday, not with the starting one', () => {
    const one = playRound(initialState(), 1);
    const two = playRound(one, 2);
    const before = new Map(countries(one).map((r) => [r.id, r.rank]));
    for (const row of countries(two)) expect(row.move).toBe(before.get(row.id)! - row.rank);
    const clubs = new Map(uefaRanking(one).map((r) => [r.teamId, r.rank]));
    for (const row of uefaRanking(two)) expect(row.move).toBe(clubs.get(row.teamId)! - row.rank);
  });

  it('ignores a snapshot taken under the old points rules', () => {
    const played = playRound(initialState(), 1);
    const old = { ...played, uefa: { ...played.uefa, rules: undefined } };
    expect(uefaRanking(old).every((r) => r.move === 0 && r.change === 0)).toBe(true);
    expect(countries(old).every((r) => r.move === 0)).toBe(true);
  });
});
