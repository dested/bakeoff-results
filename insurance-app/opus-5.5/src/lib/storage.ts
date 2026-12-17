// Small key-value storage that survives the app being killed.
// Web: localStorage (synchronous, so nothing is lost between a tap and a kill).
// Native: AsyncStorage, mirrored in memory after start-up.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { isWeb, isFilm } from './env';

const PREFIX = isFilm ? 'hpfilm:' : 'hp:';
const mem = new Map<string, string>();
let webOk = false;

if (isWeb) {
  try {
    const k = '__hp_probe';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    webOk = true;
    if (isFilm) {
      // The film always starts from a clean phone.
      const drop: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith(PREFIX)) drop.push(key);
      }
      drop.forEach((key) => window.localStorage.removeItem(key));
    }
  } catch {
    webOk = false;
  }
}

let readyResolve: () => void = () => {};
export const storageReady: Promise<void> = new Promise((r) => (readyResolve = r));

async function loadNative() {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(PREFIX));
    const pairs = await AsyncStorage.multiGet(keys);
    for (const [k, v] of pairs) if (v != null) mem.set(k.slice(PREFIX.length), v);
  } catch {
    // start empty
  }
  readyResolve();
}

if (isWeb) readyResolve();
else loadNative();

export function getItem(key: string): string | null {
  if (isWeb && webOk) {
    try {
      return window.localStorage.getItem(PREFIX + key);
    } catch {
      return mem.get(key) ?? null;
    }
  }
  return mem.get(key) ?? null;
}

export function getJSON<T>(key: string, fallback: T): T {
  const raw = getItem(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Saves a value. Resolves once it is really on the phone. Returns false if it could not be stored. */
export async function setItem(key: string, value: string): Promise<boolean> {
  mem.set(key, value);
  if (isWeb) {
    if (!webOk) return false;
    try {
      window.localStorage.setItem(PREFIX + key, value);
      return true;
    } catch {
      return false;
    }
  }
  try {
    await AsyncStorage.setItem(PREFIX + key, value);
    return true;
  } catch {
    return false;
  }
}

export function setJSON(key: string, value: unknown): Promise<boolean> {
  return setItem(key, JSON.stringify(value));
}

export async function removeItem(key: string): Promise<void> {
  mem.delete(key);
  if (isWeb) {
    try {
      window.localStorage.removeItem(PREFIX + key);
    } catch {}
    return;
  }
  try {
    await AsyncStorage.removeItem(PREFIX + key);
  } catch {}
}
