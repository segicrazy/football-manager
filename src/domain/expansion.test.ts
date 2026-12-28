import { squadOf } from './rotation';
import { describe, expect, it } from 'vitest';
import { getLeague, teams } from '../data';
import { COUNTRIES } from '../data/countries';
import v3Save from '../state/fixtures/save-v3.json?raw';
import { initialState, reducer, type Action } from '../state/reducer';
import { deserialize, serialize } from '../state/save';
import { aggregate, createBracket, cupWinner, drawCupRound, setScore, winnerOf } from './cup';
import { createCustom, customZones, type CustomDraft } from './custom';
import { seasonTable, superCupTie } from './season';
import { computeTeamStats } from './stats';
import { computeStandings } from './standings';
import type { GameState, Match } from './types';

const run = (state: GameState, ...actions: Action[]) => actions.reduce(reducer, state);
const england = (s: GameState) => s.seasons['eng-premier'];
const openEngland = () => run(initialState(), { type: 'openCountry', leagueId: 'eng-premier' });
const ids = [...teams.keys()];
const draft = (patch: Partial<CustomDraft>): CustomDraft => ({
  name: 'Тест',
  category: 'clubs',
  format: 'league',
  legs: 1,
  teamIds: ids.slice(0, 6),
  teams: [],
  zonesTop: 2,
  zonesBottom: 1,
  includeInStats: false,
  ...patch,
});
const roundTrip = (s: GameState) => expect(deserialize(serialize(s))).toEqual(s);

describe('England', () => {
  it('has a 38-round Premier League with the official zones', () => {
    const state = run(openEngland(), { type: 'generateSchedule' });
    expect(getLeague('eng-premier').teamIds).toHaveLength(20);
    expect(england(state).matches).toHaveLength(380);
    expect(Math.max(...england(state).matches.map((m) => m.round))).toBe(38);
    expect(getLeague('eng-premier').zones.map((z) => [z.from, z.to])).toEqual([[1, 4], [5, 5], [18, 20]]);
    roundTrip(state);
  });

  it('ranks by goal difference before head-to-head', () => {
    const m = (id: string, homeId: string, awayId: string, h: number, a: number): Match => ({ id, round: 1, homeId, awayId, homeGoals: h, awayGoals: a });
    const games = [m('1', 'a', 'b', 1, 0), m('2', 'b', 'c', 5, 0)];
    expect(computeStandings(['a', 'b', 'c'], games, undefined, 'goals')[0].teamId).toBe('b');
    expect(computeStandings(['a', 'b', 'c'], games)[0].teamId).toBe('a');
  });

  it('plays the FA Cup with Premier League clubs joining in round three', () => {
    let state = openEngland();
    const premier = new Set(getLeague('eng-premier').teamIds);
    const cup = () => england(state).cups['eng-fa-cup'];
    expect(cup().entrants[0]).toHaveLength(80);
    expect(cup().entrants[0].some((id) => premier.has(id))).toBe(false);
    expect(cup().entrants[2].filter((id) => premier.has(id))).toHaveLength(20);
    state = run(state, { type: 'cupAutoAll', cupId: 'eng-fa-cup' });
    expect(cup().rounds.map((r) => r.length)).toEqual([40, 20, 32, 16, 8, 4, 2, 1]);
    expect(cup().rounds.flat().every((t) => winnerOf(t))).toBe(true);
    roundTrip(state);
  });

  it('plays the EFL Cup with all 92 league clubs and two-legged semi-finals', () => {
    let state = openEngland();
    const cup = () => england(state).cups['eng-efl-cup'];
    const all = cup().entrants.flat();
    expect(new Set(all).size).toBe(92);
    expect(all).toHaveLength(92);
    state = run(state, { type: 'cupAutoAll', cupId: 'eng-efl-cup' });
    expect(cup().rounds[6].every((t) => t.legs === 2 && aggregate(t))).toBe(true);
    expect(cupWinner(cup())).not.toBeNull();
    roundTrip(state);
  });

  it('opens the season with the Community Shield and seeds the next one from the last', () => {
    let state = openEngland();
    expect(england(state).superAuto).toEqual(['arsenal', 'man-city']);
    state = run(state, { type: 'generateSchedule' });
    state = run(state, { type: 'autoScore', ids: england(state).matches.map((m) => m.id) });
    state = run(state, { type: 'cupAutoAll', cupId: 'eng-fa-cup' }, { type: 'superAutoScore' });
    const table = seasonTable(getLeague('eng-premier'), england(state));
    const holder = cupWinner(england(state).cups['eng-fa-cup'])!;
    state = run(state, { type: 'newSeason' });
    const champion = table[0].teamId;
    expect(england(state).superAuto).toEqual([champion, holder === champion ? table[1].teamId : holder]);
    expect(superCupTie(england(state), seasonTable(getLeague('eng-premier'), england(state)))!.homeId).toBe(champion);
    expect(state.history[0]).toMatchObject({ leagueId: 'eng-premier', cupWinnerId: holder });
    // Україна лишилась у своєму сезоні.
    expect(state.seasons['ukr-premier'].startYear).toBe(2026);
    roundTrip(state);
  });

  it('gives every country cup a consistent field', () => {
    for (const country of COUNTRIES) {
      for (const def of country.cups) {
        const cup = def.create({ squad: (division) => squadOf({}, division) });
        let winners = 0;
        cup.rounds.forEach((ties, r) => {
          expect(winners + cup.entrants[r].length, `${def.id} round ${r}`).toBe(2 * ties.length);
          winners = ties.length;
        });
      }
    }
  });
});

