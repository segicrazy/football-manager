import { describe, expect, it } from 'vitest';
import v4Save from '../state/fixtures/save-v4.json?raw';
import { getLeague, getTeam, teams } from '../data';
import { COUNTRIES, superFour } from '../data/countries';
import { initialState, reducer, type Action } from '../state/reducer';
import { deserialize, serialize } from '../state/save';
import { cupRunnerUp, cupWinner, winnerOf } from './cup';
import { CUP_SIZES, type CustomDraft } from './custom';
import { generateSchedule, roundCount } from './schedule';
import { seasonTable } from './season';
import { allGames, computeTeamStats, headToHead } from './stats';
import { computeStandings } from './standings';
import type { GameState, SeasonSummary } from './types';

const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state);
const ids = [...teams.keys()];
const draft = (patch: Partial<CustomDraft>): CustomDraft => ({
  name: 'Тест', category: 'clubs', format: 'league', legs: 1, teamIds: ids.slice(0, 7), teams: [], zonesTop: 1, zonesBottom: 1, includeInStats: false, ...patch,
});
const all = { competition: 'all' as const, season: 'all' as const };
const roundTrip = (s: GameState) => expect(deserialize(serialize(s, 0))).toEqual(s);

describe('top European leagues', () => {
  it.each([
    ['esp-laliga', 20, 38, [[1, 4], [5, 5], [6, 6], [18, 20]]],
    ['ger-bundesliga', 18, 34, [[1, 4], [5, 5], [6, 6], [16, 16], [17, 18]]],
    ['ita-seriea', 20, 38, [[1, 4], [5, 5], [6, 6], [18, 20]]],
    ['fra-ligue1', 18, 34, [[1, 3], [4, 4], [5, 5], [6, 6], [16, 16], [17, 18]]],
  ])('%s has the right size, calendar and zones', (id, size, rounds, zones) => {
    const league = getLeague(id);
    expect(league.teamIds).toHaveLength(size);
    expect(league.zones.map((z) => [z.from, z.to])).toEqual(zones);
    const state = run(initialState(), { type: 'openCountry', leagueId: id }, { type: 'generateSchedule' });
    expect(Math.max(...state.seasons[id].matches.map((m) => m.round))).toBe(rounds);
    expect(state.seasons[id].matches).toHaveLength(size * (size - 1));
    roundTrip(state);
  });

  it('has a unique id and short code for every team', () => {
    const rows = new Set(ids);
    expect(rows.size).toBe(ids.length);
    for (const team of teams.values()) {
      expect(team.code.length, team.id).toBeLessThanOrEqual(3);
      expect(team.strength).toBeGreaterThan(0);
    }
    const perCountry = COUNTRIES.map((c) => getLeague(c.leagueId).teamIds.every((id) => getTeam(id).country === c.id));
    expect(perCountry.every(Boolean)).toBe(true);
  });

  it.each(COUNTRIES.map((c) => [c.id, c.leagueId]))('%s plays a full season with every trophy', (_, leagueId) => {
    let state = run(initialState(), { type: 'openCountry', leagueId }, { type: 'generateSchedule' });
    const season = () => state.seasons[leagueId];
    const country = COUNTRIES.find((c) => c.leagueId === leagueId)!;
    state = run(state, { type: 'autoScore', ids: season().matches.map((m) => m.id) });
    for (const def of country.cups) {
      state = run(state, { type: 'cupAutoAll', cupId: def.id });
      expect(cupWinner(season().cups[def.id]), def.id).not.toBeNull();
    }
    const { superCup } = country;
    if (superCup?.format === 'four') state = run(state, { type: 'cupAutoAll', cupId: superCup.id });
    else if (superCup) state = run(state, { type: 'superAutoScore' }, { type: 'superAutoPens' });
    // Зі стиковими матчами перший «новий сезон» лише проводить жереб переходів.
    state = run(state, { type: 'endSeason' });
    if (season().cups.playoff) state = run(state, { type: 'cupAutoAll', cupId: 'playoff' });
    roundTrip(state);
    state = run(state, { type: 'newSeason' });
    if (superCup) expect(state.history[0].superCup?.winnerId).toBeTruthy();
    expect(season().teamIds).toHaveLength(getLeague(leagueId).teamIds.length);
    expect(season().startYear).toBe(2027);
    roundTrip(state);
  });

  it('pairs the Spanish final four as in reality and replaces duplicates from the table', () => {
    const state = run(initialState(), { type: 'openCountry', leagueId: 'esp-laliga' });
    const first = state.seasons['esp-laliga'].cups['esp-super'].rounds[0];
    expect(first.map((t) => [t.homeId, t.awayId])).toEqual([['barcelona', 'atletico'], ['real-sociedad', 'real-madrid']]);
    const table = ['a', 'b', 'c', 'd', 'e'].map((teamId) => ({ teamId })) as SeasonSummary['table'];
    const summary = { table, cupWinnerId: 'a', cupFinalistId: 'b' } as SeasonSummary;
    expect(superFour(summary)).toEqual(['a', 'd', 'c', 'b']);
  });

  it('seeds the next Supercopa from the finished season and keeps its clubs out of the first cup round', () => {
    let state = run(initialState(), { type: 'openCountry', leagueId: 'esp-laliga' }, { type: 'generateSchedule' });
    const season = () => state.seasons['esp-laliga'];
    state = run(state, { type: 'autoScore', ids: season().matches.map((m) => m.id) }, { type: 'cupAutoAll', cupId: 'esp-copa' });
    const table = seasonTable(getLeague('esp-laliga'), season());
    const finalists = [cupWinner(season().cups['esp-copa']), cupRunnerUp(season().cups['esp-copa'])];
    state = run(state, { type: 'newSeason' });
    const four = season().cups['esp-super'].rounds[0].flatMap((t) => [t.homeId, t.awayId]);
    expect(four).toEqual(expect.arrayContaining([table[0].teamId, table[1].teamId, ...finalists]));
    expect(season().cups['esp-copa'].entrants[1]).toEqual(four);
    expect(season().cups['esp-copa'].entrants[0].some((id) => four.includes(id))).toBe(false);
  });

  it('lets the Copa semi-finals be one or two matches until they are played', () => {
    let state = run(initialState(), { type: 'openCountry', leagueId: 'esp-laliga' });
    const semi = () => state.seasons['esp-laliga'].cups['esp-copa'].rounds[4][0];
    state = run(state, { type: 'cupSetLegs', cupId: 'esp-copa', round: 4, legs: 1 });
    expect(semi().legs).toBeUndefined();
    state = run(state, { type: 'cupSetLegs', cupId: 'esp-copa', round: 4, legs: 2 }, { type: 'cupAutoAll', cupId: 'esp-copa' });
    const played = semi();
    state = run(state, { type: 'cupSetLegs', cupId: 'esp-copa', round: 4, legs: 1 });
    expect(semi()).toBe(played);
    expect(winnerOf(played)).not.toBeNull();
  });
});

