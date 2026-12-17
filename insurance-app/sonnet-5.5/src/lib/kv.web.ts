// Web: IndexedDB for the real data (photos can be big), localStorage for a tiny synchronous mirror.
const DB = 'harbor-pine';
const STORE = 'kv';
let dbp: Promise<IDBDatabase | null> | null = null;
const mem = new Map<string, string>();

function open(): Promise<IDBDatabase | null> {
  if (dbp) return dbp;
  dbp = new Promise((resolve) => {
    setTimeout(() => resolve(null), 2500); // a database that never answers must not stop the app
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbp;
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise<T | undefined>((resolve) => {
        if (!db) return resolve(undefined);
        try {
          const t = db.transaction(STORE, mode);
          const r = fn(t.objectStore(STORE));
          setTimeout(() => resolve(undefined), 4000);
          t.oncomplete = () => resolve(r.result);
          t.onerror = () => resolve(undefined);
          t.onabort = () => resolve(undefined);
        } catch {
          resolve(undefined);
        }
      })
  );
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  const v = await tx<string>('readonly', (s) => s.get(key) as IDBRequest<string>);
  if (v != null) {
    try {
      return JSON.parse(v) as T;
    } catch {
      return undefined;
    }
  }
  const m = mem.get(key);
  return m ? (JSON.parse(m) as T) : undefined;
}
export async function kvSet(key: string, value: unknown): Promise<void> {
  const raw = JSON.stringify(value);
  mem.set(key, raw);
  await tx('readwrite', (s) => s.put(raw, key));
}
export async function kvDel(key: string): Promise<void> {
  mem.delete(key);
  await tx('readwrite', (s) => s.delete(key));
}
export function syncGet(key: string): string | undefined {
  try {
    return localStorage.getItem('hp.' + key) ?? undefined;
  } catch {
    return undefined;
  }
}
export function syncSet(key: string, v: string): void {
  try {
    localStorage.setItem('hp.' + key, v);
  } catch {}
}

export async function kvKeys(prefix: string): Promise<string[]> {
  const fromMem = Array.from(mem.keys()).filter((k) => k.startsWith(prefix));
  const db = await open();
  if (!db) return fromMem;
  const keys = await new Promise<string[]>((resolve) => {
    try {
      const t = db.transaction(STORE, 'readonly');
      const r = t.objectStore(STORE).getAllKeys();
      t.oncomplete = () => resolve((r.result as IDBValidKey[]).map(String));
      t.onerror = () => resolve([]);
      t.onabort = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
  return Array.from(new Set([...keys.filter((k) => k.startsWith(prefix)), ...fromMem]));
}
export function syncDel(key: string): void {
  try {
    localStorage.removeItem('hp.' + key);
  } catch {}
}
export function syncKeys(prefix: string): string[] {
  const out: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('hp.' + prefix)) out.push(k.slice(3));
    }
  } catch {}
  return out;
}
