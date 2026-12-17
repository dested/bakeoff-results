import { S, act, set, say } from "./store.ts";
import { KeyBar, Long, Key, press, brief } from "./ui.tsx";
import { keyOf, type Act, type Group, type Keep } from "./state.ts";
import { money, shortDate } from "../engine/parse.ts";
import { cap, list, num, reasonTitle, whyMatch } from "../engine/explain.ts";
import { slip } from "../engine/amounts.ts";
import type { LooseReason } from "../engine/types.ts";
import { sound } from "./sound.ts";
import { useState } from "preact/hooks";

type Side = "bank" | "books";
const other = (s: Side): Side => (s === "bank" ? "books" : "bank");
const sum = (side: Side, xs: number[]) => xs.reduce((s, i) => s + (side === "bank" ? S.book.bank(i).cents : S.book.entry(i).cents), 0);
export const gap = () => sum("bank", S.pick.bank) - sum("books", S.pick.books);

function hits(side: Side, i: number, words: string[]): boolean {
  const B = S.book; let t: string;
  if (side === "bank") { const b = B.bank(i); t = `${b.id} ${shortDate(b.day)} ${b.date} ${b.text} ${money(b.cents)} ${money(Math.abs(b.cents)).replace(/,/g, "")} ${B.w.names.who(b) ?? ""}`; }
  else { const e = B.entry(i); t = `${e.id} ${shortDate(e.day)} ${e.date} ${e.kind} ${e.who} ${e.ref} ${money(e.cents)} ${money(Math.abs(e.cents)).replace(/,/g, "")} ${e.by} ${e.note}`; }
  t = t.toLowerCase(); return words.every(w => t.includes(w));
}
export function rowsOf(side: Side): number[] {
  const B = S.book, words = S.q.toLowerCase().replace(/[$]/g, "").split(/\s+/).filter(Boolean);
  const base = S.all || words.length ? (side === "bank" ? B.w.y.bank : B.w.y.books).map(x => x.idx) : side === "bank" ? B.openBank : B.openBooks;
  const picked = S.pick[side].filter(i => !base.includes(i));
  return (words.length ? base.filter(i => S.pick[side].includes(i) || hits(side, i, words)) : [...base, ...picked].sort((a, b) => a - b));
}
export function sugs(side: Side) {
  if (!S.pick[other(side)].length) return [];
  return S.book.suggest(S.pick.bank, S.pick.books).filter(s => s.side === side).slice(0, 4);
}
const isFree = (side: Side, i: number) => !(side === "bank" ? S.book.atBank[i] : S.book.atBooks[i]);

export function step(d: number) {
  const side = S.side, n = sugs(side).length + rowsOf(side).length, c = Math.max(0, Math.min(n - 1, S.cur[side] + d));
  S.cur = { ...S.cur, [side]: c }; follow(); sound.tick(side === "bank" ? -0.4 : 0.4, 0.02); set({});
}
/** Keeps the partner of a matched line in view on the other page. */
function follow() {
  const side = S.side, sg = sugs(side).length, i = rowsOf(side)[S.cur[side] - sg]; if (i == null) return;
  const at = side === "bank" ? S.book.atBank[i] : S.book.atBooks[i];
  if (at?.t === "group") { const o = other(side), k = rowsOf(o).indexOf((o === "bank" ? at.bank : at.books)[0]); if (k >= 0) S.cur = { ...S.cur, [o]: k + sugs(o).length }; }
}
export function sideTo(s: Side) { if (S.side !== s) set({ side: s }); }
export function togglePick(side: Side, i: number) {
  if (!isFree(side, i)) { say(`${side === "bank" ? S.book.bank(i).id : S.book.entry(i).id} is already in its place. Press U to take it out first.`); return; }
  const has = S.pick[side].includes(i), next = has ? S.pick[side].filter(x => x !== i) : [...S.pick[side], i];
  sound.tick(side === "bank" ? -0.3 : 0.3, 0.07);
  const o = other(side);
  S.pick = { ...S.pick, [side]: next }; S.cur = { ...S.cur, [o]: sugs(o).length || S.cur[o] < rowsOf(o).length ? (sugs(o).length ? 0 : S.cur[o]) : 0 };
  set({ ask: null });
}
export function pickHere() {
  const side = S.side, sg = sugs(side), c = S.cur[side];
  if (c < sg.length) { take(side, sg[c].idx); return; }
  const i = rowsOf(side)[c - sg.length]; if (i != null) { const before = S.pick[side].length; togglePick(side, i); if (S.pick[side].length !== before) { const k = rowsOf(side).indexOf(i) + sugs(side).length; S.cur = { ...S.cur, [side]: k }; set({}); } }
}
export function take(side: Side, idx: number[]) { sound.tick(0.2, 0.08); S.pick = { ...S.pick, [side]: [...new Set([...S.pick[side], ...idx])] }; S.cur = { ...S.cur, [side]: Math.max(0, rowsOf(side).indexOf(idx[idx.length - 1])) + sugs(side).length }; set({ ask: null }); }

