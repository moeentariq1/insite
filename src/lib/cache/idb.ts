// A small promise wrapper over IndexedDB. The only browser storage for Strava data.
import type { ClientActivity } from '@/services/strava/schemas';

const DB_NAME = 'insite';
const DB_VERSION = 1;

export interface CachedActivity { id: string; activity: ClientActivity; fetchedAt: number }
/** `v` is the track format; older ones lack moving time and Strava's bests and are fetched again. */
export interface CachedTrack {
  id: string;
  track: number[] | null;
  moving?: number[] | null;
  bests?: { m: number; time: number; startM: number }[];
  v?: number;
  fetchedAt: number;
}
export const TRACK_FORMAT = 2;
export interface MetaEntry { key: string; value: number }

interface Stores {
  activities: CachedActivity;
  tracks: CachedTrack;
  meta: MetaEntry;
}
type StoreName = keyof Stores;
const STORE_KEYS: Record<StoreName, string> = { activities: 'id', tracks: 'id', meta: 'key' };

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('[idb] IndexedDB is not available'));
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      for (const [name, keyPath] of Object.entries(STORE_KEYS)) {
        if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name, { keyPath });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      // Let a newer version in another tab upgrade, and reopen after the browser drops us (Safari).
      db.onversionchange = () => { db.close(); dbPromise = null; };
      db.onclose = () => { dbPromise = null; };
      resolve(db);
    };
    req.onblocked = () => console.warn('[idb] upgrade waiting for another insite tab to close');
    req.onerror = () => { dbPromise = null; reject(req.error ?? new Error('[idb] open failed')); };
  });
  return dbPromise;
}

function done(req: IDBRequest | IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    if (req instanceof IDBTransaction) {
      req.oncomplete = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('[idb] transaction failed'));
      req.onabort = () => reject(req.error ?? new Error('[idb] transaction aborted'));
    } else {
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error ?? new Error('[idb] request failed'));
    }
  });
}

export async function getAll<S extends StoreName>(store: S): Promise<Stores[S][]> {
  const db = await openDb();
  const req = db.transaction(store).objectStore(store).getAll();
  await done(req);
  return req.result as Stores[S][];
}

export async function putMany<S extends StoreName>(store: S, values: Stores[S][]): Promise<void> {
  if (!values.length) return;
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  const os = tx.objectStore(store);
  for (const v of values) os.put(v);
  await done(tx);
}

export async function deleteMany(store: StoreName, keys: string[]): Promise<void> {
  if (!keys.length) return;
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  const os = tx.objectStore(store);
  for (const k of keys) os.delete(k);
  await done(tx);
}

export async function getMeta(key: string): Promise<number | null> {
  const db = await openDb();
  const req = db.transaction('meta').objectStore('meta').get(key);
  await done(req);
  return (req.result as MetaEntry | undefined)?.value ?? null;
}

export async function setMeta(key: string, value: number): Promise<void> {
  await putMany('meta', [{ key, value }]);
}

/** Removes every cached run and track: used on disconnect and "Delete my data". */
export async function clearAll(): Promise<void> {
  const db = await openDb();
  const names: StoreName[] = ['activities', 'tracks', 'meta'];
  const tx = db.transaction(names, 'readwrite');
  for (const n of names) tx.objectStore(n).clear();
  await done(tx);
}
