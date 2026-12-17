import { useSyncExternalStore, useRef } from 'react';
import { makeSeed, type World, type PolicyKind } from '../data/seed';
import { isFilm } from './env';
import { getJSON, setJSON } from './storage';

export type Draft = {
  id: string;
  startedAt: string;
  updatedAt: string;
  step: string;
  history: string[];
  safe?: 'yes' | 'hurt' | 'unsure';
  policy?: PolicyKind;
  category?: string;
  source?: string;
  photos: string[];
  others?: 'no' | 'yes';
  othersDetail?: string;
  drivable?: 'yes' | 'no' | 'unsure';
  where?: string;
  whereSource?: 'gps' | 'stand-in' | 'typed' | 'home';
  coords?: { lat: number; lng: number };
  whenISO?: string;
  whenLabel?: string;
  note?: string;
  editing?: boolean; // came here from "Change" on the review screen
  othersName?: string;
  othersPhone?: string;
  othersPlate?: string;
  othersPhotos?: string[];
};

export type LocalClaim = {
  clientId: string;
  createdAt: string;
  title: string;
  what: string;
  where: string;
  when: string;
  whenISO?: string;
  whenLabel?: string;
  note: string;
  category?: string;
  policyId?: PolicyKind;
  source?: string;
  photos: string[];
  safe?: string;
  others?: string;
  othersDetail?: string;
  drivable?: string;
  coords?: { lat: number; lng: number };
};

export type OutItem = {
  id: string; // also the idempotency key the server dedupes on
  kind: 'claim' | 'message';
  createdAt: string;
  attempts: number;
  lastError?: string;
  claimClientId?: string; // message: the claim it belongs to, if that claim was filed from here
  claimId?: string; // message: server claim id
  text?: string;
  photos?: string[];
};

export type Sent = { serverId: string; number: string; sentAt: string };

export type Prefs = { theme: 'auto' | 'light' | 'dark'; textScale: number; sound: boolean };

export type Toast = { id: string; title: string; text: string; claimId?: string; tone?: 'good' | 'info' | 'attention' };

export type State = {
  world: World;
  worldFrom: 'seed' | 'cache' | 'live';
  worldAt?: string;
  outbox: OutItem[];
  sending: string | null;
  sent: Record<string, Sent>;
  local: Record<string, LocalClaim>;
  draft: Draft | null;
  prefs: Prefs;
  net: { simulatedOffline: boolean; device: boolean; reachable: boolean; lastOkAt?: string; checking: boolean; backAt?: number };
  seen: Record<string, number>;
  toast: Toast | null;
  currentClaim: string | null;
  answered: Record<string, string>; // claim id -> when the person sent what was asked for
  delivered: Record<string, string>; // outbox ids (messages) the company has confirmed
};

const listeners = new Set<() => void>();

const cachedWorld = getJSON<World | null>('world', null);

let state: State = {
  world: cachedWorld ?? makeSeed(),
  worldFrom: cachedWorld ? 'cache' : 'seed',
  worldAt: getJSON<string | undefined>('worldAt', undefined),
  outbox: getJSON<OutItem[]>('outbox', []),
  sending: null,
  sent: getJSON<Record<string, Sent>>('sent', {}),
  local: getJSON<Record<string, LocalClaim>>('local', {}),
  draft: getJSON<Draft | null>('draft', null),
  prefs: { theme: isFilm ? 'dark' : 'auto', textScale: 1, sound: true, ...getJSON<Partial<Prefs>>('prefs', {}) },
  net: { simulatedOffline: getJSON<boolean>('simOffline', false), device: true, reachable: true, checking: false },
  seen: getJSON<Record<string, number>>('seen', {}),
  toast: null,
  currentClaim: null,
  answered: getJSON<Record<string, string>>('answered', {}),
  delivered: getJSON<Record<string, string>>('delivered', {}),
};

export function getState() {
  return state;
}

