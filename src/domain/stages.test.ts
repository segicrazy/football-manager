import { describe, expect, it } from 'vitest';
import { eventOf } from '../state/events';
import { initialState, reducer, type Action } from '../state/reducer';
import { featuredMatch } from './review';
import { records } from './records';
import { getTeam } from '../data';
import type { GameState, GroupsStage } from './types';

const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state);

describe('auto simulation and stage reset', () => {
  it('plays every match of a round, including the featured and half-entered ones', () => {
    let state = run(initialState(), { type: 'generateSchedule' });
    const season = () => state.seasons[state.activeLeagueId];
    const round = () => season().matches.filter((m) => m.round === 1);
    const featured = featuredMatch(round(), (id) => getTeam(id).strength)!;
    state = run(state, { type: 'setScore', id: featured, side: 'home', goals: 7 });
    state = run(state, { type: 'autoScore', ids: round().map((m) => m.id) });
    expect(round().every((m) => m.homeGoals !== null && m.awayGoals !== null)).toBe(true);
    expect(round().find((m) => m.id === featured)!.homeGoals).toBe(7);
  });

  it('clears results of a stage but keeps its draw', () => {
    const event = (op: Extract<Action, { type: 'event' }>['op']): Action => ({ type: 'event', id: 'world-cup', op });
    let state = run(initialState(), event({ type: 'draw', stage: 'uefa1' }), event({ type: 'autoStage', stage: 'uefa1' }));
    const stage = () => eventOf(state, 'world-cup').stages.uefa1 as GroupsStage;
    const groups = stage().groups;
    state = run(state, event({ type: 'clearStage', stage: 'uefa1' }));
    expect(stage().groups).toEqual(groups);
    expect(stage().matches.every((m) => m.homeGoals === null)).toBe(true);
    state = run(state, event({ type: 'undraw', stage: 'uefa1' }));
    expect(stage()).toBeUndefined();
  });

  it('adds the new record categories after a simulated season', () => {
    const state = run(initialState(), { type: 'simulateAll' });
    const ids = records(state).map((r) => r.id);
    expect(ids).toEqual(expect.arrayContaining(['win', 'unbeaten', 'points', 'goals', 'goalfest', 'winstreak', 'defence']));
  }, 60_000);
});
