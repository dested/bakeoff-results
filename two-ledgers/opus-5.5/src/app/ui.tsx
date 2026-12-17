import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { S, note, set } from "./store.ts";
import { money, shortDate } from "../engine/parse.ts";
import { pct } from "../engine/explain.ts";
import type { Group } from "./state.ts";

export const Amt = ({ c, sign }: { c: number; sign?: boolean }) => <span class="amt">{money(c, sign)}</span>;
export const Key = ({ k, children, on }: { k: string; children?: ComponentChildren; on?: () => void }) => (
  <button type="button" class={"keycap" + (S.keys.has(k) ? " down" : "")} tabIndex={-1} onMouseDown={e => e.preventDefault()} onClick={on}><kbd>{label[k] ?? (k.length === 1 ? k.toUpperCase() : k)}</kbd>{children && <span>{children}</span>}</button>
);
const label: Record<string, string> = { ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", " ": "Space", Escape: "Esc", "ArrowUp ArrowDown": "↑ ↓" };
export const press = (key: string, shift = false) => () => window.dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey: shift, bubbles: true, cancelable: true }));
export const KeyBar = ({ keys }: { keys: [string, string][] }) => (
  <div class="keybar" role="toolbar" aria-label="Keys">{keys.map(([k, t]) => <Key k={k} on={press(k.split(" ").pop() || " ")}>{t}</Key>)}</div>
);

export interface Line { i: number; look?: "open" | "tied" | "quiet"; right?: number; newDay?: number; strike?: boolean; mark?: string }
export interface Tie { bank: number[]; books: number[]; kind: "sewn" | "basted"; key: string }


/** Two facing pages with the thread between them. Dashed is a suggestion, solid is done. */
export function Spread({ bank, books, ties, loose, fresh, foot }: { bank: Line[]; books: Line[]; ties: Tie[]; loose: { side: "bank" | "books"; i: number }[]; fresh?: boolean; foot?: ComponentChildren }) {
  const n = Math.max(bank.length, books.length, 1), tight = n > (innerHeight < 900 ? 2 : 4), ROW = tight ? (n > 7 && innerHeight < 900 ? 28 : 34) : innerHeight < 820 ? 52 : 60, W = innerWidth < 1500 ? 104 : 148, H = n * ROW;
  const yb = (i: number) => ((n - bank.length) / 2 + bank.findIndex(l => l.i === i) + 0.5) * ROW, ye = (i: number) => ((n - books.length) / 2 + books.findIndex(l => l.i === i) + 0.5) * ROW;
  const B = S.book;
  const onlyB = !books.length, onlyE = !bank.length;
  return (
    <div class={"spread" + (tight ? " tight" : "")} style={{ "--gut": W + "px", "--row": ROW + "px" }}>
      <div class="sheet left">
        <h3><span>The bank</span></h3>
        <div class="ruled" style={{ height: H, paddingTop: ((n - bank.length) / 2) * ROW, backgroundPositionY: bank.length ? (((n - bank.length) / 2) * ROW) % ROW : 0 }}>
          {bank.map(l => { const b = B.bank(l.i); return (
            <div class={"line bank " + (l.look ?? "open")} key={b.id} style={{ height: ROW }}>
              <span class="when">{shortDate(b.day)}<i>{b.id}</i></span><span class="what"><b title={b.text}>{b.text}</b>{l.mark && <em>{l.mark}</em>}</span><span class="sum">{money(b.cents)}</span>
            </div>); })}
          {onlyB === false && !bank.length && <p class="blank">Nothing at the bank</p>}
        </div>
      </div>
      <div class="gutter" style={{ width: W }}>
        <h3 />
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {ties.map((t, k) => { const ys = t.bank.map(yb), zs = t.books.map(ye), one = ys.length === 1 && zs.length === 1, m = W / 2, my = (ys.reduce((a, b) => a + b, 0) / ys.length + zs.reduce((a, b) => a + b, 0) / zs.length) / 2;
            const ds = one ? [`M6 ${ys[0]} C ${m} ${ys[0] + 10}, ${m} ${zs[0] + 10}, ${W - 6} ${zs[0]}`] : [...ys.map(y => `M6 ${y} C ${m * 0.6} ${y}, ${m * 0.7} ${my}, ${m} ${my}`), ...zs.map(z => `M${m} ${my} C ${m * 1.3} ${my}, ${m * 1.4} ${z}, ${W - 6} ${z}`)];
            return <g class={"thread " + t.kind + (fresh && t.key !== "ctx" ? " fresh" : "")} key={t.key + t.kind}>{ds.map((d, j) => <><path class="shade" d={d} pathLength={t.kind === "sewn" ? 1 : undefined} /><path d={d} pathLength={t.kind === "sewn" ? 1 : undefined} style={{ animationDelay: `${(one ? 0 : j < ys.length ? 0 : 0.14) + k * 0.05}s` }} /></>)}{!one && <circle cx={m} cy={my} r="4.5" class="knot" />}</g>; })}
          {loose.map(l => { const y = l.side === "bank" ? yb(l.i) : ye(l.i), s = l.side === "bank" ? 1 : -1, x = l.side === "bank" ? 6 : W - 6; return <g class="thread end"><path d={`M${x} ${y} c ${s * 16} 2, ${s * 24} 9, ${s * 32} 4 s ${s * 6} -14, ${s * 12} -7 s ${s * -6} 12, ${s * 4} 15`} /></g>; })}
          {bank.map(l => <circle class="hole" cx="6" cy={yb(l.i)} r="3.4" />)}{books.map(l => <circle class="hole" cx={W - 6} cy={ye(l.i)} r="3.4" />)}
        </svg>
      </div>
      <div class="sheet right">
        <h3><span>The books</span></h3>
        <div class="ruled" style={{ height: H, paddingTop: ((n - books.length) / 2) * ROW, backgroundPositionY: books.length ? (((n - books.length) / 2) * ROW) % ROW : 0 }}>
          {books.map(l => { const e = B.entry(l.i); return (
            <div class={"line books " + (l.look ?? "open") + (l.strike ? " struck" : "")} key={e.id} style={{ height: ROW }}>
              <span class="sum">{l.right != null && l.right !== e.cents ? <><s>{money(e.cents)}</s> <ins>{money(l.right)}</ins></> : money(e.cents)}</span>
              <span class="what"><b>{e.who === "Shop" ? e.kind : e.who}</b><em>{[e.ref || (e.who === "Shop" ? "" : e.kind), e.note && `“${e.note}”`, e.by && `by ${e.by}`, l.mark].filter(Boolean).join(", ")}</em></span><span class="when">{l.newDay ? <><s>{shortDate(e.day)}</s> <ins>{shortDate(l.newDay)}</ins></> : shortDate(e.day)}<i>{e.id}</i></span>
            </div>); })}
          {onlyE === false && !books.length && <p class="blank">Nothing in the books</p>}
        </div>
      </div>
      {foot}
    </div>
  );
}

