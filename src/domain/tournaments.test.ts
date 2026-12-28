import { describe, expect, it } from 'vitest';
import { getLeague } from '../data';
import { initialState, reducer, type Action } from '../state/reducer';
import { deserialize, serialize } from '../state/save';
import type { GameState, Match } from './types';
import { canDraw, createCup, cupWinner, drawCupRound, isLocked, setPair, setScore, stageName, winnerOf } from './cup';
import { seasonTable, superCupPair, superCupTie } from './season';
import { generatePenalties } from './simulate';
import { computeStandings, teamForm } from './standings';

const league = getLeague('ukr-premier');
const season = (s: GameState) => s.seasons['ukr-premier'];
const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state);
const match = (id: string, round: number, homeId: string, awayId: string, h: number | null, a: number | null): Match => ({
  id,
  round,
  homeId,
  awayId,
  homeGoals: h,
  awayGoals: a,
});

const knockout = () =>
  createCup([8, 4, 2, 1].map((size, i) => ({ name: stageName(size), size, entrants: i === 0 ? getLeague('ukr-premier').teamIds : [] })));

/** Кубок, де в кожному раунді господарі перемагають 1:0. */
function playedCup(rounds = 4) {
  let cup = drawCupRound(knockout(), 0, () => 0.5);
  for (let r = 0; r < rounds; r++) {
    cup.rounds[r].forEach((_, slot) => {
      cup = setScore(cup, r, slot, { homeGoals: 1, awayGoals: 0 });
    });
  }
  return cup;
}

describe('cup bracket', () => {
  it('advances winners through all rounds', () => {
    const cup = playedCup();
    expect(new Set(cup.rounds[0].flatMap((t) => [t.homeId, t.awayId])).size).toBe(16);
    expect(cup.rounds[1][0].homeId).toBe(cup.rounds[0][0].homeId);
    expect(cup.rounds[1][0].awayId).toBe(cup.rounds[0][1].homeId);
    expect(cupWinner(cup)).toBe(cup.rounds[0][0].homeId);
  });

  it('decides a draw by penalties only', () => {
    let cup = drawCupRound(knockout(), 0, () => 0.3);
    const { homeId, awayId } = cup.rounds[0][0];
    cup = setScore(cup, 0, 0, { homeGoals: 1, awayGoals: 1 });
    expect(cup.rounds[1][0].homeId).toBeNull();
    cup = setScore(cup, 0, 0, { homePens: 4, awayPens: 4 });
    expect(winnerOf(cup.rounds[0][0])).toBeNull();
    cup = setScore(cup, 0, 0, { awayPens: 5 });
    expect(cup.rounds[1][0].homeId).toBe(awayId);
    // Не нічия — пенальті зникають, проходить інша команда.
    cup = setScore(cup, 0, 0, { homeGoals: 2 });
    expect(cup.rounds[0][0].homePens).toBeNull();
    expect(cup.rounds[1][0].homeId).toBe(homeId);
  });

  it('locks a tie once its winner has played the next round', () => {
    const cup = playedCup(2);
    expect(isLocked(cup, 0, 0)).toBe(true);
    expect(setScore(cup, 0, 0, { homeGoals: 0, awayGoals: 3 })).toBe(cup);
    expect(setPair(cup, 0, 0, cup.rounds[0][0].awayId, cup.rounds[0][0].homeId)).toBe(cup);
    expect(canDraw(cup, 0)).toBe(false);
  });

  it('keeps a manual re-pairing when a winner changes', () => {
    let cup = playedCup(1);
    const [a, b] = [cup.rounds[1][0].homeId!, cup.rounds[1][0].awayId!];
    const c = cup.rounds[1][1].homeId!;
    cup = setPair(cup, 1, 0, a, c); // c міняється місцями з b
    expect([cup.rounds[1][0].awayId, cup.rounds[1][1].homeId]).toEqual([c, b]);
    const loser = cup.rounds[0][1].awayId!;
    cup = setScore(cup, 0, 1, { homeGoals: 0, awayGoals: 2 });
    expect(cup.rounds[1][1].homeId).toBe(loser);
    expect(cup.rounds[1][0].awayId).toBe(c);
  });

  it('generates penalties that always have a winner', () => {
    let seed = 7;
    const rng = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let i = 0; i < 500; i++) {
      const [h, a] = generatePenalties(rng);
      expect(h).not.toBe(a);
    }
  });
});

