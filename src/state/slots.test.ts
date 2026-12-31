import { describe, expect, it } from 'vitest';
import { initialState } from './reducer';
import { deserialize, serialize } from './save';
import { activateSlot, addCopy, addSlot, listCopies, readCopy, readSlots, removeSlot, slotKey, STORAGE_KEY } from './slots';
import type { Store } from './storage';

const memory = (): Store => {
  const data = new Map<string, string>();
  return { get: async (key) => data.get(key) ?? null, set: async (key, value) => void data.set(key, value) };
};

describe('кілька ігор та автокопії', () => {
  it('перша гра лишається на старому місці, нові — окремо', async () => {
    const store = memory();
    expect(slotKey('main')).toBe(STORAGE_KEY);
    const added = await addSlot('Друга', store);
    expect(added.list.map((s) => s.name)).toEqual(['Моя гра', 'Друга']);
    expect(slotKey(added.active)).not.toBe(STORAGE_KEY);
    expect((await removeSlot(added.active, store)).list).toHaveLength(2);
    await activateSlot('main', store);
    expect((await removeSlot(added.active, store)).list).toHaveLength(1);
    expect((await readSlots(store)).active).toBe('main');
  });

  it('зберігає три останні копії, і вони читаються назад', async () => {
    const store = memory();
    for (let i = 1; i <= 5; i++) await addCopy('main', serialize(initialState(), 0), `копія ${i}`, i, store);
    const list = await listCopies('main', store);
    expect(list.map((c) => c.label)).toEqual(['копія 5', 'копія 4', 'копія 3']);
    expect(deserialize((await readCopy('main', list[0].n, store))!).activeLeagueId).toBe(initialState().activeLeagueId);
  });
});
