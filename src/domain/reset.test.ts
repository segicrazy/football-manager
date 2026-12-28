import { describe, expect, it } from 'vitest';
import { initialState, reducer, type Action } from '../state/reducer';
import { deserialize, serialize } from '../state/save';
import type { GameState } from './types';

const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state);
const open = (leagueId: string): Action => ({ type: 'openCountry', leagueId });
const EPL = 'eng-premier';
const UPL = 'ukr-premier';

/** Дві зіграні сезони в обох лігах. */
function played(): GameState {
  let state = initialState();
  for (const id of [UPL, EPL]) {
    state = run(state, open(id));
    for (let i = 0; i < 2; i++) {
      state = run(state, { type: 'generateSchedule' });
      state = run(state, { type: 'autoScore', ids: state.seasons[id].matches.map((m) => m.id) }, { type: 'newSeason' });
      if (state.seasons[id].startYear === 2026 + i) state = run(state, { type: 'cupAutoAll', cupId: 'playoff' }, { type: 'newSeason' });
    }
  }
  return state;
}

describe('one league reset', () => {
  const state = played();
  const years = (s: GameState, id: string) => s.history.filter((h) => h.leagueId === id).map((h) => h.startYear);

  it('wipes only that league results and keeps the calendar', () => {
    let next = run(state, open(EPL), { type: 'generateSchedule' });
    next = run(next, { type: 'autoScore', ids: next.seasons[EPL].matches.map((m) => m.id) });
    const cleared = run(next, { type: 'clearLeague', leagueId: EPL });
    expect(cleared.seasons[EPL].matches).toHaveLength(next.seasons[EPL].matches.length);
    expect(cleared.seasons[EPL].matches.every((m) => m.homeGoals === null)).toBe(true);
    expect(cleared.seasons[UPL]).toBe(next.seasons[UPL]);
    expect(cleared.history).toBe(next.history);
  });

  it('returns a league to its first season without touching others', () => {
    expect(years(state, EPL)).toEqual([2026, 2027]);
    const next = run(state, { type: 'rewindLeague', leagueId: EPL, year: 2026 });
    expect(next.seasons[EPL].startYear).toBe(2026);
    expect(next.seasons[EPL].teamIds.slice().sort()).toEqual(run(initialState(), open(EPL)).seasons[EPL].teamIds.slice().sort());
    expect(years(next, EPL)).toEqual([]);
    expect(years(next, UPL)).toEqual([2026, 2027]);
    expect(next.seasons[UPL]).toBe(state.seasons[UPL]);
    expect(deserialize(serialize(next))).toEqual(next);
  });

  it('rolls promotions back one season and can delete a single record', () => {
    const next = run(state, { type: 'rewindLeague', leagueId: EPL, year: 2027 });
    expect(next.seasons[EPL].startYear).toBe(2027);
    const second = state.history.find((h) => h.leagueId === EPL && h.startYear === 2027)!;
    expect(next.seasons[EPL].teamIds.slice().sort()).toEqual(second.table.map((r) => r.teamId).sort());
    const removed = run(state, { type: 'deleteSeason', leagueId: UPL, year: 2026 });
    expect(years(removed, UPL)).toEqual([2027]);
    expect(removed.seasons).toBe(state.seasons);
  });
});
