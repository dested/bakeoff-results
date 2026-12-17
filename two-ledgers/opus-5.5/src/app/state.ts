// What Orla has decided, on top of what was worked out when the year was opened.
// Everything she does is one small action in a list. The list is what is saved, and undo takes the last one off.
import { reconcile, type Worked } from "../engine/index.ts";
import type { BankLine, Candidate, DiffKind, Entry, Finding, Loose, LooseReason, Match, Rule } from "../engine/types.ts";
import { money, shortDate } from "../engine/parse.ts";
import { carryOver, type Carried } from "./carry.ts";
import { slip, slipWords, sums } from "../engine/amounts.ts";
import { whyMatch, list, num, cap } from "../engine/explain.ts";

export type Act =
  | { a: "match"; bank: string[]; books: string[]; why: string; keep?: Keep; fix?: { id: string; cents: number }; date?: { id: string; day: number }; at: number; item?: string; said?: string }
  | { a: "alone"; lines: string[]; reason: LooseReason; why: string; ask?: boolean; at: number; item?: string; said?: string }
  | { a: "apart"; lines: string[]; at: number }
  | { a: "checked"; keys: string[]; on: boolean; at: number }
  | { a: "later"; item: string; at: number }
  | { a: "note"; key: string; text: string; at: number }
  | { a: "told"; id: string; on: boolean; at: number }
  | { a: "reopen"; what: number; at: number }
  | { a: "ledger"; which: "open" | "close"; cents: number | null; at: number };
/** Which side is right when the amounts differ: the bank, the books, or both, and somebody kept a fee. */
export type Keep = "bank" | "books" | "fee";

export interface Group {
  t: "group"; key: string; bank: number[]; books: number[]; diff: number; kind: DiffKind; rule: Rule; why: string;
  how: "opened" | "orla"; keep: Keep | null; match: Match | null; at: number; fix?: { at: number; right: number } | null; date?: { at: number; day: number } | null;
}
export interface Single { t: "single"; key: string; side: "bank" | "books"; idx: number; reason: LooseReason; why: string; how: "opened" | "orla"; at: number; ask?: boolean }

export interface Answer {
  id: string; label: string; because: string[]; doubts: string[]; odds: "Very likely" | "Likely" | "A guess" | "Possible" | "Unlikely" | "";
  act: (at: number) => Act[];
  bank: number[]; books: number[];              // the lines it would tie together
  alone: { side: "bank" | "books"; idx: number }[];
  context: { bank: number[]; books: number[] }; // already matched lines worth seeing next to it
  result: string;                               // what it does to the books, in words
  fix?: { at: number; right: number };           // the entry it would correct
  date?: { at: number; day: number };
}
export interface Item {
  key: string; title: string; kicker: string; detail: string; cents: number; day: number;
  bank: number[]; books: number[]; answers: Answer[]; sure: number; hand: boolean;
}

const ROUTINE = new Set<LooseReason>(["bank-charge", "interest", "last-year-check", "year-end", "year-end-check", "year-end-card"]);
const abs = (c: number) => money(Math.abs(c));

export class Book {
  w: Worked;
  acts: Act[] = [];
  base: { groups: Group[]; singles: Single[] };
  bankOf = new Map<string, number>(); bookOf = new Map<string, number>();
  groups = new Map<string, Group>(); singles = new Map<string, Single>();
  atBank: (Group | Single | null)[] = []; atBooks: (Group | Single | null)[] = [];
  checked = new Set<string>(); told = new Set<string>(); notes = new Map<string, string>();
  later: string[] = [];
  items: Item[] = [];
  done: { key: string; title: string; said: string; cents: number; act: number }[] = [];
  ledger: { open: number | null; close: number | null } = { open: null, close: null };
  private byKey = new Map<string, Candidate>();
  openBank: number[] = []; openBooks: number[] = [];
  matchAt = new Map<string, Match>(); looseAt = new Map<string, Loose>();

  constructor(bankCsv: string, booksCsv: string, before: Carried[] = []) {
    const w = this.w = reconcile(bankCsv, booksCsv); carryOver(w, before);
    w.y.bank.forEach(b => this.bankOf.set(b.id, b.idx)); w.y.books.forEach(e => this.bookOf.set(e.id, e.idx));
    for (const m of w.matches) { m.bank.forEach(i => this.matchAt.set("b" + i, m)); m.books.forEach(i => this.matchAt.set("e" + i, m)); }
    for (const l of w.loose) this.looseAt.set((l.side === "bank" ? "b" : "e") + l.idx, l);
    this.base = {
      groups: w.matches.filter(m => m.sure && !this.thin(m)).map(m => ({ t: "group", key: keyOf(m.bank, m.books), bank: m.bank, books: m.books, diff: m.diff, kind: m.diffKind, rule: m.rule, why: m.why, how: "opened", keep: null, match: m, at: 0 })),
      singles: w.loose.filter(l => l.sure && ROUTINE.has(l.reason)).map(l => ({ t: "single", key: (l.side === "bank" ? "b" : "e") + l.idx, side: l.side, idx: l.idx, reason: l.reason, why: l.why, how: "opened", at: 0 })),
    };
    for (const c of w.cands) this.byKey.set(keyOf(c.bank, c.books), c);
    this.replay();
  }
  /** Right as far as the sums go, but nothing on either line says so. She should see it before it counts. */
  thin(m: Match): boolean {
    return !!m.dateOff || m.bank.length > 1 && m.bank.every(i => !this.w.y.bank[i].refs.length && this.w.y.bank[i].part == null) && !m.books.some(i => /part/i.test(this.w.y.books[i].note));
  }
  bank = (i: number): BankLine => this.w.y.bank[i];
  entry = (i: number): Entry => this.w.y.books[i];
  bankIds = (xs: number[]) => xs.map(i => this.bank(i).id);
  bookIds = (xs: number[]) => xs.map(i => this.entry(i).id);

  // ---- the list of actions -------------------------------------------------

