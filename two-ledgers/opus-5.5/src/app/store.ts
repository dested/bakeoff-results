// One place for what is on screen, one way to change it, and saving after every change.
import { Book, leftFor, type Act } from "./state.ts";
import type { Carried } from "./carry.ts";
import { sound } from "./sound.ts";

export type Tab = "think" | "matched" | "hand" | "adds" | "owner" | "over";
export const TABS: Tab[] = ["think", "matched", "hand", "adds", "owner", "over"];
export const FILM = new URLSearchParams(location.search).has("film");

export interface YearInfo { id: string; label: string; seed: boolean }

export const S = {
  book: null as unknown as Book, year: "", years: [] as YearInfo[],
  tab: "think" as Tab,
  item: "", answer: 0,
  group: "", page: 0, row: 0,
  side: "bank" as "bank" | "books", cur: { bank: 0, books: 0 }, pick: { bank: [] as number[], books: [] as number[] }, all: false, q: "", ask: null as null | "match" | "alone",
  figure: "", finding: "", nameHim: false, every: true,
  help: false, menu: false, saved: "saved" as "saved" | "saving" | "failed", savedAt: "" , toast: null as null | { text: string; n: number },
  hot: null as null | { bank: number[]; books: number[] },
  keys: new Set<string>(), opening: 0, ready: 0, unfold: false, error: "",
};
export type State = typeof S;

let render = () => {};
export const onRender = (f: () => void) => { render = f; };
export function set(p: Partial<State>) { Object.assign(S, p); render(); }

const listeners = new Set<(what: "do" | "undo" | "load", acts: Act[]) => void>();
export const onActs = (f: (what: "do" | "undo" | "load", acts: Act[]) => void) => { listeners.add(f); return () => listeners.delete(f); };

let toastN = 0, toastT = 0;
export function say(text: string) { S.toast = { text, n: ++toastN }; clearTimeout(toastT); toastT = window.setTimeout(() => { S.toast = null; render(); }, 5200); render(); }

export function act(acts: Act[], text?: string) {
  undone = []; S.book.do(...acts);
  listeners.forEach(f => f("do", acts));
  if (acts.some(a => a.a === "match")) sound.sew(); else if (acts.some(a => a.a === "alone")) sound.knot(); else if (acts.some(a => a.a === "apart")) sound.snip(); else sound.tick();
  if (text) say(text); else render();
  save();
}
let undone: Act[][] = [];
export function undo() {
  const last = S.book.undo();
  if (!last.length) { say("Nothing to undo."); return; }
  undone.push(last); listeners.forEach(f => f("undo", last)); sound.snip();
  const a = last[0], item = "item" in a ? a.item : undefined, name = item ? S.book.titles.get(item)?.title : undefined;
  if (item) { S.item = item; S.answer = 0; }                         // back where she was when she did it
  if (S.tab === "hand" && a.a === "match") S.pick = { bank: a.bank.map(i => S.book.bankOf.get(i)!), books: a.books.map(i => S.book.bookOf.get(i)!) };
  const what = { match: "The match is undone", alone: "It is open again", apart: "It is back together", checked: "The page is not checked any more", later: "It is back in its place", note: "The note is as it was", told: "Not told yet", ledger: "The ledger's balance is as it was", reopen: "It is decided again" }[a.a];
  say(name && (a.a === "match" || a.a === "alone") ? `Open again: ${name}.` : what + "."); save();
}
export function redo() {
  const acts = undone.pop(); if (!acts) { say("Nothing to do again."); return; }
  S.book.do(...acts); S.pick = { bank: [], books: [] }; listeners.forEach(f => f("do", acts)); sound.sew(); say("Done again."); save();
}
/** A note is saved while it is being written. One note is one thing to undo, however long it took. */
export function note(key: string, text: string) {
  const last = S.book.acts[S.book.acts.length - 1];
  if (last?.a === "note" && last.key === key) { last.text = text; text ? S.book.notes.set(key, text) : S.book.notes.delete(key); } else S.book.do({ a: "note", key, text, at: Date.now() });
  undone = []; render(); save();
}

