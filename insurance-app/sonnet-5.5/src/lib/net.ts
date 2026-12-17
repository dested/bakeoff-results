import { Platform } from 'react-native';
import Constants from 'expo-constants';

function guessBase(): string {
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env) return env.replace(/\/$/, '');
  if (Platform.OS === 'web') return '';
  // Expo Go on a phone: the dev server is on the laptop; the API server (./run) is on the same machine, port 8080.
  const host = (Constants.expoConfig as any)?.hostUri?.split(':')[0] || (Constants as any).linkingUri?.match?.(/\/\/([^:/]+)/)?.[1];
  return host ? `http://${host}:8080` : 'http://127.0.0.1:8080';
}
export const API_BASE = guessBase();

type L = () => void;
const listeners = new Set<L>();
let forced = false;
let reachable = true;
let probe: ReturnType<typeof setInterval> | null = null;
let version = 0;
let inherited = false; // the forced-offline flag came from before the app was reopened

function emit() {
  version++;
  listeners.forEach((l) => l());
}

async function ping(): Promise<boolean> {
  try {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = setTimeout(() => ctrl?.abort(), 2500);
    const r = await fetch(API_BASE + '/api/ping', { cache: 'no-store', signal: ctrl?.signal });
    clearTimeout(t);
    return r.ok;
  } catch {
    return false;
  }
}

function startProbe() {
  if (probe) return;
  probe = setInterval(async () => {
    if (forced) return;
    if (await ping()) net.markSuccess();
  }, 2500);
}
function stopProbe() {
  if (probe) clearInterval(probe);
  probe = null;
}

// "Pretend there is no signal" survives closing and reopening the app, like a real dead spot would,
// and then ends by itself a few seconds after the app opens again (people reopen the app once they have signal).
const FLAG = 'hp.forcedOffline';
const REOPEN_GRACE_MS = 2500;
function storeFlag(on: boolean) {
  try {
    if (Platform.OS === 'web' && typeof localStorage !== 'undefined') {
      if (on) localStorage.setItem(FLAG, '1');
      else localStorage.removeItem(FLAG);
    }
  } catch {}
}

export const net = {
  isOnline: () => !forced && reachable,
  isForced: () => forced,
  setForcedOffline(on: boolean) {
    inherited = false;
    storeFlag(on);
    if (forced === on) return;
    forced = on;
    if (!on) {
      reachable = true; // optimistic; the first request will tell us otherwise
      stopProbe();
    }
    emit();
  },
  markFailure() {
    if (reachable) {
      reachable = false;
      emit();
    }
    startProbe();
  },
  markSuccess() {
    if (!reachable) {
      reachable = true;
      emit();
    }
    stopProbe();
  },
  subscribe(l: L) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  version: () => version,
};

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  try {
    if (localStorage.getItem(FLAG) === '1') {
      forced = true;
      inherited = true;
      setTimeout(() => {
        if (inherited) net.setForcedOffline(false);
      }, REOPEN_GRACE_MS);
    }
  } catch {}
  window.addEventListener('offline', () => net.markFailure());
  window.addEventListener('online', () => net.markSuccess());
}