  do(...acts: Act[]) { if (acts.some(a => a.a === "reopen")) { this.acts.push(...acts); this.replay(); return; } for (const a of acts) { this.acts.push(a); this.apply(a, this.acts.length - 1); } this.settle(); }
  /** Takes back the last thing done, which can be several actions with one time on them. */
  undo(): Act[] {
    const last = this.acts.pop(); if (!last) return []; const out = [last];
    while (this.acts.length && this.acts[this.acts.length - 1].at === last.at) out.unshift(this.acts.pop()!);
    this.replay(); return out;
  }
  load(acts: Act[]) { this.acts = acts; this.replay(); }

  replay() {
    this.groups = new Map(this.base.groups.map(g => [g.key, g])); this.singles = new Map(this.base.singles.map(s => [s.key, s]));
    this.atBank = this.w.y.bank.map(() => null); this.atBooks = this.w.y.books.map(() => null);
    for (const g of this.groups.values()) this.place(g, g);
    for (const s of this.singles.values()) (s.side === "bank" ? this.atBank : this.atBooks)[s.idx] = s;
    this.checked.clear(); this.told.clear(); this.notes.clear(); this.later = []; this.done = []; this.ledger = { open: null, close: null };
    // a decision that was reopened is passed over, as if it had never been made
    const off = new Set(this.acts.flatMap(a => (a.a === "reopen" ? [a.what] : [])));
    this.acts.forEach((a, i) => { if (a.a === "note" || a.a === "ledger" || !off.has(a.at)) this.apply(a, i); });
    this.settle();
  }
  private place(g: Group, to: Group | null) { g.bank.forEach(i => (this.atBank[i] = to)); g.books.forEach(i => (this.atBooks[i] = to)); }
  private at(id: string): Group | Single | null { const b = this.bankOf.get(id); if (b != null) return this.atBank[b]; const e = this.bookOf.get(id); return e != null ? this.atBooks[e] : null; }
  private free(x: Group | Single) {
    if (x.t === "group") { this.groups.delete(x.key); this.place(x, null); }
    else { this.singles.delete(x.key); (x.side === "bank" ? this.atBank : this.atBooks)[x.idx] = null; }
  }
  private apply(a: Act, n: number) {
    if (a.a === "match") {
      const bank = a.bank.map(i => this.bankOf.get(i)!).filter(i => i != null), books = a.books.map(i => this.bookOf.get(i)!).filter(i => i != null);
      for (const id of [...a.bank, ...a.books]) { const x = this.at(id); if (x) this.free(x); }
      const key = keyOf(bank, books), m = this.matchAt.get("b" + bank[0]);
      const same = m && keyOf(m.bank, m.books) === key ? m : null;
      const diff = bank.reduce((s, i) => s + this.bank(i).cents, 0) - books.reduce((s, i) => s + this.entry(i).cents, 0);
      const g: Group = { t: "group", key, bank, books, diff, kind: same?.diffKind ?? (diff ? "unknown" : "none"), rule: same?.rule ?? "hand", why: a.why, how: "orla", keep: a.keep ?? null, match: same, at: a.at, fix: a.fix && this.bookOf.has(a.fix.id) ? { at: this.bookOf.get(a.fix.id)!, right: a.fix.cents } : null, date: a.date && this.bookOf.has(a.date.id) ? { at: this.bookOf.get(a.date.id)!, day: a.date.day } : null };
      this.groups.set(key, g); this.place(g, g);
    } else if (a.a === "alone") {
      for (const id of a.lines) {
        const x = this.at(id); if (x) this.free(x);
        const b = this.bankOf.get(id), side = b != null ? "bank" : "books", idx = b ?? this.bookOf.get(id)!;
        if (idx == null) continue;
        const s: Single = { t: "single", key: (side === "bank" ? "b" : "e") + idx, side, idx, reason: a.reason, why: a.why, how: "orla", at: a.at, ask: a.ask };
        this.singles.set(s.key, s); (side === "bank" ? this.atBank : this.atBooks)[idx] = s;
      }
    } else if (a.a === "apart") { for (const id of a.lines) { const x = this.at(id); if (x) { this.free(x); this.checked.delete(x.key); } } }
    else if (a.a === "checked") for (const k of a.keys) a.on ? this.checked.add(k) : this.checked.delete(k);
    else if (a.a === "later") this.later = [...this.later.filter(x => x !== a.item), a.item];
    else if (a.a === "note") a.text ? this.notes.set(a.key, a.text) : this.notes.delete(a.key);
    else if (a.a === "ledger") this.ledger[a.which] = a.cents;
    else if (a.a === "told") a.on ? this.told.add(a.id) : this.told.delete(a.id);
    if ((a.a === "match" || a.a === "alone") && a.item) {
      const it = this.titles.get(a.item);
      this.done = this.done.filter(d => d.key !== a.item);
      this.done.push({ key: a.item, title: it?.title ?? a.why, said: a.said ?? "", cents: it?.cents ?? 0, act: n });
    }
  }
  titles = new Map<string, { title: string; cents: number }>();

  // ---- the short list ------------------------------------------------------

  private settle() {
    this.openBank = this.atBank.flatMap((x, i) => (x ? [] : [i])); this.openBooks = this.atBooks.flatMap((x, i) => (x ? [] : [i]));
    const items: Item[] = [], taken = new Set<string>();
    const apart = new Set(this.acts.flatMap(a => (a.a === "apart" ? a.lines : [])));
    const isOpen = (k: string) => (k[0] === "b" ? !this.atBank[+k.slice(1)] : !this.atBooks[+k.slice(1)]);
    const sameThing = new Map<string, number[]>();
    for (const l of this.w.loose) if (l.reason === "subscription") sameThing.set(this.bank(l.idx).name, [...(sameThing.get(this.bank(l.idx).name) ?? []), l.idx]);
    for (const k of [...this.openBank.map(i => "b" + i), ...this.openBooks.map(i => "e" + i)]) {
      if (taken.has(k)) continue;
      const idx = +k.slice(1), m = this.matchAt.get(k), l = this.looseAt.get(k);
      if (m) {
        const ks = [...m.bank.map(i => "b" + i), ...m.books.map(i => "e" + i)];
        if (ks.every(isOpen)) { ks.forEach(x => taken.add(x)); items.push(this.fromMatch(m, ks.some(x => apart.has(x[0] === "b" ? this.bank(+x.slice(1)).id : this.entry(+x.slice(1)).id)))); continue; }
      }
      taken.add(k);
      if (l?.reason === "subscription") {
        const all = sameThing.get(this.bank(idx).name)!.filter(i => isOpen("b" + i)); all.forEach(i => taken.add("b" + i));
        items.push(this.fromSubscription(l, all)); continue;
      }
      items.push(l ? this.fromLoose(l) : this.fromNothing(k[0] === "b" ? "bank" : "books", idx));
    }
    const late = (i: Item) => this.later.indexOf(i.key);
    this.items = items.sort((a, b) => (late(a) >= 0 ? 1 : 0) - (late(b) >= 0 ? 1 : 0) || Math.abs(b.cents) - Math.abs(a.cents));
    for (const i of this.items) this.titles.set(i.key, { title: i.title, cents: i.cents });
    for (const d of this.done) { const t = this.titles.get(d.key); if (t) { d.title = t.title; d.cents = t.cents; } }
    const open = new Set(this.items.map(i => i.key)); this.done = this.done.filter(d => !open.has(d.key));
  }