// ---- saving --------------------------------------------------------------
// The whole list goes to the program on this computer after every change. A copy stays in the browser until that worked.
let busy = false, again = false, rev = 0;
const spare = () => "collate-" + S.year;
export function setRev(n: number) { rev = n; }
export async function save() {
  if (FILM) return;
  try { localStorage.setItem(spare(), JSON.stringify({ rev, acts: S.book.acts })); } catch { /* private window */ }
  if (busy) { again = true; return; }
  busy = true; S.saved = "saving"; const body = JSON.stringify({ rev, acts: S.book.acts });
  try {
    const r = await fetch(`/api/years/${S.year}/work`, { method: "PUT", headers: { "content-type": "application/json" }, body, keepalive: body.length < 60000 });
    if (r.status === 409) { const w = await r.json(); rev = w.rev; S.book.load(w.acts); listeners.forEach(f => f("load", [])); say("This year was changed in another window. You are looking at the newer one."); }
    else if (!r.ok) throw new Error(String(r.status));
    else { rev = (await r.json()).rev; }
    S.saved = "saved"; S.savedAt = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    try { localStorage.removeItem(spare()); } catch { /* fine */ }
  } catch { S.saved = "failed"; setTimeout(() => { if (S.saved === "failed") save(); }, 4000); }
  busy = false; render();
  if (again) { again = false; save(); }
}
window.addEventListener("beforeunload", e => { if (S.saved === "failed" && !FILM) e.preventDefault(); });

export async function openYear(id: string) {
  const seed = FILM ? "seed" : id;
  const [bank, books, work] = await Promise.all([
    fetch(`/api/years/${seed}/bank.csv`).then(ok), fetch(`/api/years/${seed}/books.csv`).then(ok),
    FILM ? Promise.resolve({ rev: 0, acts: [] as Act[] }) : fetch(`/api/years/${seed}/work`).then(r => r.json()) as Promise<{ rev: number; acts: Act[] }>,
  ]);
  const year = Number(bank.match(/\b(20\d\d)-\d\d-\d\d\b/)?.[1]), prior = FILM ? undefined : S.years.find(y => y.id !== seed && parseInt(y.label) === year - 1);
  let before: Carried[] = [];
  if (prior) try {
    const [b, e, w] = await Promise.all([fetch(`/api/years/${prior.id}/bank.csv`).then(ok), fetch(`/api/years/${prior.id}/books.csv`).then(ok), fetch(`/api/years/${prior.id}/work`).then(r => r.json())]);
    const old = new Book(b, e); if (w.acts.length) old.load(w.acts); before = leftFor(old);
  } catch { /* then it opens without */ }
  const book = new Book(bank, books, before);
  S.year = seed; rev = work.rev; if (!FILM) try { localStorage.setItem("collate-year", seed); } catch { /* fine */ }
  let acts = work.acts;
  try { const left = JSON.parse(localStorage.getItem("collate-" + seed) ?? "null"); if (!FILM && left && left.rev === rev) acts = left.acts; } catch { /* none */ }
  if (acts.length) book.load(acts);
  Object.assign(S, { book, item: book.items[0]?.key ?? "", answer: 0, group: "", page: 0, row: 0, pick: { bank: [], books: [] }, cur: { bank: 0, books: 0 }, q: "", all: false, ask: null, figure: "", finding: "" });
  // A year nobody has touched yet is sewn in front of her, once. After that it is just there.
  S.opening = FILM ? FILM_SEW : acts.length || seen(seed) ? 0 : 1500; S.unfold = S.opening > 0; S.ready = performance.now() + 500;
  listeners.forEach(f => f("load", [])); render();
}
export const FILM_SEW = 8200;
function seen(id: string) { try { const k = "collate-seen-" + id, was = localStorage.getItem(k); localStorage.setItem(k, "1"); return !!was; } catch { return true; } }
export function opened() { if (S.opening) { S.ready = performance.now() + 350; S.opening = 0; render(); } }
const ok = async (r: Response) => { if (!r.ok) throw new Error("The file could not be read."); return r.text(); };

// When she comes back to a window that was left open, show what was done elsewhere.
window.addEventListener("focus", async () => {
  if (FILM || !S.year || busy) return;
  try { const w = await fetch(`/api/years/${S.year}/work`).then(r => r.json()); if (w.rev > rev) { rev = w.rev; S.book.load(w.acts); listeners.forEach(f => f("load", [])); render(); } } catch { /* offline */ }
});
