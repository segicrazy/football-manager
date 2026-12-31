import { describe, expect, it } from 'vitest';
import { eventDef } from '../data/events';
import { initialState, reducer, type Action } from '../state/reducer';
import { eventOf, type EventOp } from '../state/events';
import { deserialize, serialize } from '../state/save';
import { winnerOf } from './cup';
import { records } from './records';
import { allGames, recentGames, teamHistory } from './stats';
import type { GameState } from './types';

const CUPS = ['ucl', 'uel', 'uecl'] as const;
const act = (state: GameState, id: string, op: EventOp) => reducer(state, { type: 'event', id, op } as Action);

const stageTeams = (state: GameState, id: string, stageId: string): string[] => {
  const stage = eventOf(state, id).stages[stageId];
  if (stage?.kind === 'groups') return stage.groups.flat();
  return stage?.kind === 'cup' ? stage.cup.rounds.flat().flatMap((t) => [t.homeId!, t.awayId!]).filter(Boolean) : [];
};
const losers = (state: GameState, id: string, round: number): string[] => {
  const stage = eventOf(state, id).stages.q;
  if (stage?.kind !== 'cup') return [];
  return stage.cup.rounds[round].map((t) => (winnerOf(t) === t.homeId ? t.awayId! : t.homeId!));
};

describe('qualifying for all three European cups', () => {
  const start = initialState();
  const enabled = act(start, 'uel', { type: 'enableQualifying' });

  it('switches the real 2026/27 draw to qualifying in every cup', () => {
    for (const id of CUPS) {
      expect(eventOf(start, id).entries!.withQualifying).toBe(false);
      expect(eventOf(enabled, id).entries!.withQualifying).toBe(true);
      expect(eventOf(enabled, id).stages).toEqual({});
    }
    expect(deserialize(serialize(enabled))).toEqual(enabled);
    const reset = act(enabled, 'uel', { type: 'reset' });
    expect(eventOf(reset, 'uel').stages).toEqual({});
  });

  it('drops losers down to the lower cup', () => {
    let state = enabled;
    for (const id of CUPS) state = act(state, id, { type: 'autoQualifying' });
    for (const id of CUPS) state = act(state, id, { type: 'draw', stage: 'l' });
    for (const id of CUPS) expect(new Set(stageTeams(state, id, 'l')).size).toBe(36);
    const uel = [...stageTeams(state, 'uel', 'q'), ...stageTeams(state, 'uel', 'l')];
    const uecl = [...stageTeams(state, 'uecl', 'q'), ...stageTeams(state, 'uecl', 'l')];
    for (const team of [...losers(state, 'ucl', 1), ...losers(state, 'ucl', 2), ...losers(state, 'ucl', 3)]) expect(uel).toContain(team);
    for (const team of [0, 1, 2, 3].flatMap((r) => losers(state, 'uel', r)).concat(losers(state, 'ucl', 0))) expect(uecl).toContain(team);
    for (const team of losers(state, 'ucl', 3)) expect(stageTeams(state, 'uel', 'l')).toContain(team);
    for (const def of CUPS.map(eventDef)) expect(def.stages[0].section).toBe('qualifying');

    const team = losers(state, 'ucl', 1)[0];
    const games = teamHistory(state, team);
    expect(games.some((g) => g.tournamentId === 'ucl')).toBe(true);
    expect(recentGames(state, team).length).toBeGreaterThan(0);
  });
});

describe('drawing a blocked stage', () => {
  it('plays only the qualifying it waits for', () => {
    let state = act(initialState(), 'uel', { type: 'enableQualifying' });
    state = act(state, 'uel', { type: 'drawAfter', stage: 'q' });
    expect(eventOf(state, 'uel').stages.q).toBeDefined();
    expect(eventOf(state, 'uel').stages.l).toBeUndefined();
    expect(eventOf(state, 'uecl').stages).toEqual({});
    const uel = eventOf(state, 'uel').stages.q!;
    expect(uel.kind === 'cup' && uel.cup.rounds[0].every((t) => t.homeGoals === null)).toBe(true);
  });
});

describe('record book', () => {
  it('looks through every match, qualifying included', () => {
    const state = CUPS.reduce((s, id) => act(s, id, { type: 'autoQualifying' }), act(initialState(), 'ucl', { type: 'enableQualifying' }));
    const games = allGames(state);
    expect(games.length).toBeGreaterThan(0);
    const most = Math.max(...games.map((g) => g.homeGoals + g.awayGoals));
    const found = records(state).find((r) => r.id === 'goalfest');
    expect(found?.value ?? 0).toBe(most >= 6 ? most : 0);
  });
});