  oddsWord(margin: number): Answer["odds"] { return margin >= 5 ? "Very likely" : margin >= 2 ? "Likely" : "A guess"; }

  private answerMatch(c: Candidate, id: string, label: string, odds: Answer["odds"], why: string, item: string, keep?: Keep, because?: string[], fix?: { at: number; right: number }): Answer {
    return {
      id, label, odds, because: because ?? c.facts, doubts: c.doubts, bank: c.bank, books: c.books, alone: [], context: { bank: [], books: [] },
      fix, act: at => [{ a: "match", bank: this.bankIds(c.bank), books: this.bookIds(c.books), why, keep, fix: fix && { id: this.entry(fix.at).id, cents: fix.right }, at, item, said: label }], result: "",
    };
  }
  private answerAlone(id: string, label: string, odds: Answer["odds"], lines: { side: "bank" | "books"; idx: number }[], reason: LooseReason, why: string, item: string, because: string[], result: string, context?: Answer["context"], ask?: boolean): Answer {
    return { id, label, odds, because, doubts: [], bank: [], books: [], alone: lines, context: context ?? { bank: [], books: [] }, result,
      act: at => [{ a: "alone", lines: lines.map(l => (l.side === "bank" ? this.bank(l.idx).id : this.entry(l.idx).id)), reason, why, ask, at, item, said: label }] };
  }
  private isFree(c: Candidate) { return c.bank.every(i => !this.atBank[i]) && c.books.every(i => !this.atBooks[i]); }

