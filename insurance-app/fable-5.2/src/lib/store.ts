/**
 * Everything the app knows, and the one place where things are sent.
 *
 * The rules that matter:
 *  - A claim is written to the phone's storage BEFORE anything else happens.
 *  - Each claim carries an id made on the phone (clientId). The company's API
 *    uses that id to recognise a claim it already has, so sending twice is
 *    harmless and a claim arrives exactly once.
 *  - A claim leaves the "waiting" list only when the API has answered "got it".
 */
import { clockOffsetMs } from './filmclock';
import { useRef, useSyncExternalStore } from 'react';
import { AppState as RNAppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import { buildWorld } from '../../shared/world';
import type {
  Bill,
  Claim,
  FileClaimRequest,
  FileClaimResponse,
  Message,
  OthersInvolved,
  PayRequest,
  PayResponse,
  PolicyId,
  SendMessageRequest,
  Snapshot,
  UploadPhoto,
} from '../../shared/types';
import { blobGet, blobRemove, blobSet, kvGetSync, kvIsSync, kvRead, kvRemove, kvSet } from './kv';
import { setQuiet } from './sfx';

/* ------------------------------------------------------------------ */
/* types                                                               */
/* ------------------------------------------------------------------ */

export type ThemePref = 'auto' | 'day' | 'night';

export interface LocalPhoto {
  id: string;
  /** what the stand-in camera drew, for the screen reader */
  alt?: string;
}

export type StepId = 'safe' | 'hurt' | 'which' | 'what' | 'wherewhen' | 'where' | 'when' | 'photos' | 'others' | 'review';

export interface Draft {
  clientId: string;
  step: StepId;
  startedAt: string;
  updatedAt: string;
  safe?: 'ok' | 'hurt';
  policyId?: PolicyId | 'other';
  causeId?: string;
  causeLabel?: string;
  where?: { text: string; source: 'phone' | 'home' | 'picked' | 'typed'; coords?: { lat: number; lon: number } };
  /** ISO time it happened; undefined = "just now" (the time the draft was started) */
  when?: { iso: string; label: string; /** an approximate time, in the person's words, as it will be sent */ words?: string };
  photos: LocalPhoto[];
  others: OthersInvolved;
  note: string;
}

export interface OutboxClaim {
  clientId: string;
  request: Omit<FileClaimRequest, 'photos'>;
  photos: LocalPhoto[];
  createdAt: string;
  state: 'waiting' | 'sent';
  attempts: number;
  lastTriedAt?: string;
  sentAt?: string;
  serverId?: string;
  /** how it was filed, for honesty in the list */
  via: 'screens' | 'hook';
  /** the phone could not write it to storage (full?), so it lives only while the app stays open */
  notOnDisk?: boolean;
}

export interface PendingMessage {
  clientId: string;
  /** claim id from the company, or the clientId of a claim not sent yet */
  claimKey: string;
  text: string;
  photos: LocalPhoto[];
  askId?: string;
  createdAt: string;
}

export interface Net {
  /** null = not checked yet */
  online: boolean | null;
  forcedOffline: boolean;
  lastSyncAt?: string;
  /** when the signal last came back (for the "back in signal" note) */
  cameBackAt?: number;
}

export interface State {
  hydrated: boolean;
  installId: string;
  prefs: { textSize: 0 | 1 | 2; theme: ThemePref; sounds: boolean };
  net: Net;
  account: Snapshot;
  accountFrom: 'phone' | 'company';
  draft: Draft | null;
  outbox: OutboxClaim[];
  pendingMessages: PendingMessage[];
  /** clientIds being sent this very moment (not saved) */
  sending: string[];
  /** bumps whenever something was just sent, for small celebrations (not saved) */
  lastSentClientId?: string;
}

/* ------------------------------------------------------------------ */
/* setup                                                               */
/* ------------------------------------------------------------------ */

const isWeb = Platform.OS === 'web';

export const isFilm: boolean = (() => {
  try {
    return isWeb && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('film');
  } catch {
    return false;
  }
})();

// The film gets its own corner of storage so it always starts clean and never
// touches a real person's saved claims.
const KEY = (isFilm ? 'hpfilm' : 'hp') + ':state:v1';

export function newId(prefix = ''): string {
  const bytes = new Uint8Array(12);
  try {
    // @ts-ignore crypto exists on web and on recent Hermes
    globalThis.crypto.getRandomValues(bytes);
  } catch {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let s = '';
  for (const b of bytes) s += b.toString(16).padStart(2, '0');
  return prefix + Date.now().toString(36) + '-' + s;
}

function freshState(): State {
  return {
    hydrated: false,
    installId: (isFilm ? 'film-' : 'phone-') + newId(),
    prefs: { textSize: 0, theme: isFilm ? 'night' : 'auto', sounds: true },
    net: { online: null, forcedOffline: false },
    account: buildWorld(new Date()),
    accountFrom: 'phone',
    draft: null,
    outbox: [],
    pendingMessages: [],
    sending: [],
  };
}

let state: State = freshState();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => {
    try {
      l();
    } catch {}
  });
}

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  emit();
}

