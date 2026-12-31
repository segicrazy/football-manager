import { describe, expect, it } from 'vitest';
import { chances, marks, type LeagueState } from './chances';
import { computeSplit, computeStandings } from './standings';
import type { Match } from './types';

const ids = ['a', 'b', 'c', 'd'];
const match = (round: number, homeId: string, awayId: string, homeGoals: number | null = null, awayGoals: number | null = null): Match => ({ id: `${round}-${homeId}`, round, homeId, awayId, homeGoals, awayGoals });
const league = (matches: Match[], rounds: number): LeagueState => ({
  rows: computeStandings(ids, matches),
  matches,
  rounds,
  zones: [{ id: 'champions', from: 1, to: 1, label: '' }, { id: 'relegation', from: 4, to: 4, label: '' }],
});

describe('шанси та дострокові підсумки', () => {
  const played = [match(1, 'a', 'd', 3, 0), match(1, 'b', 'c', 1, 0), match(2, 'a', 'c', 2, 0), match(2, 'b', 'd', 4, 0), match(3, 'a', 'b', 1, 0), match(3, 'c', 'd', 2, 0)];

  it('чемпіон і вилет відомі, щойно їх не змінити', () => {
    const rest = [...played, match(4, 'd', 'a'), match(4, 'c', 'b')];
    const found = marks(league(rest, 4));
    expect(found.get('a')).toBeUndefined();
    expect(found.get('d')).toBeUndefined();
    const later = [...played, match(4, 'd', 'a', 0, 1), match(4, 'c', 'b')];
    expect(marks(league(later, 4)).get('a')).toBe('champion');
    expect(marks(league(later, 4)).get('d')).toBe('relegated');
    // Доки другий етап не розписаний, нічого не вирішено.
    expect(marks(league(later, 8)).size).toBe(0);
  });

  it('дає у сумі сто відсотків на титул і виліт', () => {
    const list = chances(league([...played, match(4, 'd', 'a'), match(4, 'c', 'b')], 4), () => 60);
    const sum = (key: 'title' | 'relegation') => list.reduce((s, c) => s + c[key], 0);
    expect(sum('title')).toBeCloseTo(100);
    expect(sum('relegation')).toBeCloseTo(100);
    expect(list[0].title).toBeGreaterThan(list[3].title);
  });

  it('окремо рахує домашні, виїзні та останні матчі', () => {
    expect(computeSplit(ids, played, 'home')[0]).toMatchObject({ teamId: 'a', played: 3, points: 9 });
    expect(computeSplit(ids, played, 'away').find((r) => r.teamId === 'a')!.played).toBe(0);
    expect(computeSplit(ids, played, 'last5').every((r) => r.played === 3)).toBe(true);
  });
});
