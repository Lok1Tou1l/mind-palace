import type { Book, BookBundle } from '../types/models';

const DB_NAME = 'wmp_offline_data';
const DB_VERSION = 1;
const BOOKS_STORE = 'books';
const BUNDLES_STORE = 'bundles';
const META_STORE = 'meta';

const OFFLINE_MODE_KEY = 'wmp_offline_mode';
const LAST_SYNC_KEY = 'wmp_last_saved_at';

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BOOKS_STORE)) {
        db.createObjectStore(BOOKS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(BUNDLES_STORE)) {
        db.createObjectStore(BUNDLES_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function serializeTimestampLike<T>(obj: T): T {
  return JSON.parse(
    JSON.stringify(obj, (_key, value) => {
      if (value && typeof value === 'object' && typeof value.toMillis === 'function') {
        return { _ms: value.toMillis() };
      }
      if (value && typeof value === 'object' && typeof value.seconds === 'number' && typeof value.nanoseconds === 'number') {
        return { _ms: value.seconds * 1000 + Math.floor(value.nanoseconds / 1e6) };
      }
      return value;
    })
  ) as T;
}

export function isOfflineModePreferred(): boolean {
  try {
    return localStorage.getItem(OFFLINE_MODE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setOfflineModePreferred(enabled: boolean): void {
  try {
    if (enabled) {
      localStorage.setItem(OFFLINE_MODE_KEY, 'true');
    } else {
      localStorage.removeItem(OFFLINE_MODE_KEY);
    }
  } catch {
    // Ignore storage quota issues
  }
}

export function touchLocalSavedTime(): void {
  try {
    localStorage.setItem(LAST_SYNC_KEY, String(Date.now()));
  } catch {
    // Ignore
  }
}

export function getLastLocalSavedTime(): number | null {
  try {
    const val = localStorage.getItem(LAST_SYNC_KEY);
    return val ? Number(val) : null;
  } catch {
    return null;
  }
}

export async function saveOfflineBooks(scopeKey: string, books: Book[]): Promise<void> {
  try {
    const db = await openOfflineDb();
    const safe = serializeTimestampLike(books);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readwrite');
      tx.objectStore(META_STORE).put(safe, `books_${scopeKey}`);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    touchLocalSavedTime();
  } catch {
    // Ignore IndexedDB unavailability
  }
}

export async function loadOfflineBooks(scopeKey: string): Promise<Book[]> {
  try {
    const db = await openOfflineDb();
    return await new Promise<Book[]>((resolve, reject) => {
      const tx = db.transaction(META_STORE, 'readonly');
      const req = tx.objectStore(META_STORE).get(`books_${scopeKey}`);
      req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as Book[]) : []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveOfflineBundle(scopeKey: string, bundle: BookBundle): Promise<void> {
  try {
    const db = await openOfflineDb();
    const safe = serializeTimestampLike(bundle);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BUNDLES_STORE, 'readwrite');
      tx.objectStore(BUNDLES_STORE).put({ id: `${scopeKey}__${bundle.book.id}`, bundle: safe });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    touchLocalSavedTime();
  } catch {
    // Ignore
  }
}

export async function loadOfflineBundle(scopeKey: string, bookId: string): Promise<BookBundle | null> {
  try {
    const db = await openOfflineDb();
    return await new Promise<BookBundle | null>((resolve, reject) => {
      const tx = db.transaction(BUNDLES_STORE, 'readonly');
      const req = tx.objectStore(BUNDLES_STORE).get(`${scopeKey}__${bookId}`);
      req.onsuccess = () => {
        const res = req.result as { bundle?: BookBundle } | undefined;
        resolve(res?.bundle ?? null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteOfflineBundle(scopeKey: string, bookId: string): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BUNDLES_STORE, 'readwrite');
      tx.objectStore(BUNDLES_STORE).delete(`${scopeKey}__${bookId}`);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function loadAllLocalBundles(scopeKey: string): Promise<BookBundle[]> {
  try {
    const db = await openOfflineDb();
    return await new Promise<BookBundle[]>((resolve, reject) => {
      const tx = db.transaction(BUNDLES_STORE, 'readonly');
      const req = tx.objectStore(BUNDLES_STORE).getAll();
      req.onsuccess = () => {
        const prefix = `${scopeKey}__`;
        const rows = (req.result as { id: string; bundle: BookBundle }[]) || [];
        resolve(rows.filter((r) => r.id.startsWith(prefix)).map((r) => r.bundle));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}
