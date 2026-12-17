import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Synchronous in-memory mirror + synchronous localStorage on web + AsyncStorage on native.
// On web, every write hits localStorage immediately so killing the tab 1ms after report()
// NEVER loses a queued offline claim.

const memoryCache = new Map<string, string>();
let isWebFilmSession = false;

export function setFilmStorageIsolation(enabled: boolean) {
  isWebFilmSession = enabled;
}

function resolveKey(key: string): string {
  return isWebFilmSession ? `hp_film_tmp_${key}` : `hp_${key}`;
}

export function clearFilmStorage() {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith('hp_film_tmp_')) toRemove.push(k);
      }
      for (const k of toRemove) window.localStorage.removeItem(k);
    } catch {
      // ignore storage errors
    }
  }
  for (const k of Array.from(memoryCache.keys())) {
    if (k.startsWith('hp_film_tmp_')) memoryCache.delete(k);
  }
}

export function readStorageSync<T>(key: string, fallback: T): T {
  const fullKey = resolveKey(key);
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(fullKey);
      if (raw !== null) {
        memoryCache.set(fullKey, raw);
        return JSON.parse(raw) as T;
      }
    } catch {
      // fallback below
    }
  }
  const cached = memoryCache.get(fullKey);
  if (cached !== undefined) {
    try {
      return JSON.parse(cached) as T;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

export function writeStorageSync<T>(key: string, value: T): void {
  const fullKey = resolveKey(key);
  const serialized = JSON.stringify(value);
  memoryCache.set(fullKey, serialized);
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(fullKey, serialized);
    } catch {
      // quota or privacy mode; memory cache still holds value
    }
    return;
  }
  // Native durable write
  AsyncStorage.setItem(fullKey, serialized).catch(() => {});
}

export function removeStorageSync(key: string): void {
  const fullKey = resolveKey(key);
  memoryCache.delete(fullKey);
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(fullKey);
    } catch {
      // ignore
    }
    return;
  }
  AsyncStorage.removeItem(fullKey).catch(() => {});
}

export async function hydrateNativeStorage(keys: string[]): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const fullKeys = keys.map(resolveKey);
    const pairs = await AsyncStorage.multiGet(fullKeys);
    for (const [k, v] of pairs) {
      if (v !== null) memoryCache.set(k, v);
    }
  } catch {
    // ignore
  }
}
