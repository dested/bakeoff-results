import { S, act, set } from "./store.ts";
import { KeyBar, Long, feeLine } from "./ui.tsx";
import { money, monthName, shortDate, toCents } from "../engine/parse.ts";
import { cap, num, reasonTitle } from "../engine/explain.ts";
import type { Book, Group } from "./state.ts";
import { sound } from "./sound.ts";
import { useState } from "preact/hooks";

export interface Figure { id: string; side: "bank" | "books"; label: string; sub?: string; cents: number; bank: number[]; books: number[]; groups: Group[]; kind: "start" | "plain" | "total" | "open"; note: string; unit?: "diff"; parts?: Part[]; start?: [string, number] }
interface Part { bank: number[]; books: number[]; cents: number; why: string }

export function figures(): Figure[] {
  const B = S.book, t = B.totals(), r = t.rows, y = B.w.y, out: Figure[] = [];
  const f = (p: Partial<Figure> & Pick<Figure, "id" | "side" | "label" | "cents" | "note">) => out.push({ bank: [], books: [], groups: [], kind: "plain", ...p });
  const n = (k: number, one: string, many = one + "s") => `${k.toLocaleString("en-US")} ${k === 1 ? one : many}`;
  f({ id: "b0", side: "bank", label: "At the bank on January 1", cents: t.opening, kind: "start", bank: [0], note: "What the first bank line works back to: its balance, less its own amount." });
  f({ id: "b1", side: "bank", label: "Everything that went through in the year", sub: n(y.bank.length, "line"), cents: t.closing - t.opening, bank: y.bank.map(b => b.idx), note: "Every line the bank printed." });
  f({ id: "b2", side: "bank", label: "At the bank on December 31", cents: t.closing, kind: "total", bank: [y.bank.length - 1], note: "The balance the bank prints on its last line." });
  if (r.transit.length) f({ id: "b3", side: "bank", label: "Written down, not at the bank yet", sub: n(r.transit.length, "entry", "entries") + (r.transit.some(i => B.entry(i).group === "card") ? ", card takings before the fee" : ""), cents: t.sumE(r.transit), books: r.transit, note: "In the books before December 31, at the bank in January. Look for them on the next statement." });
  f({ id: "b4", side: "bank", label: "What the bank will have", cents: t.bankRight, kind: "total", note: "The bank's balance with what was still on its way.", books: r.transit });

  f({ id: "e0", side: "books", label: "In the books on January 1", sub: B.ledger.open != null ? (B.ledger.open === t.worked ? "your ledger, and it agrees" : `your ledger; worked back from the bank it would be ${money(t.worked)}`) : r.last.length ? (r.last.every(i => B.bank(i).type === "check") ? `the bank's ${money(t.opening)} less ${num(r.last.length)} of last year's checks` : `the bank's ${money(t.opening)} and ${num(r.last.length)} lines that belong to last year`) : "the same as the bank", cents: t.booksOpen, kind: "start", bank: r.last, note: "The books started with the bank's balance, with what was written down last year and reached the bank this year: checks not cashed yet, and money on its way." });
  f({ id: "e1", side: "books", label: "Everything written down in the year", sub: n(y.books.length, "entry", "entries"), cents: t.booksClose - t.booksOpen, books: y.books.map(e => e.idx), note: "Every entry in the books." });
  f({ id: "e2", side: "books", label: "In the books on December 31", sub: B.ledger.close == null ? undefined : B.ledger.close === t.booksClose ? "your ledger agrees" : `your ledger says ${money(B.ledger.close)}, ${money(Math.abs(B.ledger.close - t.booksClose))} apart`, cents: t.booksClose, kind: "total", note: "What the books come to as they stand, before anything is corrected.", books: [y.books.length - 1] });
  const sum = (xs: number[]) => t.sumB(xs);
  if (r.twice.length) f({ id: "twice", side: "books", label: "Entered twice", sub: n(r.twice.length, "entry", "entries"), cents: -t.sumE(r.twice), books: r.twice, note: "Strike these. The other entry of each pair keeps the payment." });
  if (r.never.length) f({ id: "never", side: "books", label: "Written down, and the money never moved", sub: n(r.never.length, "entry", "entries"), cents: -t.sumE(r.never), books: r.never, note: "Out of the books until the money comes or leaves." });
  if (r.missing.length) f({ id: "missing", side: "books", label: "Never written down", sub: n(r.missing.length, "line"), cents: sum(r.missing), bank: r.missing, note: "Add an entry for each." });
  if (r.typed.length) f({ id: "typed", side: "books", label: "Typed wrong", sub: n(r.typed.length, "entry", "entries"), cents: t.typos, parts: r.typed.map(g => ({ bank: g.bank, books: g.books, cents: B.slipOf(g), why: g.why })), note: "The entry says one amount and the bank another. These are the differences." });
  if (r.owed.length) f({ id: "owed", side: "books", label: "Paid short or too much", sub: n(r.owed.length, "match", "matches"), cents: t.d(r.owed), groups: r.owed, unit: "diff", note: "The books are right and the payment was not. Somebody owes the difference." });
  if (r.cardFee.length) f({ id: "cardfee", side: "books", label: "Kept by the card company", sub: `${n(r.cardFee.length, "week")}, ${feeLine()}`, cents: t.fees, parts: r.cardFee.map(g => ({ bank: g.bank, books: g.books, cents: B.feeOf(g), why: g.why })), note: "The shop's takings are written down in full. The card company pays them out less its fee." });
  if (r.bankFee.length) f({ id: "bankfee", side: "books", label: "Kept by the bank on money from abroad", sub: n(r.bankFee.length, "payment"), cents: t.d(r.bankFee), groups: r.bankFee, unit: "diff", note: "The invoice is written down in full. The bank keeps 15 or 25 before passing it on." });
  if (r.charge.length) f({ id: "charge", side: "books", label: "The bank's own charges", sub: n(r.charge.length, "month"), cents: sum(r.charge), bank: r.charge, note: "Never written down. One entry a month." });
  if (r.interest.length) f({ id: "interest", side: "books", label: "Interest", sub: n(r.interest.length, "payment"), cents: sum(r.interest), bank: r.interest, note: "Never written down." });
  if (r.subscription.length) f({ id: "sub", side: "books", label: "Regular payments nobody wrote down", sub: n(r.subscription.length, "payment"), cents: sum(r.subscription), bank: r.subscription, note: "The bank pays them by itself. Somebody has to say what they are for." });
  if (r.paidTwice.length) f({ id: "paidtwice", side: "books", label: "Paid twice", sub: n(r.paidTwice.length, "payment"), cents: sum(r.paidTwice), bank: r.paidTwice, note: "The money is gone from the bank until somebody sends it back." });
  if (B.openBank.length || B.openBooks.length) f({ id: "open", side: "books", label: "Still open", sub: `${n(B.items.length, "thing")} to think about`, cents: t.open, bank: B.openBank, books: B.openBooks, kind: "open", note: "Nobody has decided these yet. The difference they make is known to the cent." });
  f({ id: "e9", side: "books", label: B.items.length ? "The books once it is all put right" : "The books, put right", cents: t.booksRight + t.open, kind: "total", note: "What the books come to with every line above carried out." });
  return out;
}
export function walk(d: number) { const fs = figures(), i = S.figure ? fs.findIndex(f => f.id === S.figure) : -1; if (i + d < 0) { set({ figure: "" }); return; } sound.tick(0, 0.04); set({ figure: fs[Math.max(0, Math.min(fs.length - 1, i + d))].id }); }