export function getState(): State {
  return state;
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

function shallowSame(a: any, b: any): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  for (const k of ka) if (!Object.is(a[k], b[k])) return false;
  return true;
}

/**
 * Read from the store. A selector may build a new object each time; the last
 * answer is kept and handed back while nothing in it has changed, so React
 * doesn't go round in circles.
 */
export function useStore<T>(selector: (s: State) => T): T {
  const last = useRef<{ value: T } | null>(null);
  const get = () => {
    const next = selector(state);
    if (last.current && shallowSame(last.current.value, next)) return last.current.value;
    last.current = { value: next };
    return next;
  };
  return useSyncExternalStore(subscribe, get, get);
}

/* ------------------------------------------------------------------ */
/* saving                                                              */
/* ------------------------------------------------------------------ */

function toSaved(s: State, lean = false) {
  return {
    installId: s.installId,
    prefs: s.prefs,
    // The copy of the account is the big part, and it can always be fetched again.
    account: s.accountFrom === 'company' && !lean ? s.account : null,
    accountFrom: s.accountFrom,
    draft: s.draft,
    outbox: s.outbox,
    pendingMessages: s.pendingMessages,
  };
}

function applySaved(raw: string | null) {
  if (!raw) return;
  try {
    const p = JSON.parse(raw);
    state = {
      ...state,
      installId: typeof p.installId === 'string' ? p.installId : state.installId,
      prefs: { ...state.prefs, ...(p.prefs || {}) },
      account: p.account && p.accountFrom === 'company' ? p.account : state.account,
      accountFrom: p.account && p.accountFrom === 'company' ? 'company' : 'phone',
      draft: p.draft || null,
      // claims that went out more than a month ago no longer need a note on this phone
      outbox: Array.isArray(p.outbox) ? p.outbox.filter((c: OutboxClaim) => !(c.state === 'sent' && c.sentAt && Date.now() - new Date(c.sentAt).getTime() > 30 * 86400000)) : [],
      pendingMessages: Array.isArray(p.pendingMessages) ? p.pendingMessages : [],
    };
    setQuiet(state.prefs.sounds === false);
  } catch {}
}

let saveChain: Promise<unknown> = Promise.resolve();
/** False while the phone's own copy could not be read: nothing may be written over it. */
let diskKnown = true;
/** Write to storage. Resolves when it is really on the phone. */
export function save(): Promise<boolean> {
  if (!diskKnown) return Promise.resolve(false);
  const snapshot = JSON.stringify(toSaved(state));
  const lean = JSON.stringify(toSaved(state, true));
  // If storage is full, drop what can be fetched again and keep what can't: the claims waiting to go.
  const p = saveChain.then(async () => (await kvSet(KEY, snapshot)) || (await kvSet(KEY, lean)));
  saveChain = p.catch(() => false);
  return p;
}

let hydratePromise: Promise<void> | null = null;
export function hydrate(): Promise<void> {
  if (hydratePromise) return hydratePromise;
  hydratePromise = (async () => {
    if (state.hydrated) return;
    // A read that fails must never be mistaken for an empty phone: a waiting
    // claim could be on there. Try a few times; if it still can't be read,
    // run from memory and leave the stored copy alone for the next launch.
    let raw: string | null = null;
    diskKnown = false;
    for (let i = 0; i < 4 && !diskKnown; i++) {
      try {
        raw = await kvRead(KEY);
        diskKnown = true;
      } catch {
        await new Promise((r) => setTimeout(r, 150 * (i + 1)));
      }
    }
    applySaved(raw);
    set({ hydrated: true });
    void save();
  })();
  return hydratePromise;
}

