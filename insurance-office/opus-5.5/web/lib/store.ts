import { signal, computed, batch } from '@preact/signals';
import type { ClaimRow, Person } from '../../shared/types.ts';
import { ApiError, del, get, inFilm, onOtherPerson, post, setSelf } from './api.ts';
import { go, path } from './router.ts';
import { cue } from './sound.ts';

export interface View { id: number; list: string; name: string; query: string }
export interface Boot { me: Person; people: Person[]; codes: { products: Record<string, string>; losses: Record<string, string> }; today: string; second: boolean; seq: number; views: View[] }
export const boot = signal<Boot | null>(null);
export const me = computed(() => boot.value?.me ?? null);
export const today = computed(() => boot.value?.today ?? '');
export const ready = signal(false);
export const people = computed(() => new Map((boot.value?.people ?? []).map(p => [p.id, p])));
export const nameOf = (id: string | null | undefined) => id ? people.value.get(id)?.name ?? (id === 'import' ? 'The import' : id) : '';
export const firstOf = (id: string | null | undefined) => nameOf(id).split(' ')[0];

export const claims = signal<ClaimRow[]>([]);
export const claimById = computed(() => new Map(claims.value.map(r => [r.id, r])));
export const seq = signal(0);
/** what this person works from: their own, their team's, or everything */
export const mine = computed(() => {
  const p = me.value;
  if (!p) return [];
  return p.role === 'adjuster' ? claims.value.filter(r => r.adjusterId === p.id) : p.role === 'supervisor' ? claims.value.filter(r => r.office === p.team) : claims.value;
});

export async function start(): Promise<void> {
  setSelf(null);
  try { const b = await get<Boot>('/api/boot'); setSelf(b.me.id); boot.value = b; await loadClaims(); trouble.value = ''; }
  catch (e) {
    boot.value = null;
    if (e instanceof ApiError && e.status === 401) trouble.value = '';
    else { trouble.value = (e as Error).message; setTimeout(() => { if (!boot.value) void start(); }, 3000); }
  }
  ready.value = true;
}
let switching = false;
onOtherPerson(() => {
  if (switching) return;
  switching = true;
  batch(() => { caches.clear(); queue.value = null; toasts.value = []; });
  void start().then(() => { switching = false; go('/', { replace: true }); say(`This browser is signed in as ${me.value?.name ?? 'somebody else'} now, from another tab. Nothing was sent from this one.`, { tone: 'no' }); });
});
async function loadClaims() {
  const r = await get<{ seq: number; rows: ClaimRow[] }>('/api/rows/claims');
  batch(() => { claims.value = r.rows; seq.value = r.seq; });
}
/** Where each person left each list, so that coming back to it brings the same filter. */
const left = new Map<string, string>();
export const lastSeen = { get: (path: string) => left.get(`${me.value?.id} ${path}`), set: (path: string, url: string) => { left.set(`${me.value?.id} ${path}`, url); } };
/** While one person goes and the next one comes nothing is asked in the background, so no answer for the first one reaches the second. */
let changing = false;
async function change(run: () => Promise<void>) { changing = true; try { await pulsing; await run(); } finally { changing = false; } }
export const signIn = (userId: string) => change(async () => {
  setSelf(null);
  await post('/api/session', { userId });
  const b = await get<Boot>('/api/boot');
  const r = await get<{ seq: number; rows: ClaimRow[] }>('/api/rows/claims');
  setSelf(b.me.id);
  forgetDrafts();
  batch(() => { toasts.value = []; caches.clear(); queue.value = null; claims.value = r.rows; seq.value = r.seq; boot.value = b; });
  go('/', { replace: path.value === '/' });
});
export const signOut = () => change(async () => {
  try { await del('/api/session'); } catch (e) { sayError(e); return; }
  setSelf(null); forgetDrafts();
  batch(() => { toasts.value = []; boot.value = null; claims.value = []; queue.value = null; caches.clear(); });
  go('/', { replace: true });
});

// ---- keeping up with everybody else
export const trouble = signal('');
export const watching = signal<{ claim: string | null; doing: string }>({ claim: null, doing: '' });
export const viewers = signal<{ userId: string; doing: string }[]>([]);
/** claims somebody else changed, newest first, so a page can say who */
export const lastChange = signal<{ claim: string; by: string; seq: number } | null>(null);
let pulsing: Promise<void> | null = null;
/** Asks what has changed. When a question is already on its way it may have left before the change did, so another follows it. */
export const pulse = (): Promise<void> => pulsing ? pulsing.then(ask) : ask();
function ask(): Promise<void> {
  return (pulsing ??= (async () => {
    const who = me.value?.id;
    if (!who || changing) return;
    const w = watching.value;
    try {
      const r = await get(`/api/pulse?since=${seq.value}${w.claim ? `&claim=${encodeURIComponent(w.claim)}&doing=${encodeURIComponent(w.doing)}` : ''}`);
      if (me.value?.id !== who) return;
      if (trouble.value) { trouble.value = ''; recovered.value++; }
      if (r.reset) { caches.clear(); await loadClaims(); }
      else batch(() => {
        viewers.value = r.viewers;
        if (r.rows.length) {
          const m = new Map<string, ClaimRow>(r.rows.map((x: any) => [x.row.id, x.row]));
          const next = claims.value.map(c => { const n = m.get(c.id); if (n) m.delete(c.id); return n ?? c; });
          for (const n of m.values()) next.push(n);
          claims.value = next;
          const other = r.rows.filter((x: any) => x.by !== me.value?.id).at(-1);
          if (other) lastChange.value = { claim: other.row.id, by: other.by, seq: r.seq };
        }
        seq.value = r.seq;
      });
    } catch (e) {
      if (me.value?.id !== who) return;
      if (e instanceof ApiError && e.status === 401) { boot.value = null; go('/'); }
      else trouble.value = (e as Error).message;
    }
  })().finally(() => { pulsing = null; }));
}
setInterval(() => { if (document.visibilityState === 'visible' && me.value) void ask(); }, 4000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void pulse(); });

