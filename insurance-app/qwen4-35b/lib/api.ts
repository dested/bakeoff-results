import { Platform } from 'react-native';

export class NetworkError extends Error {
  constructor(message = 'No signal') {
    super(message);
    this.name = 'NetworkError';
  }
}

const FORCE_KEY = 'hp-forced-offline';

function readStoredForce(): boolean {
  try {
    if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
      return localStorage.getItem(FORCE_KEY) === '1';
    }
  } catch {}
  return false;
}

let forcedOffline = readStoredForce();
const listeners = new Set<(online: boolean) => void>();

export function setForcedOffline(on: boolean) {
  forcedOffline = on;
  try {
    if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
      if (on) localStorage.setItem(FORCE_KEY, '1');
      else localStorage.removeItem(FORCE_KEY);
    }
  } catch {}
  const online = isOnline();
  listeners.forEach((l) => l(online));
}

export function isForcedOffline() {
  return forcedOffline;
}

export function browserOnline(): boolean {
  if (Platform.OS !== 'web') return true;
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

export function isOnline(): boolean {
  return !forcedOffline && browserOnline();
}

export function onNetChange(fn: (online: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const BASE =
  (typeof process !== 'undefined' && (process.env as Record<string, string | undefined>)
    .EXPO_PUBLIC_API_URL) || '';

function url(path: string): string {
  if (Platform.OS === 'web') return path; // same-origin
  return BASE ? `${BASE.replace(/\/$/, '')}${path}` : path;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!isOnline()) throw new NetworkError();
  try {
    const res = await fetch(url(path), {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    });
    if (!res.ok) {
      let body: { code?: string; message?: string } = {};
      try {
        body = await res.json();
      } catch {}
      const err = new Error(body.message || `HTTP ${res.status}`) as Error & {
        code?: string;
        status?: number;
      };
      err.code = body.code;
      err.status = res.status;
      throw err;
    }
    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof NetworkError) throw e;
    if ((e as Error).name === 'AbortError') throw e;
    throw new NetworkError((e as Error).message);
  }
}

export function apiGet<T>(path: string): Promise<T> {
  return request<T>(path);
}

export function apiPost<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, { method: 'POST', body: JSON.stringify(body) });
}