const REASONS: Record<Side, [LooseReason, string, (s: string) => string][]> = {
  bank: [["not-written-down", "Never written down", s => `${s} at the bank, and nobody wrote it down.`], ["paid-twice", "Paid twice", s => `${s} went through a second time for the same thing.`], ["bank-charge", "The bank's own charge", s => `${s}, the bank's own charge.`], ["last-year-check", "Belongs to last year", s => `${s} belongs to last year's books.`]],
  books: [["entered-twice", "Entered twice", s => `${s} is in the books twice.`], ["never-arrived", "The money never came or left", s => `${s} is in the books, and the money never moved.`], ["year-end", "Not at the bank yet", s => `${s} had not reached the bank by December 31.`]],
};
/** What a difference can mean depends on which side has more. */
const keeps = (): [string, Keep, string][] => {
  const less = Math.abs(sum("bank", S.pick.bank)) < Math.abs(sum("books", S.pick.books));
  return [["The bank is right. Correct the books.", "bank", "the books are to be corrected"], less ? ["The books are right. The rest is still owed.", "books", "the rest is still owed"] : ["The books are right. Too much was paid.", "books", "too much was paid"], ...(gap() < 0 ? [["Both are right. Somebody kept a fee.", "fee", "a fee was kept on the way"] as [string, Keep, string]] : [])];
};

