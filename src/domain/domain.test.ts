import { describe, expect, it } from 'vitest';
import { getLeague } from '../data';
import { canPair, initialState, reducer } from '../state/reducer';
import { deserialize, serialize } from '../state/save';
import { drawRound, generateSchedule } from './schedule';
import { generateScore } from './simulate';
import { computeStandings } from './standings';

const ids = getLeague('ukr-premier').teamIds;

function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('calendar', () => {
  it('builds a full double round-robin', () => {
    const matches = generateSchedule(ids, seeded(1));
    expect(ids).toHaveLength(16);
    expect(matches).toHaveLength(240);
    expect(new Set(matches.map((m) => `${m.homeId}>${m.awayId}`)).size).toBe(240);
    for (let round = 1; round <= 30; round++) {
      const playing = matches.filter((m) => m.round === round).flatMap((m) => [m.homeId, m.awayId]);
      expect(new Set(playing).size).toBe(16);
    }
    for (const id of ids) expect(matches.filter((m) => m.homeId === id)).toHaveLength(15);
  });

  it('draws only free teams and never repeats a fixture', () => {
    const rng = seeded(2);
    const matches = generateSchedule(ids, rng).filter((m) => m.round !== 30);
    const added = drawRound(ids, matches, 30, rng);
    expect(added).toHaveLength(8);
    const seen = new Set(matches.map((m) => `${m.homeId}>${m.awayId}`));
    for (const m of added) expect(seen.has(`${m.homeId}>${m.awayId}`)).toBe(false);
    expect(drawRound(ids, [...matches, ...added], 30, rng)).toHaveLength(0);
  });
});

describe('standings', () => {
  it('counts wins, draws and ignores half-entered scores', () => {
    const base = { round: 1 };
    const rows = computeStandings(
      ['a', 'b', 'c', 'd'],
      [
        { ...base, id: '1', homeId: 'a', awayId: 'b', homeGoals: 3, awayGoals: 1 },
        { ...base, id: '2', homeId: 'c', awayId: 'd', homeGoals: 2, awayGoals: 2 },
        { ...base, id: '3', homeId: 'b', awayId: 'c', homeGoals: 1, awayGoals: null },
      ],
    );
    expect(rows.map((r) => r.teamId)).toEqual(['a', 'c', 'd', 'b']);
    expect(rows[0]).toMatchObject({ played: 1, won: 1, goalsFor: 3, goalsAgainst: 1, goalDiff: 2, points: 3 });
    expect(rows[1]).toMatchObject({ played: 1, drawn: 1, points: 1 });
  });
});

describe('auto score', () => {
  it('favours the stronger side and home advantage', () => {
    const rng = seeded(3);
    const tally = (home: number, away: number) => {
      let wins = 0;
      let losses = 0;
      for (let i = 0; i < 4000; i++) {
        const [h, a] = generateScore(home, away, rng);
        if (h > a) wins++;
        if (h < a) losses++;
      }
      return { wins, losses };
    };
    expect(tally(82, 56).wins).toBeGreaterThan(2800);
    const equal = tally(65, 65);
    expect(equal.wins).toBeGreaterThan(equal.losses);
  });
});

describe('state and saves', () => {
  it('keeps one match per team per round and flips the score on swap', () => {
    let state = reducer(initialState(), { type: 'addMatch', homeId: 'dynamo', awayId: 'shakhtar' });
    const season = () => state.seasons['ukr-premier'];
    const { id } = season().matches[0];
    expect(canPair(season().matches, 1, 'dynamo', 'zorya')).toBe(false);
    state = reducer(state, { type: 'setScore', id, side: 'home', goals: 2 });
    state = reducer(state, { type: 'setScore', id, side: 'away', goals: 0 });
    state = reducer(state, { type: 'updatePair', id, homeId: 'shakhtar', awayId: 'dynamo' });
    expect(season().matches[0]).toMatchObject({ homeGoals: 0, awayGoals: 2 });
    state = reducer(state, { type: 'updatePair', id, homeId: 'shakhtar', awayId: 'zorya' });
    expect(season().matches[0]).toMatchObject({ homeGoals: null, awayGoals: null });
  });

  it('round-trips a save and rejects foreign files', () => {
    const state = reducer(initialState(), { type: 'generateSchedule' });
    expect(deserialize(serialize(state))).toEqual(state);
    expect(() => deserialize('oops')).toThrow();
    expect(() => deserialize('{"app":"other"}')).toThrow();
    expect(() => deserialize(serialize(state).replace(/"teamIds":\s*\[\s*"[a-z0-9-]+"/, '"teamIds": ["nobody"'))).toThrow();
    expect(() => deserialize(serialize({ ...state, activeLeagueId: 'toString' }))).toThrow();
  });
});