describe('constructor', () => {
  it('builds a bracket for every size from 2 to 64', () => {
    for (let n = 2; n <= 64; n++) {
      let cup = createBracket(ids.slice(0, n));
      for (let r = 0; r < cup.rounds.length; r++) {
        cup.rounds[r].forEach((tie, slot) => {
          expect(tie.homeId && tie.awayId, `${n} teams, round ${r}`).toBeTruthy();
          cup = setScore(cup, r, slot, { homeGoals: 1, awayGoals: 0 });
        });
      }
      expect(cupWinner(cup)).not.toBeNull();
      expect(new Set(cup.entrants.flat()).size).toBe(n);
    }
  });

  it('sends a level two-legged tie to penalties', () => {
    let cup = drawCupRound(createBracket(ids.slice(0, 2), 2), 0);
    cup = setScore(cup, 0, 0, { homeGoals: 2, awayGoals: 0 });
    expect(winnerOf(cup.rounds[0][0])).toBeNull();
    cup = setScore(cup, 0, 0, { homeGoals2: 0, awayGoals2: 2 });
    expect(winnerOf(cup.rounds[0][0])).toBeNull();
    cup = setScore(cup, 0, 0, { homePens: 3, awayPens: 4 });
    expect(winnerOf(cup.rounds[0][0])).toBe(cup.rounds[0][0].awayId);
  });

  it('rejects too few or too many teams and clamps zones', () => {
    expect(createCustom(draft({ teamIds: ids.slice(0, 1) }))).toBeNull();
    expect(createCustom(draft({ teamIds: ids.slice(0, 257) }))).toBeNull();
    const t = createCustom(draft({ zonesTop: 9, zonesBottom: 9 }))!;
    expect(customZones(t).map((z) => [z.from, z.to])).toEqual([[1, 6]]);
    expect(t.matches).toHaveLength(15);
  });

  it('runs a league with own teams without touching real statistics, then deletes it', () => {
    const own = { id: 'own-1', name: 'Моя команда', code: 'МОЯ', strength: 70, colors: ['#000000', '#ffffff'] as [string, string] };
    let state = run(initialState(), { type: 'createCustom', draft: draft({ teamIds: ['own-1', 'dynamo', 'shakhtar'], teams: [own], legs: 2 }) });
    const current = () => state.customs[0];
    state = run(state, { type: 'autoScore', ids: current().matches.map((m) => m.id) }, { type: 'setStrength', teamId: 'own-1', value: 90 });
    expect(current().matches).toHaveLength(6);
    expect(state.seasons['ukr-premier'].matches).toHaveLength(0);
    expect(computeTeamStats(state, ['dynamo'], { competition: 'all', season: 'all' }).get('dynamo')!.played).toBe(0);
    roundTrip(state);
    state = run(state, { type: 'deleteCustom', id: current().id });
    expect(state).toMatchObject({ customs: [], activeCustomId: null, strengths: {} });
  });

  it('plays and restarts a 64-team two-legged cup', () => {
    let state = run(initialState(), { type: 'createCustom', draft: draft({ format: 'cup', legs: 2, teamIds: ids.slice(0, 64) }) });
    state = run(state, { type: 'cupAutoAll', cupId: state.customs[0].id });
    expect(cupWinner(state.customs[0].cup!)).not.toBeNull();
    roundTrip(state);
    const { id } = state.customs[0];
    state = run(state, { type: 'resetCustom' });
    expect(state.customs[0].id).toBe(id);
    expect(cupWinner(state.customs[0].cup!)).toBeNull();
  });
});

describe('old saves', () => {
  it('upgrades a real version 3 save without losing results', () => {
    const old = JSON.parse(v3Save).state;
    const state = deserialize(v3Save);
    const season = state.seasons['ukr-premier'];
    expect(season.matches).toEqual(old.seasons['ukr-premier'].matches);
    expect(season.cups['ukr-cup'].rounds).toEqual(old.seasons['ukr-premier'].cup.rounds);
    expect(state.history).toEqual(old.history);
    expect(state.strengths).toEqual(old.strengths);
    expect(state.customs).toEqual([]);
    roundTrip(state);
  });
});