export function Adds() {
  const B = S.book, fs = figures(), cur = fs.find(f => f.id === S.figure) ?? special(S.figure), t = B.totals();
  const one = (f: Figure) => (
    <button class={`fig ${f.kind}` + (f === cur ? " on" : "") + ((f.id === "e0" && B.ledger.open != null && B.ledger.open !== t.worked) || (f.id === "e2" && B.ledger.close != null && B.ledger.close !== t.booksClose) ? " off" : "")} key={f.id} onClick={() => { sound.tick(0, 0.04); set({ figure: f === cur ? "" : f.id }); }}><span><b>{f.label}</b>{f.sub && <em>{f.sub}</em>}</span><strong>{money(f.cents, f.kind === "plain" || f.kind === "open")}</strong></button>);
  // both last totals stand on the same line; what is left empty above one of them is struck through, as in any ledger
  const page = (side: "bank" | "books") => { const xs = fs.filter(f => f.side === side); return <div class="figs">{xs.slice(0, -1).map(one)}<div class="void"><svg preserveAspectRatio="none" viewBox="0 0 100 100"><path d="M2 4 H98 L2 96 H98" vector-effect="non-scaling-stroke" /></svg></div>{one(xs[xs.length - 1])}</div>; };
  return (
    <div class="adds">
      <div class="spread two-up">
        <div class="sheet left"><h3><span>The bank says</span></h3>{page("bank")}</div>
        <div class="gutter"><h3 /><button class={"equals" + (t.left === 0 ? "" : " bad") + (S.figure === "left" ? " on" : "")} onClick={() => { sound.tick(0, 0.04); set({ figure: S.figure === "left" ? "" : "left" }); }}><svg width="110" height="50" viewBox="0 0 110 50"><path d="M4 14 C 40 24, 70 24, 106 14" /><path d="M4 36 C 40 46, 70 46, 106 36" /></svg><strong>{money(t.left)}</strong><small>not accounted for</small></button></div>
        <div class="sheet right"><h3><span>The books say</span></h3>{page("books")}</div>
      </div>
      {cur ? <Behind f={cur} /> : <aside class="sheet behind"><Months /></aside>}
      <KeyBar keys={[["ArrowUp ArrowDown", "open a number"], ["Escape", "month by month"], ["z", "undo"]]} />
    </div>
  );
}