  private fromMatch(m: Match, apart: boolean): Item {
    const b = this.bank(m.bank[0]), e = this.entry(m.books[0]), key = keyOf(m.bank, m.books);
    const bankT = m.bank.reduce((s, i) => s + this.bank(i).cents, 0), bookT = m.books.reduce((s, i) => s + this.entry(i).cents, 0);
    const slips = m.slips?.length ? m.slips : [{ at: e.idx, right: e.cents + m.diff, kind: m.diffKind }], several = slips.length > 1;
    const typed = !["none", "card-fee", "bank-fee", "unpaid"].includes(m.diffKind);
    const answers: Answer[] = [];
    const odds = this.oddsWord(m.margin);
    if (m.dateOff && !m.diff) {
      const en = this.entry(m.dateOff.at), right = m.dateOff.day, a = this.answerMatch(m, "m", `They belong together. ${en.id} should be dated ${shortDate(right)}.`, odds, m.why, key, undefined, [m.dateOff.next, ...m.facts.filter(f => !/ is /.test(f))]);
      answers.push({ ...a, doubts: [], date: { at: en.idx, day: right }, result: `${en.id} changes from ${shortDate(en.day)} to ${shortDate(right)}`, act: at => a.act(at).map(x => ({ ...x, date: { id: en.id, day: right } } as Act)) });
      answers.push({ ...this.answerMatch(m, "k", `They belong together, and the date is right.`, "Possible", m.why.replace(/ It was probably meant to be.*$/, " Orla left the date as it is."), key, undefined, [`then it was written down ${Math.abs(b.day - en.day)} days ${b.day > en.day ? "before" : "after"} the money ${b.cents > 0 ? "came" : "left"}`]), doubts: [], result: "The books stay as they are" });
      for (const r of m.rivals.filter(r => this.isFree(r) && keyOf(r.bank, r.books) !== key).slice(0, 2)) answers.push({ ...this.answerMatch(r, "r" + keyOf(r.bank, r.books), this.labelFor(r), "Possible", whyMatch(this.w.y, r, this.w.fee), key, ...this.rivalKeeps(r)), result: this.rivalResult(r) });
      return { key, title: `${cap(en.ref || en.kind)} has a date that looks wrong`, kicker: "Wrong date", detail: e.who, cents: bankT, day: b.day, bank: m.bank, books: m.books, answers, sure: m.margin, hand: apart };
    }
    if (typed && (m.diffKind !== "unknown" || (b.type !== "card" && m.books.length === 1))) {
      slips.slice(0, 4).forEach((s, n) => {
        const en = this.entry(s.at), sure: Answer["odds"] = several ? (n ? "Possible" : "A guess") : m.diffKind === "unknown" ? "Likely" : odds;
        const because = [s.kind === "unknown" ? "no slip of the pen explains the difference" : slipWords[s.kind], ...(several ? [`${num(slips.length)} of these entries could be the wrong one: the paper knows which`] : []), ...m.facts.filter(f => !/adds? up|in place of|come to/.test(f)), ...(several ? [] : ["nothing else fits either side"])];
        const why = several ? m.why.replace(/One of them was typed wrong.*$/, `${en.id} was typed wrong: it says ${abs(en.cents)} and should say ${abs(s.right)}.`) : m.why;
        answers.push({ ...this.answerMatch(m, n ? "m" + s.at : "m", `They belong together. ${several ? `${en.id}, ${en.who === "Shop" ? shortDate(en.day) : en.ref || en.who},` : "The books"} should say ${abs(s.right)}.`, sure, why, key, "bank", because, { at: s.at, right: s.right }), result: `${en.id} changes from ${abs(en.cents)} to ${abs(s.right)}` });
      });
      if (b.type !== "card" && b.type !== "deposit") {
        const short = Math.abs(m.diff), less = Math.abs(bankT) < Math.abs(bookT);
        const why = `${m.why.split(" The bank has")[0]} The bank has ${abs(bankT)}, the books have ${abs(bookT)}. The books are right: ${e.cents > 0 ? (less ? `${e.who} still owes ${abs(short)}` : `${e.who} paid ${abs(short)} too much`) : less ? `${abs(short)} is still to be paid` : `${e.who} was paid ${abs(short)} too much`}.`;
        answers.push({ ...this.answerMatch(m, "k", `They belong together, and the books are right. ${e.cents > 0 ? (less ? `${e.who} still owes ${abs(short)}.` : `${e.who} paid ${abs(short)} too much.`) : less ? `${abs(short)} is still to be paid.` : `We paid ${abs(short)} too much.`}`, "Possible", why, key, "books", ["look at the paper: if it says " + abs(bookT) + ", this is the one"]), result: "The books stay as they are" });
      }
    } else answers.push({ ...this.answerMatch(m, "m", m.bank.length > 1 ? `One ${e.group === "bill" ? "bill" : "invoice"}, paid in ${num(m.bank.length)} pieces.` : m.books.length > 1 ? `One payment for these ${num(m.books.length)}.` : "They belong together.", odds, m.why, key), result: m.diff ? (m.diffKind === "card-fee" ? `${abs(m.diff)} is the card company's fee` : m.diffKind === "bank-fee" ? `${abs(m.diff)} is the bank's fee` : m.diffKind === "unpaid" ? `${abs(m.diff)} of it is still missing` : `${abs(m.diff)} stays unexplained`) : "The books stay as they are" });
    const told = new Set([key]);
    for (const r of m.rivals.filter(r => this.isFree(r) && !told.has(keyOf(r.bank, r.books)) && told.add(keyOf(r.bank, r.books))).slice(0, 3)) answers.push({ ...this.answerMatch(r, "r" + keyOf(r.bank, r.books), this.labelFor(r), "Possible", whyMatch(this.w.y, r, this.w.fee), key, ...this.rivalKeeps(r)), result: this.rivalResult(r) });
    if (!apart && m.bank.length === 1 && m.books.length === 1 && typed) answers.push({ id: "no", label: "They do not belong together.", odds: "Unlikely", because: ["then the bank line was never written down, and the money for the entry never came or left"], doubts: [], bank: [], books: [], alone: [{ side: "bank", idx: b.idx }, { side: "books", idx: e.idx }], context: { bank: [], books: [] }, result: "Both stay without a partner",
      act: at => [{ a: "alone", lines: [b.id], reason: "not-written-down", why: `${abs(b.cents)} at the bank on ${shortDate(b.day)}, and nothing in the books for it.`, at, item: key, said: "They do not belong together." }, { a: "alone", lines: [e.id], reason: e.cents > 0 ? "never-arrived" : "never-left", why: `${e.ref || e.kind}, ${abs(e.cents)}, is in the books and not at the bank.`, at, item: key, said: "They do not belong together." }] });
    const what = b.type === "card" ? `the card week of ${shortDate(b.week ?? b.day)}` : b.type === "deposit" ? `the deposit of ${shortDate(b.day)}` : m.books.length > 1 ? `${num(m.books.length)} ${e.group === "bill" ? "bills" : "invoices"}` : `${e.ref || e.kind}`;
    const title = apart ? `You took this apart: ${what}${b.type === "card" || b.type === "deposit" ? "" : `, ${e.who}`}` : typed && m.diffKind !== "unknown" ? `${b.type === "card" ? `One day of the card week of ${shortDate(b.week ?? b.day)}` : m.books.length > 1 ? `One of ${what}` : cap(what)} was typed wrong` : m.bank.length > 1 ? `${cap(what)} looks paid in ${num(m.bank.length)} pieces` : b.type === "deposit" ? `Which checks were in the deposit of ${shortDate(b.day)}?` : m.diffKind === "unpaid" ? `${cap(what)} is only partly paid` : m.diff ? `${cap(what)} does not agree with the bank` : `${cap(what)}: is this the right one?`;
    const kicker = apart ? "Taken apart" : typed ? { swapped: "Two digits swapped", decimal: "Decimal point", digit: "One digit off", missing: "A digit too few", unknown: "Amounts differ" }[m.diffKind as "swapped"] ?? "Amounts differ" : m.bank.length > 1 ? "In pieces" : b.type === "deposit" ? "Checks" : "Not sure";
    return { key, title, kicker, detail: b.type === "card" ? `Card company, ${shortDate(b.day)}` : b.type === "deposit" ? `${m.books.length} check${m.books.length > 1 ? "s" : ""}` : e.who, cents: typed || m.diff ? m.diff : bankT, day: b.day, bank: m.bank, books: m.books, answers, sure: m.margin, hand: apart };
  }

