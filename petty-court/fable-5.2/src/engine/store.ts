// A deliberately tiny store: one mutable state object, a version counter, and subscribers.
// Everything lives on this phone (AsyncStorage). There is no server.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import type { State } from './types';

const KEY = 'tinyclaims.v3';

export function blankState(): State {
  return {
    v: 3,
    you: { name: '', look: 0 },
    guests: [],
    cases: {},
    order: [],
    nextNo: 41,
    grudge: {},
    memories: [],
    used: [],
    world: [],
    firstFiled: false,
    verdictsSeen: 0,
    muted: false,
    lastOpen: 0,
  };
}

export let S: State = blankState();
let version = 0;
let persist = true;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const subs = new Set<() => void>();

export function setPersist(on: boolean) {
  persist = on;
}

export function replaceState(next: State) {
  S = next;
  changed();
}

export function changed() {
  version++;
  subs.forEach((f) => f());
  if (persist) {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      AsyncStorage.setItem(KEY, JSON.stringify(S)).catch(() => {});
    }, 350);
  }
}

function subscribe(f: () => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}
const getVersion = () => version;

/** Re-render whenever anything in the court changes. Components then read `S` directly. */
export function useCourt(): number {
  return useSyncExternalStore(subscribe, getVersion, getVersion);
}

export async function loadState(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as State;
    if (!parsed || parsed.v !== 3 || !parsed.cases) return false;
    S = { ...blankState(), ...parsed };
    // never trust a saved file completely: drop anything half-written so no screen has to cope with it
    S.order = (Array.isArray(S.order) ? S.order : []).filter((id) => S.cases[id] && Array.isArray(S.cases[id].feed) && Array.isArray(S.cases[id].votes));
    for (const id of Object.keys(S.cases)) {
      const c = S.cases[id];
      if (!S.order.includes(id)) {
        delete S.cases[id];
        continue;
      }
      c.jurors = Array.isArray(c.jurors) ? c.jurors : [];
      c.pending = Array.isArray(c.pending) ? c.pending : [];
    }
    S.guests = Array.isArray(S.guests) ? S.guests : [];
    S.memories = Array.isArray(S.memories) ? S.memories : [];
    S.world = Array.isArray(S.world) ? S.world : [];
    S.used = Array.isArray(S.used) ? S.used : [];
    S.grudge = S.grudge && typeof S.grudge === 'object' ? S.grudge : {};
    S.you = S.you && typeof S.you === 'object' ? { name: String(S.you.name ?? ''), look: Number(S.you.look) || 0 } : { name: '', look: 0 };
    version++;
    return true;
  } catch {
    return false;
  }
}

export async function wipeState() {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {}
}

/** true while a verdict is being read out: nothing is allowed to interrupt that */
export const UI = { showOpen: false, sheets: 0 };

// ---- tiny event bus for one-off moments (summons banner, toasts, screen shake) ----
type Handler = (payload?: any) => void;
const bus: Record<string, Set<Handler>> = {};
export function on(evt: string, fn: Handler) {
  (bus[evt] ||= new Set()).add(fn);
  return () => {
    bus[evt]?.delete(fn);
  };
}
export function emit(evt: string, payload?: any) {
  bus[evt]?.forEach((f) => {
    try {
      f(payload);
    } catch {}
  });
}
