import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { buildSeedData, buildSeedClaims, buildBill } from '@/data/seed';
import type { AppData } from './types';

export const STORAGE_KEY = 'harbor-pine:data:v1';

function normalize(raw: unknown): AppData | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<AppData>;
  if (r.version !== 1) return null;
  const fallback = buildSeedData();
  const data: AppData = {
    version: 1,
    seededAt: typeof r.seededAt === 'string' ? r.seededAt : fallback.seededAt,
    claims: Array.isArray(r.claims) && r.claims.length ? r.claims : fallback.claims,
    outbox: Array.isArray(r.outbox) ? r.outbox : [],
    draft: r.draft && typeof r.draft === 'object' ? { ...fallback.draft!, ...r.draft } : null,
    textSize: r.textSize === 'large' || r.textSize === 'largest' ? r.textSize : 'standard',
    forcedOffline: r.forcedOffline === true,
    payment: r.payment && typeof r.payment === 'object' ? r.payment : null,
  };
  return data;
}

export function loadDataSync(): AppData | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = buildSeedData();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw);
    const normalized = normalize(parsed);
    if (!normalized) {
      const fresh = buildSeedData();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    return normalized;
  } catch {
    return buildSeedData();
  }
}

export async function loadDataAsync(): Promise<AppData | null> {
  if (Platform.OS === 'web') return loadDataSync();
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = buildSeedData();
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const normalized = normalize(JSON.parse(raw));
    if (!normalized) {
      const fresh = buildSeedData();
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    return normalized;
  } catch {
    return buildSeedData();
  }
}

function slimForStorage(data: AppData): AppData {
  // localStorage is usually 5 MB; keep photo data URLs from filling it.
  const slimPhotos = <T extends { photos: { uri?: string; sampleKey?: string; id: string; caption?: string }[] }>(item: T): T => ({
    ...item,
    photos: item.photos.map((p) =>
      p.uri && p.uri.length > 600_000 ? { ...p, uri: undefined, caption: p.caption || 'Photo added' } : p,
    ),
  });
  return {
    ...data,
    claims: data.claims.map((c) => slimPhotos(c)),
    outbox: data.outbox.map((o) => ({ ...o, payload: slimPhotos(o.payload) })),
    draft: data.draft ? slimPhotos(data.draft) : null,
  };
}

export function saveData(data: AppData): void {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return;
    try {
      const slim = slimForStorage(data);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
    } catch {
      try {
        // Last resort: drop photo data so the claim itself is never lost.
        const slim = slimForStorage(data);
        slim.claims = slim.claims.map((c) => ({
          ...c,
          photos: c.photos.map((p) => ({ id: p.id, sampleKey: p.sampleKey, caption: p.caption })),
        }));
        slim.outbox = slim.outbox.map((o) => ({
          ...o,
          payload: { ...o.payload, photos: o.payload.photos.map((p) => ({ id: p.id, sampleKey: p.sampleKey, caption: p.caption })) },
        }));
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
      } catch {
        // Storage unavailable; in-memory state still works.
      }
    }
    return;
  }
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(() => undefined);
}

export function clearStoredData(): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  } else {
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
  }
}

export function freshSeedForNow(): AppData {
  return { ...buildSeedData(), claims: buildSeedClaims(), outbox: [], draft: null, payment: null };
}

export { buildBill };
