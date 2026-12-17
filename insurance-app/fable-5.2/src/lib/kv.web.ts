/**
 * Web storage. Small things go in localStorage, which is synchronous, so the
 * app knows about a waiting claim from the first line it runs after a reload.
 * Photos go in IndexedDB because localStorage is too small for them.
 */
export const kvIsSync = true;

const mem = new Map<string, string>();

function ls(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function kvGetSync(key: string): string | null {
  const s = ls();
  try {
    const v = s ? s.getItem(key) : null;
    return v ?? mem.get(key) ?? null;
  } catch {
    return mem.get(key) ?? null;
  }
}

export async function kvGet(key: string): Promise<string | null> {
  return kvGetSync(key);
}

export async function kvRead(key: string): Promise<string | null> {
  return kvGetSync(key);
}

export async function kvSet(key: string, value: string): Promise<boolean> {
  mem.set(key, value);
  const s = ls();
  if (!s) return false;
  try {
    s.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export async function kvRemove(key: string): Promise<void> {
  mem.delete(key);
  try {
    ls()?.removeItem(key);
  } catch {}
}

/* ---------- photos: IndexedDB ---------- */

const blobMem = new Map<string, string>();
let dbPromise: Promise<IDBDatabase | null> | null = null;

function db(): Promise<IDBDatabase | null> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open('harbor-pine', 1);
        req.onupgradeneeded = () => {
          req.result.createObjectStore('photos');
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

export async function blobGet(key: string): Promise<string | null> {
  if (blobMem.has(key)) return blobMem.get(key)!;
  const d = await db();
  if (!d) return null;
  return new Promise((resolve) => {
    try {
      const req = d.transaction('photos', 'readonly').objectStore('photos').get(key);
      req.onsuccess = () => {
        const v = typeof req.result === 'string' ? req.result : null;
        if (v) blobMem.set(key, v);
        resolve(v);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function blobSet(key: string, value: string): Promise<boolean> {
  blobMem.set(key, value);
  const d = await db();
  if (!d) return false;
  return new Promise((resolve) => {
    try {
      const tx = d.transaction('photos', 'readwrite');
      tx.objectStore('photos').put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function blobRemove(key: string): Promise<void> {
  blobMem.delete(key);
  const d = await db();
  if (!d) return;
  try {
    d.transaction('photos', 'readwrite').objectStore('photos').delete(key);
  } catch {}
}
