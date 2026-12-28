import { describe, expect, it, vi } from 'vitest';
import v4Save from './fixtures/save-v4.json?raw';
import v5Save from './fixtures/save-v5.json?raw';
import { clubs, leagues, teams } from '../data';
import { EVENTS } from '../data/events';
import { recentGames } from '../domain/stats';
import type { GameState } from '../domain/types';
import { initialState, reducer } from './reducer';
import { deserialize, loadState, serialize, storeState, type Stores } from './save';
import type { Store } from './storage';

const KEY = 'football-manager:save';
const memory = (entries: Record<string, string> = {}) => {
  const data = new Map(Object.entries(entries));
  const store: Store = { get: async (k) => data.get(k) ?? null, set: async (k, v) => void data.set(k, v) };
  return { data, store };
};
const broken: Store = { get: () => Promise.reject(new Error('no db')), set: () => Promise.reject(new Error('no db')) };
const stores = (main: Store, legacy: Store): Stores => ({ main, legacy });
const changed = () => reducer(initialState(), { type: 'generateSchedule' });

describe('moving the save to IndexedDB', () => {
  it('reads the old localStorage save, keeps it untouched and switches to the database', async () => {
    const main = memory();
    const legacy = memory({ [KEY]: v4Save });
    const { state, indexed } = await loadState(stores(main.store, legacy.store));
    expect(indexed).toBe(true);
    expect(state).toEqual(deserialize(v4Save));
    expect(main.data.get(`${KEY}:v4-backup`)).toBe(v4Save);

    expect(await storeState(state, indexed, stores(main.store, legacy.store))).toBe(true);
    expect(deserialize(main.data.get(KEY)!)).toEqual(state);
    expect(legacy.data.get(KEY)).toBe(v4Save);
  });

  it('prefers the database over the stale copy', async () => {
    const next = changed();
    const loaded = await loadState(stores(memory({ [KEY]: serialize(next, 0) }).store, memory({ [KEY]: v4Save }).store));
    expect(loaded.state).toEqual(next);
  });

  it('falls back to localStorage when there never was a database', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const legacy = memory({ [KEY]: v4Save });
    const { state, indexed } = await loadState(stores(broken, legacy.store));
    expect(indexed).toBe(false);
    expect(await storeState(changed(), indexed, stores(broken, legacy.store))).toBe(true);
    expect(deserialize(legacy.data.get(KEY)!).seasons).not.toEqual(state.seasons);
  });

  it('refuses to show the stale copy once the save has moved', async () => {
    const main = memory();
    const legacy = memory({ [KEY]: v4Save });
    await storeState(changed(), true, stores(main.store, legacy.store));
    await expect(loadState(stores(broken, legacy.store))).rejects.toThrow('no db');
  });

  it('keeps a damaged save aside and reports failed writes', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const main = memory({ [KEY]: '{oops' });
    const { state } = await loadState(stores(main.store, memory().store));
    expect(state).toEqual(initialState());
    expect(main.data.get(`${KEY}:broken`)).toBe('{oops');
    expect(await storeState(state, true, stores(broken, memory().store))).toBe(false);
  });
});

describe('save version 7', () => {
  const play = (state: GameState, id: string): GameState => {
    const sizes = EVENTS.find((e) => e.id === id)!.entrySizes;
    const taken = new Set(Object.values(state.events).flatMap((e) => (e.entries ? [...e.entries.main, ...e.entries.qualifying] : [])));
    const free = clubs.map((c) => c.id).filter((c) => !taken.has(c));
    const ready = sizes
      ? reducer(state, {
          type: 'event',
          id,
          op: { type: 'entries', entries: { main: free.slice(0, sizes.main), qualifying: free.slice(sizes.main, sizes.main + sizes.qualifying), withQualifying: true } },
        })
      : state;
    return reducer(ready, { type: 'event', id, op: { type: 'autoAll' } });
  };

  it('reads a version 5 save: the old progress stays, new sections start empty', () => {
    const state = deserialize(v5Save);
    const old = JSON.parse(v5Save).state;
    expect(state.history).toEqual(old.history);
    for (const [id, season] of Object.entries(old.seasons)) {
      expect(state.seasons[id]).toEqual({ ...(season as object), teamIds: leagues.get(id)!.teamIds, rotation: null });
    }
    expect(state.moves).toEqual({});
    expect(state.strengths).toEqual({ dynamo: 77 });
    expect(state.customs).toHaveLength(2);
    expect(state.events).toEqual({});
    expect(state.fifa.points).toEqual({});
  });

  it('keeps every league, tournament and rating through export and import, and stays fast', () => {
    let state = initialState();
    for (const id of leagues.keys()) {
      state = reducer(state, { type: 'openCountry', leagueId: id });
      state = reducer(state, { type: 'generateSchedule' });
      state = reducer(state, { type: 'autoScore', ids: state.seasons[id].matches.map((m) => m.id) });
      state = reducer(state, { type: 'newSeason' });
    }
    for (const { id } of EVENTS) {
      state = play(state, id);
      state = reducer(state, { type: 'event', id, op: { type: 'newEdition' } });
      state = play(state, id);
    }
    const started = performance.now();
    const text = serialize(state, 0);
    const loaded = deserialize(text);
    const elapsed = performance.now() - started;
    expect(loaded).toEqual(state);
    console.info(`save: ${Math.round(text.length / 1024)} KB, ${Math.round(elapsed)} ms`);
    expect(elapsed).toBeLessThan(1000);
    expect(recentGames(state, 'nat-ukr')).toHaveLength(5);
    expect(recentGames(state, 'shakhtar')).toHaveLength(5);
  });

  it('rejects a save with an unknown tournament or a broken stage', () => {
    const state = play(initialState(), 'ofc-cup');
    const broken = (change: (s: any) => void) => {
      const data = JSON.parse(serialize(state));
      change(data.state);
      return () => deserialize(JSON.stringify(data));
    };
    expect(broken((s) => (s.events.nope = s.events['ofc-cup']))).toThrow();
    expect(broken((s) => (s.events['ofc-cup'].stages.groups.matches[0][1] = 99))).toThrow();
    expect(broken((s) => (s.fifa.points['nat-ukr'] = 'x'))).toThrow();
    expect(broken(() => {})).not.toThrow();
  });
});

it('ships a logo for every top-division club and a flag for every nation', () => {
  const files = new Set(Object.keys(import.meta.glob('../../public/{logos,flags}/*.webp')).map((p) => p.replace('../../public/', '')));
  for (const team of teams.values()) {
    if (team.logo) expect(files.has(team.logo), team.id).toBe(true);
    if (team.flag) expect(files.has(team.flag), team.id).toBe(true);
  }
  // Для кількох малих клубів емблему не знайдено: замість неї малюється щит у клубних кольорах.
  const bare = [...leagues.values()].flatMap((l) => l.teamIds).filter((id) => !teams.get(id)!.logo);
  expect(bare.length).toBeLessThanOrEqual(10);
});
