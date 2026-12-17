import { render } from "preact";
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "preact/hooks";
import { FILM, S, TABS, onActs, onRender, openYear, opened, redo, say, set, undo, type Tab, type YearInfo } from "./store.ts";
import { Think, accept, byHand, choose, later, move, stopFlash } from "./think.tsx";
import { Matched, flip, nextPile, pageRight, rowApart, rowMove } from "./matched.tsx";
import { Hand, alone, answerAsk, apartHere, clearPick, enter, matchNow, pickHere, sideTo, step } from "./hand.tsx";
import { Adds, walk } from "./adds.tsx";
import { Owner, toldNow, walkFinding } from "./owner.tsx";
import { Over } from "./over.tsx";
import { brief } from "./ui.tsx";
import type { Group } from "./state.ts";
import { Seam } from "./seam.ts";
import { sound } from "./sound.ts";
import { money, shortDate } from "../engine/parse.ts";
import { runFilm } from "./film.ts";

export let seam: Seam | null = null;
const NAMES: Record<Tab, string> = { think: "To think about", matched: "Already matched", hand: "By hand", adds: "Does it add up", owner: "Tell the owner", over: "Hand over" };

function App() {
  const [, tick] = useReducer((x: number) => x + 1, 0); onRender(() => tick(0));
  if (S.error) return <div class="fail"><h1>This year could not be opened.</h1><p>{S.error}</p></div>;
  if (!S.book) return <div class="wait">Opening the year…</div>;
  const B = S.book, tells = B.w.findings.filter(f => f.level === "tell").length;
  const count: Partial<Record<Tab, string>> = { think: B.items.length ? String(B.items.length) : "", matched: String(B.groups.size), owner: tells ? String(tells) : "" };
  return (
    <div class={"app t-" + S.tab + (S.opening ? " opening" : "") + (S.unfold ? " unfold" : "")}>
      <header class="cover no-print">
        <div class="title"><b>Tern Street Bindery</b><Years /></div>
        <nav>{TABS.map((t, i) => <button class={(S.tab === t ? "on" : "") + (t === "owner" && tells ? " red" : "")} onClick={() => go(t)}><kbd class={S.keys.has(String(i + 1)) ? "down" : ""}>{i + 1}</kbd>{NAMES[t]}{count[t] && <i>{count[t]}</i>}</button>)}</nav>
        <div class="side"><span class={"saved " + S.saved} title={S.savedAt ? `Saved at ${S.savedAt}` : "Everything you do is saved as you do it"}>{FILM ? "" : S.saved === "failed" ? "Not saved, trying again" : S.saved === "saving" ? "Saving" : "Saved"}</span>
          <button class="quiet" onClick={toggleSound} title="Sound">{sound.on ? "Sound on" : "Sound off"}</button><button class="quiet" onClick={() => set({ help: !S.help })}>Keys <kbd>?</kbd></button></div>
      </header>
      <SeamBand key={S.year} />
      <div class="view">{S.tab === "think" ? <Think /> : S.tab === "matched" ? <Matched /> : S.tab === "hand" ? <Hand /> : S.tab === "adds" ? <Adds /> : S.tab === "owner" ? <Owner /> : <Over />}</div>
      {S.toast && <div class="toast no-print" key={S.toast.n} role="status">{S.toast.text}</div>}
      {S.help && <Help />}
    </div>
  );
}
export function go(t: Tab) { if (S.tab !== t) sound.page(); stopFlash(); set({ tab: t, help: false, ask: null, menu: false }); }
function toggleSound() { sound.on = !sound.on; if (sound.on) { sound.start(); sound.sew(); } try { localStorage.setItem("collate-sound", sound.on ? "1" : ""); } catch { /* fine */ } set({}); }