describe('large and odd constructor tournaments', () => {
  it('schedules every league size with one resting team when odd', () => {
    for (const n of [...Array.from({ length: 30 }, (_, i) => i + 2), 63, 129, 255, 256]) {
      const list = Array.from({ length: n }, (_, i) => 't' + i);
      const matches = generateSchedule(list, Math.random, 2);
      expect(matches).toHaveLength(n * (n - 1));
      expect(new Set(matches.map((m) => m.id)).size).toBe(matches.length);
      const perRound = new Map<number, string[]>();
      for (const m of matches) perRound.set(m.round, [...(perRound.get(m.round) ?? []), m.homeId, m.awayId]);
      expect(perRound.size).toBe(roundCount(n, 2));
      for (const playing of perRound.values()) {
        expect(new Set(playing).size).toBe(playing.length);
        expect(playing.length).toBe(n - (n % 2));
      }
    }
  });

  it('keeps a played 256-team double league within localStorage limits', () => {
    let state = run(initialState(), { type: 'createCustom', draft: draft({ teamIds: ids.slice(0, 256), legs: 2 }) });
    state = run(state, { type: 'autoScore', ids: state.customs[0].matches.map((m) => m.id) });
    const text = serialize(state, 0);
    expect(state.customs[0].matches).toHaveLength(65280);
    expect(text.length).toBeLessThan(2_000_000);
    expect(deserialize(text)).toEqual(state);
    expect(computeStandings(state.customs[0].teamIds, state.customs[0].matches)).toHaveLength(256);
  });

  it('keeps edited match ids through packing', () => {
    let state = run(initialState(), { type: 'createCustom', draft: draft({}) });
    const { id, homeId, awayId } = state.customs[0].matches[0];
    state = run(state, { type: 'updatePair', id, homeId: awayId, awayId: homeId });
    roundTrip(state);
  });

  it('only accepts power-of-two cups and finishes the biggest one', () => {
    expect(run(initialState(), { type: 'createCustom', draft: draft({ format: 'cup' }) }).customs).toHaveLength(0);
    expect(CUP_SIZES.at(-1)).toBe(256);
    let state = run(initialState(), { type: 'createCustom', draft: draft({ format: 'cup', teamIds: ids.slice(0, 256) }) });
    state = run(state, { type: 'cupAutoAll', cupId: state.customs[0].id });
    expect(cupWinner(state.customs[0].cup!)).not.toBeNull();
    roundTrip(state);
  });
});