  /** What happens to a difference when one of the other answers is taken. Only a slip of the pen changes an entry. */
  private rivalKeeps(r: Candidate): [Keep | undefined, undefined, { at: number; right: number } | undefined] {
    if (!r.diff) return [undefined, undefined, undefined]; if (r.diffKind === "card-fee" || r.diffKind === "bank-fee") return ["fee", undefined, undefined];
    const s = r.slips?.[0]; return s ? ["bank", undefined, { at: s.at, right: s.right }] : ["books", undefined, undefined];
  }
  private rivalResult(r: Candidate): string {
    if (!r.diff) return "The books stay as they are"; const [keep, , fix] = this.rivalKeeps(r);
    if (keep === "fee") return `${abs(r.diff)} is the fee`; if (fix) return `${this.entry(fix.at).id} changes from ${abs(this.entry(fix.at).cents)} to ${abs(fix.right)}`;
    const got = r.bank.reduce((s, i) => s + this.bank(i).cents, 0), had = r.books.reduce((s, i) => s + this.entry(i).cents, 0);
    return Math.abs(got) < Math.abs(had) ? `${abs(r.diff)} of it is still missing` : `${abs(r.diff)} more than the books have`;
  }
  /** A line that would complete, or bring closer, something already matched with a difference. */
  private joins(side: "bank" | "books", idx: number, item: string): Answer[] {
    const out: Answer[] = [];
    for (const g of this.groups.values()) {
      if (!g.diff || (g.how === "opened" && g.kind !== "unpaid")) continue;
      const bank = side === "bank" ? [...g.bank, idx] : g.bank, books = side === "books" ? [...g.books, idx] : g.books, key = keyOf(bank, books), c = this.byKey.get(key);
      const diff = bank.reduce((s, i) => s + this.bank(i).cents, 0) - books.reduce((s, i) => s + this.entry(i).cents, 0), e = this.entry(g.books[0]), b = this.bank(g.bank[0]);
      const same = side === "bank" ? this.bank(idx).refs.includes(e.refNo) || (this.w.names.odds(this.bank(idx), e.who) > 0 && diff === 0) : this.entry(idx).who === e.who && (diff === 0 || !!c);
      if (!c && !(same && Math.abs(diff) < Math.abs(g.diff))) continue;
      const card = b.type === "card", name = card ? `the card week of ${shortDate(b.week ?? b.day)}` : side === "bank" ? e.ref || e.who : list(this.bankIds(g.bank));
      const done = diff === 0 || c?.diffKind === "card-fee";
      out.push({ id: "j" + key, label: side === "bank" ? `The rest of ${name}. Put it with ${list(this.bankIds(g.bank))}.` : `It belongs to ${name}. Put it there.`, odds: done ? "Very likely" : "Likely", because: [done ? (card ? "with it the gap is exactly the card company's fee" : "with it the two sides come out even") : `with it only ${abs(diff)} is missing`], doubts: [], bank, books, alone: [], context: { bank: [], books: [] }, result: diff && !done ? `${abs(diff)} is still missing` : "That match is complete",
        act: at => [{ a: "match", bank: this.bankIds(bank), books: this.bookIds(books), why: c ? whyMatch(this.w.y, c, this.w.fee) : `${cap(num(bank.length))} bank line${bank.length > 1 ? "s" : ""} and ${num(books.length)} ${books.length > 1 ? "entries" : "entry"} put together by hand.`, keep: diff ? (card ? "fee" : "books") : undefined, at, item, said: "Put with " + name }] });
    }
    return out;
  }

  private labelFor(c: Candidate): string {
    const e = this.entry(c.books[0]);
    if (c.diffKind === "unpaid" || (c.diffKind === "unknown" && c.books.length === 1 && c.bank.length === 1 && Math.abs(this.bank(c.bank[0]).cents) < Math.abs(e.cents))) return `Only ${list(c.bank.map(i => `${abs(this.bank(i).cents)} of ${shortDate(this.bank(i).day)}`))} ${c.bank.length > 1 ? "are" : "is"} for ${e.ref || e.who}.`;
    if (c.bank.length > 1) return `${e.ref || e.kind} from ${e.who}, in ${num(c.bank.length)} pieces.`;
    if (c.books.length > 1) return `${cap(num(c.books.length))} entries: ${list(c.books.map(i => this.entry(i).ref || this.entry(i).id))}.`;
    return `${e.ref || cap(e.kind)}, ${e.who}, ${abs(e.cents)}, ${shortDate(e.day)}.`;
  }

  private fromSubscription(l: Loose, all: number[]): Item {
    const b = this.bank(all[0]), key = "b" + all[0], sum = all.reduce((s, i) => s + this.bank(i).cents, 0);
    const nice = b.name.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
    const lines = all.map(idx => ({ side: "bank" as const, idx }));
    const why = `${nice} takes ${abs(b.cents)} ${b.type === "debit" ? "by direct debit " : ""}every month since ${shortDate(b.day)}, ${num(all.length)} times. Nobody wrote it down.`;
    return { key, title: `${nice} takes ${abs(b.cents)} a month, and nobody wrote it down`, kicker: "Not in the books", detail: `${all.length} times since ${shortDate(b.day)}`, cents: sum, day: b.day, bank: all, books: [], sure: 9, hand: false, answers: [
      this.answerAlone("s", `It is ours. Write down all ${num(all.length)}, ${abs(sum)} together.`, "Likely", lines, "subscription", why, key, [`the same amount, ${num(all.length)} months running, on about the same day`, "the books have nothing from that name all year"], `${cap(num(all.length))} entries to add to the books`),
      this.answerAlone("q", `Nobody here ordered it. Write it down, stop it, and ask for the money back.`, "Possible", lines, "subscription", `${why} Nobody here remembers ordering it: it has to be stopped and asked about.`, key, ["a direct debit needs somebody's agreement: ask who gave it"], `${cap(num(all.length))} entries to add, and ${abs(sum)} to ask for`, undefined, true),
    ] };
  }

