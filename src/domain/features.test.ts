import { describe, expect, it } from 'vitest';
import { clubs } from '../data';
import { initialState, reducer, type Action } from '../state/reducer';
import { eventOf, type EventOp } from '../state/events';
import { agenda } from '../features/calendar/agenda';
import { roundDate } from './calendar';
import { winnerOf } from './cup';
import { derbyTotals, teamHistory } from './stats';
import { isDerby } from './review';
import type { GameState } from './types';

const act = (state: GameState, id: string, op: EventOp) => reducer(state, { type: 'event', id, op } as Action);

describe('qualifying paths', () => {
  let state = act(initialState(), 'ucl', { type: 'enableQualifying' });
  for (const id of ['ucl', 'uel', 'uecl']) state = act(state, id, { type: 'autoQualifying' });
  state = act(state, 'uel', { type: 'draw', stage: 'l' });
  const champions = new Set(eventOf(state, 'ucl').entries!.champions);
  const cup = (id: string) => {
    const stage = eventOf(state, id).stages.q!;
    if (stage.kind !== 'cup') throw new Error('q');
    return stage.cup;
  };

  it('sends champions path losers of the third round to the Europa League play-off', () => {
    const losers = cup('ucl').rounds[2].map((t) => (winnerOf(t) === t.homeId ? t.awayId! : t.homeId!));
    const playoff = new Set(cup('uel').rounds[3].flatMap((t) => [t.homeId, t.awayId]));
    const league = eventOf(state, 'uel').stages.l;
    const champs = losers.filter((id) => champions.has(id));
    expect(champs).toHaveLength(6);
    for (const id of champs) expect(playoff).toContain(id);
    if (league?.kind === 'groups') for (const id of losers.filter((id) => !champions.has(id))) expect(league.groups.flat()).toContain(id);
  });

  it('draws champions against champions in later rounds', () => {
    for (const [id, round] of [['uel', 2], ['uel', 3], ['uecl', 2], ['uecl', 3]] as const) {
      const mixed = cup(id).rounds[round].filter((t) => champions.has(t.homeId!) !== champions.has(t.awayId!));
      expect(mixed.length).toBeLessThanOrEqual(1);
    }
  });
});

describe('derbies and calendar', () => {
  it('knows every derby club', () => {
    const ids = clubs.map((c) => c.id);
    const found = ids.flatMap((a) => ids.filter((b) => a < b && isDerby(a, b)));
    expect(found.length).toBeGreaterThan(40);
  });

  it('counts derby results', () => {
    let state = reducer(initialState(), { type: 'openCountry', leagueId: 'eng-premier' });
    state = reducer(state, { type: 'generateSchedule' });
    state = reducer(state, { type: 'autoScore', ids: state.seasons['eng-premier'].matches.map((m) => m.id) });
    expect(derbyTotals(teamHistory(state, 'arsenal'), 'arsenal')!.played).toBeGreaterThanOrEqual(4);
  });

  it('dates rounds and lists followed leagues', () => {
    expect(roundDate(2026, 1, 38).getDay()).toBe(6);
    let state = reducer(initialState(), { type: 'openCountry', leagueId: 'eng-premier' });
    state = reducer(state, { type: 'generateSchedule' });
    state = reducer(state, { type: 'toggleFavorite', countryId: 'england' });
    const items = agenda(state);
    expect(items.filter((i) => i.kind === 'league')).toHaveLength(38);
    expect(items.some((i) => i.kind === 'cup')).toBe(true);
  });
});