/** Numbers that are not lines of the statement: one month's balance, or the nothing at the end. */
function special(id: string): Figure | undefined {
  const B = S.book, t = B.totals();
  if (id === "left") return { id, side: "bank", label: "Not accounted for", cents: t.left, bank: [], books: [], groups: [], kind: "total", note: t.left === 0 ? (B.ledger.open == null ? "What the bank will have, less the books put right, from every line in both files. The books' balance on January 1 is worked back from the bank. Type in what your ledger says there, and this becomes a real test of it." : "What the bank will have, less the books put right, from every line in both files and the opening balance of your own ledger.") : `The ledger you typed opened with ${money(B.ledger.open ?? 0)}, and worked back from the bank it should have been ${money(t.worked)}. Something happened before January 1 that these two files do not show.` };
  const m = id.match(/^m(\d+)(bank|books|way|rest)$/); if (!m) return undefined;
  const y = B.w.y, n = +m[1], end = Math.round(Date.UTC(y.year, n, 1) / 864e5) - 1, from = Math.round(Date.UTC(y.year, n - 1, 1) / 864e5), name = monthName(end), base = { id, side: "bank" as const, groups: [] as Group[], bank: [] as number[], books: [] as number[], kind: "total" as const };
  const row = monthRows(B)[n - 1];
  if (m[2] === "bank") return { ...base, label: `At the bank at the end of ${name}`, cents: row.bank, bank: y.bank.filter(b => b.day >= from && b.day <= end).map(b => b.idx), start: ["At the start of the month", n > 1 ? monthRows(B)[n - 2].bank : t.opening], note: "What it was when the month began, and every line in it." };
  if (m[2] === "books") return { ...base, label: `In the books at the end of ${name}`, cents: row.books, books: y.books.filter(e => e.day >= from && e.day <= end).map(e => e.idx), start: ["At the start of the month", n > 1 ? monthRows(B)[n - 2].books : t.booksOpen], note: "What it was when the month began, and every entry in it." };
  const out: Figure = { ...base, label: m[2] === "way" ? `On its way at the end of ${name}` : `Fees, charges and mistakes up to ${name}`, cents: m[2] === "way" ? row.way : row.rest, parts: m[2] === "way" ? row.ways : row.rests,
    note: m[2] === "way" ? "One side had it by then and the other did not. This much more was in the books than at the bank." : "In the books and not at the bank for good: fees, charges, slips and what is still open, since January 1." };
  return out;
}

