import { judge, nationInvitations } from './career';
import { describe, expect, it } from 'vitest';
import { calendarWeek, initialState, reducer, type Action } from '../state/reducer';
import { eventOf } from '../state/events';
import { deserialize, serialize } from '../state/save';
import { eventWinner } from './event';
import { eventDef } from '../data/events';
import { WEEKS } from './calendar';
import type { GameState } from './types';

const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state);

describe('manager reputation', () => {
  it('росте після успіху, відкриває сильніші клуби та збірні', () => {
    let state = reducer(initialState(), { type: 'startCareer', teamId: 'shakhtar' });
    const before = state.career!.reputation!;
    expect(nationInvitations(5, 2026)).toEqual([]);
    expect(nationInvitations(50, 2026).length).toBeGreaterThan(1);
    const judged = judge({ ...state.career!, target: 3 }, 1, 16, true);
    expect(judged.reputation).toBeGreaterThan(before);
    const nationId = nationInvitations(50, 2026)[0];
    state = reducer(state, { type: 'coachNation', teamId: nationId });
    expect(deserialize(serialize(state)).career?.nationId).toBe(nationId);
    // Перехід в інший клуб зберігає репутацію та збірну.
    state = reducer(state, { type: 'startCareer', teamId: 'dynamo' });
    expect(state.career).toMatchObject({ nationId, reputation: before });
  });
});

describe('season calendar and career', () => {
  it('plays a whole season week by week and judges the manager', () => {
    let state = run(initialState(), { type: 'startCareer', teamId: 'shakhtar' });
    expect(state.career).toMatchObject({ teamId: 'shakhtar', year: 2026, confidence: 60 });
    state = run(state, { type: 'advanceWeek' });
    expect(calendarWeek(state)).toBe(1);
    const first = state.seasons['ukr-premier'].matches;
    expect(first.some((m) => m.homeGoals !== null)).toBe(true);
    expect(first.some((m) => m.homeGoals === null)).toBe(true);
    for (let week = 2; week <= WEEKS; week++) state = run(state, { type: 'advanceWeek' });
    expect(state.seasons['ukr-premier'].matches.every((m) => m.homeGoals !== null)).toBe(true);
    for (const id of ['ucl', 'uel', 'uecl']) expect(eventWinner(eventDef(id), eventOf(state, id)), id).toBeTruthy();
    state = run(state, { type: 'finishCareerSeason' });
    expect(state.career!.year).toBe(2027);
    expect(state.career!.seasons).toHaveLength(1);
    expect(state.seasons['ukr-premier'].startYear).toBe(2027);
    state = run(state, { type: 'advanceWeek', toEnd: true }, { type: 'newEuropeanSeason' });
    expect(eventOf(state, 'ucl').edition).toBe(2027);
    expect(state.seasons['ukr-premier'].startYear).toBe(2027);
    expect(calendarWeek(state)).toBe(0);
    state = run(state, { type: 'advanceWeek' }, { type: 'advanceWeek', toEnd: true });
    for (const id of ['ucl', 'uel', 'uecl']) expect(eventWinner(eventDef(id), eventOf(state, id)), id).toBeTruthy();
    expect(deserialize(serialize(state))).toEqual(state);
    // Сила змінюється поступово.
    expect(Object.values(state.drift).every((v) => Math.abs(v) <= 4)).toBe(true);
  }, 60_000);
});
