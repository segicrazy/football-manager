import { describe, expect, it } from 'vitest';
import { clubs, getTeam, nations } from '../data';
import { EVENTS, eventDef } from '../data/events';
import { eventOf, seedRating, type EventOp } from '../state/events';
import { initialState, reducer } from '../state/reducer';
import { winnerOf } from './cup';
import { drawGroups, leaguePhaseRounds } from './draw';
import { createEvent, eventWinner, isStageDone, stageTables } from './event';
import { euroPoints, expectedResult, fifaDelta, fifaPoints, fifaRanking, uefaRanking, uefaTotals } from './ratings';
import type { EuroEntries, GameState, GroupsStage } from './types';

const act = (state: GameState, id: string, ...ops: EventOp[]) => ops.reduce((s, op) => reducer(s, { type: 'event', id, op }), state);
const groups = (state: GameState, id: string, stage: string) => eventOf(state, id).stages[stage] as GroupsStage;
const NATIONAL = EVENTS.filter((e) => e.kind === 'national').map((e) => e.id);

const entriesFor = (id: string, withQualifying = true): EuroEntries => {
  const { main, qualifying } = eventDef(id).entrySizes!;
  const list = clubs.map((c) => c.id);
  return withQualifying
    ? { main: list.slice(0, main), qualifying: list.slice(main, main + qualifying), withQualifying }
    : { main: list.slice(0, 36), qualifying: [], withQualifying };
};

describe('nations', () => {
  it('has every ranked nation once, in six confederations', () => {
    expect(nations).toHaveLength(211);
    expect(new Set(nations.map((t) => t.id)).size).toBe(211);
    expect(new Set(nations.map((t) => t.confederation)).size).toBe(6);
    expect(nations.every((t) => t.strength >= 30 && t.strength <= 100)).toBe(true);
  });
});

describe('draws', () => {
  it('puts one team of each pot in a group and gives the short pot to the last groups', () => {
    const ids = Array.from({ length: 54 }, (_, i) => String(i));
    const result = drawGroups(ids, 12, Math.random);
    expect(result.map((g) => g.length)).toEqual([4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5]);
    result.forEach((g) => expect(new Set(g.map((id) => Math.floor(Number(id) / 12))).size).toBe(g.length));
  });

  for (const [pots, size, games, perPot] of [[4, 9, 8, 2], [6, 6, 6, 1], [4, 2, 4, 1], [6, 2, 6, 1]]) {
    it(`league phase ${pots}×${size}: ${games} rounds, ${perPot} rival(s) per pot, no repeats`, () => {
      const list = Array.from({ length: pots }, (_, p) => Array.from({ length: size }, (_, i) => `${p}-${i}`));
      const rounds = leaguePhaseRounds(list, Math.random);
      expect(rounds).toHaveLength(games);
      rounds.forEach((r) => expect(new Set(r.flat()).size).toBe(pots * size));
      for (const id of list.flat()) {
        const own = rounds.flat().filter((p) => p.includes(id));
        const rivals = own.map(([a, b]) => (a === id ? b : a));
        expect(new Set(rivals).size).toBe(games);
        expect(own.filter(([home]) => home === id)).toHaveLength(games / 2);
        list.forEach((_, p) => expect(rivals.filter((r) => r.startsWith(`${p}-`))).toHaveLength(perPot));
      }
    });
  }
});

