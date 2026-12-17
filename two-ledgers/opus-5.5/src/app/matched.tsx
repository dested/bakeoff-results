import { S, act, set } from "./store.ts";
import { Amt, KeyBar, brief, feeLine, tell } from "./ui.tsx";
import type { Group, Single } from "./state.ts";
import { money, shortDate } from "../engine/parse.ts";
import { reasonTitle } from "../engine/explain.ts";
import { sound } from "./sound.ts";
import { useLayoutEffect, useRef, useState } from "preact/hooks";

interface Pile { id: string; title: string; says: string; rows: (Group | Single)[] }
export function piles(): Pile[] {
  const G = [...S.book.groups.values()].sort((a, b) => a.bank[0] - b.bank[0]), by = (f: (g: Group) => boolean) => G.filter(g => g.how === "opened" && f(g));
  const single = [...S.book.singles.values()].sort((a, b) => a.reason.localeCompare(b.reason) || a.side.localeCompare(b.side) || a.idx - b.idx);
  const out: Pile[] = [
    { id: "ref", title: "Same number, same amount", says: "The bank line carries the invoice number, the name fits, and the amount is the same to the cent.", rows: by(g => g.rule === "reference") },
    { id: "name", title: "Same name, same amount", says: "No number at the bank, but that customer has one open entry with this amount, a few days before.", rows: by(g => g.rule === "name") },
    { id: "several", title: "One payment for several", says: "The entries add up to the payment to the cent, and they are all from the one who paid.", rows: by(g => g.rule === "several") },
    { id: "parts", title: "One invoice in pieces", says: "The payments add up to the invoice to the cent, and the bank line or the books name it.", rows: by(g => g.rule === "parts") },
    { id: "deposit", title: "Checks from the drawer", says: "As many checks as the bank counted, adding up to the deposit to the cent. None of them came any other way.", rows: by(g => g.rule === "deposit") },
    { id: "card", title: "Card weeks", says: `The week's card entries, Monday to Saturday, less the card company's fee: ${feeLine()}.`, rows: by(g => g.rule === "card") },
    { id: "check", title: "Checks we wrote", says: "The check number at the bank is the one in the books, and so is the amount.", rows: by(g => g.rule === "check") },
    { id: "out", title: "Bills we paid", says: "The name and the amount are the same. The money went out a few days after it was written down.", rows: by(g => g.rule === "transfer") },
    { id: "regular", title: "Rent, wages, electricity", says: "The same amount, in the same month.", rows: by(g => g.rule === "regular" || g.rule === "wages") },
    { id: "people", title: "Expenses and refunds", says: "Money paid back to people here, and to customers.", rows: by(g => g.rule === "expenses" || g.rule === "refund") },
    { id: "fee", title: "Money from abroad", says: "The bank line carries the invoice number. The bank kept a fee before passing the money on.", rows: by(g => g.rule === "fee") },
    { id: "rest", title: "Anything else", says: "Matched when it opened.", rows: by(g => ["typo", "loose"].includes(g.rule)) },
    { id: "alone", title: "No partner, and why", says: "The bank's charges and interest, which still have to be written down; checks from last year; and what was on its way when the year ended.", rows: single.filter(s => s.how === "opened") },
    { id: "you", title: "Decided by you", says: "What you matched or explained yourself.", rows: [...G.filter(g => g.how === "orla"), ...single.filter(s => s.how === "orla")].sort((a, b) => b.at - a.at) },
  ];
  return out.filter(p => p.rows.length);
}
const size = (r: Group | Single) => (r.t === "single" || isWeek(r) ? 1 : Math.max(r.bank.length, r.books.length));
/** A card week is one row until she stops at it. */
const isWeek = (r: Group) => S.book.bank(r.bank[0]).type === "card" && r.bank.length === 1;
export function nextPile(d: number) { const { ps, p } = where(), n = ps[ps.indexOf(p!) + d]; if (n) { sound.page(); set({ group: n.id, page: 0, row: 0 }); } }
let room = 26;
export function paged(p: Pile): (Group | Single)[][] {
  const out: (Group | Single)[][] = [[]]; let n = 0;
  for (const r of p.rows) { const k = size(r); if (n + k > room && out[out.length - 1].length) { out.push([]); n = 0; } out[out.length - 1].push(r); n += k; }
  return out;
}
export function where() { const ps = piles(), p = ps.find(x => x.id === S.group) ?? ps[0]; const pgs = p ? paged(p) : [[]], n = Math.min(S.page, pgs.length - 1); return { ps, p, pgs, n, rows: pgs[n] }; }