// On the web storage is synchronous: be ready before the first screen draws.
if (kvIsSync) {
  if (isFilm) {
    try {
      // a film always starts from a clean phone
      void kvRemove(KEY);
    } catch {}
  } else {
    applySaved(kvGetSync(KEY));
  }
  state = { ...state, hydrated: true };
  void save();
  hydratePromise = Promise.resolve();
}

/* ------------------------------------------------------------------ */
/* talking to the company                                              */
/* ------------------------------------------------------------------ */

function resolveApiBase(): string {
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env) return env.replace(/\/$/, '');
  if (isWeb) return '';
  // In Expo Go the API runs on the same computer as the dev server.
  try {
    const host =
      (Constants.expoConfig as any)?.hostUri ||
      (Constants as any).expoGoConfig?.debuggerHost ||
      (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ||
      '';
    const name = String(host).split(':')[0];
    if (name) return `http://${name}:8787`;
  } catch {}
  return 'http://localhost:8787';
}

export const API_BASE = resolveApiBase();

/** Turn a photo path from the company into something an image can load. */
export function photoUrl(path: string): string {
  if (!path) return path;
  if (/^(https?:|data:|blob:|file:)/.test(path)) return path;
  return API_BASE + path;
}

export class NoSignal extends Error {
  constructor(msg = 'No signal') {
    super(msg);
    this.name = 'NoSignal';
  }
}
export class ApiError extends Error {
  status: number;
  body: any;
  constructor(status: number, body: any) {
    super('The company answered ' + status);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

const inFlight = new Set<AbortController>();

async function api<T>(method: 'GET' | 'POST', path: string, body?: unknown, timeoutMs = 8000): Promise<T> {
  if (state.net.forcedOffline) throw new NoSignal();
  const ctrl = new AbortController();
  inFlight.add(ctrl);
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(API_BASE + path, {
      method,
      headers: {
        Accept: 'application/json',
        'X-Install': state.installId,
        ...(clockOffsetMs ? { 'X-Clock-Offset': String(clockOffsetMs) } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
      cache: 'no-store',
    } as RequestInit);
    if (state.net.forcedOffline) throw new NoSignal();
    let data: any = null;
    const text = await res.text();
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      // Not JSON: this is not our API (a captive portal, a dev server…)
      throw new NoSignal('Not the company');
    }
    if (!res.ok) throw new ApiError(res.status, data);
    return data as T;
  } catch (e: any) {
    if (e instanceof ApiError || e instanceof NoSignal) throw e;
    throw new NoSignal(String(e?.message || e));
  } finally {
    clearTimeout(timer);
    inFlight.delete(ctrl);
  }
}

function setOnline(online: boolean) {
  if (state.net.online === online) return;
  const cameBack = online && state.net.online === false;
  set({ net: { ...state.net, online, cameBackAt: cameBack ? Date.now() : state.net.cameBackAt } });
}

/** The test hook and the switch in Settings: cut the app off from its API, or connect it again. */
export function setForcedOffline(on: boolean) {
  on = !!on;
  if (on) {
    set({ net: { ...state.net, forcedOffline: true, online: false } });
    inFlight.forEach((c) => {
      try {
        c.abort();
      } catch {}
    });
  } else {
    const was = state.net.forcedOffline;
    set({ net: { ...state.net, forcedOffline: false } });
    if (was) void tick();
  }
}

/* ------------------------------------------------------------------ */
/* the loop: check in, then send whatever is waiting                   */
/* ------------------------------------------------------------------ */

let ticking: Promise<void> | null = null;
let fastUntil = 0;

export function tick(): Promise<void> {
  if (ticking) return ticking;
  ticking = (async () => {
    if (!state.hydrated) await hydrate();
    if (state.net.forcedOffline) {
      setOnline(false);
      return;
    }
    try {
      const snap = await api<Snapshot>('GET', '/api/me', undefined, 6000);
      if (snap && snap.customer && Array.isArray(snap.claims)) {
        const changed = JSON.stringify(snap.claims) !== JSON.stringify(state.account.claims) ||
          JSON.stringify(snap.bill) !== JSON.stringify(state.account.bill) ||
          state.accountFrom !== 'company';
        const stale = !state.net.lastSyncAt || Date.now() - new Date(state.net.lastSyncAt).getTime() > 30000;
        // Only touch the state when something is different, so screens aren't redrawn every few seconds for nothing.
        if (changed || state.net.online !== true || stale) {
          set({
            account: changed ? snap : state.account,
            accountFrom: 'company',
            net: {
              ...state.net,
              online: true,
              lastSyncAt: new Date().toISOString(),
              cameBackAt: state.net.online === false ? Date.now() : state.net.cameBackAt,
            },
          });
        }
        if (changed) void save();
      } else {
        setOnline(false);
        return;
      }
    } catch {
      setOnline(false);
      return;
    }
    await flush();
  })().finally(() => {
    ticking = null;
  });
  return ticking;
}

let loopStarted = false;
export function startSync() {
  if (loopStarted) return;
  loopStarted = true;
  const loop = () => {
    const fast = Date.now() < fastUntil;
    setTimeout(
      async () => {
        if (RNAppState.currentState !== 'background') await tick();
        loop();
      },
      fast ? 900 : 2600,
    );
  };
  // First check a moment after start, so "waiting to send" can be seen to become "sent".
  setTimeout(() => {
    void tick();
    loop();
  }, 700);
  RNAppState.addEventListener('change', (s) => {
    if (s === 'active') void tick();
  });
  if (isWeb && typeof window !== 'undefined') {
    window.addEventListener('online', () => void tick());
    window.addEventListener('offline', () => setOnline(false));
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) void tick();
    });
  }
}

