import { useSyncExternalStore } from 'react';
import { AppState as RNAppState, Platform } from 'react-native';
import { buildSeed } from '../../shared/seed';
import type { ClaimDetail, ClaimKind, ClaimSubmission, ClaimSummary, Me, MessageSubmission, Photo } from '../types';
import { api, HttpError, NetworkError } from './api';
import { feedback } from './feedback';
import { uid } from './format';
import { inferKind, kindInfo } from './kinds';
import { kvDel, kvGet, kvKeys, kvSet, syncDel, syncGet, syncKeys, syncSet } from './kv';
import { net } from './net';

/* ------------------------------------------------------------------ types */
export interface ClaimDraft {
  id: string; // becomes the claim's clientId (idempotency key)
  step: string;
  startedAt: string;
  updatedAt: string;
  safe?: 'yes' | 'hurt' | 'unsure';
  kind?: ClaimKind;
  where?: string;
  location?: { lat: number; lng: number };
  whenKey?: 'now' | 'today' | 'yesterday' | 'day';
  whenDay?: number; // days ago, for 'day'
  whenTime?: string; // morning | midday | afternoon | evening | night
  whenISO?: string;
  whenLabel?: string;
  photos: { id: string; dataUrl: string }[];
  others?: 'no' | 'yes' | 'unsure';
  othersDetails?: string;
  note?: string;
  scenarioId?: string; // set when the claim was started from an "Am I covered?" answer
}

export interface QueuedClaim {
  sub: ClaimSubmission;
  queuedAt: string;
  attempts: number;
  lastError?: string;
  lastAttemptAt?: number;
  blocked?: boolean; // the company refused it (not a signal problem); needs a person to look
}
export interface QueuedMessage {
  claimId: string;
  sub: MessageSubmission;
  attempts: number;
  lastError?: string;
  lastAttemptAt?: number;
  blocked?: boolean;
}
export interface Settings {
  textScale: number;
  sounds: boolean;
  cardTheme: 'auto' | 'dark' | 'light';
}
export interface Toast {
  id: string;
  kind: 'message' | 'sent' | 'info';
  title: string;
  text: string;
  claimId?: string;
}

export interface AppStateShape {
  ready: boolean;
  me: Me;
  syncedAt: string | null;
  queue: QueuedClaim[];
  sending: string[];
  outbox: QueuedMessage[];
  draft: ClaimDraft | null;
  details: Record<string, ClaimDetail>;
  seen: Record<string, number>;
  settings: Settings;
  justSent: Record<string, { id: string; number: string; at: string }>;
  toasts: Toast[];
  viewing: string | null;
  film: boolean;
}

/* ------------------------------------------------------------------ seed fallback */
export function summarize(d: ClaimDetail): ClaimSummary {
  return {
    id: d.id,
    number: d.number,
    clientId: d.clientId,
    kind: d.kind,
    policyId: d.policyId,
    title: d.title,
    status: d.status,
    statusLabel: d.statusLabel,
    waitingOn: d.waitingOn,
    waitingForCount: d.waitingForCount,
    headline: d.headline,
    reportedAt: d.reportedAt,
    incidentAt: d.incidentAt,
    updatedAt: d.updatedAt,
    adjusterName: d.adjusterName,
    messageCount: d.messageCount,
    lastMessageAt: d.lastMessageAt,
    lastMessageFrom: d.lastMessageFrom,
    paidCents: d.paidCents,
  };
}

function seedMe(): { me: Me; details: Record<string, ClaimDetail> } {
  const s = buildSeed(new Date());
  const details: Record<string, ClaimDetail> = {};
  for (const c of s.claims) details[c.id] = c;
  return {
    me: {
      serverTime: new Date().toISOString(),
      customer: s.customer,
      policies: s.policies,
      scenarios: s.scenarios,
      bill: s.bill,
      paymentMethods: s.paymentMethods,
      payments: s.payments,
      contacts: s.contacts,
      claims: s.claims.map(summarize),
    },
    details,
  };
}

const initialSeed = seedMe();

const DEFAULT_SETTINGS: Settings = { textScale: 1, sounds: true, cardTheme: 'auto' };

function isFilm(): boolean {
  try {
    return Platform.OS === 'web' && typeof location !== 'undefined' && new URLSearchParams(location.search).get('film') === '1';
  } catch {
    return false;
  }
}

