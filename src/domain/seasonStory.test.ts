import { describe, expect, it } from 'vitest';
import { initialState, reducer, type Action } from '../state/reducer';
import { strengthChanges, teamStory } from '../state/timeline';
import { winChances } from './predict';
import { seasonReview } from './review';
import type { GameState } from './types';

const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state);

describe('season by season', () => {
  const played = run(initialState(), { type: 'openCountry', leagueId: initialState().activeLeagueId }, { type: 'generateSchedule' } as Action, { type: 'simulateAll' } as Action);
  const done = run(played, { type: 'event', id: 'uecl', op: { type: 'autoAll' } } as Action);

  it('tells how every tournament ended for a club', () => {
    const season = done.seasons[done.activeLeagueId];
    const id = season.teamIds[0];
    const story = teamStory(done, id);
    expect(story[0].year).toBe(season.startYear);
    expect(story[0].lines[0].result).toMatch(/місце/);
    expect(story[0].strength?.to).toBeNull();
  });

  it('collects winners and strength changes for the summary', () => {
    const year = done.seasons[done.activeLeagueId].startYear;
    expect(seasonReview(done, year).countries.length).toBeGreaterThan(0);
    expect(strengthChanges(done, year)).toBeNull();
  });

  it('shows how strength changed once the season is archived', () => {
    const year = done.seasons[done.activeLeagueId].startYear;
    // Перший виклик лише призначає стикові матчі — їх треба зіграти.
    const next = run(done, { type: 'newSeason' }, { type: 'cupAutoAll', cupId: 'playoff' }, { type: 'newSeason' });
    const changes = strengthChanges(next, year)!;
    expect(changes.year).toBe(year);
    const id = next.history.at(-1)!.table[0].teamId;
    const story = teamStory(next, id).find((s) => s.year === year)!;
    const own = changes.list.find((c) => c.teamId === id)!;
    expect(story.strength).toEqual({ from: own.from, to: own.to });
  });

  it('gives chances that add up to a hundred', () => {
    const [a, d, b] = winChances(80, ['W', 'W'], 60, ['L']);
    expect(a + d + b).toBe(100);
    expect(a).toBeGreaterThan(b);
    const even = winChances(70, [], 70, []);
    expect(even[0]).toBe(even[2]);
  });
});
