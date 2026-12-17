// Everything the pages have fetched, kept current by the live news from the server.
import { useSyncExternalStore } from 'react';
import type { ClaimRow, Codes, CustomerRow, Finding, PaymentRow, Person, PolicyRow } from '../shared/model.ts';
import { eventSource, get, post, tabId } from './api.ts';

export interface View { id: number; list: string; name: string; query: string }
export interface News { id: string; by: string; said: string; at: number; version: number }

export class Table<T extends { id: string }> {
  rows: T[] | null = null; byId = new Map<string, T>(); rev = 0;
  private path: string; private wait: Promise<void> | null = null;
  constructor(path: string) { this.path = path; }
  load(): Promise<void> {
    if (this.rows) return Promise.resolve();
    return (this.wait ??= get<T[]>(this.path).then((r) => { this.rows = r; this.byId = new Map(r.map((x) => [x.id, x])); this.rev++; this.wait = null; changed(); }, (e) => { this.wait = null; throw e; }));
  }
  /** Fetches again while the old rows stay on screen. */
  reload() { if (this.rows) void get<T[]>(this.path).then((r) => { this.rows = r; this.byId = new Map(r.map((x) => [x.id, x])); this.rev++; changed(); }, () => {}); }
  put(row: T) {
    if (!this.rows) return;
    this.byId.set(row.id, row);
    const i = this.rows.findIndex((r) => r.id === row.id);
    this.rows = i < 0 ? [...this.rows, row] : this.rows.with(i, row); this.rev++;
  }
  clear() { this.rows = null; this.byId.clear(); this.wait = null; this.rev++; }
}

export const store = {
  me: null as Person | null, people: new Map<string, Person>(), codes: { products: {}, losses: {} } as Codes, today: '2026-12-02', views: [] as View[],
  claims: new Table<ClaimRow>('/api/claims'), customers: new Table<CustomerRow>('/api/customers'), policies: new Table<PolicyRow>('/api/policies'), payments: new Table<PaymentRow>('/api/payments'),
  findings: null as Finding[] | null,
  practice: false,
  here: { claim: '', people: [] as string[] }, news: [] as News[], online: true, rev: 0,
};
const subs = new Set<() => void>();
let queued = false;
export function changed() { store.rev++; if (queued) return; queued = true; queueMicrotask(() => { queued = false; for (const s of subs) s(); }); }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function useStore() { useSyncExternalStore(subscribe, () => store.rev); return store; }
export function useTable<T extends { id: string }>(t: Table<T>): T[] | null { useSyncExternalStore(subscribe, () => t.rev); if (!t.rows) void t.load().catch(() => {}); return t.rows; }

export async function loadMe(): Promise<boolean> {
  try {
    const r = await get<{ me: Person; people: Person[]; codes: Codes; today: string; views: View[]; practice: boolean }>('/api/me');
    if (store.me && store.me.id !== r.me.id) clearAll();
    store.me = r.me; store.people = new Map(r.people.map((p) => [p.id, p])); store.codes = r.codes; store.today = r.today; store.views = r.views; store.practice = r.practice;
    changed(); listen();
    // Fetch the rest while the first page is being read, so that no list ever makes anybody wait.
    const rest = [store.claims, store.payments, store.policies, store.customers].filter((t) => t !== store.payments || r.me.role !== 'INTAKE'); void (async () => { for (const t of rest) await t.load().catch(() => {}); })();
    return true;
  } catch { return false; }
}
function clearAll() { for (const t of [store.claims, store.customers, store.policies, store.payments]) t.clear(); store.findings = null; store.news = []; }
export function forget() { source?.close(); source = null; clearAll(); store.me = null; changed(); }
export async function loadFindings() { store.findings = await get<Finding[]>('/api/findings'); changed(); }

// ---- live news
type Hear = (e: any) => void;
const hearers = new Set<Hear>();
export function hear(f: Hear) { hearers.add(f); return () => { hearers.delete(f); }; }
let source: EventSource | null = null; let watching: string | null = null; let wasDown = false;
function listen() {
  source?.close(); source = eventSource(watching);
  source.onopen = () => { if (wasDown) { wasDown = false; catchUp(); } if (!store.online) { store.online = true; changed(); } };
  source.onerror = () => { wasDown = true; if (store.online) { store.online = false; changed(); } };
  source.onmessage = (m) => {
    const e = JSON.parse(m.data);
    if (e.type === 'hello' && watching) void post('/api/here', { tab: tabId, claim: watching }).catch(() => {}); // the line is up now, also after it was down
    if (e.type === 'claim') {
      store.claims.put(e.row); for (const p of e.payments ?? []) store.payments.put(p);
      if (e.by !== store.me?.id) store.news = [{ id: e.id, by: e.by, said: e.said, at: Date.now(), version: e.version }, ...store.news].slice(0, 300);
      changed();
    } else if (e.type === 'here') { store.here = { claim: e.claim, people: e.people }; changed(); }
    else if (e.type === 'findings' && store.findings) void loadFindings();
    else if (e.type === 'customer') { store.customers.reload(); store.claims.reload(); store.policies.reload(); }
    else if (e.type === 'again') { void loadMe(); store.claims.reload(); store.payments.reload(); store.policies.reload(); store.customers.reload(); }
    for (const h of hearers) h(e);
  };
}
/** After the line was down, what we hold may be old: fetch it again. */
function catchUp() { store.claims.reload(); store.payments.reload(); for (const h of hearers) h({ type: 'again' }); }
export function lookAt(claim: string | null) {
  if (watching === claim) return; watching = claim; store.here = { claim: claim ?? '', people: [] };
  void post('/api/here', { tab: tabId, claim }).catch(() => {});
}
export const nameOf = (id: string | null | undefined) => (id ? store.people.get(id)?.name ?? id : '');