let state: AppStateShape = {
  ready: false,
  me: initialSeed.me,
  syncedAt: null,
  queue: [],
  sending: [],
  outbox: [],
  draft: null,
  details: initialSeed.details,
  seen: {},
  settings: DEFAULT_SETTINGS,
  justSent: {},
  toasts: [],
  viewing: null,
  film: isFilm(),
};

const listeners = new Set<() => void>();
function set(patch: Partial<AppStateShape>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
export function getState(): AppStateShape {
  return state;
}
export function useStore<T>(sel: (s: AppStateShape) => T): T {
  return useSyncExternalStore(subscribe, () => sel(state), () => sel(state));
}
export function useOnline(): boolean {
  return useSyncExternalStore(net.subscribe, net.isOnline, net.isOnline);
}
export function useForcedOffline(): boolean {
  return useSyncExternalStore(net.subscribe, net.isForced, net.isForced);
}

/* ------------------------------------------------------------------ persistence */
// Every queued claim lives under its own key (q:<clientId>), so two open tabs can never overwrite each other's claims.
// A text-only copy is also kept in localStorage (qm:<clientId>), written synchronously, as a seat belt.
function stripPhotos(q: QueuedClaim): QueuedClaim {
  return { ...q, sub: { ...q.sub, photos: [] } };
}
async function saveQueued(q: QueuedClaim) {
  try {
    syncSet('qm:' + q.sub.clientId, JSON.stringify(stripPhotos(q)));
  } catch {}
  syncSet('waiting', String(state.queue.length));
  await kvSet('q:' + q.sub.clientId, q);
}
async function dropQueued(clientId: string) {
  syncDel('qm:' + clientId);
  syncSet('waiting', String(state.queue.length));
  await kvDel('q:' + clientId);
}
async function loadQueued(): Promise<QueuedClaim[]> {
  const found: QueuedClaim[] = [];
  const seen = new Set<string>();
  const keys = await kvKeys('q:');
  for (const k of keys) {
    const q = await kvGet<QueuedClaim>(k);
    if (q && q.sub && !seen.has(q.sub.clientId)) {
      seen.add(q.sub.clientId);
      found.push(q);
    }
  }
  for (const k of syncKeys('qm:')) {
    try {
      const q = JSON.parse(syncGet(k) ?? 'null') as QueuedClaim | null;
      if (q && q.sub && !seen.has(q.sub.clientId)) {
        seen.add(q.sub.clientId);
        found.push(q);
      }
    } catch {}
  }
  return found.sort((a, b) => a.queuedAt.localeCompare(b.queuedAt));
}
/** pick up claims another tab saved on this phone */
async function rescanQueue() {
  if (!state.ready) return;
  const found = await loadQueued();
  const fresh = found.filter((q) => !state.queue.some((x) => x.sub.clientId === q.sub.clientId) && !state.justSent[q.sub.clientId] && !state.sending.includes(q.sub.clientId));
  if (fresh.length) set({ queue: [...state.queue, ...fresh].sort((a, b) => a.queuedAt.localeCompare(b.queuedAt)) });
}
const persistOutbox = () => kvSet('outbox', state.outbox);
const persistDraft = () => (state.draft ? kvSet('draft', state.draft) : kvDel('draft'));
const persistSeen = () => kvSet('seen', state.seen);
const persistSent = () => kvSet('justSent', state.justSent);
const persistSettings = () => kvSet('settings', state.settings);
const persistMe = () => kvSet('me', { me: state.me, syncedAt: state.syncedAt });
function persistDetails() {
  // Keep it modest: only claims that exist on the server
  return kvSet('details', state.details);
}

/* ------------------------------------------------------------------ toasts */
export function pushToast(t: Omit<Toast, 'id'>) {
  const toast: Toast = { ...t, id: uid('t') };
  set({ toasts: [...state.toasts.filter((x) => x.kind !== t.kind || x.claimId !== t.claimId).slice(-2), toast] });
  return toast.id;
}
export function dismissToast(id: string) {
  set({ toasts: state.toasts.filter((t) => t.id !== id) });
}

/* ------------------------------------------------------------------ settings, seen, viewing */
export function setSettings(patch: Partial<Settings>) {
  const settings = { ...state.settings, ...patch };
  set({ settings });
  feedback.setEnabled(settings.sounds);
  persistSettings();
}
export function markSeen(claimId: string) {
  const d = state.details[claimId];
  const c = state.me.claims.find((x) => x.id === claimId);
  const n = Math.max(d?.messageCount ?? 0, c?.messageCount ?? 0);
  if (state.seen[claimId] !== n) {
    set({ seen: { ...state.seen, [claimId]: n } });
    persistSeen();
  }
}
export function setViewing(claimId: string | null) {
  if (state.viewing !== claimId) set({ viewing: claimId });
}
export function unreadFor(c: ClaimSummary, s: AppStateShape = state): number {
  const seen = s.seen[c.id];
  if (seen === undefined) return 0;
  return Math.max(0, c.messageCount - seen);
}

/* ------------------------------------------------------------------ drafts */
export function startDraft(): ClaimDraft {
  const now = new Date().toISOString();
  const d: ClaimDraft = { id: uid('c'), step: 'safe', startedAt: now, updatedAt: now, photos: [] };
  set({ draft: d });
  persistDraft();
  return d;
}
export function saveDraft(patch: Partial<ClaimDraft>) {
  const cur = state.draft ?? startDraft();
  const d = { ...cur, ...patch, updatedAt: new Date().toISOString() };
  set({ draft: d });
  persistDraft();
  return d;
}
export function discardDraft() {
  set({ draft: null });
  persistDraft();
}

export function draftToSubmission(d: ClaimDraft): ClaimSubmission {
  const info = kindInfo(d.kind);
  const addr = state.me.customer.address;
  return {
    clientId: d.id,
    kind: d.kind ?? 'other',
    what: info.title,
    where: d.where || (info.needsWhere ? 'Not given' : `${addr.line1}, ${addr.city} (home)`),
    when: d.whenISO ?? new Date().toISOString(),
    whenLabel: d.whenLabel,
    note: d.note ?? '',
    safe: d.safe ?? 'yes',
    others: { involved: d.others ?? 'no', details: d.othersDetails },
    photos: d.photos,
    createdAt: new Date().toISOString(),
    location: d.location,
  };
}

/* ------------------------------------------------------------------ the outbox: claims */
let flushing: Promise<void> | null = null;
let hydrated: () => void = () => {};
const readyP = new Promise<void>((r) => (hydrated = r));

export function whenReady() {
  return readyP;
}

export async function enqueueClaim(sub: ClaimSubmission): Promise<void> {
  await readyP;
  if (state.queue.some((q) => q.sub.clientId === sub.clientId) || state.justSent[sub.clientId]) return;
  const q: QueuedClaim = { sub, queuedAt: new Date().toISOString(), attempts: 0 };
  set({ queue: [...state.queue, q] });
  if (state.draft && state.draft.id === sub.clientId) set({ draft: null });
  await Promise.all([saveQueued(q), persistDraft()]);
  if (!net.isOnline()) feedback.warn();
}

/** Saves a finished claim on the phone, then tries to send it. Resolves once it's safely saved (and, if there is signal, sent). */
export async function submitClaim(sub: ClaimSubmission): Promise<void> {
  await enqueueClaim(sub);
  const p = flush();
  if (net.isOnline()) await Promise.race([p, new Promise((r) => setTimeout(r, 6000))]);
}

let pendingReports = 0; // claims being saved right now (counted at once, before the save finishes)
export function waitingCount(): number {
  if (!state.ready) return syncKeys('qm:').length + pendingReports; // readable before the app has finished loading
  return state.queue.length + pendingReports;
}

let forceNext = false;
/** Try to send what is waiting. `force` ignores any waiting-between-tries and retries things the company refused. */
export function flush(force = false): Promise<void> {
  if (force) forceNext = true;
  if (flushing) return flushing;
  flushing = doFlush().finally(() => {
    flushing = null;
  });
  return flushing;
}

function terminal(e: unknown): boolean {
  return e instanceof HttpError && e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429;
}

async function doFlush(): Promise<void> {
  const force = forceNext;
  forceNext = false;
  await readyP;
  // claims, oldest first, one at a time
  const todo = [...state.queue];
  for (const q of todo) {
    if (!net.isOnline()) return;
    if (!state.queue.some((x) => x.sub.clientId === q.sub.clientId)) continue;
    // back off when the server itself keeps refusing (a dead network is handled by the probe instead)
    if (!force && q.blocked) continue;
    if (!force && q.attempts > 0 && q.lastAttemptAt && Date.now() - q.lastAttemptAt < Math.min(15000, 3000 * 2 ** q.attempts)) continue;
    set({ sending: [...state.sending, q.sub.clientId] });
    try {
      const r = await api.postClaim(q.sub);
      const claim = r.claim;
      set({
        queue: state.queue.filter((x) => x.sub.clientId !== q.sub.clientId),
        sending: state.sending.filter((x) => x !== q.sub.clientId),
        justSent: { ...state.justSent, [q.sub.clientId]: { id: claim.id, number: claim.number, at: new Date().toISOString() } },
        details: { ...state.details, [claim.id]: claim },
        seen: { ...state.seen, [claim.id]: claim.messageCount },
      });
      await Promise.all([dropQueued(q.sub.clientId), persistSent(), persistSeen()]);
      persistDetails();
      if (!r.duplicate || true) {
        pushToast({ kind: 'sent', title: 'Your claim was sent', text: `Claim ${claim.number} is with Harbor & Pine.`, claimId: claim.id });
        feedback.sent();
      }
      sync();
    } catch (e) {
      set({ sending: state.sending.filter((x) => x !== q.sub.clientId) });
      if (e instanceof NetworkError) return;
      const msg = e instanceof HttpError ? `Server said ${e.status}` : String((e as Error)?.message ?? e);
      let upd: QueuedClaim = { ...q, attempts: q.attempts + 1, lastError: msg, lastAttemptAt: Date.now(), blocked: terminal(e) };
      if (e instanceof HttpError && e.status === 413 && q.sub.photos.length) {
        // too big for the company's door: send it without the photos rather than not at all (photos can be added from the claim)
        upd = { ...upd, sub: { ...q.sub, photos: [], note: `${q.sub.note}${q.sub.note ? '\n' : ''}(Photos were too large to send; they can be added from the claim.)` }, blocked: false };
      }
      set({ queue: state.queue.map((x) => (x.sub.clientId === q.sub.clientId ? upd : x)) });
      await saveQueued(upd);
    }
  }
  // messages
  for (const m of [...state.outbox]) {
    if (!net.isOnline()) return;
    if (!state.outbox.some((x) => x.sub.clientId === m.sub.clientId)) continue;
    if (!force && m.blocked) continue;
    if (!force && m.attempts > 0 && m.lastAttemptAt && Date.now() - m.lastAttemptAt < Math.min(15000, 3000 * 2 ** m.attempts)) continue;
    try {
      const r = await api.postMessage(m.claimId, m.sub);
      set({
        outbox: state.outbox.filter((x) => x.sub.clientId !== m.sub.clientId),
        details: { ...state.details, [m.claimId]: r.claim },
        seen: { ...state.seen, [m.claimId]: r.claim.messageCount },
      });
      await Promise.all([persistOutbox(), persistSeen()]);
      persistDetails();
      sync();
    } catch (e) {
      if (e instanceof NetworkError) return;
      set({ outbox: state.outbox.map((x) => (x.sub.clientId === m.sub.clientId ? { ...x, attempts: x.attempts + 1, lastError: String((e as Error)?.message ?? e), lastAttemptAt: Date.now(), blocked: terminal(e) } : x)) });
      persistOutbox();
    }
  }
}

export function discardMessage(clientId: string) {
  set({ outbox: state.outbox.filter((m) => m.sub.clientId !== clientId) });
  persistOutbox();
}

export async function sendMessage(claimId: string, text: string, photos: { id: string; dataUrl: string }[] = [], taskId?: string) {
  await readyP;
  const sub: MessageSubmission = { clientId: uid('m'), text, photos, taskId, createdAt: new Date().toISOString() };
  set({ outbox: [...state.outbox, { claimId, sub, attempts: 0 }] });
  await persistOutbox();
  const p = flush();
  if (net.isOnline()) await Promise.race([p, new Promise((r) => setTimeout(r, 6000))]);
}

/* ------------------------------------------------------------------ sync with the company */
let syncing = false;

function ingestDetail(d: ClaimDetail, announce: boolean) {
  const old = state.details[d.id];
  if (announce && old) {
    const known = new Set(old.messages.map((m) => m.id));
    const fresh = d.messages.filter((m) => !known.has(m.id) && m.from === 'adjuster');
    if (fresh.length && state.viewing === d.id) feedback.message();
    if (fresh.length && state.viewing !== d.id) {
      const last = fresh[fresh.length - 1];
      const preview = last.text.length > 110 ? last.text.slice(0, 107).trimEnd() + '…' : last.text;
      pushToast({ kind: 'message', title: `${last.name} replied`, text: preview, claimId: d.id });
      feedback.message();
    }
  }
  set({ details: { ...state.details, [d.id]: d } });
}

export async function refreshDetail(id: string): Promise<ClaimDetail | undefined> {
  if (id.startsWith('local')) return undefined;
  try {
    const d = await api.claim(id);
    ingestDetail(d, true);
    if (state.viewing === id) markSeen(id);
    return d;
  } catch {
    return state.details[id];
  }
}

export async function sync(): Promise<void> {
  if (syncing || !net.isOnline() || !state.ready) return;
  syncing = true;
  try {
    const me = await api.me();
    set({ me, syncedAt: me.serverTime });
    const changed = me.claims.filter((c) => {
      const cached = state.details[c.id];
      return !cached || cached.updatedAt !== c.updatedAt || cached.messageCount !== c.messageCount;
    });
    await Promise.all(
      changed.map(async (c) => {
        try {
          const d = await api.claim(c.id);
          ingestDetail(d, true);
          if (state.viewing === c.id) markSeen(c.id);
        } catch {}
      })
    );
    persistMe();
    persistDetails();
  } catch {
    // offline or server trouble: keep what we have
  } finally {
    syncing = false;
  }
}

/** A claim that is only on this phone so far, shaped like a ClaimSummary so lists can show it */
export function localSummary(q: QueuedClaim): ClaimSummary {
  const info = kindInfo(q.sub.kind);
  return {
    id: 'local:' + q.sub.clientId,
    number: 'Not sent yet',
    clientId: q.sub.clientId,
    kind: q.sub.kind,
    policyId: info.policy,
    title: q.sub.what || info.title,
    status: 'received',
    statusLabel: 'Saved on your phone',
    waitingOn: null,
    waitingForCount: 0,
    headline: 'It will go by itself when you have signal.',
    reportedAt: q.sub.createdAt,
    incidentAt: q.sub.when,
    updatedAt: q.queuedAt,
    messageCount: 0,
  };
}

export function applyPayment(bill: Me['bill'], payment: Me['payments'][number]) {
  set({ me: { ...state.me, bill, payments: [payment, ...state.me.payments.filter((p) => p.id !== payment.id)] } });
  persistMe();
}
export function addMethod(m: Me['paymentMethods'][number]) {
  set({ me: { ...state.me, paymentMethods: [...state.me.paymentMethods.filter((x) => x.id !== m.id), m] } });
  persistMe();
}

/** For people trying the demo: forget everything on this phone and ask the server to start over */
export async function resetDemo() {
  try {
    await api.reset();
  } catch {}
  await Promise.all(['me', 'queue', 'outbox', 'draft', 'details', 'seen', 'justSent'].map((k) => kvDel(k)));
  for (const k of await kvKeys('q:')) await kvDel(k);
  for (const k of syncKeys('qm:')) syncDel(k);
  syncSet('waiting', '0');
  const s = seedMe();
  set({ me: s.me, details: s.details, queue: [], outbox: [], draft: null, seen: {}, justSent: {}, toasts: [], syncedAt: null });
  sync();
}

/* ------------------------------------------------------------------ the test/film hook: window.__app */
export interface ReportInput {
  what?: string;
  where?: string;
  when?: string | number | Date;
  note?: string;
  kind?: ClaimKind;
  photos?: { id?: string; dataUrl: string }[];
}

function parseWhen(w: ReportInput['when']): { iso: string; label?: string } {
  const now = new Date();
  if (w == null || w === '') return { iso: now.toISOString(), label: 'Just now' };
  if (w instanceof Date) return Number.isNaN(w.getTime()) ? { iso: now.toISOString(), label: 'Just now' } : { iso: w.toISOString() };
  if (typeof w === 'number') return Number.isFinite(w) && !Number.isNaN(new Date(w).getTime()) ? { iso: new Date(w).toISOString() } : { iso: now.toISOString(), label: 'Just now' };
  const s = String(w).trim();
  if (/^(now|just now|right now)$/i.test(s)) return { iso: now.toISOString(), label: 'Just now' };
  const t = Date.parse(s);
  if (!Number.isNaN(t)) return { iso: s }; // keep exactly what was given; the company normalises it
  if (/yesterday/i.test(s)) return { iso: new Date(now.getTime() - 86400000).toISOString(), label: 'Yesterday' };
  return { iso: now.toISOString(), label: s };
}

const txt = (v: unknown): string => (v == null ? '' : typeof v === 'string' ? v : (() => { try { return typeof v === 'object' ? JSON.stringify(v) : String(v); } catch { return ''; } })());

export async function reportFromHook(raw: ReportInput = {}): Promise<{ clientId: string; waiting: number }> {
  pendingReports++;
  try {
    return await reportInner(raw);
  } finally {
    pendingReports--;
  }
}

async function reportInner(raw: ReportInput = {}): Promise<{ clientId: string; waiting: number }> {
  const r: any = raw && typeof raw === 'object' ? raw : {};
  const input: ReportInput = { ...r, what: txt(r.what), where: txt(r.where), note: txt(r.note) };
  const photos = (Array.isArray(r.photos) ? r.photos : []).filter((p: any) => p && typeof p.dataUrl === 'string');
  input.photos = photos;
  const text = [input.what, input.note].filter(Boolean).join(' ');
  const kind = (['animal', 'crash', 'theft', 'home', 'storm', 'boat', 'other'] as string[]).includes(String(r.kind)) ? (r.kind as ClaimKind) : inferKind(text);
  const info = kindInfo(kind);
  const when = parseWhen(input.when);
  const sub: ClaimSubmission = {
    clientId: uid('c'),
    kind,
    what: input.what?.trim() || info.title,
    where: input.where?.trim() || (info.needsWhere ? 'Not given' : `${state.me.customer.address.line1}, ${state.me.customer.address.city} (home)`),
    when: when.iso,
    whenLabel: when.label,
    note: input.note ?? '',
    safe: 'yes',
    others: { involved: 'no' },
    photos: photos.map((p: any) => ({ id: typeof p.id === 'string' ? p.id : uid('p'), dataUrl: p.dataUrl })),
    createdAt: new Date().toISOString(),
  };
  await submitClaim(sub);
  return { clientId: sub.clientId, waiting: state.queue.length };
}

function installHook() {
  const g: any = typeof window !== 'undefined' ? window : globalThis;
  g.__app = {
    offline(on?: boolean) {
      net.setForcedOffline(on === undefined ? true : !!on);
      return net.isForced();
    },
    report: (input?: ReportInput) => reportFromHook(input ?? {}),
    waiting: () => waitingCount(),
    // extras for people poking around
    online: () => net.isOnline(),
    flush: () => flush(),
    sync: () => sync(),
    ready: () => readyP,
  };
}
installHook();

/* ------------------------------------------------------------------ boot */
async function hydrate() {
  const [cachedMe, outbox, draft, details, seen, settings, justSent, loaded] = await Promise.all([
    kvGet<{ me: Me; syncedAt: string | null }>('me'),
    kvGet<QueuedMessage[]>('outbox'),
    kvGet<ClaimDraft>('draft'),
    kvGet<Record<string, ClaimDetail>>('details'),
    kvGet<Record<string, number>>('seen'),
    kvGet<Settings>('settings'),
    kvGet<Record<string, { id: string; number: string; at: string }>>('justSent'),
    loadQueued(),
  ]);
  const sent = justSent ?? {};
  const q = loaded.filter((x) => !sent[x.sub.clientId]);
  const s = { ...DEFAULT_SETTINGS, ...(settings ?? {}) };
  set({
    me: cachedMe?.me ?? state.me,
    syncedAt: cachedMe?.syncedAt ?? null,
    queue: q,
    outbox: outbox ?? [],
    draft: draft ?? null,
    details: { ...state.details, ...(details ?? {}) },
    seen: seen ?? {},
    settings: s,
    justSent: sent,
    ready: true,
  });
  feedback.setEnabled(s.sounds);
  syncSet('waiting', String(q.length));
  hydrated();
}

let started = false;
export function start() {
  if (started) return;
  started = true;
  hydrate().then(() => {
    flush();
    sync();
    setInterval(() => {
      rescanQueue().then(() => {
        if (!net.isOnline()) return;
        if (state.queue.length || state.outbox.length) flush();
        sync();
      });
    }, 3000);
    net.subscribe(() => {
      if (net.isOnline()) {
        flush(true);
        sync();
      }
    });
    try {
      RNAppState.addEventListener('change', (st) => {
        if (st === 'active') {
          flush();
          sync();
        }
      });
    } catch {}
  });
}
start();