export function flip(d: number) {
  const { ps, p, pgs, n } = where(); if (!p) return; const i = ps.indexOf(p);
  if (n + d >= 0 && n + d < pgs.length) set({ group: p.id, page: n + d, row: 0 });
  else if (d > 0 && ps[i + 1]) set({ group: ps[i + 1].id, page: 0, row: 0 });
  else if (d < 0 && ps[i - 1]) set({ group: ps[i - 1].id, page: paged(ps[i - 1]).length - 1, row: 0 });
  else return; sound.page();
}
export function pageRight() {
  const { rows } = where(), keys = rows.map(r => r.key); if (!keys.length) return;
  const all = keys.every(k => S.book.checked.has(k)); if (!all) act([{ a: "checked", keys: keys.filter(k => !S.book.checked.has(k)), on: true, at: Date.now() }]); flip(1);
}
export function rowMove(d: number) { const { rows } = where(); set({ row: Math.max(0, Math.min(rows.length - 1, S.row + d)) }); }
export function rowApart() {
  const { rows } = where(), r = rows[S.row]; if (!r) return;
  const B = S.book, lines = r.t === "group" ? [...B.bankIds(r.bank), ...B.bookIds(r.books)] : [r.side === "bank" ? B.bank(r.idx).id : B.entry(r.idx).id];
  if (r.how === "orla") {                        // her own decision: take it back whole, and the question is as it was
    const key = B.acts.flatMap(a => ((a.a === "match" || a.a === "alone") && a.at === r.at && a.item ? [a.item] : []))[0];
    act([{ a: "reopen", what: r.at, at: Date.now() }], `Open again${key && B.titles.get(key) ? `: ${B.titles.get(key)!.title}` : ""}.`); if (key) S.item = key; set({ row: 0 }); return;
  }
  act([{ a: "apart", lines, at: Date.now() }], r.t === "group" ? "Taken apart. The lines are open again, and on the list to think about." : "Open again, and on the list to think about.");
  set({ row: Math.min(S.row, Math.max(0, rows.length - 2)) });
}

export function Matched() {
  const { ps, p, pgs, n, rows } = where(), B = S.book; const box = useRef<HTMLDivElement>(null); const [, tick] = useState(0);
  useLayoutEffect(() => { const f = () => { const h = box.current?.clientHeight ?? 800, k = Math.max(6, Math.floor((h - 28) / 30)); if (k !== room) { room = k; tick(x => x + 1); } }; f(); const o = new ResizeObserver(f); if (box.current) o.observe(box.current); return () => o.disconnect(); }, []);
  const all = ps.reduce((s, x) => s + x.rows.length, 0), seen = ps.reduce((s, x) => s + x.rows.filter(r => B.checked.has(r.key)).length, 0);
  const good = rows.length > 0 && rows.every(r => B.checked.has(r.key));
  return (
    <div class="matched">
      <aside class="rail piles">
        <h2>{B.groups.size} matched, {B.singles.size} alone and explained<small>{seen ? `you have checked ${seen} of ${all}` : "grouped by what makes them certain"}</small></h2>
        {ps.map(x => { const k = x.rows.filter(r => B.checked.has(r.key)).length; return (
          <button class={"pile" + (x === p ? " on" : "")} onClick={() => { sound.page(); set({ group: x.id, page: 0, row: 0 }); }}><b>{x.title}</b><span>{x.rows.length}</span><i style={{ width: `${(100 * k) / x.rows.length}%` }} /></button>); })}
      </aside>
      <main class="ledger">
        <header><div><h1>{p?.title}</h1><p>{p?.says}</p></div><div class="pageno">{good && <span class="stamp">checked</span>}<span>page {n + 1} of {pgs.length}</span></div></header>
        <div class="table" ref={box}>
          <div class="tr th"><span>bank</span><span>date</span><span>what the bank printed</span><span class="r">at the bank</span><span class="c" /><span class="r">in the books</span><span>who, and what for</span><span>by</span><span>date</span><span>entry</span><span>why</span></div>
          {rows.map((r, i) => <Row r={r} on={i === S.row} i={i} key={r.key} />)}
        </div>
        <Reason r={rows[Math.min(S.row, rows.length - 1)]} />
      </main>
      <KeyBar keys={[[" ", "this page is right"], ["ArrowRight", "next page"], ["ArrowLeft", "page before"], ["Tab", "next group"], ["ArrowUp ArrowDown", "row"], ["u", "take apart"], ["z", "undo"]]} />
    </div>
  );
}