/** Lists that are fetched when they are first looked at, and again when something has changed since. */
const caches = new Map<string, { seq: number; rows: any[] }>();
/** goes up when the server answers again after it did not: whatever could not be loaded is asked for once more */
export const recovered = signal(0);
export async function loadRows(list: string): Promise<any[]> {
  const c = caches.get(list);
  if (c && c.seq === seq.value) return c.rows;
  const asked = me.value?.id, r = await get(`/api/rows/${list}`);
  if (asked !== me.value?.id) return [];
  caches.set(list, { seq: r.seq, rows: r.rows });
  return r.rows;
}
export const peekRows = (list: string) => caches.get(list)?.rows ?? null;

// ---- the list a claim was opened from, so the next one is one key away
export interface Queue { ids: string[]; label: string; href: string }
export const queue = signal<Queue | null>(null);
export function openFrom(ids: string[], label: string, href: string, id: string) {
  queue.value = { ids, label, href };
  go(`/claims/${id}`);
}

/** What was typed and not sent is kept for this tab and this person only. */
export const draftKey = (what: string) => `${me.value?.id}:${what}`;
function forgetDrafts() { if (inFilm()) return; try { for (const k of Object.keys(sessionStorage)) if (k.includes(':note:')) sessionStorage.removeItem(k); } catch { /* nothing was kept */ } }

// ---- what just happened, said once at the bottom
export interface Toast { id: number; text: string; tone: 'ok' | 'no'; action?: { label: string; run: () => void } }
export const toasts = signal<Toast[]>([]);
let tid = 0;
export function say(text: string, opts: { tone?: 'ok' | 'no'; action?: Toast['action']; quiet?: boolean; stay?: number } = {}) {
  const t: Toast = { id: ++tid, text, tone: opts.tone ?? 'ok', action: opts.action };
  toasts.value = [...toasts.value.slice(-1), t];
  if (!opts.quiet) cue(t.tone === 'ok' ? 'done' : 'no');
  setTimeout(() => { toasts.value = toasts.value.filter(x => x.id !== t.id); }, opts.stay ?? (t.tone === 'no' ? 9000 : opts.action ? 8000 : 4200));
}
let signedAt = -1e9;
/** After a signature the next one waits a moment, wherever it is given: a key struck twice signs one payment. */
export const signPause = (now = false): boolean => { if (now) signedAt = performance.now(); return performance.now() - signedAt < 1200; };

/** A payment has gone out. For a short while the one who sent or signed it can take that back. */
export function sayPaid(text: string, ids: string[]) {
  say(text, { quiet: true, stay: 20_000, action: { label: 'Undo', run: async () => {
    let n = 0;
    for (const id of ids) try { await post(`/api/payments/${id}/take-back`); n++; } catch (e) { sayError(e); }
    await pulse();
    recovered.value++;
    if (n) say(n === 1 ? 'Taken back. Nothing has gone out.' : `${n} taken back.`);
  } } });
}
export const sayError = (e: unknown) => say((e as Error).message, { tone: 'no' });

/** Wide enough for the reason behind the next step to have a column of its own. */
const wide = matchMedia('(min-width: 1700px)');
export const roomy = signal(wide.matches);
wide.addEventListener('change', () => { roomy.value = wide.matches; });

// ---- how this person likes it, kept in their own browser
const filming = new URLSearchParams(location.search).get('film') === '1';
const prefs = (() => { try { if (filming) return {}; return JSON.parse(localStorage.getItem('harbor') ?? '{}'); } catch { return {}; } })();
export const theme = signal<'auto' | 'light' | 'dark'>(prefs.theme ?? 'light');
export function setTheme(t: 'auto' | 'light' | 'dark') { theme.value = t; keep({ theme: t }); applyTheme(); }
export function applyTheme() {
  const dark = !inFilm() && (theme.value === 'dark' || (theme.value === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches));
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
export function keep(o: object) { Object.assign(prefs, o); if (filming) return; try { localStorage.setItem('harbor', JSON.stringify(prefs)); } catch { /* a private window */ } }
export const kept = prefs as Record<string, any>;
