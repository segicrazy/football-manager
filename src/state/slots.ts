// Кілька окремих ігор та автокопії для відкату. Усе лежить у тому ж сховищі, що й основний сейв.
import { idbStore, type Store } from './storage';

export const STORAGE_KEY = 'football-manager:save';
const META_KEY = 'football-manager:slots';
/** Скільки автокопій зберігається для кожної гри. */
const KEEP = 3;

export interface Slot {
  id: string;
  name: string;
}

export interface Slots {
  active: string;
  list: Slot[];
}

/** Перша гра лишається там, де її завжди зберігали: старі сейви нікуди не переносяться. */
export const slotKey = (id: string) => (id === 'main' ? STORAGE_KEY : `${STORAGE_KEY}:slot:${id}`);

export async function readSlots(store: Store = idbStore): Promise<Slots> {
  const text = await store.get(META_KEY);
  try {
    const meta = JSON.parse(text ?? '') as Slots;
    if (meta.list.some((s) => s.id === meta.active)) return meta;
  } catch {
    // Ще немає або зіпсований — одна гра.
  }
  return { active: 'main', list: [{ id: 'main', name: 'Моя гра' }] };
}

const writeSlots = (meta: Slots, store: Store) => store.set(META_KEY, JSON.stringify(meta));

export async function addSlot(name: string, store: Store = idbStore): Promise<Slots> {
  const meta = await readSlots(store);
  const id = `g${Date.now().toString(36)}`;
  const next = { active: id, list: [...meta.list, { id, name: name.trim() || `Гра ${meta.list.length + 1}` }] };
  await writeSlots(next, store);
  return next;
}

export async function activateSlot(id: string, store: Store = idbStore): Promise<Slots> {
  const meta = await readSlots(store);
  if (!meta.list.some((s) => s.id === id)) return meta;
  const next = { ...meta, active: id };
  await writeSlots(next, store);
  return next;
}

export async function renameSlot(id: string, name: string, store: Store = idbStore): Promise<Slots> {
  const meta = await readSlots(store);
  if (!name.trim()) return meta;
  const next = { ...meta, list: meta.list.map((s) => (s.id === id ? { ...s, name: name.trim() } : s)) };
  await writeSlots(next, store);
  return next;
}

/** Активну гру видалити не можна: спершу треба перейти в іншу. */
export async function removeSlot(id: string, store: Store = idbStore): Promise<Slots> {
  const meta = await readSlots(store);
  if (id === meta.active) return meta;
  const next = { ...meta, list: meta.list.filter((s) => s.id !== id) };
  await writeSlots(next, store);
  const key = slotKey(id);
  for (const gone of [key, `${key}:autos`, ...Array.from({ length: KEEP }, (_, n) => `${key}:auto:${n}`)]) await store.set(gone, '');
  return next;
}

export interface Copy {
  n: number;
  at: number;
  label: string;
}

export async function listCopies(id: string, store: Store = idbStore): Promise<Copy[]> {
  try {
    const list = JSON.parse((await store.get(`${slotKey(id)}:autos`)) || '[]') as Copy[];
    return list.sort((a, b) => b.at - a.at);
  } catch {
    return [];
  }
}

export const readCopy = (id: string, n: number, store: Store = idbStore) => store.get(`${slotKey(id)}:auto:${n}`);

let queue: Promise<unknown> = Promise.resolve();

/** Пише автокопію на місце найстарішої. Черга не дає двом копіям затерти одна одну. */
export function addCopy(id: string, data: string, label: string, at = Date.now(), store: Store = idbStore): Promise<void> {
  const task = queue.then(async () => {
    const list = await listCopies(id, store);
    const free = Array.from({ length: KEEP }, (_, n) => n).find((n) => !list.some((c) => c.n === n));
    const n = free ?? list.at(-1)!.n;
    await store.set(`${slotKey(id)}:auto:${n}`, data);
    await store.set(`${slotKey(id)}:autos`, JSON.stringify([{ n, at, label }, ...list.filter((c) => c.n !== n)]));
  });
  queue = task.catch((error) => console.error('Автокопія не записалась', error));
  return queue as Promise<void>;
}