  private fromLoose(l: Loose): Item {
    const side = l.side, key = (side === "bank" ? "b" : "e") + l.idx;
    const me = [{ side, idx: l.idx }];
    const answers: Answer[] = [];
    const rivals = l.rivals.filter(r => this.isFree(r)).slice(0, 3);
    const addRivals = (odds: Answer["odds"]) => rivals.forEach(r => answers.push({ ...this.answerMatch(r, "r" + keyOf(r.bank, r.books), this.labelFor(r), odds, whyMatch(this.w.y, r, this.w.fee), key, ...this.rivalKeeps(r)), result: this.rivalResult(r) }));
    if (side === "bank") {
      const b = this.bank(l.idx), who = this.w.names.who(b) ?? b.name;
      const tie = l.twin?.bank != null ? this.atBank[l.twin.bank] : null;
      const ctx = tie?.t === "group" ? { bank: tie.bank, books: tie.books } : { bank: [], books: [] };
      const base = { key, cents: b.cents, day: b.day, bank: [l.idx], books: [], sure: l.sure ? 9 : 1, hand: false };
      if (l.reason === "paid-twice") {
        const e = tie?.t === "group" ? this.entry(tie.books[0]) : null;
        answers.push(this.answerAlone("p", b.cents < 0 ? `Paid twice by mistake. Ask ${who} for ${abs(b.cents)} back.` : `${who} paid twice. ${abs(b.cents)} is theirs.`, "Very likely", me, "paid-twice", l.why, key, [`the same amount to the same account, ${Math.abs(b.day - this.bank(l.twin!.bank!).day)} days apart`, e ? `one bill in the books for it, ${e.ref}` : "one entry for it in the books"], "One entry to add: money that left and should come back", ctx));
        answers.push(this.answerAlone("n", `A second ${b.cents < 0 ? "bill" : "invoice"} of the same amount that nobody wrote down.`, "Possible", me, "not-written-down", `${who} ${b.cents < 0 ? "was paid" : "paid"} ${abs(b.cents)} a second time for something nobody wrote down.`, key, ["look for a second piece of paper with this amount"], "One entry to add to the books", ctx));
        addRivals("Possible");
        return { ...base, title: `${who} was paid ${abs(b.cents)} twice`.replace(/^(.*) was paid/, b.cents < 0 ? "$1 was paid" : "$1 paid us"), kicker: "Paid twice", detail: `${shortDate(this.bank(l.twin!.bank!).day)} and ${shortDate(b.day)}`, answers };
      }
      const refs = b.refs.map(r => "INV " + r);
      if (!l.sure) addRivals("Likely");
      answers.push(this.answerAlone("n", b.cents > 0 && refs.length ? `Never written down. Add ${list(refs)} from ${who}, ${abs(b.cents)}.` : `Never written down. Add it to the books, ${abs(b.cents)}.`, l.sure ? "Very likely" : "Likely", me, "not-written-down", l.why, key,
        refs.length ? [`the bank line carries ${list(refs)}, and that number is nowhere in the books`, `no open entry from ${who} has this amount`] : ["no entry left in the books fits it"], "One entry to add to the books"));
      if (l.sure) addRivals("Possible");
      return { ...base, title: b.type === "check" ? `Check ${b.checkNo}, ${abs(b.cents)}, is not in the books` : refs.length ? `${list(refs)} from ${who} was never written down` : b.type === "deposit" ? `A deposit of ${abs(b.cents)} that nothing adds up to` : `${abs(b.cents)} ${b.cents > 0 ? "from" : "to"} ${who || "somebody"} is not in the books`, kicker: "Not in the books", detail: shortDate(b.day), answers };
    }
    const e = this.entry(l.idx);
    const base = { key, cents: e.cents, day: e.day, bank: [], books: [l.idx], sure: l.sure ? 9 : 1, hand: false };
    if (l.reason === "entered-twice") {
      const t = this.entry(l.twin!.books!), tie = this.atBooks[t.idx];
      const ctx = tie?.t === "group" ? { bank: tie.bank, books: tie.books } : { bank: [], books: [] };
      answers.push(this.answerAlone("d", `Entered twice. Strike ${e.id} and keep ${t.id}.`, "Very likely", me, "entered-twice", l.why, key, [`${t.id} has the same ${t.refNo ? "number" : "day"}, the same name and the same amount`, tie?.t === "group" ? `the money came once, and ${t.id} has it` : "the money came once"], `${e.id} comes out of the books`, ctx));
      if (tie?.t === "group" && tie.bank.length === 1 && tie.books.length === 1) answers.push({ id: "x", label: `Entered twice, but ${e.id} is the good one. Strike ${t.id}.`, odds: "Possible", because: [`${e.id} was entered by ${cap(e.by)}, ${t.id} by ${cap(t.by)}: it makes no difference to the sums`], doubts: [], bank: tie.bank, books: [e.idx], alone: [{ side: "books", idx: t.idx }], context: { bank: [], books: [] }, result: `${t.id} comes out of the books`,
        act: at => [{ a: "match", bank: this.bankIds(tie.bank), books: [e.id], why: tie.why, at, item: key }, { a: "alone", lines: [t.id], reason: "entered-twice", why: `${e.ref} from ${e.who} is in the books twice. ${e.id} was kept, and this one struck.`, at, item: key, said: `Strike ${t.id} and keep ${e.id}.` }] });
      answers.push(this.answerAlone("g", `Two different payments, and the second one never came.`, "Unlikely", me, "never-arrived", `${e.ref} was written down as paid a second time, and that money never came.`, key, ["two entries with one invoice number are rarely two payments"], `${e.id} comes out of the books until the money does`, ctx));
      return { ...base, title: `${cap(e.ref || e.kind)} is in the books twice`, kicker: "Entered twice", detail: e.who, answers };
    }
    addRivals(l.sure ? "Possible" : "Likely");
    const never = e.cents > 0 ? "never-arrived" : "never-left", due = l.reason === "year-end";
    if (due) answers.push(this.answerAlone("y", `Still on its way, or in the drawer.`, rivals.length ? "Possible" : "Likely", me, "year-end", l.why, key, [`written down ${this.w.y.lastDay - e.day} days before the year ended`, "look for it on January's statement"], "The books stay as they are"));
    answers.push(this.answerAlone("v", e.cents > 0 ? `The money never came. Ask ${e.who}.` : `The money never left. Strike it, or pay it.`, l.sure ? "Very likely" : rivals.length || due ? "Possible" : "Likely", me, never, due ? `${e.ref || cap(e.kind)} from ${e.who} was written down as paid on ${shortDate(e.day)}, and the money never came.` : l.why, key, ["no bank line left fits it, under this name or any other"], `${e.id} comes out of the books until the money ${e.cents > 0 ? "comes" : "leaves"}`));
    if (!due) answers.push(this.answerAlone("y", `Still on its way when the year ended.`, "Possible", me, "year-end", `${e.ref || cap(e.kind)}, ${abs(e.cents)}, had not reached the bank by December 31.`, key, ["only if it shows up at the bank in January"], "The books stay as they are"));
    return { ...base, title: due ? `${cap(e.ref || e.kind)}, ${e.who}, was not at the bank by December 31` : `${cap(e.ref || e.kind)}${e.who === "Shop" ? "" : `, ${e.who},`} never ${e.cents > 0 ? "reached" : "left"} the bank`, kicker: "Not at the bank", detail: shortDate(e.day), answers };
  }

