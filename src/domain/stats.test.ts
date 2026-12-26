import { describe, expect, it } from 'vitest';
import { getLeague } from '../data';
import { initialState, reducer, strengthOf, type Action } from '../state/reducer';
import { deserialize, serialize } from '../state/save';
import { canClearRound, clearRound, createCup, drawCupRound, setScore, stageName } from './cup';
import { firstUnfinishedRound, seasonTable, superCupTie } from './season';
import { computeTeamStats, headToHead, seasonYears, type StatsFilter } from './stats';
import type { GameState } from './types';

const league = getLeague('ukr-premier');
const season = (s: GameState) => s.seasons['ukr-premier'];
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state);

function addScored(state: GameState, homeId: string, awayId: string, h: number, a: number): GameState {
  const next = run(state, { type: 'addMatch', homeId, awayId });
  const { id } = season(next).matches.at(-1)!;
  return run(next, { type: 'setScore', id, side: 'home', goals: h }, { type: 'setScore', id, side: 'away', goals: a });
}

const superScore = (h: number, a: number): Action[] => [
  { type: 'superSetScore', field: 'homeGoals', value: h },
  { type: 'superSetScore', field: 'awayGoals', value: a },
];

/** Сезон 2026: УПЛ 3:0 і Суперкубок (нічия, пенальті) в архіві; сезон 2027: УПЛ 1:2. */
function twoSeasons(): GameState {
  let state = addScored(initialState(), 'dynamo', 'shakhtar', 3, 0);
  state = run(state, { type: 'superSetPair', pair: ['shakhtar', 'dynamo'] }, ...superScore(1, 1));
  state = run(
    state,
    { type: 'superSetScore', field: 'homePens', value: 5 },
    { type: 'superSetScore', field: 'awayPens', value: 4 },
    { type: 'newSeason' },
  );
  return addScored(state, 'shakhtar', 'dynamo', 2, 1);
}

const statsOf = (state: GameState, filter: StatsFilter, id = 'dynamo') =>
  computeTeamStats(state, league.teamIds, filter).get(id)!;

describe('all-time statistics', () => {
  const state = twoSeasons();

  it('sums every season and competition, counting a shootout as a draw', () => {
    expect(statsOf(state, { competition: 'all', season: 'all' })).toEqual({
      played: 3,
      won: 1,
      drawn: 1,
      lost: 1,
      goalsFor: 5,
      goalsAgainst: 3,
      goalDiff: 2,
      points: 4,
    });
  });

  it('filters by competition and season', () => {
    expect(statsOf(state, { competition: 'league', season: 'all' }).played).toBe(2);
    expect(statsOf(state, { competition: 'supercup', season: 'all' }).drawn).toBe(1);
    expect(statsOf(state, { competition: 'friendly', season: 'all' }).played).toBe(0);
    expect(statsOf(state, { competition: 'all', season: 'current' })).toMatchObject({ played: 1, lost: 1 });
    expect(statsOf(state, { competition: 'all', season: 2026 }).played).toBe(2);
    expect(seasonYears(state)).toEqual([2027, 2026]);
  });

  it('falls back to the table for seasons archived without matches', () => {
    const legacy: GameState = { ...state, history: state.history.map(({ games: _games, ...rest }) => rest) };
    expect(statsOf(legacy, { competition: 'league', season: 2026 })).toMatchObject({ played: 1, won: 1, goalsFor: 3 });
    // Матчу УПЛ 2026 вже не відновити, а Суперкубок зберігся.
    expect(headToHead(legacy, 'dynamo', 'shakhtar').games.map((g) => g.competition)).toEqual(['league', 'supercup']);
    expect(statsOf(legacy, { competition: 'all', season: 'all' }).played).toBe(3);
  });

  it('builds head-to-head across seasons', () => {
    const h2h = headToHead(state, 'dynamo', 'shakhtar');
    expect(h2h.games.map((g) => [g.startYear, g.competition])).toEqual([
      [2027, 'league'],
      [2026, 'supercup'],
      [2026, 'league'],
    ]);
    expect(h2h.a).toMatchObject({ won: 1, drawn: 1, lost: 1, goalDiff: 2 });
    expect(h2h.b).toMatchObject({ won: 1, goalsFor: 3 });
    expect(h2h.biggestWinA).toMatchObject({ startYear: 2026, homeGoals: 3 });
    expect(h2h.biggestWinB).toMatchObject({ startYear: 2027, homeGoals: 2 });
    expect(headToHead(state, 'dynamo', 'zorya').games).toHaveLength(0);
  });

  it('survives export and import', () => {
    expect(deserialize(serialize(state))).toEqual(state);
  });
});