/** The whole reason for the row she is on. It has its own place, so that no row is ever pushed off the page she is about to pass. */
function Reason({ r }: { r?: Group | Single }) {
  const B = S.book; if (!r) return <footer class="reason" />;
  const entries = r.t === "group" && isWeek(r) ? r.books.map(B.entry) : [];
  return <footer class="reason"><p>{r.why}</p>{entries.length > 0 && <p class="week">{entries.map(e => <span>{shortDate(e.day)} <b>{money(e.cents)}</b> <i>{e.id}</i></span>)}</p>}</footer>;
}

function Row({ r, on, i }: { r: Group | Single; on: boolean; i: number }) {
  const B = S.book, fold = r.t === "group" && isWeek(r), k = r.t === "group" && !fold ? Math.max(r.bank.length, r.books.length) : 1, pick = () => set({ row: i });
  if (r.t === "single") {
    const b = r.side === "bank" ? B.bank(r.idx) : null, e = r.side === "books" ? B.entry(r.idx) : null;
    return <div class={"tr" + (on ? " on" : "") + (B.checked.has(r.key) ? " ok" : "")} onClick={pick}>
      <span class="id">{b?.id}</span><span class="date">{b && shortDate(b.day)}</span><span class="txt">{b?.text}</span><span class="r">{b && <Amt c={b.cents} />}</span><span class="c lone" /><span class="r">{e && <Amt c={e.cents} />}</span><span class="txt">{e && <>{e.who === "Shop" ? e.kind : e.who} <em>{e.ref || (e.who === "Shop" ? "" : e.kind)}</em></>}</span><span class="by">{e?.by}</span><span class="date">{e && shortDate(e.day)}</span><span class="id">{e?.id}</span><span class="why" title={r.why}>{reasonTitle[r.reason]}</span></div>;
  }
  const t = tell(r.bank, r.books);
  if (fold) { const b = B.bank(r.bank[0]), es = r.books.map(B.entry); return <div class={"tr" + (on ? " on" : "") + (B.checked.has(r.key) ? " ok" : "")} onClick={pick}>
    <span class="id">{b.id}</span><span class="date">{shortDate(b.day)}</span><span class="txt">{b.text}</span><span class="r"><Amt c={b.cents} /></span><span class="c"><svg width="46" height="30"><path d="M3 15 H43" /></svg></span><span class="r"><Amt c={es.reduce((s, e) => s + e.cents, 0)} /></span><span class="txt">card entries <em>{es.length} of them</em></span><span class="by" /><span class="date">{shortDate(es[0].day)}</span><span class="id">{es[0].id}</span><span class="why" title={r.why}>{brief(r)}</span></div>; }
  return <div class={"tr many" + (on ? " on" : "") + (B.checked.has(r.key) ? " ok" : "")} style={{ height: k * 30 }} onClick={pick}>
    <span class="id">{r.bank.map(x => <div>{B.bank(x).id}</div>)}</span><span class="date">{r.bank.map(x => <div>{shortDate(B.bank(x).day)}</div>)}</span><span class="txt">{r.bank.map(x => <div>{B.bank(x).text}</div>)}</span><span class="r">{r.bank.map(x => <div><Amt c={B.bank(x).cents} /></div>)}</span>
    <span class="c"><svg width="46" height={k * 30}>{r.books.map((_, j) => <path d={`M3 ${(r.bank.length === 1 ? (k === r.books.length ? 0 : 0) + 0.5 : Math.min(j, r.bank.length - 1) + 0.5) * 30} C 23 ${0.5 * 30}, 23 ${(j + 0.5) * 30}, 43 ${(j + 0.5) * 30}`} />)}{r.bank.length > 1 && r.bank.slice(1).map((_, j) => <path d={`M3 ${(j + 1.5) * 30} C 23 ${(j + 1.5) * 30}, 23 15, 43 15`} />)}</svg></span>
    <span class="r">{r.books.map(x => <div><Amt c={B.entry(x).cents} /></div>)}</span><span class="txt">{r.books.map(x => { const e = B.entry(x); return <div>{e.who === "Shop" ? e.kind : e.who} <em>{e.ref || (e.who === "Shop" ? "" : e.kind)}</em></div>; })}</span><span class="by">{r.books.map(x => <div>{B.entry(x).by}</div>)}</span><span class="date">{r.books.map(x => <div>{shortDate(B.entry(x).day)}</div>)}</span><span class="id">{r.books.map(x => <div>{B.entry(x).id}</div>)}</span>
    <span class="why" title={r.why}>{<>{t && <a class="flag" onClick={e => { e.stopPropagation(); set({ tab: "owner", finding: t.id }); }}>see “Tell the owner”</a>}{brief(r)}</>}</span>
  </div>;
}
export { money };