describe('national tournaments', () => {
  const expected: Record<string, [number, number]> = {
    'world-cup': [48, 12],
    euro: [24, 6],
    'copa-america': [16, 4],
    'gold-cup': [16, 2],
    afcon: [24, 6],
    'asian-cup': [24, 6],
    'ofc-cup': [8, 2],
  };

  // Ліга націй має власні етапи — див. nations.test.ts.
  for (const id of NATIONAL.filter((x) => x !== 'nations')) {
    it(`${id}: qualifying and finals play through to a winner, repeatedly`, () => {
      for (let i = 0; i < 6; i++) {
        const qualified = act(initialState(), id, { type: 'autoQualifying' });
        const drawn = act(qualified, id, { type: 'draw', stage: 'groups' });
        const { groups: list } = groups(drawn, id, 'groups');
        const [teams, count] = expected[id];
        expect(list).toHaveLength(count);
        expect(new Set(list.flat()).size).toBe(teams);
        expect(list.flat()).toHaveLength(teams);
        const done = act(drawn, id, { type: 'autoAll' });
        const def = eventDef(id);
        def.stages.forEach((s) => expect(isStageDone(eventOf(done, id).stages[s.id]), `${id}/${s.id}`).toBe(true));
        expect(eventWinner(def, eventOf(done, id))).toBeTruthy();
      }
    });

    it(`${id}: finals by rating skip the qualifiers`, () => {
      const state = act(initialState(), id, { type: 'fillByRating' }, { type: 'draw', stage: 'groups' });
      expect(new Set(groups(state, id, 'groups').groups.flat()).size).toBe(expected[id][0]);
      expect(Object.keys(eventOf(state, id).stages)).toEqual(['groups']);
    });
  }

  it('keeps World Cup groups to two UEFA teams and one of any other confederation', () => {
    const state = act(initialState(), 'world-cup', { type: 'fillByRating' }, { type: 'draw', stage: 'groups' });
    for (const g of groups(state, 'world-cup', 'groups').groups) {
      const confs = g.map((t) => getTeam(t).confederation);
      expect(confs.filter((c) => c === 'UEFA').length).toBeLessThanOrEqual(2);
      const others = confs.filter((c) => c !== 'UEFA');
      expect(new Set(others).size).toBe(others.length);
    }
  });

  it('never pairs teams of one group in the first knockout round', () => {
    for (let i = 0; i < 20; i++) {
      const state = act(initialState(), 'world-cup', { type: 'fillByRating' }, { type: 'draw', stage: 'groups' }, { type: 'autoStage', stage: 'groups' }, { type: 'draw', stage: 'ko' });
      const event = eventOf(state, 'world-cup');
      const ko = event.stages.ko;
      if (ko.kind !== 'cup') throw new Error();
      expect(new Set(ko.cup.entrants[0]).size).toBe(32);
      const groupOf = (t: string) => groups(state, 'world-cup', 'groups').groups.findIndex((g) => g.includes(t));
      ko.cup.rounds[0].forEach((t) => expect(groupOf(t.homeId!)).not.toBe(groupOf(t.awayId!)));
    }
  });

  it('locks a stage once the next is drawn and unlocks it when that draw is cancelled', () => {
    let s = act(initialState(), 'ofc-cup', { type: 'fillByRating' }, { type: 'draw', stage: 'groups' }, { type: 'autoStage', stage: 'groups' }, { type: 'draw', stage: 'ko' });
    const id = groups(s, 'ofc-cup', 'groups').matches[0].id;
    const op: EventOp = { type: 'clearScore', stage: 'groups', id };
    expect(act(s, 'ofc-cup', op)).toBe(s);
    s = act(s, 'ofc-cup', { type: 'undraw', stage: 'ko' }, op);
    expect(groups(s, 'ofc-cup', 'groups').matches[0].homeGoals).toBeNull();
  });
});

describe('FIFA ranking', () => {
  const score = (h: number, a: number, hp: number | null = null, ap: number | null = null) => ({ homeGoals: h, awayGoals: a, homePens: hp, awayPens: ap });

  it('follows P = P0 + I (W − We)', () => {
    expect(expectedResult(1500, 1500)).toBe(0.5);
    expect(expectedResult(2100, 1500)).toBeCloseTo(10 / 11, 10);
    expect(fifaDelta(1500, 1500, 25, score(2, 0))).toEqual([12.5, -12.5]);
    expect(fifaDelta(2100, 1500, 40, score(0, 1))).toEqual([-36.36, 36.36]);
    expect(fifaDelta(1500, 1500, 25, score(1, 1))).toEqual([0, 0]);
    expect(fifaDelta(1500, 1500, 40, score(1, 1, 4, 3), true)).toEqual([10, 0]);
    expect(fifaDelta(1500, 1500, 40, score(0, 1), true)).toEqual([0, 20]);
  });

  it('returns to the start when results are edited back or the tournament is reset', () => {
    const start = initialState();
    const played = act(start, 'euro', { type: 'autoAll' });
    expect(Object.keys(played.fifa.points).length).toBeGreaterThan(40);
    const reset = act(played, 'euro', { type: 'reset' });
    nations.forEach((t) => expect(fifaPoints(reset, t.id)).toBeCloseTo(fifaPoints(start, t.id), 6));
  });

  it('keeps points in the next edition and shows moves against the previous matchday', () => {
    const played = act(initialState(), 'euro', { type: 'autoAll' });
    const rows = fifaRanking(played);
    expect(rows.some((r) => r.move > 0) && rows.some((r) => r.move < 0)).toBe(true);
    expect(rows.reduce((sum, r) => sum + r.move, 0)).toBe(0);
    const next = act(played, 'euro', { type: 'newEdition' });
    expect(next.fifa.points).toEqual(played.fifa.points);
    expect(eventOf(next, 'euro').edition).toBe(2032);
    expect(next.eventHistory[0].winnerId).toBe(eventWinner(eventDef('euro'), eventOf(played, 'euro')));
  });

  it('counts a score typed in two steps once', () => {
    let s = act(initialState(), 'ofc-cup', { type: 'fillByRating' }, { type: 'draw', stage: 'groups' });
    const m = groups(s, 'ofc-cup', 'groups').matches[0];
    const type = (side: 'home' | 'away', goals: number | null): EventOp => ({ type: 'score', stage: 'groups', id: m.id, side, goals });
    s = act(s, 'ofc-cup', type('home', 1), type('away', 0), type('home', 3));
    const [home] = fifaDelta(fifaPoints(initialState(), m.homeId), fifaPoints(initialState(), m.awayId), 35 * 0.3, score(3, 0)); // вага Океанії
    expect(fifaPoints(s, m.homeId) - fifaPoints(initialState(), m.homeId)).toBeCloseTo(home, 2);
  });
});