export function enter() {
  const { bank, books } = S.pick;
  if (S.ask) return;
  if (!bank.length && !books.length) return pickHere();
  if (!bank.length || !books.length) { const o: Side = bank.length ? "books" : "bank", s = sugs(o)[0]; if (s) { S.side = o; take(o, s.idx); } else say("Nothing open fits it. Pick a line on the other page, or press N if it stands alone."); return; }
  if (gap() === 0) { sewPicked("bank"); return; }
  for (const side of ["bank", "books"] as Side[]) { const s = sugs(side).find(s => s.diff === 0); if (s) { S.side = side; take(side, s.idx); return; } }
  set({ ask: "match" });
}
/** Matches what is picked, difference or not. */
export function matchNow() { const { bank, books } = S.pick; if (!bank.length || !books.length) return enter(); if (gap() === 0) sewPicked("bank"); else set({ ask: "match" }); }
export function nextStep(): string {
  const { bank, books } = S.pick; if (!bank.length && !books.length) return "pick"; if (!bank.length || !books.length) return "take the best fit"; if (gap() === 0) return "match";
  return (["bank", "books"] as Side[]).some(x => sugs(x).some(s => s.diff === 0)) ? "take what closes it" : "match with a difference";
}
export function sewPicked(keep: Keep, reason = "") {
  const B = S.book, { bank, books } = S.pick, d = gap(), c = B.w.cands.find(c => keyOf(c.bank, c.books) === keyOf(bank, books));
  const why = (c && (!d || !reason) ? whyMatch(B.w.y, c, B.w.fee) : `${cap(num(bank.length))} bank line${bank.length > 1 ? "s" : ""} and ${num(books.length)} ${books.length > 1 ? "entries" : "entry"} put together by hand${d ? `. The bank has ${money(Math.abs(sum("bank", bank)))}, the books have ${money(Math.abs(sum("books", books)))}: ${reason}` : ", the same amount on both sides"}.`);
  const said = keeps().find(k => k[1] === keep)?.[0] ?? "Matched by hand";
  const a: Act = { a: "match", bank: B.bankIds(bank), books: B.bookIds(books), why, keep: d ? keep : undefined, at: Date.now(), item: itemOf(bank, books), said: d ? said : "Matched by hand" };
  S.pick = { bank: [], books: [] }; S.ask = null; act([a], "Matched. Z takes it back."); S.cur = { bank: Math.min(S.cur.bank, Math.max(0, rowsOf("bank").length - 1)), books: Math.min(S.cur.books, Math.max(0, rowsOf("books").length - 1)) }; set({});
}
const itemOf = (bank: number[], books: number[]) => S.book.items.find(i => i.bank.some(x => bank.includes(x)) || i.books.some(x => books.includes(x)))?.key;
export function alone() {
  const side: Side = S.pick.bank.length && !S.pick.books.length ? "bank" : S.pick.books.length && !S.pick.bank.length ? "books" : S.side;
  if (!S.pick[side].length) { const i = rowsOf(side)[S.cur[side] - sugs(side).length]; if (i == null || !isFree(side, i)) return; S.pick = { bank: [], books: [], [side]: [i] } as typeof S.pick; }
  set({ side, ask: "alone" });
}
export function answerAsk(n: number) {
  if (S.ask === "match") { const k = keeps()[n]; if (k) sewPicked(k[1], k[2]); return; }
  const side: Side = S.pick.bank.length && S.side === "bank" ? "bank" : S.pick.books.length ? "books" : "bank", r = REASONS[side][n]; if (!r) return;
  const ids = side === "bank" ? S.book.bankIds(S.pick.bank) : S.book.bookIds(S.pick.books), item = itemOf(side === "bank" ? S.pick.bank : [], side === "books" ? S.pick.books : []);
  const a: Act = { a: "alone", lines: ids, reason: r[0] === "never-arrived" && sum(side, S.pick[side]) < 0 ? "never-left" : r[0], why: r[2](money(Math.abs(sum(side, S.pick[side])))), at: Date.now(), item, said: r[1] };
  S.pick = { bank: [], books: [] }; S.ask = null; act([a], `${r[1]}. Z takes it back.`);
}
export function apartHere() {
  const side = S.side, i = rowsOf(side)[S.cur[side] - sugs(side).length]; if (i == null) return; const B = S.book, g = side === "bank" ? B.atBank[i] : B.atBooks[i];
  if (!g) { say("This line is open already."); return; }
  const ids = g.t === "group" ? [...B.bankIds(g.bank), ...B.bookIds(g.books)] : [g.side === "bank" ? B.bank(g.idx).id : B.entry(g.idx).id];
  act([{ a: "apart", lines: ids, at: Date.now() }]);
  S.pick = g.t === "group" ? { bank: [...g.bank], books: [...g.books] } : { bank: g.side === "bank" ? [g.idx] : [], books: g.side === "books" ? [g.idx] : [] };
  const k = rowsOf(side).indexOf(i); S.cur = { ...S.cur, [side]: Math.max(0, k) + sugs(side).length }; say("Taken apart. Its lines are still picked, so you can change what belongs to it.");
}
export function clearPick() { if (S.ask) set({ ask: null }); else if (S.pick.bank.length || S.pick.books.length) set({ pick: { bank: [], books: [] } }); else if (S.q) set({ q: "" }); }

const H = 32, tops = { bank: 0, books: 0 }; const els: Record<Side, HTMLDivElement | null> = { bank: null, books: null };
let redraw = () => {};

export function Hand() {
  const R = { bank: rowsOf("bank"), books: rowsOf("books") }, G = { bank: sugs("bank"), books: sugs("books") };
  return (
    <div class="hand">
      <div class="finder">
        <input id="find" type="search" placeholder="Find an amount, a name, a number" value={S.q} onInput={e => set({ q: e.currentTarget.value, cur: { bank: 0, books: 0 } })} />
        <div class="seg"><button class={!S.all ? "on" : ""} onClick={() => set({ all: false, cur: { bank: 0, books: 0 } })}>Open lines<i>{S.book.openBank.length + S.book.openBooks.length}</i></button><button class={S.all ? "on" : ""} onClick={() => set({ all: true, cur: { bank: 0, books: 0 } })}>The whole year<i>{(S.book.w.y.bank.length + S.book.w.y.books.length).toLocaleString("en-US")}</i></button></div>
      </div>
      <div class="two">
        <Page side="bank" rows={R.bank} sg={G.bank} />
        <Between rows={R} head={Math.max(0, 0)} />
        <Page side="books" rows={R.books} sg={G.books} />
      </div>
      <Tray />
      <KeyBar keys={[["ArrowUp ArrowDown", "line"], ["ArrowLeft", "bank"], ["ArrowRight", "books"], [" ", "pick"], ["Enter", nextStep()], ["m", "match as picked"], ["n", "stands alone"], ["u", "take apart"], ["/", "find"], ["a", S.all ? "only open lines" : "whole year"], ["z", "undo"]]} />
    </div>
  );
}