function Behind({ f }: { f: Figure }) {
  const B = S.book;
  const rows: { id: string; day: string; what: string; sub: string; cents: number; go: () => void }[] = [];
  const at = (bank: number[], books: number[]) => () => set({ tab: "hand", all: true, q: "", side: bank.length ? "bank" : "books", cur: { bank: bank[0] ?? 0, books: books[0] ?? 0 }, pick: { bank: [], books: [] } });
  for (const g of f.groups) { const e = B.entry(g.books[0]), b = B.bank(g.bank[0]); rows.push({ id: `${b.id} ${e.who === "Shop" ? "" : e.id}`, day: shortDate(b.day), what: e.who === "Shop" ? `Card week of ${shortDate(b.week ?? b.day)}, ${money(g.books.reduce((s, i) => s + B.entry(i).cents, 0))} taken` : `${e.who}, ${e.ref}`, sub: g.why, cents: g.diff, go: at(g.bank, g.books) }); }
  if (f.start) rows.push({ id: "", day: "", what: f.start[0], sub: "the balance carried over", cents: f.start[1], go: () => {} });
  for (const p of f.parts ?? []) { const b = p.bank.length ? B.bank(p.bank[0]) : null, e = p.books.length ? B.entry(p.books[0]) : null; rows.push({ id: [b?.id, e && e.who !== "Shop" ? e.id : ""].filter(Boolean).join(" "), day: shortDate((b ?? e)!.day), what: e ? (e.who === "Shop" ? (b?.type === "card" ? `Card week of ${shortDate(b.week ?? b.day)}, ${money(p.books.reduce((s, i) => s + B.entry(i).cents, 0))} taken` : "Card sales") : `${e.who}${e.ref ? ", " + e.ref : ""}`) : b!.text, sub: p.why, cents: p.cents, go: at(p.bank, p.books) }); }
  const minus = f.id === "twice" || f.id === "never" || f.id === "open" ? -1 : 1;
  for (const i of f.bank) { const b = B.bank(i), s = B.atBank[i]; rows.push({ id: b.id, day: shortDate(b.day), what: b.text, sub: f.id === "b2" || f.id === "b0" ? `balance after it ${money(b.balance ?? 0)}` : s ? s.why : "still open", cents: b.cents, go: at([i], []) }); }
  for (const i of f.books) { const e = B.entry(i), s = B.atBooks[i]; rows.push({ id: e.id, day: shortDate(e.day), what: `${e.who === "Shop" ? cap(e.kind) : e.who}${e.ref ? ", " + e.ref : ""}`, sub: s ? (s.t === "single" ? `${reasonTitle[s.reason]}. ${s.why}` : s.why) : "still open", cents: minus * e.cents, go: at([], [i]) }); }
  const total = rows.reduce((s, r) => s + r.cents, 0), shows = !["b0", "b2", "e2", "e9", "b4", "e0", "left"].includes(f.id);
  const t = B.totals();
  const sums: Record<string, [string, number, string?][]> = {
    left: [["What the bank will have", t.bankRight, "b4"], ["The books put right", -(t.booksRight + t.open), "e9"]],
    b2: [["At the bank on January 1", t.opening, "b0"], ["Everything that went through", t.closing - t.opening, "b1"]], b4: [["At the bank on December 31", t.closing, "b2"], ["Still on its way", t.bankRight - t.closing, "b3"]],
    e0: [["At the bank on January 1", t.opening], ...f.bank.map(i => [B.bank(i).checkNo ? `Check ${B.bank(i).checkNo}, cashed ${shortDate(B.bank(i).day)}` : `${B.bank(i).text}, ${shortDate(B.bank(i).day)}`, B.bank(i).cents] as [string, number])], e2: [["In the books on January 1", t.booksOpen, "e0"], ["Everything written down", t.booksClose - t.booksOpen, "e1"]],
    e9: [["In the books on December 31", t.booksClose, "e2"], ...figures().filter(x => x.side === "books" && (x.kind === "plain" || x.kind === "open") && x.id !== "e1").map(x => [x.label, x.cents, x.id] as [string, number, string])],
  };
  return (
    <aside class="sheet behind">
      <h3><span>{f.label}</span><strong>{money(f.cents, f.kind === "plain" || f.kind === "open")}</strong></h3>
      <p>{f.note}</p>
      {f.id === "e0" && <Ledger which="open" label="What your ledger says on January 1" worked={t.worked} />}{f.id === "e2" && <Ledger which="close" label="What your ledger says on December 31" worked={t.booksClose} />}
      {sums[f.id] ? <div class="sums">{sums[f.id].map(([l, c, to]) => to ? <button onClick={() => set({ figure: to })}><span>{l}</span><span class="amt">{money(c)}</span></button> : <div><span>{l}</span><span class="amt">{money(c)}</span></div>)}<div class="tot"><span>{f.label}</span><span class="amt">{money(sums[f.id].reduce((s, x) => s + x[1], 0))}</span></div></div>
        : <><Long key={f.id} rows={rows} height={50} cur={-1} row={r => <button class="bl" onClick={r.go}><span class="id">{r.id}</span><span class="date">{r.day}</span><span class="amt">{money(r.cents)}</span><b>{r.what}</b><em title={r.sub}>{r.sub}</em></button>} />
          {shows && <div class="sums"><div class="tot"><span>{rows.length.toLocaleString("en-US")} {rows.length === 1 ? "line" : "lines"}, added up</span><span class="amt">{money(total)}</span></div></div>}</>}
    </aside>
  );
}