describe('constructor in statistics', () => {
  it('adds matches only while the switch is on', () => {
    let state = run(initialState(), { type: 'createCustom', draft: draft({ teamIds: ['dynamo', 'bayern', 'inter'] }) });
    state = run(state, { type: 'autoScore', ids: state.customs[0].matches.map((m) => m.id) });
    const played = () => computeTeamStats(state, ['bayern'], all).get('bayern')!;
    expect(played().played).toBe(0);
    state = run(state, { type: 'setCustomStats', id: state.customs[0].id, value: true });
    expect(played().played).toBe(2);
    expect(played().points).toBe(3 * played().won + played().drawn);
    expect(headToHead(state, 'bayern', 'inter').games).toHaveLength(1);
    expect(computeTeamStats(state, ['bayern'], { ...all, tournament: 'ger-bundesliga' }).get('bayern')!.played).toBe(0);
    expect(computeTeamStats(state, ['bayern'], { ...all, tournament: state.customs[0].id }).get('bayern')!.played).toBe(2);
    roundTrip(state);
    state = run(state, { type: 'deleteCustom', id: state.customs[0].id });
    expect(allGames(state)).toHaveLength(0);
  });

  it('upgrades a version 4 save with constructor tournaments as isolated', () => {
    const state = run(initialState(), { type: 'createCustom', draft: draft({}) });
    const old = JSON.parse(serialize(state));
    old.version = 4;
    old.state.customs = state.customs.map(({ includeInStats: _a, startYear: _b, ...rest }) => rest);
    expect(deserialize(JSON.stringify(old)).customs[0]).toEqual({ ...state.customs[0], includeInStats: false, startYear: 2026 });
  });
});

describe('save written by the published version 4', () => {
  it('loads with its seasons, history and constructor tournaments intact', () => {
    const state = deserialize(v4Save);
    expect(state.history).toHaveLength(1);
    expect(Object.keys(state.seasons).sort()).toEqual(['eng-premier', 'ukr-premier']);
    const [league, cup] = state.customs;
    expect([league.format, cup.format].sort()).toEqual(['cup', 'league']);
    expect(state.customs.every((c) => !c.includeInStats)).toBe(true);
    roundTrip(state);
    const next = run(state, { type: 'openCountry', leagueId: 'ita-seriea' }, { type: 'openCustom', id: state.customs[0].id }, { type: 'resetCustom' });
    roundTrip(next);
  });
});