/** Check in more often for a little while (after sending something, or while reading a claim). */
export function hurry(ms = 30000) {
  fastUntil = Math.max(fastUntil, Date.now() + ms);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function loadPhotos(photos: LocalPhoto[]): Promise<UploadPhoto[]> {
  const out: UploadPhoto[] = [];
  for (const p of photos) {
    const dataUrl = await blobGet(p.id);
    if (dataUrl) out.push({ id: p.id, dataUrl });
  }
  return out;
}

let flushing: Promise<void> | null = null;
/** Send everything that is waiting, oldest first, one at a time. */
export function flush(): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    const skipped = new Set<string>();
    for (;;) {
      if (state.net.forcedOffline) break;
      const next = state.outbox.find((c) => c.state === 'waiting' && !skipped.has(c.clientId));
      if (!next) break;
      set({ sending: [...state.sending, next.clientId] });
      const began = Date.now();
      try {
        const photos = await loadPhotos(next.photos);
        const res = await api<FileClaimResponse>('POST', '/api/claims', { ...next.request, photos }, 60000);
        // long enough for a person to see "Sending…" turn into "Sent"
        const shown = Date.now() - began;
        if (shown < 1500) await wait(1500 - shown);
        const claim = res.claim;
        const claims = [claim, ...state.account.claims.filter((c) => c.id !== claim.id)];
        set({
          outbox: state.outbox.map((c) =>
            c.clientId === next.clientId
              ? { ...c, state: 'sent', sentAt: new Date().toISOString(), serverId: claim.id, attempts: c.attempts + 1 }
              : c,
          ),
          sending: state.sending.filter((id) => id !== next.clientId),
          account: { ...state.account, claims },
          lastSentClientId: next.clientId,
          net: { ...state.net, online: true },
        });
        await save();
        // The company has the photos now; free the space on the phone.
        next.photos.forEach((ph) => void blobRemove(ph.id));
        hurry();
      } catch (e) {
        set({
          outbox: state.outbox.map((c) =>
            c.clientId === next.clientId ? { ...c, attempts: c.attempts + 1, lastTriedAt: new Date().toISOString() } : c,
          ),
          sending: state.sending.filter((id) => id !== next.clientId),
        });
        void save();
        if (e instanceof NoSignal) {
          setOnline(false);
          break;
        }
        // The company answered but refused this one: leave it waiting, try the others.
        skipped.add(next.clientId);
      }
    }
    await flushMessages();
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

function serverIdFor(claimKey: string): string | null {
  if (state.account.claims.some((c) => c.id === claimKey)) return claimKey;
  const viaClient = state.account.claims.find((c) => c.clientId === claimKey);
  if (viaClient) return viaClient.id;
  const o = state.outbox.find((c) => c.clientId === claimKey);
  return o?.serverId ?? null;
}

async function flushMessages() {
  for (const m of [...state.pendingMessages]) {
    if (state.net.forcedOffline) return;
    const claimId = serverIdFor(m.claimKey);
    if (!claimId) continue; // its claim has not been sent yet
    set({ sending: [...state.sending, m.clientId] });
    try {
      const body: SendMessageRequest = { clientId: m.clientId, text: m.text, photos: await loadPhotos(m.photos), askId: m.askId };
      const res = await api<{ ok: true; message: Message }>('POST', `/api/claims/${encodeURIComponent(claimId)}/messages`, body, 60000);
      const claims = state.account.claims.map((c) => {
        if (c.id !== claimId || c.messages.some((x) => x.id === res.message.id)) return c;
        // The question has been answered: don't keep asking it for the second or so until the company's next word.
        const answered = !!m.askId && c.ask?.id === m.askId && (c.ask.kind === 'reply' ? !!m.text.trim() : m.photos.length > 0);
        return { ...c, messages: [...c.messages, res.message], ...(answered ? { ask: undefined, waitingOn: 'us' as const } : {}) };
      });
      set({
        pendingMessages: state.pendingMessages.filter((x) => x.clientId !== m.clientId),
        sending: state.sending.filter((id) => id !== m.clientId),
        account: { ...state.account, claims },
      });
      await save();
      m.photos.forEach((ph) => void blobRemove(ph.id));
      hurry();
    } catch (e) {
      set({ sending: state.sending.filter((id) => id !== m.clientId) });
      if (e instanceof NoSignal) {
        setOnline(false);
        return;
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* things the screens do                                               */
/* ------------------------------------------------------------------ */

export function setPrefs(p: Partial<State['prefs']>) {
  set({ prefs: { ...state.prefs, ...p } });
  setQuiet(state.prefs.sounds === false);
  void save();
}

export function startDraft(): Draft {
  const now = new Date().toISOString();
  const draft: Draft = {
    clientId: newId('c-'),
    step: 'safe',
    startedAt: now,
    updatedAt: now,
    photos: [],
    others: { none: false },
    note: '',
  };
  set({ draft });
  void save();
  return draft;
}

export function updateDraft(patch: Partial<Draft>) {
  if (!state.draft) return;
  set({ draft: { ...state.draft, ...patch, updatedAt: new Date().toISOString() } });
  void save();
}

export function discardDraft() {
  const d = state.draft;
  if (d) d.photos.forEach((p) => void blobRemove(p.id));
  set({ draft: null });
  void save();
}

/** Keep a photo on the phone. Returns the handle to put in a draft or message. */
export async function keepPhoto(dataUrl: string, alt?: string): Promise<LocalPhoto> {
  const photo: LocalPhoto = { id: newId('p-'), alt };
  photoCache.set(photo.id, dataUrl);
  await blobSet(photo.id, dataUrl);
  return photo;
}

const photoCache = new Map<string, string>();
const photoListeners = new Set<() => void>();
export function useLocalPhoto(id: string | undefined): string | null {
  return useSyncExternalStore(
    (l) => {
      photoListeners.add(l);
      if (id && !photoCache.has(id)) {
        blobGet(id).then((v) => {
          if (v) {
            photoCache.set(id, v);
            photoListeners.forEach((x) => x());
          }
        });
      }
      return () => {
        photoListeners.delete(l);
      };
    },
    () => (id ? (photoCache.get(id) ?? null) : null),
    () => null,
  );
}

export interface ClaimInput {
  policyId: PolicyId | 'other';
  title: string;
  what: string;
  where: string;
  when: string;
  note: string;
  safe: 'ok' | 'hurt' | 'unknown';
  others: OthersInvolved;
  coords?: { lat: number; lon: number };
  photos: LocalPhoto[];
  clientId?: string;
  via?: 'screens' | 'hook';
}

/**
 * File a claim. Both the screens and window.__app.report() end up here.
 * It is safely on the phone when this resolves; sending happens by itself.
 */
export async function fileClaim(input: ClaimInput): Promise<OutboxClaim> {
  if (!state.hydrated) await hydrate();
  const now = new Date().toISOString();
  const clientId = input.clientId || newId('c-');
  const existing = state.outbox.find((c) => c.clientId === clientId);
  if (existing) return existing;
  const entry: OutboxClaim = {
    clientId,
    request: {
      clientId,
      policyId: input.policyId,
      title: input.title,
      what: input.what,
      where: input.where,
      when: input.when,
      note: input.note,
      safe: input.safe,
      others: input.others,
      coords: input.coords,
      writtenAt: now,
    },
    photos: input.photos,
    createdAt: now,
    state: 'waiting',
    attempts: 0,
    via: input.via || 'screens',
  };
  const draft = state.draft && state.draft.clientId === clientId ? null : state.draft;
  set({ outbox: [...state.outbox, entry], draft });
  const onDisk = (await save()) || (await save());
  if (!onDisk) set({ outbox: state.outbox.map((c) => (c.clientId === clientId ? { ...c, notOnDisk: true } : c)) });
  hurry();
  // Don't make the person wait for the network: sending carries on by itself.
  if (!state.net.forcedOffline) void (state.net.online ? flush() : tick());
  return entry;
}

/** Storage could not be read at launch. Try again; if it answers now, keep both what was on the phone and what was filed since. */
async function recoverDisk() {
  let raw: string | null;
  try {
    raw = await kvRead(KEY);
  } catch {
    return;
  }
  try {
    const p = raw ? JSON.parse(raw) : null;
    const saved: OutboxClaim[] = p && Array.isArray(p.outbox) ? p.outbox : [];
    const have = new Set(state.outbox.map((c) => c.clientId));
    const savedMsgs: PendingMessage[] = p && Array.isArray(p.pendingMessages) ? p.pendingMessages : [];
    const haveMsgs = new Set(state.pendingMessages.map((m) => m.clientId));
    set({
      outbox: [...saved.filter((c) => !have.has(c.clientId)), ...state.outbox],
      pendingMessages: [...savedMsgs.filter((m) => !haveMsgs.has(m.clientId)), ...state.pendingMessages],
      draft: state.draft ?? (p && p.draft) ?? null,
      installId: p && typeof p.installId === 'string' ? p.installId : state.installId,
    });
  } catch {}
  diskKnown = true;
  void save();
}

// If storage starts working again, a claim that was only in memory gets written after all.
setInterval(() => {
  if (!diskKnown && state.hydrated) {
    void recoverDisk();
    return;
  }
  if (!state.outbox.some((c) => c.notOnDisk && c.state !== 'sent')) return;
  void save().then((ok) => {
    if (ok && state.outbox.some((c) => c.notOnDisk)) {
      set({ outbox: state.outbox.map((c) => (c.notOnDisk ? { ...c, notOnDisk: false } : c)) });
      void save();
    }
  });
}, 5000);

export function waitingCount(): number {
  return state.outbox.filter((c) => c.state !== 'sent').length;
}

export async function sendMessage(claimKey: string, text: string, photos: LocalPhoto[], askId?: string): Promise<void> {
  const m: PendingMessage = { clientId: newId('m-'), claimKey, text, photos, askId, createdAt: new Date().toISOString() };
  set({ pendingMessages: [...state.pendingMessages, m] });
  await save();
  hurry();
  if (!state.net.forcedOffline) void (state.net.online ? flush() : tick());
}

/** Pay the bill. Never queued: money only moves while the person is watching. */
export async function payBill(req: Omit<PayRequest, 'clientId'> & { clientId?: string }): Promise<PayResponse> {
  const body: PayRequest = { clientId: req.clientId || newId('pay-'), billId: req.billId, methodId: req.methodId, newCard: req.newCard };
  try {
    const res = await api<PayResponse>('POST', '/api/pay', body, 20000);
    if (res.ok) {
      set({ account: { ...state.account, bill: res.bill as Bill } });
      void save();
    }
    return res;
  } catch (e) {
    if (e instanceof ApiError && e.body && e.body.ok === false) return e.body as PayResponse;
    throw e;
  }
}

/** Settings → "Start the demo over". */
export async function resetEverything(): Promise<void> {
  const prefs = state.prefs;
  for (const c of state.outbox) c.photos.forEach((p) => void blobRemove(p.id));
  try {
    await api('POST', '/api/reset', {}, 5000);
  } catch {}
  const fresh = freshState();
  state = { ...fresh, hydrated: true, prefs, installId: state.installId, net: state.net };
  emit();
  await save();
  void tick();
}

/* ------------------------------------------------------------------ */
/* reading claims: what the company has + what is still on the phone   */
/* ------------------------------------------------------------------ */

export type SendState = 'waiting' | 'sending' | 'sent' | 'company';

export interface ClaimView {
  /** stable for routes: clientId for claims filed on this phone, else the claim number */
  key: string;
  sendState: SendState;
  /** from the company, once it has it */
  claim?: Claim;
  /** what was filed on this phone */
  local?: OutboxClaim;
  title: string;
  policyId: PolicyId | 'other';
  filedAt: string;
}

export function claimViews(s: State): ClaimView[] {
  const views: ClaimView[] = [];
  const seen = new Set<string>();
  for (const o of [...s.outbox].reverse()) {
    const claim = s.account.claims.find((c) => c.clientId === o.clientId || (o.serverId && c.id === o.serverId));
    if (claim) seen.add(claim.id);
    views.push({
      key: o.clientId,
      sendState: o.state === 'sent' ? 'sent' : s.sending.includes(o.clientId) ? 'sending' : 'waiting',
      claim,
      local: o,
      title: claim?.title || o.request.title,
      policyId: o.request.policyId,
      filedAt: o.createdAt,
    });
  }
  for (const c of s.account.claims) {
    if (seen.has(c.id)) continue;
    views.push({ key: c.id, sendState: 'company', claim: c, title: c.title, policyId: c.policyId, filedAt: c.filedAt });
  }
  return views.sort((a, b) => (a.filedAt < b.filedAt ? 1 : -1));
}

export function findClaimView(s: State, key: string): ClaimView | undefined {
  return claimViews(s).find((v) => v.key === key || v.claim?.id === key || v.local?.clientId === key);
}

/* ------------------------------------------------------------------ */
/* window.__app: for tests and for the film                            */
/* ------------------------------------------------------------------ */

function guessPolicy(what: string): PolicyId | 'other' {
  const w = what.toLowerCase();
  if (/\b(boat|dock|motor|outboard|trailer|lund|prop|hull)\b/.test(w)) return 'boat';
  if (/\b(car|deer|animal|crash|accident|collision|windshield|subaru|outback|drove|driving|road|bumper|fender|rear.?ended|parked|truck|vehicle|tire|tow)\b/.test(w)) return 'auto';
  if (/\b(house|home|kitchen|roof|ceiling|basement|pipe|water|leak|fire|smoke|tree|garage|window|break.?in|burgl|hail|storm|flood)\b/.test(w)) return 'home';
  return 'other';
}

export interface ReportInput {
  what?: unknown;
  where?: unknown;
  when?: unknown;
  note?: unknown;
}

export async function report(input: ReportInput = {}) {
  const what = String(input.what ?? '').trim() || 'Something happened';
  const whenRaw = input.when;
  let when: string;
  if (whenRaw instanceof Date) when = whenRaw.toISOString();
  else if (typeof whenRaw === 'number') when = new Date(whenRaw).toISOString();
  else if (whenRaw == null || String(whenRaw).trim() === '') when = new Date().toISOString();
  else when = String(whenRaw);
  const entry = await fileClaim({
    policyId: guessPolicy(what),
    title: what.charAt(0).toUpperCase() + what.slice(1),
    what,
    where: String(input.where ?? '').trim(),
    when,
    note: String(input.note ?? ''),
    safe: 'unknown',
    others: { none: true },
    photos: [],
    via: 'hook',
  });
  return { id: entry.clientId, waiting: waitingCount() };
}

if (isWeb && typeof window !== 'undefined') {
  (window as any).__app = {
    /** offline(true) cuts the app off from its API; offline(false) connects it again. */
    offline(on: boolean = true) {
      setForcedOffline(on !== false);
      return state.net.forcedOffline;
    },
    /** Files a claim the same way the screens do. Resolves once it is safely on the phone. */
    report,
    /** How many claims are still to be sent. */
    waiting() {
      return waitingCount();
    },
    /** Extras, handy when poking around. */
    state() {
      return JSON.parse(JSON.stringify({ net: state.net, outbox: state.outbox, draft: state.draft, install: state.installId }));
    },
    sync: () => tick(),
  };
}