  /** A line whose partner she has used for something else. */
  private fromNothing(side: "bank" | "books", idx: number): Item {
    const key = (side === "bank" ? "b" : "e") + idx, answers: Answer[] = [];
    const sug = this.suggest(side === "bank" ? [idx] : [], side === "books" ? [idx] : []).filter(s => s.side !== side).slice(0, 3);
    const sign = side === "bank" ? this.bank(idx).cents : this.entry(idx).cents;
    const en = side === "books" ? this.entry(idx) : null, name = !en ? this.bank(idx).text : en.who === "Shop" ? `${cap(en.kind)} of ${shortDate(en.day)}` : `${cap(en.ref || en.kind)}, ${en.who}`;
    for (const s of sug) {
      const bank = side === "bank" ? [idx] : s.idx, books = side === "books" ? [idx] : s.idx;
      answers.push({ id: "s" + s.idx.join(), label: s.side === "bank" ? `${list(s.idx.map(i => this.bank(i).text))}, ${shortDate(this.bank(s.idx[0]).day)}.` : `${list(s.idx.map(i => this.entry(i).ref || this.entry(i).id))}, ${this.entry(s.idx[0]).who}.`, odds: "Possible", because: s.because, doubts: [], bank, books, alone: [], context: { bank: [], books: [] }, result: s.diff ? `${abs(s.diff)} stays as a difference` : "",
        act: at => [{ a: "match", bank: this.bankIds(bank), books: this.bookIds(books), why: `${cap(list(s.because))}.`, at, item: key }] });
    }
    answers.unshift(...this.joins(side, idx, key));
    const reason: LooseReason = side === "bank" ? "not-written-down" : sign > 0 ? "never-arrived" : "never-left";
    const why = side === "bank" ? `${abs(sign)} at the bank on ${shortDate(this.bank(idx).day)} with nothing in the books for it.` : `${name}, ${abs(sign)}, is in the books and not at the bank.`;
    answers.push(this.answerAlone("n", side === "bank" ? "Nothing in the books for it. Add it." : "Nothing at the bank for it.", answers.length ? "Possible" : "Likely", [{ side, idx }], reason, why, key, [answers.length ? "if none of the above is right" : "nothing open fits it"], ""));
    return { key, title: name, kicker: "Left over", detail: "its partner is used elsewhere", cents: sign, day: side === "bank" ? this.bank(idx).day : this.entry(idx).day, bank: side === "bank" ? [idx] : [], books: side === "books" ? [idx] : [], answers, sure: 0, hand: true };
  }

  /** What there is to tell and to ask, as things stand now. The slips that were paid twice follow her answers. */
  findings(): Finding[] {
    return this.w.findings.flatMap(f => {
      if (f.id !== "twice") return [f];
      const ls = this.w.loose.filter(l => l.reason === "paid-twice" && this.bank(l.idx).cents < 0 && (() => { const x = this.atBank[l.idx]; return !x || (x.t === "single" && x.reason === "paid-twice"); })());
      if (!ls.length) return []; const sum = ls.reduce((s, l) => s + this.bank(l.idx).cents, 0);
      return [{ ...f, title: `${cap(num(ls.length))} bill${ls.length > 1 ? "s were" : " was"} paid twice, ${abs(sum)} to ask back`, bank: ls.flatMap(l => [l.twin!.bank!, l.idx]), cents: sum, rests: ls.map(l => l.why) }];
    });
  }

  // ---- help while matching by hand -------------------------------------------

  /** What is left that would go with these lines, best first. With lines on both sides: what would close the difference. */
  suggest(bank: number[], books: number[]): { side: "bank" | "books"; idx: number[]; diff: number; because: string[]; score: number }[] {
    if (!bank.length && !books.length) return [];
    const B = bank.map(this.bank), E = books.map(this.entry), y = this.w.y, names = this.w.names;
    const D = B.reduce((s, b) => s + b.cents, 0) - E.reduce((s, e) => s + e.cents, 0);
    const out: { side: "bank" | "books"; idx: number[]; diff: number; because: string[]; score: number }[] = [];
    if (bank.length && books.length && D === 0) return [];
    const like = (b: BankLine, e: Entry) => b.type === "deposit" ? (e.group === "receipt" ? 1.5 : -6) : b.type === "card" ? (e.group === "card" ? 3 : -8) : b.type === "check" ? (e.checkNo ? (e.checkNo === b.checkNo ? 8 : 0) : -4) : b.name ? Math.max(-6, names.odds(b, e.who)) : 0;
    const day = bank.length ? B[0].day : E[0].day;
    const consider = (side: "bank" | "books", idx: number[], need: number) => {
      const sum = idx.reduce((s, i) => s + (side === "bank" ? this.bank(i).cents : this.entry(i).cents), 0), left = need - sum, because: string[] = [];
      let s = 0;
      if (left === 0) { s += 9 - idx.length; because.push(idx.length > 1 ? "together they close the difference" : bank.length && books.length ? "closes the difference to the cent" : `the same amount, ${abs(sum)}`); }
      else { const k = idx.length === 1 && !(bank.length && books.length) ? slip(need, sum) : "unknown"; if (k !== "unknown") { s += 4; because.push(slipWords[k]); } else s -= 4; }
      let nm = 0;
      for (const i of idx) {
        const pairs = side === "books" ? B.map(b => like(b, this.entry(i))) : E.map(e => like(this.bank(i), e));
        const refs = side === "books" ? B.some(b => b.refs.includes(this.entry(i).refNo)) : E.some(e => this.bank(i).refs.includes(e.refNo));
        if (refs) { s += 7; because.push("the bank line carries its number"); }
        nm += (pairs.length ? Math.max(...pairs) : side === "bank" ? 0 : 0) / idx.length;
        const lag = Math.abs((side === "bank" ? this.bank(i).day : this.entry(i).day) - day);
        s -= Math.min(4, lag * 0.06) / idx.length; if (idx.length === 1) because.push(lag === 0 ? "the same day" : lag === 1 ? "a day apart" : `${lag} days apart`);
      }
      s += nm; if (nm >= 2.5) because.splice(1, 0, "the same name");
      if (s > 1.5) out.push({ side, idx, diff: side === "books" ? D - sum : sum + D, because: [...new Set(because)], score: s });
    };
    const oneSide: ("bank" | "books")[] = bank.length && books.length ? ["bank", "books"] : bank.length ? ["books"] : ["bank"];
    for (const side of oneSide) {
      const need = side === "books" ? D : -D, sign = Math.sign(need);
      const open = side === "books" ? this.openBooks.filter(i => !books.includes(i)) : this.openBank.filter(i => !bank.includes(i));
      const c = (i: number) => (side === "books" ? this.entry(i).cents : this.bank(i).cents);
      for (const i of open) if (Math.sign(c(i)) === sign) consider(side, [i], need);
      const near = open.filter(i => Math.sign(c(i)) === sign && Math.abs((side === "books" ? this.entry(i).day : this.bank(i).day) - day) < 70).slice(0, 60);
      for (const p of sums(near.map(i => ({ i, c: Math.abs(c(i)) })), Math.abs(need), 2, 4, 30)) consider(side, p, need);
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 6);
  }