describe('European cups', () => {
  for (const id of ['ucl', 'uel', 'uecl']) {
    for (const withQualifying of [true, false]) {
      it(`${id}: ${withQualifying ? 'with' : 'without'} qualifying plays to a winner`, () => {
        const entries = entriesFor(id, withQualifying);
        const done = act(initialState(), id, { type: 'entries', entries }, { type: 'autoAll' });
        const event = eventOf(done, id);
        const league = groups(done, id, 'l');
        expect(new Set(league.groups[0]).size).toBe(36);
        expect(league.matches).toHaveLength((36 * (id === 'uecl' ? 6 : 8)) / 2);
        expect(eventWinner(eventDef(id), event)).toBeTruthy();
        const ko = event.stages.ko;
        if (ko.kind !== 'cup') throw new Error();
        const table = stageTables(league, 'goals')[0].map((r) => r.teamId);
        // Перша вісімка вступає в 1/8 і приймає матч-відповідь.
        expect([...ko.cup.rounds[1].map((t) => t.awayId)].sort()).toEqual(table.slice(0, 8).sort());
        // Стики: 9/10 — 23/24 і так далі.
        ko.cup.rounds[0].forEach((t) => {
          const [weak, strong] = [table.indexOf(t.homeId!), table.indexOf(t.awayId!)];
          expect(Math.floor(weak / 2) + Math.floor(strong / 2)).toBe(15);
        });
      });
    }
  }

  it('refuses to draw until every place is taken', () => {
    const entries = { ...entriesFor('ucl'), qualifying: [] };
    // Стартовий сезон уже з реальним жеребом, тому перевіряємо наступний.
    const start = initialState();
    start.events.ucl = createEvent(eventDef('ucl'), 2027);
    const state = act(start, 'ucl', { type: 'entries', entries }, { type: 'autoAll' });
    expect(eventOf(state, 'ucl').stages).toEqual({});
  });

  it('gives points for results, places and rounds', () => {
    const done = act(initialState(), 'ucl', { type: 'entries', entries: entriesFor('ucl', false) }, { type: 'autoAll' });
    const event = eventOf(done, 'ucl');
    const points = euroPoints(event);
    const table = stageTables(groups(done, 'ucl', 'l'), 'goals')[0];
    // 25-те місце і нижче: 6 балів за участь + 2 за перемогу + 1 за нічию.
    const last = table[35];
    expect(points[last.teamId]).toBe(6 + 2 * last.won + last.drawn);
    // Переможець турніру: місце, результати й чотири раунди по 1.5.
    const winner = eventWinner(eventDef('ucl'), event)!;
    const place = table.findIndex((r) => r.teamId === winner) + 1;
    const ko = event.stages.ko;
    if (ko.kind !== 'cup') throw new Error();
    let expected = 6 + Math.max(0, 25 - place) * 0.5 + 2 * table[place - 1].won + table[place - 1].drawn + 6;
    // Матчі стикового раунду теж дають бали.
    ko.cup.rounds.flat().forEach((t) => {
      if (t.homeId !== winner && t.awayId !== winner) return;
      const own = t.homeId === winner ? [t.homeGoals, t.homeGoals2] : [t.awayGoals, t.awayGoals2];
      const rival = t.homeId === winner ? [t.awayGoals, t.awayGoals2] : [t.homeGoals, t.homeGoals2];
      own.forEach((g, i) => {
        if (g != null) expected += g > rival[i]! ? 2 : g === rival[i] ? 1 : 0;
      });
      expect(winnerOf(t)).toBe(winner);
    });
    expect(points[winner]).toBe(expected);
  });

  it('starts club coefficients and FIFA points at zero and keeps a finished season in the sum', () => {
    const start = initialState();
    expect(Object.keys(uefaTotals(start))).toHaveLength(0);
    expect(fifaRanking(start).every((r) => r.points === 0)).toBe(true);
    const done = act(start, 'uecl', { type: 'entries', entries: entriesFor('uecl') }, { type: 'autoAll' });
    const next = act(done, 'uecl', { type: 'newEdition' });
    expect(uefaRanking(done).some((r) => r.move !== 0)).toBe(true);
    const team = eventWinner(eventDef('uecl'), eventOf(done, 'uecl'))!;
    // Ело перераховується з матчів, тому архівний сезон дає ті самі бали, що й поточний.
    expect(uefaTotals(done)[team]).toBeGreaterThan(0);
    expect(uefaTotals(next)[team]).toBe(uefaTotals(done)[team]);
  });

  it('seeds by coefficient, then by strength', () => {
    const rating = seedRating(initialState(), eventDef('ucl'));
    expect(rating('real-madrid')).toBeGreaterThan(rating('chelsea'));
  });
});