export function setState(patch: Partial<State> | ((s: State) => Partial<State>)) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  listeners.forEach((l) => l());
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Reload persisted values (native storage finishes loading after start-up). */
export function rehydrate() {
  const w = getJSON<World | null>('world', null);
  setState({
    world: w ?? state.world,
    worldFrom: w ? 'cache' : state.worldFrom,
    outbox: getJSON<OutItem[]>('outbox', state.outbox),
    sent: getJSON<Record<string, Sent>>('sent', state.sent),
    local: getJSON<Record<string, LocalClaim>>('local', state.local),
    draft: getJSON<Draft | null>('draft', state.draft),
    prefs: { ...state.prefs, ...getJSON<Partial<Prefs>>('prefs', {}) },
    net: { ...state.net, simulatedOffline: getJSON<boolean>('simOffline', state.net.simulatedOffline) },
    seen: getJSON<Record<string, number>>('seen', state.seen),
  });
}

function shallowEqual(a: any, b: any) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) if (!Object.is(a[k], b[k])) return false;
  return true;
}

/** Subscribe to part of the state. Results that look the same (shallowly) keep their identity. */
export function useStore<T>(selector: (s: State) => T): T {
  const sel = useRef(selector);
  sel.current = selector;
  const last = useRef<{ v: T } | null>(null);
  const get = () => {
    const v = sel.current(state);
    if (last.current && shallowEqual(last.current.v, v)) return last.current.v;
    last.current = { v };
    return v;
  };
  return useSyncExternalStore(subscribe, get, get);
}

/** Is this claim waiting on the customer? (Not if they've just sent what was asked for.) */
export function needsYou(s: State, c: { id: string; status: string; waitingOn: { who: string } }) {
  return c.status === 'open' && c.waitingOn.who === 'you' && !s.answered[c.id];
}

export function markAnswered(claimId: string) {
  setState((s) => ({ answered: { ...s.answered, [claimId]: new Date().toISOString() } }));
  persist('answered');
}

type Key = 'outbox' | 'sent' | 'local' | 'draft' | 'prefs' | 'seen' | 'world' | 'answered' | 'delivered';

/** Two copies of the outbox (this tab's and another tab's, or memory and storage): keep
 *  everything either has, except what the company has already confirmed. Never loses a claim. */
export function mergeOutbox(a: OutItem[], b: OutItem[], sent: Record<string, unknown>, delivered: Record<string, unknown>): OutItem[] {
  const byId = new Map<string, OutItem>();
  for (const i of [...a, ...b]) {
    const prev = byId.get(i.id);
    byId.set(i.id, prev ? { ...i, attempts: Math.max(prev.attempts, i.attempts) } : i);
  }
  return [...byId.values()].filter((i) => !sent[i.id] && !delivered[i.id]).sort((x, y) => x.createdAt.localeCompare(y.createdAt));
}

/** Saves part of the state. Lists that several tabs share are merged with what's already stored, not overwritten. */
export function persist(key: Key) {
  const MERGED: Key[] = ['outbox', 'sent', 'local', 'delivered', 'answered'];
  if (MERGED.includes(key)) {
    const stored = getJSON<any>(key, null);
    if (stored) {
      if (key === 'outbox') {
        const sent = { ...getJSON<Record<string, unknown>>('sent', {}), ...state.sent };
        const delivered = { ...getJSON<Record<string, unknown>>('delivered', {}), ...state.delivered };
        const merged = mergeOutbox(state.outbox, stored as OutItem[], sent, delivered);
        if (merged.length !== state.outbox.length || merged.some((x, i) => x.id !== state.outbox[i]?.id)) setState({ outbox: merged });
      } else {
        const mine = (state as any)[key] as object;
        const both = { ...(stored as object), ...mine };
        if (Object.keys(both).length !== Object.keys(mine).length) setState({ [key]: both } as Partial<State>);
      }
    }
  }
  return setJSON(key, (state as any)[key]);
}

export function setPrefs(p: Partial<Prefs>) {
  setState({ prefs: { ...state.prefs, ...p } });
  persist('prefs');
}

let toastTimer: any = null;
export function showToast(t: Omit<Toast, 'id'>, ms = 7000) {
  const toast = { ...t, id: Math.random().toString(36).slice(2) };
  setState({ toast });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (state.toast?.id === toast.id) setState({ toast: null });
  }, ms);
}

export function hideToast() {
  setState({ toast: null });
}

export function uid(prefix = 'id') {
  const r = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${r}`;
}