/** The balance in her own ledger. Without it the opening balance is only worked back from the bank. */
function Ledger({ which, label, worked }: { which: "open" | "close"; label: string; worked: number }) {
  const [odd, setOdd] = useState(false), was = S.book.ledger[which], keep = (v: string) => { const ok = /^\s*-?\$?[\d,]*\.?\d{0,2}\s*$/.test(v); setOdd(!ok); if (!ok) return; const cents = /\d/.test(v) ? toCents(v) : null; if (cents !== was) act([{ a: "ledger", which, cents, at: Date.now() }]); };
  return <label class="ledgerbox"><span>{label}</span><input key={String(was)} defaultValue={was == null ? "" : money(was)} placeholder={money(worked)} inputMode="decimal" onBlur={e => keep(e.currentTarget.value)} onKeyDown={e => { if (e.key === "Enter") { e.stopPropagation(); e.currentTarget.blur(); } }} /><em>{odd ? "that is not an amount" : was == null ? "optional" : was === worked ? "agrees" : `${money(Math.abs(was - worked))} apart`}</em></label>;
}

/** The two balances at the end of every month, and what lies between them. */
interface MonthRow { m: string; bank: number; books: number; way: number; rest: number; ways: Part[]; rests: Part[] }
let kept: { b: unknown; n: number; last: unknown; rows: MonthRow[] } | null = null;
function monthRows(B: Book): MonthRow[] {
  if (kept && kept.b === B && kept.n === B.acts.length && kept.last === B.acts[B.acts.length - 1]) return kept.rows;
  const rows = (() => {
    const y = B.w.y, t = B.totals(), out: MonthRow[] = [];
    for (let m = 1; m <= 12; m++) {
      const end = Math.round(Date.UTC(y.year, m, 1) / 864e5) - 1; let way = 0, rest = 0; const ways: Part[] = [], rests: Part[] = [];
      const put = (w: boolean, bank: number[], books: number[], gap: number, why: string) => { const cents = -gap; if (!cents) return;      // from the bank to the books
        if (w) { way += cents; ways.push({ bank, books, cents, why }); } else { rest += cents; rests.push({ bank, books, cents, why }); } };
      const bank = t.opening + y.bank.filter(b => b.day <= end).reduce((s, b) => s + b.cents, 0), books = t.booksOpen + y.books.filter(e => e.day <= end).reduce((s, e) => s + e.cents, 0);
      const part = (bs: number[], es: number[]) => bs.reduce((s, i) => s + (B.bank(i).day <= end ? B.bank(i).cents : 0), 0) - es.reduce((s, i) => s + (B.entry(i).day <= end ? B.entry(i).cents : 0), 0);
      for (const g of B.groups.values()) { const all = [...g.bank.map(i => B.bank(i).day), ...g.books.map(i => B.entry(i).day)]; const v = part(g.bank, g.books); put(!all.every(d => d <= end), g.bank, g.books, v, g.why); }
      for (const i of t.rows.last) if (B.bank(i).day > end) put(true, [i], [], -B.bank(i).cents, "From last year. The books had it already, and the bank did not yet.");
      for (const s of B.singles.values()) { if (s.reason === "last-year-check") continue; const v = part(s.side === "bank" ? [s.idx] : [], s.side === "books" ? [s.idx] : []); put(s.reason.startsWith("year-end"), s.side === "bank" ? [s.idx] : [], s.side === "books" ? [s.idx] : [], v, s.why); }
      for (const i of B.openBank) put(false, [i], [], part([i], []), "Still open."); for (const i of B.openBooks) put(false, [], [i], part([], [i]), "Still open."); out.push({ m: shortDate(end).slice(0, 3), bank, books, way, rest, ways, rests });
    }
    return out;
  })();
  kept = { b: B, n: B.acts.length, last: B.acts[B.acts.length - 1], rows };
  return rows;
}
function Months() {
  const rows = monthRows(S.book), cell = (n: number, k: string, c: number) => <td><button onClick={() => set({ figure: `m${n}${k}` })}>{money(c)}</button></td>;
  return (
    <div class="months"><h3><span>Month by month</span></h3><p>From the bank's balance to the books' at the end of each month. Click any number to see the lines behind it.</p>
      <table><thead><tr><th /><th>bank</th><th>on its way</th><th>fees, charges, mistakes</th><th>books</th><th>left over</th></tr></thead>
        <tbody>{rows.map((r, i) => <tr><td>{r.m}</td>{cell(i + 1, "bank", r.bank)}{cell(i + 1, "way", r.way)}{cell(i + 1, "rest", r.rest)}{cell(i + 1, "books", r.books)}<td class={r.bank + r.way + r.rest - r.books === 0 ? "nil" : "bad"}>{money(r.bank + r.way + r.rest - r.books)}</td></tr>)}</tbody></table>
      {S.book.ledger.open == null && <button class="ledgerask" onClick={() => set({ figure: "e0" })}>Check it against the balance in your own ledger</button>}</div>
  );
}
