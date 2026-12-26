import { describe, expect, it, vi } from 'vitest';
import v4Save from './fixtures/save-v4.json?raw';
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