describe('team strength', () => {
  it('is saved, clamped and resettable', () => {
    let state = run(initialState(), { type: 'setStrength', teamId: 'kudrivka', value: 500 });
    expect(strengthOf(state, 'kudrivka')).toBe(100);
    expect(deserialize(serialize(state)).strengths).toEqual({ kudrivka: 100 });
    state = run(state, { type: 'setStrength', teamId: 'kudrivka', value: null });
    expect(state.strengths).toEqual({});
  });
});

describe('manual super cup pair', () => {
  const tie = (s: GameState) => superCupTie(season(s), seasonTable(league, season(s)));

  it('works without a cup winner, flips the score on swap and returns to automatic', () => {
    let state = run(initialState(), { type: 'superSetPair', pair: ['zorya', 'veres'] }, ...superScore(2, 0));
    state = run(state, { type: 'superSetPair', pair: ['veres', 'zorya'] });
    expect(tie(state)).toMatchObject({ homeId: 'veres', homeGoals: 0, awayGoals: 2 });
    state = run(state, { type: 'superSetPair', pair: ['veres', 'kolos'] });
    expect(tie(state)!.homeGoals).toBeNull();
    expect(tie(run(state, { type: 'superSetPair', pair: null }))).toBeNull();
  });
});

describe('continue button', () => {
  const next = (s: GameState) => firstUnfinishedRound(16, season(s).matches, 30);

  it('points at the first round with missing matches or scores', () => {
    let state = initialState();
    expect(next(state)).toBe(1);
    state = run(state, { type: 'generateSchedule' });
    const round1 = season(state).matches.filter((m) => m.round === 1).map((m) => m.id);
    state = run(state, { type: 'autoScore', ids: round1 });
    expect(next(state)).toBe(2);
    state = run(state, { type: 'autoScore', ids: season(state).matches.map((m) => m.id) });
    expect(next(state)).toBe(30);
  });
});

describe('clearing', () => {
  it('clears scores or whole pairs of the current league round only', () => {
    let state = addScored(initialState(), 'dynamo', 'shakhtar', 3, 0);
    state = run(state, { type: 'setRound', round: 2 });
    state = addScored(state, 'zorya', 'veres', 1, 1);
    const scoresOnly = run(state, { type: 'clearRound', removePairs: false });
    expect(season(scoresOnly).matches.map((m) => m.homeGoals)).toEqual([3, null]);
    expect(season(run(state, { type: 'clearRound', removePairs: true })).matches).toHaveLength(1);
  });

  it('clears a cup round but not one with later results', () => {
    let cup = drawCupRound(createCup([8, 4, 2, 1].map((size, i) => ({ name: stageName(size), size, entrants: i === 0 ? league.teamIds : [] }))), 0, () => 0.4);
    cup.rounds[0].forEach((_, slot) => {
      cup = setScore(cup, 0, slot, { homeGoals: 1, awayGoals: 0 });
    });
    const cleared = clearRound(cup, 0, false);
    expect(cleared.rounds[0][0].homeId).toBe(cup.rounds[0][0].homeId);
    expect(cleared.rounds[0][0].homeGoals).toBeNull();
    expect(cleared.rounds[1][0].homeId).toBeNull();
    expect(clearRound(cup, 0, true).rounds[0][0].homeId).toBeNull();

    const later = setScore(cup, 1, 0, { homeGoals: 2, awayGoals: 0 });
    expect(canClearRound(later, 0)).toBe(false);
    expect(clearRound(later, 0, true)).toBe(later);
  });
});