function SeamBand() {
  const cv = useRef<HTMLCanvasElement>(null); const [n, count] = useState({ in: 0, out: 0, last: [] as Group[] }); const [tip, setTip] = useState<null | { x: number; text: string }>(null);
  useLayoutEffect(() => {
    const s = (seam = new Seam(cv.current!)); let t = 0;
    const open = () => {
      clearTimeout(t); s.show(S.book, S.opening); if (!S.opening) return;
      const firsts = S.book.items.map(i => Math.min(...i.bank.map(b => s.xb[b]), ...i.books.map(e => s.xe[e])));
      let shown = 0, last: Group[] = [];
      s.onSew = (k, x) => {
        const now = performance.now(), end = k === s.stitches.size; if (now - shown > 130 || end) { shown = now; last = [...s.stitches.values()].filter(q => q.born <= now).slice(-5).map(q => q.g); }
        count({ in: k, out: x > 0.985 || end ? firsts.length : firsts.filter(f => f <= x * s.w).length, last }); sound.stitch(k, x);
      };
      t = window.setTimeout(opened, S.opening + (FILM ? 1300 : 700));
    };
    open(); document.fonts.ready.then(() => s.draw());
    return onActs(w => { if (w === "load") open(); else s.sync(); });
  }, []);
  const hot = S.opening ? null : S.tab === "think" ? (() => { const i = S.book.items.find(x => x.key === S.item) ?? S.book.items[0]; return i ? { bank: i.bank, books: i.books } : null; })() : S.tab === "hand" ? (S.pick.bank.length || S.pick.books.length ? S.pick : null) : S.tab === "owner" ? (() => { const f = S.book.findings().find(f => f.id === S.finding) ?? S.book.findings()[0]; return f ? { bank: f.bank, books: f.books } : null; })() : null;
  useEffect(() => { if (seam) { seam.hot = hot; seam.wake(); } });
  const at = (e: MouseEvent) => { const r = cv.current!.getBoundingClientRect(); return seam!.near(e.clientX - r.left, e.clientY - r.top); };
  return (
    <div class="seam no-print" onMouseLeave={() => setTip(null)} onMouseMove={e => { const n = at(e); if (!n) { setTip(null); return; } const B = S.book, b = n.side === "bank" ? B.bank(n.i) : null, en = n.side === "books" ? B.entry(n.i) : null; setTip({ x: e.clientX, text: b ? `${b.id}, ${shortDate(b.day)}, ${b.text}, ${money(b.cents)}` : `${en!.id}, ${shortDate(en!.day)}, ${en!.who === "Shop" ? en!.kind : en!.who} ${en!.ref}, ${money(en!.cents)}` }); }}
      onClick={e => { const n = at(e); if (!n) return; const g = n.side === "bank" ? S.book.atBank[n.i] : S.book.atBooks[n.i]; const it = S.book.items.find(x => (n.side === "bank" ? x.bank : x.books).includes(n.i)); if (!g && it) set({ tab: "think", item: it.key, answer: 0 }); else set({ tab: "hand", all: true, q: "", side: n.side, cur: { bank: n.side === "bank" ? n.i : g?.t === "group" ? g.bank[0] : 0, books: n.side === "books" ? n.i : g?.t === "group" ? g.books[0] : 0 } }); }}>
      <canvas ref={cv} />{S.opening > 0 && <div class="passing">{n.last.map(g => <Passing g={g} key={g.key} />)}</div>}{S.opening > 0 && <div class="counts"><div><b>{n.in}</b><span>matched as<br />it opened</span></div><div class="red"><b>{n.out}</b><span>to think<br />about</span></div></div>}{tip && <div class="tip" style={{ left: Math.min(Math.max(tip.x, 170), innerWidth - 170) }}>{tip.text}</div>}
    </div>
  );
}

/** One match going by while the year is opened. */
function Passing({ g }: { g: Group }) {
  const B = S.book, b = B.bank(g.bank[0]), e = B.entry(g.books[0]), more = (n: number, w: string) => (n > 1 ? ` and ${n - 1} more ${w}` : "");
  return <div class="tr"><span class="id">{b.id}</span><span class="date">{shortDate(b.day)}</span><span class="txt">{b.text}{more(g.bank.length, "")}</span><span class="r"><span class="amt">{money(g.bank.reduce((s, i) => s + B.bank(i).cents, 0))}</span></span><span class="c"><svg width="46" height="30"><path d="M3 15 C 18 19, 28 19, 43 15" /></svg></span><span class="r"><span class="amt">{money(g.books.reduce((s, i) => s + B.entry(i).cents, 0))}</span></span><span class="txt">{e.who === "Shop" ? e.kind : e.who} <em>{e.ref}{more(g.books.length, "")}</em></span><span class="by">{e.by}</span><span class="date">{shortDate(e.day)}</span><span class="id">{e.id}</span><span class="why">{brief(g)}</span></div>;
}

