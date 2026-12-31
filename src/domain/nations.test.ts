import { describe, expect, it } from 'vitest';
import { eventDef } from '../data/events';
import { leaguesOf } from '../data/nationsLeague';
import { eventOf } from '../state/events';
import { initialState, reducer, type Action } from '../state/reducer';
import { deserialize, serialize } from '../state/save';
import { eventWinner } from './event';
import type { GameState } from './types';

type Op = Extract<Action, { type: 'event' }>['op'];
const act = (state: GameState, op: Op) => reducer(state, { type: 'event', id: 'nations', op });
const sizes = (state: GameState) => leaguesOf(eventOf(state, 'nations')).map((l) => l.length);

describe('Ліга націй', () => {
  it('грається до кінця й тримає розміри ліг у наступних розіграшах', () => {
    let state = initialState();
    expect(sizes(state)).toEqual([16, 16, 16, 6]);
    for (let edition = 0; edition < 3; edition++) {
      state = act(state, { type: 'autoAll' });
      const event = eventOf(state, 'nations');
      expect(Object.keys(event.stages).sort()).toEqual(['a', 'b', 'c', 'd', 'finals', 'po', 'qf', 'third']);
      expect(eventWinner(eventDef('nations'), event)).not.toBeNull();
      state = act(state, { type: 'newEdition' });
      expect(sizes(state)).toEqual([16, 16, 16, 6]);
      expect(new Set(leaguesOf(eventOf(state, 'nations')).flat()).size).toBe(54);
    }
    expect(eventOf(state, 'nations').edition).toBe(2032);
    expect(Object.values(state.fifa.points).some((p) => p > 0)).toBe(true);
    const loaded = deserialize(serialize(state));
    expect(eventOf(loaded, 'nations').leagues).toEqual(eventOf(state, 'nations').leagues);
  });

  it('незіграні переходи дограються перед новим розіграшем', () => {
    let state = initialState();
    for (const stage of ['a', 'b', 'c', 'd', 'qf', 'finals']) {
      state = act(state, { type: 'draw', stage });
      const data = eventOf(state, 'nations').stages[stage];
      state = data.kind === 'groups' ? act(state, { type: 'autoStage', stage }) : act(state, { type: 'cup', stage, action: { type: 'cupAutoAll', cupId: stage } });
    }
    expect(eventWinner(eventDef('nations'), eventOf(state, 'nations'))).not.toBeNull();
    state = act(state, { type: 'newEdition' });
    expect(sizes(state)).toEqual([16, 16, 16, 6]);
    expect(state.eventHistory.at(-1)!.games.length).toBeGreaterThan(150);
  });
});
