// Сховища «ключ — рядок»: IndexedDB (основне) та localStorage (старі сейви й запасний варіант).
export interface Store {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

const DB_NAME = 'football-manager';
const TABLE = 'saves';
/** Деякі браузери інколи «зависають» на відкритті бази — тоді краще помилка, ніж вічне завантаження. */
const OPEN_TIMEOUT = 5000;

let connection: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('IndexedDB не відповідає')), OPEN_TIMEOUT);
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(TABLE);
    request.onsuccess = () => {
      clearTimeout(timer);
      const db = request.result;
      db.onclose = db.onversionchange = () => {
        db.close();
        connection = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      clearTimeout(timer);
      reject(request.error);
    };
  }).catch((error) => {
    connection = null; // наступна спроба відкриє базу заново
    throw error;
  });
  return connection;
}

async function run<T>(mode: IDBTransactionMode, action: (table: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(TABLE, mode);
    const request = action(transaction.objectStore(TABLE));
    // Запис вважається вдалим лише після завершення транзакції.
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = transaction.onerror = () => reject(transaction.error ?? request.error);
  });
}

export const idbStore: Store = {
  get: async (key) => ((await run('readonly', (t) => t.get(key))) as string | undefined) ?? null,
  set: async (key, value) => {
    await run('readwrite', (t) => t.put(value, key));
  },
};

export const localStore: Store = {
  get: async (key) => localStorage.getItem(key),
  set: async (key, value) => localStorage.setItem(key, value),
};