function Page({ side, rows, sg }: { side: Side; rows: number[]; sg: ReturnType<typeof sugs> }) {
  const B = S.book, on = S.side === side, c = S.cur[side];
  return (
    <section class={"sheet list " + side + (on ? " here" : "")} onMouseDown={() => sideTo(side)}>
      <h3><span>{side === "bank" ? "The bank" : "The books"}</span><small>{rows.length.toLocaleString("en-US")} {S.q ? "found" : S.all ? "lines" : "open"}</small></h3>
      {sg.length > 0 && <div class="sugs"><p>{S.pick.bank.length && S.pick.books.length ? (sg[0].diff === 0 ? "Would close the difference" : "Closest, but it does not close the difference") : "Most likely"}</p>{sg.map((s, k) => (
        <button class={"sug" + (on && c === k ? " on" : "")} onClick={() => { set({ side }); take(side, s.idx); }}>
          <b>{side === "bank" ? list(s.idx.map(i => `${B.bank(i).id} ${B.bank(i).text}`)) : list(s.idx.map(i => `${B.entry(i).id} ${B.entry(i).who === "Shop" ? B.entry(i).kind : B.entry(i).who}${B.entry(i).ref ? ", " + B.entry(i).ref : ""}`))}</b><span class="amt">{money(sum(side, s.idx))}</span><em>{s.because.join(", ")}{s.diff ? `, ${money(s.diff, true)} would be left` : ""}</em></button>))}</div>}
      <Long rows={rows} height={H} cur={c - sg.length} grab={el => { els[side] = el; }} onScroll={t => { tops[side] = t; redraw(); }} row={(i, k) => <LineRow side={side} i={i} on={on && c - sg.length === k} at={k + sg.length} />} />
      {!rows.length && <p class="none">{S.q ? "Nothing with that in it." : `Nothing open on this side.`}</p>}
    </section>
  );
}

function LineRow({ side, i, on, at }: { side: Side; i: number; on: boolean; at: number }) {
  const B = S.book, g = side === "bank" ? B.atBank[i] : B.atBooks[i], picked = S.pick[side].includes(i);
  const cls = "lr" + (on ? " on" : "") + (picked ? " picked" : "") + (g ? " tied" : "");
  const click = () => { S.side = side; S.cur = { ...S.cur, [side]: at }; follow(); if (!g) togglePick(side, i); else set({}); };
  const state = g ? (g.t === "group" ? brief(g) : reasonTitle[g.reason].toLowerCase()) : "";
  if (side === "bank") { const b = B.bank(i); return <div class={cls} onClick={click}><span class="box" /><span class="id">{b.id}</span><span class="date">{shortDate(b.day)}</span><span class="txt">{b.text}</span><span class="st">{state}</span><span class="sum">{money(b.cents)}</span></div>; }
  const e = B.entry(i); return <div class={cls} onClick={click}><span class="sum">{money(e.cents)}</span><span class="txt">{e.who === "Shop" ? e.kind : e.who} <em>{e.ref || (e.who === "Shop" ? "" : e.kind)}</em></span><span class="st">{state || (e.note ? `“${e.note}”` : "")}</span><span class="by">{e.by}</span><span class="date">{shortDate(e.day)}</span><span class="id">{e.id}</span><span class="box" /></div>;
}