function Years() {
  const open = S.menu, setOpen = (menu: boolean) => set({ menu }), [busy, setBusy] = useState(""); const files = useRef<HTMLInputElement>(null);
  const label = S.years.find(y => y.id === S.year)?.label ?? "";
  const load = async (fs: FileList | null) => {
    if (!fs?.length) return; setBusy("");
    try {
      const texts = await Promise.all([...fs].map(async f => ({ name: f.name, text: await f.text() })));
      const bank = texts.find(t => /^\uFEFF?\s*"?line"?\s*,/i.test(t.text)), books = texts.find(t => /^\uFEFF?\s*"?entry"?\s*,/i.test(t.text));
      if (!bank || !books) { setBusy("Pick both files together: the bank's, which begins with “line”, and the books', which begins with “entry”."); return; }
      const r = await fetch("/api/years", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ bank: bank.text, books: books.text }) });
      if (!r.ok) throw new Error((await r.json()).error); const y = (await r.json()) as YearInfo; S.years = await fetch("/api/years").then(x => x.json()); setOpen(false); await openYear(y.id); say(`${S.book.w.y.year} is open. ${S.book.groups.size} matches were made, and ${S.book.items.length} things are left to think about.`);
    } catch (e) { setBusy(`It could not be opened. ${(e as Error).message}`); }
  };
  return (
    <span class="years"><button onClick={() => setOpen(!open)} aria-expanded={open}>{label}</button>
      {open && <div class="menu">{S.years.map(y => <button class={y.id === S.year ? "on" : ""} onClick={() => { setOpen(false); openYear(y.id); }}>{y.label}</button>)}<button class="new" onClick={() => files.current!.click()}>Open another year</button><p>{busy || "Pick that year's bank.csv and books.csv together. They stay on this computer."}</p><input ref={files} type="file" accept=".csv" multiple hidden onChange={e => load(e.currentTarget.files)} /></div>}</span>
  );
}

const HELP: [string, [string, string][]][] = [
  ["Everywhere", [["1 to 6", "go to a page"], ["Z", "undo the last thing"], ["⇧ Z", "do it again"], ["/", "find a line"], ["?", "this list"]]],
  ["To think about", [["Enter", "take the marked answer"], ["↑ ↓", "mark another answer"], ["J K", "next thing, or back"], ["S", "leave it for later"], ["H", "do it by hand"], ["N", "write a note"]]],
  ["Already matched", [["Space", "this page is right, turn it"], ["← →", "turn the page"], ["Tab", "next group"], ["↑ ↓", "mark a row"], ["U", "take the row apart"]]],
  ["By hand", [["↑ ↓", "up and down the page"], ["← →", "the bank, or the books"], ["Space", "pick the line"], ["Enter", "take the best fit, then match"], ["M", "match as picked, difference or not"], ["N", "it stands alone"], ["U", "take apart"], ["A", "open lines, or the whole year"], ["Esc", "let go of everything"]]],
];
const Help = () => <div class="help" onClick={() => set({ help: false })}><div class="sheet">{HELP.map(([t, ks]) => <section><h2>{t}</h2>{ks.map(([k, d]) => <p><kbd>{k}</kbd><span>{d}</span></p>)}</section>)}</div></div>;