/** A long list drawn only where it can be seen. */
export function Long<T>({ rows, height, row, cur, cls, onScroll, grab }: { rows: T[]; height: number; row: (r: T, i: number) => ComponentChildren; cur: number; cls?: string; onScroll?: (top: number) => void; grab?: (el: HTMLDivElement | null) => void }) {
  const box = useRef<HTMLDivElement>(null); const [top, setTop] = useState(0); const [h, setH] = useState(800);
  useLayoutEffect(() => { const el = box.current!; grab?.(el); const o = new ResizeObserver(() => setH(el.clientHeight)); o.observe(el); setH(el.clientHeight); return () => o.disconnect(); }, []);
  useLayoutEffect(() => { const el = box.current!, y = cur * height; if (cur < 0) return; if (y < el.scrollTop + height) el.scrollTop = Math.max(0, y - height); else if (y > el.scrollTop + el.clientHeight - height * 2.5) el.scrollTop = y - el.clientHeight + height * 2.5; }, [cur, rows.length]);
  const from = Math.max(0, Math.floor(top / height) - 6), to = Math.min(rows.length, Math.ceil((top + h) / height) + 6);
  return <div class={"long " + (cls ?? "")} ref={box} onScroll={e => { const t = (e.currentTarget as HTMLDivElement).scrollTop; setTop(t); onScroll?.(t); }}><div style={{ height: rows.length * height, position: "relative" }}>{rows.slice(from, to).map((r, k) => <div style={{ position: "absolute", top: (from + k) * height, height, left: 0, right: 0 }} key={from + k}>{row(r, from + k)}</div>)}</div></div>;
}

/** The reason in five words, for a page she only has to run her eye down. */
export function brief(g: Group): string {
  const B = S.book, b = B.bank(g.bank[0]), e = B.entry(g.books[0]), lag = b.day - e.day;
  const days = lag === 0 ? "same day" : Math.abs(lag) === 1 ? "1 day" : `${Math.abs(lag)} days`;
  if (g.how === "orla") return "by you";
  switch (g.rule) {
    case "reference": return `${e.ref} on both sides`;
    case "several": return `${g.books.length} add up${b.refs.length ? ", all named" : b.count ? `, bank says ${b.count}` : ""}`;
    case "parts": return `${g.bank.length} pieces add up`;
    case "deposit": return g.books.length === 1 ? `1 check, ${days}` : `${g.books.length} checks add up`;
    case "card": return `fee ${money(Math.abs(g.diff))}${B.w.fee?.exact ? ", to the cent" : ""}`;
    case "check": return `number ${b.checkNo}, ${days}`;
    case "fee": return `${money(Math.abs(g.diff))} kept by the bank`;
    default: return `name and amount, ${days}`;
  }
}
export const feeLine = () => { const f = S.book.w.fee; return f?.exact ? `${pct(f.rate)}${f.each ? ` plus ${f.each} cents an entry` : ""}` : "about the usual share"; };

let noteT = 0, pending: { k: string; t: string } | null = null;
/** Writes down what has been typed so far, also when the window is closed in the middle of a word. */
function flush() { clearTimeout(noteT); noteT = 0; const p = pending; pending = null; if (p && p.t !== (S.book.notes.get(p.k) ?? "")) note(p.k, p.t); }
window.addEventListener("pagehide", flush); window.addEventListener("beforeunload", flush);
export function Note({ k, hint }: { k: string; hint: string }) {
  const old = S.book.notes.get(k) ?? ""; const [v, setV] = useState(old); useEffect(() => { if ((S.book.notes.get(k) ?? "") !== v.trim()) setV(S.book.notes.get(k) ?? ""); }, [k, old]);
  return <textarea class="note" rows={v.length > 90 ? 3 : 1} placeholder={hint} value={v} onInput={e => { const t = e.currentTarget.value; setV(t); pending = { k, t: t.trim() }; if (!noteT) noteT = window.setTimeout(flush, 350); }} onBlur={flush} />;
}
export const tell = (bank: number[], books: number[]) => S.book.w.findings.find(f => f.level === "tell" && (bank.some(i => f.bank.includes(i)) || books.some(i => f.books.includes(i))));
export const go = (p: Parameters<typeof set>[0]) => () => set(p);