/** The threads between the two lists, wherever both ends can be seen. */
function Between({ rows }: { rows: { bank: number[]; books: number[] }; head: number }) {
  const [, tick] = useState(0); redraw = () => tick(x => x + 1);
  const W = 120, el = els.bank, h = Math.max(el?.clientHeight ?? 600, els.books?.clientHeight ?? 600);
  const off = (s: Side) => { const a = els[s]; if (!a) return 0; return a.getBoundingClientRect().top - (a.closest(".two") as HTMLElement).getBoundingClientRect().top; };
  const ob = off("bank"), oe = off("books"), full = (el?.closest(".two") as HTMLElement | null)?.clientHeight ?? h;
  const pos = { bank: new Map(rows.bank.map((i, k) => [i, k])), books: new Map(rows.books.map((i, k) => [i, k])) };
  const y = (s: Side, i: number) => { const k = pos[s].get(i); return k == null ? null : k * H + H / 2 - tops[s] + (s === "bank" ? ob : oe); };
  const inside = (s: Side, v: number | null) => v != null && v > (s === "bank" ? ob : oe) && v < full;
  const B = S.book, seen = new Set<Group>(), paths: preact.JSX.Element[] = [];
  if (S.all || S.q) for (const i of rows.bank) { const g = B.atBank[i]; if (g?.t !== "group" || seen.has(g)) continue; seen.add(g);
    for (const b of g.bank) for (const e of g.books) { const u = y("bank", b), v = y("books", e); if (!inside("bank", u) && !inside("books", v)) continue; if (u == null || v == null) continue; const hot = S.side === "bank" ? g.bank.includes(rows.bank[S.cur.bank]) : g.books.includes(rows.books[S.cur.books]); paths.push(<path class={"t" + (hot ? " hot" : "")} d={`M0 ${u} C ${W * 0.45} ${u}, ${W * 0.55} ${v}, ${W} ${v}`} />); } }
  const clamp = (s: Side, v: number | null) => Math.max((s === "bank" ? ob : oe) + 4, Math.min(full - 4, v ?? 0));
  const ps = S.pick; const mid = full / 2;
  const pb = ps.bank.map(i => clamp("bank", y("bank", i))), pe = ps.books.map(i => clamp("books", y("books", i)));
  const my = [...pb, ...pe].length ? [...pb, ...pe].reduce((a, b) => a + b, 0) / (pb.length + pe.length) : mid;
  return <div class="gutter" style={{ width: W }}><svg width={W} height={full}>{paths}<g class={"thread basted" + (pb.length && pe.length && gap() === 0 ? " even" : "")}>{pb.map(v => <path d={`M3 ${v} C ${W * 0.3} ${v}, ${W * 0.35} ${my}, ${W / 2} ${my}`} />)}{pe.map(v => <path d={`M${W / 2} ${my} C ${W * 0.65} ${my}, ${W * 0.7} ${v}, ${W - 3} ${v}`} />)}</g>{pb.map(v => <circle class="hole" cx="5" cy={v} r="3.4" />)}{pe.map(v => <circle class="hole" cx={W - 5} cy={v} r="3.4" />)}</svg></div>;
}

function Tray() {
  const { bank, books } = S.pick, d = gap(), any = bank.length + books.length > 0, both = bank.length > 0 && books.length > 0, B = S.book;
  const side: Side = S.side, i = rowsOf(side)[S.cur[side] - sugs(side).length], here = i == null ? null : side === "bank" ? B.atBank[i] : B.atBooks[i];
  const chips = (s: Side, xs: number[]) => xs.map(x => <button class="chip" title="Take it out" onClick={() => togglePick(s, x)}>{s === "bank" ? B.bank(x).id : B.entry(x).id} <span>{money(s === "bank" ? B.bank(x).cents : B.entry(x).cents)}</span></button>);
  return (
    <div class={"tray" + (both && d === 0 ? " even" : "")}>
      {S.ask ? <div class="whyask"><p>{S.ask === "match" ? <>They differ by <b>{money(d, true)}</b>. Which is it?</> : "Why does it stand alone?"}</p>{(S.ask === "match" ? keeps().map(k => k[0]) : REASONS[S.pick.bank.length && S.side === "bank" ? "bank" : S.pick.books.length ? "books" : "bank"].map(r => r[1])).map((t, n) => <button onClick={() => answerAsk(n)}><kbd>{"ABCD"[n]}</kbd>{t}</button>)}<Key k="Escape" on={press("Escape")}>back</Key></div> : <>
        <div class="tb">{any ? <><small>{bank.length ? `${bank.length} at the bank` : "nothing picked at the bank"}</small><strong>{money(sum("bank", bank))}</strong><div class="chips">{chips("bank", bank)}</div></> : here ? <p class="here">{here.why}</p> : <p class="here dim">Pick lines on either page. The difference stays here while you do.</p>}</div>
        <div class="td"><small>difference</small><strong>{any ? money(d, d !== 0) : "0.00"}</strong>{both && d !== 0 && slip(sum("bank", bank), sum("books", books)) !== "unknown" && <em>{{ swapped: "two digits swapped", decimal: "the decimal point", digit: "one digit off", missing: "a digit too few" }[slip(sum("bank", bank), sum("books", books)) as "swapped"]}</em>}</div>
        <div class="te">{any && <><small>{books.length ? `${books.length} in the books` : "nothing picked in the books"}</small><strong>{money(sum("books", books))}</strong><div class="chips">{chips("books", books)}</div></>}</div>
      </>}
    </div>
  );
}
