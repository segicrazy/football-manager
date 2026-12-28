import { describe, expect, it } from 'vitest';
import { clubs, getLeague, leagues, nations, teams } from '../data';
import { COUNTRIES } from '../data/countries';
import { createSeason, initialState, reducer, type Action } from '../state/reducer';
import { eventOf } from '../state/events';
import { deserialize, serialize } from '../state/save';
import type { GameState } from './types';
import { allocate, CAPACITY, championsSlots } from './access';
import { countryTable } from './countryRanking';
import { isLeagueComplete, seasonTable } from './season';
import { winnerOf } from './cup';
import { squadOf } from './rotation';

const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state);

const playSeason = (state: GameState, leagueId: string): GameState => {
  state = run(state, { type: 'openCountry', leagueId }, { type: 'generateSchedule' });
  state = run(state, { type: 'autoScore', ids: state.seasons[leagueId].matches.map((m) => m.id) });
  // Двоетапні ліги: після першого етапу з'являються матчі другого.
  if (getLeague(leagueId).split) state = run(state, { type: 'autoScore', ids: state.seasons[leagueId].matches.filter((m) => m.homeGoals === null).map((m) => m.id) });
  state = run(state, { type: 'endSeason' });
  if (state.seasons[leagueId].cups.playoff) state = run(state, { type: 'cupAutoAll', cupId: 'playoff' });
  return run(state, { type: 'newSeason' });
};

describe('data', () => {
  it('has 53 associations, unique ids and a second division under every league', () => {
    expect(COUNTRIES).toHaveLength(53);
    expect(new Set(clubs.map((c) => c.id)).size).toBe(clubs.length);
    expect(clubs.some((c) => nations.some((n) => n.id === c.id))).toBe(false);
    for (const country of COUNTRIES) {
      const league = getLeague(country.leagueId);
      expect(squadOf({}, country.top).sort(), country.id).toEqual([...league.teamIds].sort());
      expect(league.teamIds.length, country.id).toBeGreaterThanOrEqual(8);
    }
  });
});

describe('promotion and relegation', () => {
  it.each([...leagues.keys()])('%s keeps its size through three seasons and moves clubs both ways', (leagueId) => {
    let state = initialState();
    const size = getLeague(leagueId).teamIds.length;
    for (let i = 0; i < 3; i++) {
      state = playSeason(state, leagueId);
      const season = state.seasons[leagueId];
      const summary = state.history.at(-1)!;
      expect(season.startYear).toBe(2027 + i);
      expect(new Set(season.teamIds).size).toBe(size);
      expect(summary.moved!.relegated.length).toBe(summary.moved!.promoted.length);
      expect(summary.moved!.relegated.some((id) => season.teamIds.includes(id))).toBe(false);
      expect(summary.moved!.promoted.every((id) => season.teamIds.includes(id) && !teams.get(id)!.reserve)).toBe(true);
    }
    expect(deserialize(serialize(state))).toEqual(state);
  });

  it('waits for the play-off before the next season and locks the finished table', () => {
    let state = run(initialState(), { type: 'generateSchedule' });
    state = run(state, { type: 'autoScore', ids: state.seasons['ukr-premier'].matches.map((m) => m.id) }, { type: 'newSeason' });
    const season = state.seasons['ukr-premier'];
    expect(season.startYear).toBe(2026);
    expect(season.cups.playoff.rounds[0]).toHaveLength(2);
    expect(run(state, { type: 'newSeason' })).toBe(state);
    expect(run(state, { type: 'clearScore', id: season.matches[0].id })).toBe(state);
    const done = run(state, { type: 'cupAutoAll', cupId: 'playoff' });
    expect(done.seasons['ukr-premier'].cups.playoff.rounds[0].every((t) => winnerOf(t))).toBe(true);
    expect(run(done, { type: 'newSeason' }).seasons['ukr-premier'].startYear).toBe(2027);
    expect(run(state, { type: 'cancelRotation' }).seasons['ukr-premier'].rotation).toBeNull();
  });

  it('builds cups for the promoted squad', () => {
    let state = playSeason(initialState(), 'por-primeira');
    const season = state.seasons['por-primeira'];
    const entrants = season.cups['por-taca'].entrants.flat();
    expect(season.teamIds.every((id) => entrants.includes(id))).toBe(true);
    expect(createSeason('por-primeira', 2028, undefined, state.moves).teamIds.sort()).toEqual([...season.teamIds].sort());
  });
});

describe('access to European cups', () => {
  it('starts from the real five-year table', () => {
    const table = countryTable(initialState(), 2025);
    expect(table.slice(0, 10).map((r) => r.id)).toEqual(['england', 'italy', 'spain', 'germany', 'france', 'portugal', 'netherlands', 'belgium', 'turkey', 'czechia']);
    expect(table.find((r) => r.id === 'ukraine')).toMatchObject({ rank: 23, total: 25.912 });
    expect(championsSlots(1)).toHaveLength(4);
    expect(championsSlots(23)).toEqual([1]);
  });

  it('fills all three cups with different clubs and plays them out', () => {
    let state = initialState();
    for (const country of COUNTRIES) state = playSeason(state, country.leagueId);
    const { entries, estimated } = allocate(state, 2026);
    expect(estimated).toEqual([]);
    const all = Object.values(entries).flatMap((e) => [...e.main, ...e.qualifying]);
    expect(new Set(all).size).toBe(all.length);
    for (const id of ['ucl', 'uel', 'uecl'] as const) {
      expect(entries[id].main).toHaveLength(CAPACITY[id].main);
      expect(entries[id].qualifying).toHaveLength(CAPACITY[id].rounds.reduce((a, b) => a + b, 0));
    }
    const champion = state.history.find((s) => s.leagueId === 'eng-premier')!.championId!;
    expect(entries.ucl.main).toContain(champion);
    state = reducer(state, { type: 'event', id: 'ucl', op: { type: 'fillFromLeagues' } });
    for (const id of ['ucl', 'uel', 'uecl']) state = reducer(state, { type: 'event', id, op: { type: 'autoAll' } });
    expect(eventOf(state, 'uecl').stages.ko).toBeDefined();
    const later = countryTable(state, 2026);
    expect(later.find((r) => r.id === 'england')!.seasons[4]).toBeGreaterThan(0);
    // Сан-Марино не має клубів у стартовому жеребі, а кваліфікація 2026/27 не грається.
    expect(later.find((r) => r.id === 'san-marino')!.seasons[4]).toBe(0);
    state = reducer(state, { type: 'event', id: 'ucl', op: { type: 'newEdition' } });
    expect(countryTable(state, 2026).find((r) => r.id === 'england')!.seasons[4]).toBeCloseTo(later.find((r) => r.id === 'england')!.seasons[4], 3);
    expect(deserialize(serialize(state))).toEqual(state);
  });
});

