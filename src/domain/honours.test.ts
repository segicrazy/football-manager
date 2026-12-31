import { describe, expect, it } from 'vitest';
import { initialState, reducer } from '../state/reducer';
import { deserialize, serialize } from '../state/save';
import { candidates, doubles, dynasties, honours, streaks, waits, type Honour } from './honours';

const title = (year: number, teamId: string, kind: Honour['kind'] = 'league', extra: Partial<Honour> = {}): Honour => ({ year, teamId, kind, name: kind, leagueId: 'upl', ...extra });

describe('зала слави', () => {
  const list = [
    title(2026, 'shakhtar'),
    title(2027, 'shakhtar'),
    title(2028, 'shakhtar'),
    title(2029, 'dynamo'),
    title(2033, 'shakhtar'),
  ];

  it('рахує династії, серії та очікування', () => {
    expect(dynasties(list)).toMatchObject([{ teamId: 'shakhtar', from: 2026, to: 2028, titles: 3 }]);
    expect(streaks(list)).toMatchObject([{ teamId: 'shakhtar', titles: 3 }]);
    expect(waits(list).broken[0]).toMatchObject({ teamId: 'shakhtar', seasons: 4, year: 2033 });
    expect(waits(list).running[0]).toMatchObject({ teamId: 'dynamo' });
  });

  it('відрізняє дубль від требла', () => {
    const cup = title(2026, 'shakhtar', 'cup', { main: true });
    expect(doubles([list[0], cup])).toEqual([{ teamId: 'shakhtar', year: 2026, treble: false }]);
    expect(doubles([list[0], cup, title(2026, 'shakhtar', 'uel')])[0].treble).toBe(true);
    expect(doubles([list[0]])).toEqual([]);
  });

  it('пропонує кандидатів на нагороду й зберігає вибір', () => {
    let state = reducer(initialState(), { type: 'event', id: 'nations', op: { type: 'autoAll' } });
    const five = candidates(state, 'nations', 2026);
    expect(five).toHaveLength(5);
    expect(honours(state).some((h) => h.kind === 'nations')).toBe(true);
    state = reducer(state, { type: 'award', kind: 'nations', year: 2026, teamId: five[0] });
    expect(deserialize(serialize(state)).awards?.nations['2026']).toBe(five[0]);
  });
});