// ---- the keyboard ----------------------------------------------------------
function key(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null, typing = !!t?.matches?.("input:not([type=checkbox]),textarea"), k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (!S.book) return;
  if (S.opening && !FILM) { opened(); e.preventDefault(); return; }       // the first key only ends the opening
  if (e.repeat && !/^(Arrow|Page)|^[jk]$/.test(k)) { if (!typing) e.preventDefault(); return; }   // a key held down decides nothing
  if (typing) { if (t?.matches(".note") && (k === "Enter" || k === "Escape") && !e.shiftKey) { e.preventDefault(); t.blur(); return; } if (k === "Escape") { (t as HTMLInputElement).blur(); if (t?.id === "find") set({ q: "" }); } else if (t?.id === "find" && (k === "Enter" || k === "ArrowDown")) { t.blur(); e.preventDefault(); const b = S.side; void b; } return; }
  if ((e.ctrlKey || e.metaKey) && (k === "z" || k === "y")) { e.preventDefault(); k === "y" || e.shiftKey ? redo() : undo(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (!FILM && performance.now() < S.ready && /^(Enter| |s|n|u|t)$/.test(k)) { e.preventDefault(); return; }   // she has not seen it yet
  light(k);
  const on = (f: () => void) => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur?.(); f(); };
  if (S.help) { if (k === "Escape" || k === "?") on(() => set({ help: false })); return; }
  if (S.tab === "hand" && S.ask && /^[a-d]$/.test(k)) return on(() => answerAsk("abcd".indexOf(k)));
  if (/^[1-6]$/.test(k)) return on(() => go(TABS[+k - 1]));
  if (k === "z") return on(e.shiftKey ? redo : undo);
  if (k === "Escape" && S.menu) return on(() => set({ menu: false }));
  if (k === "?") return on(() => set({ help: true }));
  if (k === "/") return on(() => { if (S.tab !== "hand") go("hand"); requestAnimationFrame(() => document.getElementById("find")?.focus()); });
  const map: Partial<Record<Tab, Record<string, () => void>>> = {
    think: { Enter: () => accept(), ArrowDown: () => choose(1), ArrowUp: () => choose(-1), j: () => move(1), k: () => move(-1), PageDown: () => move(1), PageUp: () => move(-1), s: later, h: byHand, n: () => requestAnimationFrame(() => (document.querySelector(".noteline textarea") as HTMLElement | null)?.focus()) },
    matched: { Tab: () => nextPile(e.shiftKey ? -1 : 1), " ": pageRight, Enter: pageRight, ArrowRight: () => flip(1), ArrowLeft: () => flip(-1), PageDown: () => flip(1), PageUp: () => flip(-1), ArrowDown: () => rowMove(1), ArrowUp: () => rowMove(-1), j: () => rowMove(1), k: () => rowMove(-1), u: rowApart },
    hand: { ArrowDown: () => step(1), ArrowUp: () => step(-1), j: () => step(1), k: () => step(-1), PageDown: () => step(18), PageUp: () => step(-18), Home: () => step(-1e6), End: () => step(1e6), ArrowLeft: () => sideTo("bank"), ArrowRight: () => sideTo("books"), Tab: () => sideTo(S.side === "bank" ? "books" : "bank"), " ": pickHere, Enter: enter, m: matchNow, n: alone, u: apartHere, a: () => set({ all: !S.all, cur: { bank: 0, books: 0 } }), Escape: clearPick },
    adds: { Escape: () => set({ figure: "" }), ArrowDown: () => walk(1), ArrowUp: () => walk(-1), j: () => walk(1), k: () => walk(-1) },
    owner: { ArrowDown: () => walkFinding(1), ArrowUp: () => walkFinding(-1), j: () => walkFinding(1), k: () => walkFinding(-1), t: toldNow, p: () => window.print() },
    over: { p: () => window.print(), ArrowDown: () => document.querySelector(".over")?.scrollBy({ top: 90 }), ArrowUp: () => document.querySelector(".over")?.scrollBy({ top: -90 }), " ": () => document.querySelector(".over")?.scrollBy({ top: 600, behavior: "smooth" }) },
  };
  const f = map[S.tab]?.[k]; if (f) on(f);
}
/** The key caps on screen go down with the real ones. */
function light(k: string) { const ks = k.startsWith("Arrow") && (k === "ArrowUp" || k === "ArrowDown") ? [k, "ArrowUp ArrowDown"] : [k]; ks.forEach(x => S.keys.add(x)); setTimeout(() => { ks.forEach(x => S.keys.delete(x)); set({}); }, 170); }
window.addEventListener("keydown", key);

(async () => {
  render(<App />, document.getElementById("app")!);
  try {
    if (!FILM && localStorage.getItem("collate-sound")) { sound.on = true; const wake = () => { sound.start(); window.removeEventListener("pointerdown", wake); window.removeEventListener("keydown", wake); }; window.addEventListener("pointerdown", wake); window.addEventListener("keydown", wake); }
  } catch { /* fine */ }
  try {
    S.years = await fetch("/api/years").then(r => r.json());
    let last = ""; try { last = localStorage.getItem("collate-year") ?? ""; } catch { /* fine */ }
    await openYear(S.years.find(y => y.id === last)?.id ?? S.years[0].id);
    if (FILM) runFilm();
  } catch (e) { set({ error: (e as Error).message }); }
})();