describe('table', () => {
  const matches = [
    match('1', 1, 'a', 'b', 0, 1),
    match('2', 2, 'a', 'c', 5, 0),
    match('3', 3, 'b', 'c', 0, 1),
    match('4', 4, 'd', 'b', 1, 0),
    match('5', 5, 'd', 'a', null, null),
  ];
  const order = (teamIds: string[], games: Match[]) => computeStandings(teamIds, games).map((r) => r.teamId);

  it('ranks head-to-head above overall goal difference', () => {
    // a і b мають по 3 очки: загальна різниця краща в a, особисту зустріч виграв b.
    expect(order(['a', 'b', 'c', 'd'], matches.slice(0, 2)).slice(0, 2)).toEqual(['b', 'a']);
  });

  it('falls through head-to-head goal difference to the overall one', () => {
    // a і b двічі зіграли між собою 1:0 та 0:1 — вирішує загальна різниця.
    const games = [match('1', 1, 'a', 'b', 1, 0), match('2', 2, 'b', 'a', 1, 0), match('3', 3, 'b', 'c', 4, 0), match('4', 4, 'a', 'c', 1, 0)];
    expect(order(['a', 'b', 'c'], games)).toEqual(['b', 'a', 'c']);
    // Та сама пара, але в особистих зустрічах краща різниця в a.
    games[0] = match('1', 1, 'a', 'b', 3, 0);
    expect(order(['a', 'b', 'c'], games)).toEqual(['a', 'b', 'c']);
  });
  it('returns the last results oldest first and skips unplayed games', () => {
    expect(teamForm('a', matches)).toEqual(['L', 'W']);
    expect(teamForm('b', matches, 2)).toEqual(['L', 'L']);
  });

  it('covers the zones requested for 16 teams', () => {
    expect(league.zones.map((z) => [z.id, z.from, z.to])).toEqual([
      ['champions', 1, 2],
      ['europe', 3, 4],
      ['playoff', 13, 14],
      ['relegation', 15, 16],
    ]);
  });
});

describe('super cup and archive', () => {
  const played = () => {
    let state = run(initialState(), { type: 'generateSchedule' });
    state = run(state, { type: 'autoScore', ids: season(state).matches.map((m) => m.id) });
    state = run(state, { type: 'cupDraw', cupId: 'ukr-cup', round: 0 });
    for (let round = 0; round < 4; round++) state = run(state, { type: 'cupAutoRound', cupId: 'ukr-cup', round });
    return run(state, { type: 'superSetScore', field: 'homeGoals', value: 2 }, { type: 'superSetScore', field: 'awayGoals', value: 1 });
  };

  it('takes the runner-up when one team won both', () => {
    const table = computeStandings(['a', 'b', 'c'], [match('1', 1, 'a', 'b', 2, 0), match('2', 2, 'c', 'b', 1, 0)]);
    expect(superCupPair(table, 'c')).toEqual(['a', 'c']);
    expect(superCupPair(table, 'a')).toEqual(['a', 'c']);
    expect(superCupPair(table, null)).toBeNull();
  });

  it('archives the season and survives export/import', () => {
    let state = played();
    const before = season(state);
    const table = seasonTable(league, before);
    const tie = superCupTie(before, table)!;
    state = run(state, { type: 'endSeason' }, { type: 'cupAutoAll', cupId: 'playoff' }, { type: 'newSeason' });

    expect(state.history).toHaveLength(1);
    expect(state.history[0]).toMatchObject({
      startYear: 2026,
      leagueComplete: true,
      championId: table[0].teamId,
      cupWinnerId: cupWinner(before.cups['ukr-cup']),
      superCup: { winnerId: tie.homeId },
    });
    expect(season(state)).toMatchObject({ startYear: 2027, matches: [], superCup: null });
    expect(deserialize(serialize(state))).toEqual(state);

    const full = played();
    expect(deserialize(serialize(full))).toEqual(full);
  });

  it('does not archive an empty season', () => {
    expect(run(initialState(), { type: 'newSeason' }).history).toHaveLength(0);
  });

  it('upgrades a version 2 save, dropping the old tiebreak switch', () => {
    const current = JSON.parse(serialize(run(initialState(), { type: 'generateSchedule' })));
    delete current.state.strengths;
    const old = current.state.seasons['ukr-premier'];
    old.cup = { rounds: old.cups['ukr-cup'].rounds };
    delete old.cups;
    delete old.superPair;
    delete old.superAuto;
    delete current.state.customs;
    delete current.state.activeCustomId;
    current.state.rules = { tiebreak: 'goalDiff' };
    current.version = 2;
    const state = deserialize(JSON.stringify(current));
    expect(season(state).matches).toHaveLength(240);
    expect(season(state).superPair).toBeNull();
    expect(state.strengths).toEqual({});
    expect('rules' in state).toBe(false);
  });

  it('upgrades a version 1 save without losing matches', () => {
    const old = {
      app: 'football-manager',
      version: 1,
      state: {
        activeLeagueId: 'ukr-premier',
        seasons: {
          'ukr-premier': {
            leagueId: 'ukr-premier',
            startYear: 2026,
            currentRound: 1,
            matches: [match('1', 1, 'dynamo', 'shakhtar', 3, 1)],
          },
        },
      },
    };
    const state = deserialize(JSON.stringify(old));
    expect(season(state).matches).toHaveLength(1);
    expect(season(state).cups['ukr-cup'].rounds.map((r) => r.length)).toEqual([8, 4, 2, 1]);
    expect(state.history).toEqual([]);
  });

  it('rejects a damaged cup', () => {
    const text = serialize(initialState()).replace('"homePens": null', '"homePens": -1');
    expect(() => deserialize(text)).toThrow();
  });
});