  /** In a card week with a slip in it, part of the difference is the slip and the rest is the fee. */
  slipOf(g: Group): number {
    if (g.keep === "fee" || g.keep === "books") return 0;
    const f = g.fix ?? (g.match?.slips?.[0] || null);
    return g.kind === "card-fee" ? 0 : f && this.bank(g.bank[0]).type === "card" ? f.right - this.entry(f.at).cents : g.diff;
  }
  feeOf(g: Group): number { return g.diff - this.slipOf(g); }

  /** Where a match that does not come out even belongs in the statement. */
  bucket(g: Group): "none" | "cardFee" | "bankFee" | "owed" | "typed" {
    if (!g.diff) return "none"; const card = this.bank(g.bank[0]).type === "card";
    if (g.keep === "fee") return card ? "cardFee" : "bankFee"; if (g.keep === "books") return "owed";
    if (g.kind === "card-fee") return "cardFee"; if (g.kind === "bank-fee") return "bankFee"; if (g.kind === "unpaid" && g.keep !== "bank") return "owed";
    return "typed";
  }

  /** How far the balances she typed from her own ledger are from what the entries come to. */
  ledgerGap(): { any: boolean; text: string } {
    const t = this.totals(), o = this.ledger.open == null ? 0 : this.ledger.open - t.worked, c = this.ledger.close == null ? 0 : this.ledger.close - t.booksClose, out: string[] = [];
    if (o) out.push(`The ledger began the year with ${money(this.ledger.open!)}, and worked back from the bank it should have been ${money(t.worked)}: ${abs(o)} apart.`);
    if (c) out.push(`The ledger says ${money(this.ledger.close!)} on December 31, and its entries come to ${money(t.booksClose)}: ${abs(c)} apart.`);
    return { any: out.length > 0, text: out.join(" ") + (out.length ? " That has to be found first." : "") };
  }

  // ---- does it add up --------------------------------------------------------

  totals() {
    const y = this.w.y, sumB = (xs: number[]) => xs.reduce((s, i) => s + this.bank(i).cents, 0), sumE = (xs: number[]) => xs.reduce((s, i) => s + this.entry(i).cents, 0);
    const G = [...this.groups.values()], S = [...this.singles.values()];
    const alone = (side: "bank" | "books", ...r: LooseReason[]) => S.filter(s => s.side === side && r.includes(s.reason)).map(s => s.idx);
    const last = alone("bank", "last-year-check");
    const worked = y.opening + sumB(last), booksOpen = this.ledger.open ?? worked;
    const booksClose = booksOpen + sumE(y.books.map(e => e.idx));
    const fix = G.filter(g => g.diff !== 0);
    const rows = {
      cardFee: fix.filter(g => this.bucket(g) === "cardFee" || (this.bucket(g) === "typed" && this.slipOf(g) !== g.diff)), bankFee: fix.filter(g => this.bucket(g) === "bankFee"),
      typed: fix.filter(g => this.bucket(g) === "typed"),
      owed: fix.filter(g => this.bucket(g) === "owed"),
      charge: alone("bank", "bank-charge"), interest: alone("bank", "interest"), subscription: alone("bank", "subscription"),
      missing: alone("bank", "not-written-down", "unknown"), paidTwice: alone("bank", "paid-twice"),
      twice: alone("books", "entered-twice"), never: alone("books", "never-arrived", "never-left", "unknown"),
      transit: alone("books", "year-end", "year-end-check", "year-end-card"), last,
      openBank: this.openBank, openBooks: this.openBooks,
    };
    const d = (gs: Group[]) => gs.reduce((s, g) => s + g.diff, 0);
    const typos = rows.typed.reduce((s, g) => s + this.slipOf(g), 0), fees = rows.cardFee.reduce((s, g) => s + this.feeOf(g), 0);
    const booksRight = booksClose + fees + d(rows.bankFee) + typos + d(rows.owed) + sumB([...rows.charge, ...rows.interest, ...rows.subscription, ...rows.missing, ...rows.paidTwice]) - sumE([...rows.twice, ...rows.never]);
    const bankRight = y.closing + sumE(rows.transit);
    const open = sumB(this.openBank) - sumE(this.openBooks);
    return { worked, opening: y.opening, closing: y.closing, booksOpen, booksClose, rows, d, typos, fees, sumB, sumE, booksRight, bankRight, open, left: bankRight - booksRight - open };
  }
}

/** What this year leaves for the next: written down, and not at the bank by December 31. */
export function leftFor(b: Book): Carried[] {
  const on = [...b.singles.values()].filter(s => s.side === "books" && s.reason.startsWith("year-end")).map(s => s.idx), open = b.openBooks.filter(i => b.looseAt.get("e" + i)?.reason.startsWith("year-end"));
  return [...on, ...open].map(i => { const e = b.entry(i); return { id: e.id, year: b.w.y.year, who: e.who, ref: e.ref, cents: e.cents, day: e.day, card: e.group === "card", checkNo: e.checkNo, receipt: e.group === "receipt" }; });
}

export const keyOf = (bank: number[], books: number[]) => "b" + [...bank].sort((a, b) => a - b).join(".") + "e" + [...books].sort((a, b) => a - b).join(".");
export type { Finding };