describe('clean-slate ratings', () => {
  it('lets Russia play and never goes below zero', () => {
    let state = reducer(initialState(), { type: 'event', id: 'world-cup', op: { type: 'autoQualifying' } });
    const russia = nations.find((t) => t.name === 'Росія')!.id;
    const q = eventOf(state, 'world-cup').stages;
    const inQualifying = ['uefa1', 'uefa2'].flatMap((id) => (q[id].kind === 'groups' ? q[id].groups.flat() : []));
    expect(inQualifying).toContain(russia);
    expect(new Set(inQualifying).size).toBe(nations.filter((t) => t.confederation === 'UEFA').length);
    expect(Object.values(state.fifa.points).every((p) => p >= 0)).toBe(true);
    state = reducer(state, { type: 'event', id: 'world-cup', op: { type: 'reset' } });
    expect(Object.values(state.fifa.points).every((p) => Math.abs(p) < 1e-6)).toBe(true);
  });
});

describe('the real starting season and the ones after it', () => {
  const CUPS = ['ucl', 'uel', 'uecl'] as const;
  const playCups = (state: GameState) => CUPS.reduce((s, id) => run(s, { type: 'event', id, op: { type: 'autoAll' } }), state);

  it('preloads the real league phases of 2026/27', () => {
    const state = initialState();
    for (const id of CUPS) {
      const event = eventOf(state, id);
      const stage = event.stages.l;
      expect(event.edition).toBe(2026);
      if (stage.kind !== 'groups') throw new Error('no league phase');
      expect(new Set(stage.groups[0]).size, id).toBe(36);
      expect(stage.matches).toHaveLength(id === 'uecl' ? 108 : 144);
      expect(stage.matches.every((m) => m.homeGoals === null && m.homeId !== m.awayId)).toBe(true);
      for (const club of stage.groups[0]) expect(stage.matches.filter((m) => m.homeId === club || m.awayId === club)).toHaveLength(id === 'uecl' ? 6 : 8);
    }
    const everyone = CUPS.flatMap((id) => eventOf(state, id).entries!.main);
    expect(new Set(everyone).size).toBe(108);
  });

  it('simulates every league, rolls over and fills every quota twice', () => {
    let state = initialState();
    for (const year of [2026, 2027]) {
      state = playCups(run(state, { type: 'simulateAll' }));
      expect(CUPS.every((id) => eventOf(state, id).stages.ko)).toBe(true);
      state = run(state, { type: 'newEuropeanSeason' });
      const all: string[] = [];
      for (const id of CUPS) {
        const event = eventOf(state, id);
        expect(event.edition, id).toBe(year + 1);
        expect(event.entries!.main, id).toHaveLength(CAPACITY[id].main);
        expect(event.entries!.qualifying, id).toHaveLength(CAPACITY[id].rounds.reduce((a, b) => a + b, 0));
        all.push(...event.entries!.main, ...event.entries!.qualifying);
      }
      expect(new Set(all).size).toBe(all.length);
      expect(state.seasons['eng-premier'].startYear).toBe(year + 1);
    }
    state = playCups(state);
    for (const id of CUPS) {
      const stage = eventOf(state, id).stages.l;
      expect(stage.kind === 'groups' && stage.groups[0].length, id).toBe(36);
    }
    expect(deserialize(serialize(state))).toEqual(state);
  }, 60_000);

  it('leaves starred countries for the player', () => {
    const state = run(initialState(), { type: 'toggleFavorite', countryId: 'england' }, { type: 'simulateAll' });
    expect(state.seasons['eng-premier']?.matches.some((m) => m.homeGoals !== null)).toBeFalsy();
  });
});

describe('two-stage leagues', () => {
  it.each([...leagues.values()].filter((l) => l.split).map((l) => l.id))('%s splits after the first stage and finishes', (leagueId) => {
    let state = run(initialState(), { type: 'openCountry', leagueId }, { type: 'generateSchedule' });
    const league = getLeague(leagueId);
    expect(league.split!.reduce((n, g) => n + g.size, 0)).toBe(league.teamIds.length);
    const play = () => (state = run(state, { type: 'autoScore', ids: state.seasons[leagueId].matches.filter((m) => m.homeGoals === null).map((m) => m.id) }));
    play();
    expect(isLeagueComplete(league, state.seasons[leagueId])).toBe(false);
    play();
    const season = state.seasons[leagueId];
    expect(isLeagueComplete(league, season)).toBe(true);
    const table = seasonTable(league, season);
    expect(table.map((r) => r.group)).toEqual(league.split!.flatMap((g, i) => Array<number>(g.size).fill(i)));
    expect(deserialize(serialize(state))).toEqual(state);
  });
});
