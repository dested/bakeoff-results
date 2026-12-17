import type { BankLine, Candidate, DateOff, DiffKind, Entry, Rule, Slip, Year } from "./types.ts";
import type { NameBook } from "./names.ts";
import { slip, sums, lnChoose } from "./amounts.ts";
import { money, shortDate, weekday } from "./parse.ts";

export interface Fee { rate: number; each: number; weeks: number; exact: number }

const EXACT = 8;          // how much an amount to the cent says, against chance
const SLIP: Record<DiffKind, number> = { none: 0, "card-fee": 0, "bank-fee": 2, swapped: 2.5, decimal: 2.2, digit: -1, missing: -3, unpaid: -5, unknown: -5 };

/** How surprising the days between writing it down and the bank are. */
function lagCost(lag: number, slow: number): number {
  if (lag > 125 || lag < -95) return -18;      // not a slow payment or a slip in the date any more
  if (lag >= -1 && lag <= slow) return 0;
  if (lag < -1) return Math.max(-5, 0.45 * (lag + 1));
  return Math.max(-5, -0.09 * (lag - slow));
}

export class Finder {
  openBank: number[]; openBooks: number[];
  receiptsBy = new Map<string, Entry[]>();
  outBy = new Map<string, Entry[]>();
  byRef = new Map<string, Entry[]>();
  y: Year; names: NameBook;
  foreignFees: number[] = [];
  constructor(y: Year, names: NameBook) {
    this.y = y; this.names = names;
    const push = <K>(m: Map<K, Entry[]>, k: K, e: Entry) => { const l = m.get(k); if (l) l.push(e); else m.set(k, [e]); };
    for (const e of y.books) {
      if (e.group === "receipt") { push(this.receiptsBy, e.who, e); push(this.byRef, e.refNo, e); }
      else if (e.group !== "card") push(this.outBy, e.who, e);
    }
    this.openBank = y.bank.map(b => this.bankOpenCost(b));
    this.openBooks = y.books.map(e => this.bookOpenCost(e));
    const ds = new Map<number, number>();
    for (const b of y.bank) if (b.foreign) for (const r of b.refs) for (const e of this.byRef.get(r) ?? []) { const d = e.cents - b.cents; if (d > 0 && d <= 6000) ds.set(d, (ds.get(d) ?? 0) + 1); }
    this.foreignFees = [...ds].filter(([, n]) => n > 1).map(([d]) => d);
  }

  /** What it costs the story to say a bank line has nothing in the books. */
  bankOpenCost(b: BankLine): number {
    if (b.type === "charge" || b.type === "interest") return 0.5;
    return 5;
  }
  bookOpenCost(e: Entry): number {
    const left = this.y.lastDay - e.day;
    if (e.group === "card") return left < 10 ? 0 : this.y.books.some(x => x !== e && x.group === "card" && x.day === e.day && x.cents === e.cents) ? 1.2 : 5;
    const twin = this.twinOf(e);
    if (twin) return 1.2;
    if (left <= 8) return 1.5;
    if ((e.checkNo || e.note === "check") && left < 45) return 2.5;
    return 5;
  }
  twinOf(e: Entry): Entry | null {
    if (e.group === "receipt" || e.group === "bill") {
      const pool = (e.group === "receipt" ? this.receiptsBy : this.outBy).get(e.who) ?? [];
      return pool.find(x => x !== e && x.refNo === e.refNo && e.refNo !== "" && Math.abs(x.cents) > 0 && (x.cents === e.cents || slip(x.cents, e.cents) !== "unknown") && Math.abs(x.day - e.day) < 75) ?? null;
    }
    return null;
  }

  private make(bank: number[], books: number[], score: number, rule: Rule, facts: string[], doubts: string[], kind?: DiffKind): Candidate {
    const diff = bank.reduce((s, i) => s + this.y.bank[i].cents, 0) - books.reduce((s, i) => s + this.y.books[i].cents, 0);
    const open = bank.reduce((s, i) => s + this.openBank[i], 0) + books.reduce((s, i) => s + this.openBooks[i], 0);
    return { bank, books, value: score + open, diff, diffKind: kind ?? (diff === 0 ? "none" : "unknown"), rule, facts, doubts };
  }

  whoFor(b: BankLine, pool: Map<string, Entry[]>): string[] {
    return [...pool.keys()].filter(w => this.names.odds(b, w) > -14);
  }

  /** The kind of difference, when the bank's side and the books' side are not the same. */
  private diffKind(b: BankLine, bank: number, es: Entry[]): { kind: DiffKind; at?: Entry } {
    const total = es.reduce((s, e) => s + e.cents, 0);
    if (bank === total) return { kind: "none" };
    const d = total - bank;
    if (b.foreign && d > 0 && (this.foreignFees.includes(d) || (d <= 5000 && (d % 500 === 0 || d < total * 0.05)))) return { kind: "bank-fee" };
    let found: { kind: DiffKind; at: Entry } | null = null;
    for (const e of es) {
      const k = slip(e.cents - d, e.cents);
      if (k !== "unknown" && k !== "none" && (!found || SLIP[k] > SLIP[found.kind])) found = { kind: k, at: e };
    }
    return found ?? { kind: "unknown" };
  }

  /** One payment, and an entry dated a month or more from it. A check can lie in a drawer that long; a transfer cannot. */
  dateOff(c: Candidate): DateOff | undefined {
    const b = this.y.bank[c.bank[0]]; if (c.bank.length > 1 || !["customer", "transfer", "refund", "debit", "standing"].includes(b.type)) return undefined;
    const far = c.books.map(i => this.y.books[i]).filter(e => b.day - e.day > 32 || b.day - e.day < -7); if (far.length !== 1) return undefined;
    const e = far[0], dom = new Date(e.day * 864e5).getUTCDate(); let best = e.day, d = 99;
    for (let k = b.day - 28; k <= b.day + 1; k++) { const x = new Date(k * 864e5).getUTCDate(); const last = new Date((k + 1) * 864e5).getUTCDate() === 1; if ((x === dom || (last && x < dom)) && b.day - k < d) { d = b.day - k; best = k; } }
    if (best === e.day) return undefined;
    const n = Number(e.refNo), near = Number.isFinite(n) && n > 99 ? this.y.books.filter(x => x !== e && x.group === e.group && Math.abs(Number(x.refNo) - n) <= 2 && Math.abs(x.day - e.day) > 20).sort((x, z) => Math.abs(Number(x.refNo) - n) - Math.abs(Number(z.refNo) - n))[0] : undefined;
    return { at: e.idx, day: best, next: near ? `${near.ref} is dated ${shortDate(near.day)}` : `the money ${b.cents > 0 ? "came" : "left"} on ${shortDate(b.day)}` };
  }

  /** Every entry of a match that one slip could have spoiled. Often more than one would put it right, and then nobody can say which. */
  slips(c: Candidate, fee: Fee | null): Slip[] {
    const typed: DiffKind[] = ["swapped", "digit", "decimal", "missing"]; if (!typed.includes(c.diffKind)) return [];
    const es = c.books.map(i => this.y.books[i]), b = this.y.bank[c.bank[0]], net = es.reduce((s, e) => s + e.cents, 0), out: Slip[] = [];
    for (const e of es) {
      const guess = b.type === "card" && fee ? Math.round((b.cents + fee.each * es.length) / (1 - fee.rate)) - (net - e.cents) : e.cents + c.diff;
      for (const r of b.type === "card" ? [guess, guess - 1, guess + 1] : [guess]) {
        const kind = slip(r, e.cents); if (!typed.includes(kind)) continue;
        if (b.type === "card" && fee?.exact) { const n = net - e.cents + r; if (Math.abs(Math.round(n - n * fee.rate - fee.each * es.length) - b.cents) > 1) continue; }
        out.push({ at: e.idx, right: r, kind }); break;
      }
    }
    out.sort((x, z) => SLIP[z.kind] - SLIP[x.kind]);
    const usual = (k: DiffKind) => k === "swapped" || k === "decimal";
    return out.length && usual(out[0].kind) ? out.filter(x => usual(x.kind)) : out;
  }

  customers(): Candidate[] {
    const out: Candidate[] = [];
    const { bank, books } = this.y;
    for (const b of bank) {
      if (b.cents <= 0 || b.type !== "customer") continue;
      for (const who of this.whoFor(b, this.receiptsBy)) {
        const name = this.names.odds(b, who);
        const pool = this.receiptsBy.get(who)!;
        const near = pool.filter(e => b.day - e.day >= -14 && b.day - e.day <= 50);
        const seen = new Set<string>();
        const add = (es: Entry[], luck: number) => {
          const key = es.map(e => e.idx).sort((a, z) => a - z).join();
          if (seen.has(key)) return; seen.add(key);
          const total = es.reduce((s, e) => s + e.cents, 0);
          const { kind, at } = this.diffKind(b, b.cents, es);
          let s = name + (kind === "none" ? EXACT - luck : SLIP[kind]);
          const facts: string[] = [], doubts: string[] = [];
          let hit = 0, missRef = 0;
          if (b.refs.length) {
            for (const r of b.refs) {
              if (es.some(e => e.refNo === r)) hit++;
              else missRef++;
            }
            const extra = es.filter(e => !b.refs.includes(e.refNo));
            s += hit * 6 - missRef * 6 - extra.length * 5;
            if (extra.length && !hit) {
              const typed = b.refs.length === 1 && es.length === 1 && slip(Number(b.refs[0]), Number(es[0].refNo)) !== "unknown";
              if (typed) s += 4; else s -= 8;
              doubts.push(`the bank line names ${b.refs.map(r => "INV " + r).join(", ")}, not ${extra.map(e => e.ref).join(", ")}`);
            } else if (missRef) doubts.push(`the bank line also names ${b.refs.filter(r => !es.some(e => e.refNo === r)).map(r => "INV " + r).join(", ")}`);
            if (hit) facts.push(hit === 1 ? `the bank line carries its invoice number, ${b.refs.find(r => es.some(e => e.refNo === r))}` : `the bank line names all ${hit} invoices`);
          }
          if (b.count != null) { if (b.count === es.length) { s += 2.5; facts.push(`the bank says ${b.count} invoices and these are ${es.length}`); } else { s -= 6; doubts.push(`the bank says ${b.count} invoices, these are ${es.length}`); } }
          else if (!b.refs.length) s -= es.length > 1 ? 1.2 + 0.4 * es.length : 0;
          if (b.part != null) { s -= 4; doubts.push(`the bank line says it is part ${b.part} of a payment`); }
          for (const e of es) {
            const lag = b.day - e.day;
            s += lagCost(lag, 12);
            if (lag > 32) doubts.push(`${e.id} was written down ${lag} days before the money came`);
            else if (lag < -3) doubts.push(`${e.id} was written down ${-lag} days after the money came`);
            if (/part/i.test(e.note)) { s -= 3; doubts.push(`the books say it was paid in parts`); }
            if (e.note === "check") { s -= 3; doubts.push(`the books say ${e.id} was paid by check`); }
          }
          if (b.name && name >= 3) facts.push(`${b.name} is ${who}`);
          if (kind === "none") facts.unshift(es.length > 1 ? `the ${es.length} entries add up to ${money(total)} to the cent` : `the same amount, ${money(total)}`);
          if (name < 0) doubts.push(`the bank says ${b.name}, the books say ${who}`);
          const c = this.make([b.idx], es.map(e => e.idx).sort((a, z) => a - z), s, kind === "bank-fee" ? "fee" : kind !== "none" ? (kind === "unknown" ? "loose" : "typo") : es.length > 1 ? "several" : hit ? "reference" : "name", facts, doubts, kind);
          if (c.value > 0) out.push(c);
        };
        // what the bank line names
        if (b.refs.length) {
          let sets: Entry[][] = [[]];
          for (const r of b.refs) {
            const es = pool.filter(e => e.refNo === r);
            if (es.length && sets.length < 16) sets = sets.flatMap(s => es.map(e => [...s, e]));
          }
          for (const s of sets) if (s.length) {
            add(s, 0);
            // one invoice named, one forgotten
            const missing = b.cents - s.reduce((t, e) => t + e.cents, 0);
            if (missing > 0) for (const p of sums(near.filter(e => !s.includes(e)).map(e => ({ i: e.idx, c: e.cents })), missing, 1, 2, 20)) add([...s, ...p.map(i => books[i])], lnChoose(near.length, p.length));
          }
        }
        for (const e of pool) if (e.cents === b.cents) add([e], 0.3);
        if (name > 0 || b.refs.length === 0) {
          const hi = b.count != null ? Math.max(2, b.count) : b.refs.length > 1 ? b.refs.length : 6;
          const lo = b.count != null ? b.count : 2;
          for (const p of sums(near.map(e => ({ i: e.idx, c: e.cents })), b.cents, lo, hi, 60)) add(p.map(i => books[i]), lnChoose(near.length, p.length) * 0.9);
        }
        // a slip in an unnamed payment: one entry, nearly the same digits
        if (!b.refs.length && name > 0 && (b.count == null || b.count === 1)) for (const e of near) if (e.cents !== b.cents && this.diffKind(b, b.cents, [e]).kind !== "unknown") add([e], 0);
        // or several entries of which one was typed wrong
        if (b.count != null && b.count > 1 && name > 0 && near.length <= 12) {
          const pick: Entry[] = [];
          const go = (from: number) => {
            if (pick.length === b.count) { if (this.diffKind(b, b.cents, pick).kind !== "unknown") add([...pick], 2); return; }
            for (let i = from; i < near.length; i++) { pick.push(near[i]); go(i + 1); pick.pop(); }
          };
          go(0);
        }
      }
    }
    return out;
  }

  /** One entry the bank saw in two, three or four pieces. Works for money in and money out. */
  parts(): Candidate[] {
    const out: Candidate[] = [];
    const { bank, books } = this.y;
    for (const [pool, sign] of [[this.receiptsBy, 1], [this.outBy, -1]] as const) {
      const linesOf = new Map<string, BankLine[]>();
      for (const b of bank) {
        if (Math.sign(b.cents) !== sign || !["customer", "transfer", "check"].includes(b.type) || !b.name) continue;
        for (const who of pool.keys()) if (this.names.odds(b, who) > 0) linesOf.set(who, [...(linesOf.get(who) ?? []), b]);
      }
      for (const [who, es] of pool) for (const e of es) {
        if (e.group !== "receipt" && e.group !== "bill") continue;
        const want = Math.abs(e.cents);
        const lines = (linesOf.get(who) ?? []).filter(b => b.day >= e.day - 6 && b.day <= e.day + 130);
        const named = lines.filter(b => b.refs.length === 1 && b.refs[0] === e.refNo);
        const free = lines.filter(b => b.refs.length === 0 && b.count == null);
        const usable = [...named, ...free].filter(b => Math.abs(b.cents) < want);
        const noted = /part/i.test(e.note);
        const seen = new Set<string>();
        const add = (bs: BankLine[], luck: number) => {
          bs = [...bs].sort((a, z) => a.day - z.day || a.idx - z.idx);
          const key = bs.map(b => b.idx).join(); if (seen.has(key)) return; seen.add(key);
          const total = bs.reduce((s, b) => s + b.cents, 0);
          const kind: DiffKind = total === e.cents ? "none" : slip(total, e.cents) !== "unknown" ? slip(total, e.cents) : Math.abs(total) < want ? "unpaid" : "unknown";
          const hits = bs.filter(b => b.refs.includes(e.refNo)).length;
          const partWords = bs.filter(b => b.part != null).length;
          if (bs.length === 1 && !(hits || (noted && this.names.odds(bs[0], who) > 0))) return;
          let s = 3 + (kind === "none" ? EXACT - luck : SLIP[kind]) - 2.5 * bs.length + 1.5;
          s += hits * 6 + partWords * 3.5 + (noted ? 5 : 0);
          const facts: string[] = [], doubts: string[] = [];
          const span = bs[bs.length - 1].day - e.day;
          s += lagCost(bs[0].day - e.day, 20) + (span > 75 ? -0.06 * (span - 75) : 0);
          if (kind === "none") facts.push(`the ${bs.length} payments add up to ${money(want)} to the cent`);
          if (hits) facts.push(hits === bs.length ? `each carries the invoice number, ${e.refNo}` : `${hits === 1 ? "one of them carries" : hits + " of them carry"} the invoice number, ${e.refNo}`);
          if (partWords) facts.push(`the bank calls it ${bs.filter(b => b.part != null).map(b => "part " + b.part).join(" and ")}`);
          if (noted) facts.push(`the books say “${e.note}”`);
          if (kind === "unpaid") doubts.push(`${money(want - Math.abs(total))} of it never came`);
          if (kind === "unpaid" && this.y.lastDay - bs[bs.length - 1].day > 60) s -= 2;
          const c = this.make(bs.map(b => b.idx), [e.idx], s, kind === "none" || kind === "unpaid" ? "parts" : "typo", facts, doubts, kind);
          if (c.value > 0) out.push(c);
        };
        for (const p of sums(usable.map(b => ({ i: b.idx, c: Math.abs(b.cents) })), want, 2, 4, 60)) add(p.map(i => bank[i]), lnChoose(usable.length, p.length) * 0.9 + (noted || p.some(i => bank[i].refs.length || bank[i].part) ? 0 : 1.5));
        if (named.length > 1) add(named, 0);
        if (named.length === 1 && (noted || named[0].part != null)) add(named, 0);
        // pieces that add up to an amount that was typed wrong
        const seeds = [...named, ...(noted ? free : free.filter(b => b.part != null))];
        for (const a of seeds) for (const b of [...named, ...free]) if (b !== a) {
          const t = a.cents + b.cents;
          if (t !== e.cents && slip(t, e.cents) !== "unknown") add([a, b], Math.log(Math.max(1, lines.length)));
        }
      }
    }
    return out;
  }

  /** Checks we wrote, transfers, standing orders, direct debits, refunds, wages, expenses. */
  moneyOut(): Candidate[] {
    const out: Candidate[] = [];
    const { bank, books } = this.y;
    const outs = books.filter(e => e.group !== "card" && e.group !== "receipt");
    for (const b of bank) {
      if (b.cents > 0 && b.type !== "refund" && b.type !== "other") continue;
      if (b.type === "customer" || b.type === "deposit" || b.type === "card") continue;
      if (b.type === "check") {
        for (const e of outs) {
          const same = e.checkNo === b.checkNo;
          if (!same && !(e.checkNo && e.cents === b.cents)) continue;
          const k = slip(b.cents, e.cents), lag = b.day - e.day;
          let s = same ? 9 : -3;
          const facts = [], doubts = [];
          s += k === "none" ? EXACT : SLIP[k];
          if (same) facts.push(`check ${b.checkNo} is the number in the books`); else {
            const near = slip(Number(b.checkNo), Number(e.checkNo)) !== "unknown";
            s += near ? 2 : -3; doubts.push(`the bank says check ${b.checkNo}, the books say check ${e.checkNo}`);
            if (bank.some(x => x.checkNo === e.checkNo && slip(x.cents, e.cents) !== "unknown")) s -= 8;
            if (outs.some(x => x.checkNo === b.checkNo && slip(b.cents, x.cents) !== "unknown")) s -= 8;
          }
          if (k === "none") facts.push(`the same amount, ${money(Math.abs(b.cents))}`);
          if (lag < -2) { s -= 4; doubts.push(`cashed ${-lag} days before it was written down`); }
          if (lag > 200) s -= 2;
          const c = this.make([b.idx], [e.idx], s, k === "none" ? "check" : "typo", facts, doubts, k);
          if (c.value > 0) out.push(c);
        }
        continue;
      }
      const group = b.type === "wages" ? "wages" : b.type === "refund" ? "refund" : null;
      const whos = new Set(outs.filter(e => (group ? e.group === group : true)).map(e => e.who));
      for (const who of whos) {
        const name = b.type === "wages" ? 3 : b.type === "charge" || b.type === "interest" ? 0 : this.names.odds(b, who);
        if (name <= -14) continue;
        const pool = outs.filter(e => e.who === who && (!group || e.group === group));
        const near = pool.filter(e => b.day - e.day >= -10 && b.day - e.day <= 45 && !e.checkNo);
        const seen = new Set<string>();
        const add = (es: Entry[], luck: number) => {
          const key = es.map(e => e.idx).sort((a, z) => a - z).join(); if (seen.has(key)) return; seen.add(key);
          const total = es.reduce((s, e) => s + e.cents, 0);
          const { kind, at } = this.diffKind(b, b.cents, es);
          let s = name + (kind === "none" ? EXACT - luck : SLIP[kind]);
          const facts: string[] = [], doubts: string[] = [];
          if (b.name && name >= 3 && b.type !== "wages") facts.push(`${b.name} is ${who}`);
          if (kind === "none") facts.unshift(es.length > 1 ? `the ${es.length} entries add up to ${money(Math.abs(total))} to the cent` : `the same amount, ${money(Math.abs(total))}`);
          if (es.length > 1) s -= 1.2 + 0.4 * es.length;
          if (b.refs.length) for (const e of es) s += b.refs.includes(e.refNo) ? 6 : -4;
          for (const e of es) {
            const lag = b.day - e.day; s += lagCost(lag, 10);
            if (e.checkNo) { s -= 7; doubts.push(`the books say it was paid by check ${e.checkNo}`); }
            if (lag > 30) doubts.push(`${e.id} was written down ${lag} days before`); else if (lag < -3) doubts.push(`${e.id} was written down ${-lag} days after`);
          }
          if (name < 0) doubts.push(`the bank says ${b.name}, the books say ${who}`);
          const rule: Rule = kind !== "none" ? (kind === "unknown" ? "loose" : "typo") : es.length > 1 ? "several" : b.type === "wages" ? "wages" : b.type === "refund" ? "refund" : b.type === "transfer" ? (es[0].group === "expenses" ? "expenses" : "transfer") : "regular";
          const c = this.make([b.idx], es.map(e => e.idx).sort((a, z) => a - z), s, rule, facts, doubts, kind);
          if (c.value > 0) out.push(c);
        };
        for (const e of pool) if (e.cents === b.cents && Math.abs(b.day - e.day) < 120) add([e], 0.3);
        if (name > 0 && (b.type === "transfer" || b.type === "debit" || b.type === "standing" || b.type === "other"))
          for (const p of sums(near.map(e => ({ i: e.idx, c: -e.cents })), -b.cents, 2, 6, 60)) add(p.map(i => books[i]), lnChoose(near.length, p.length) * 0.9);
        if (name > 0) for (const e of near) if (e.cents !== b.cents) {
          const k = this.diffKind(b, b.cents, [e]).kind;
          // rent, wages and the electricity come once a month, so the month itself is the evidence
          const monthly = (b.type === "wages" || b.type === "standing" || b.type === "debit" || b.type === "refund") && Math.abs(b.day - e.day) < 8;
          if (k !== "unknown" || monthly) add([e], 0);
        }
      }
    }
    return out;
  }

  /** The fee as a share of the week plus so much for every entry, found from the weeks themselves. */
  static fee(y: Year): Fee | null {
    const pts: { net: number; n: number; gap: number }[] = [];
    for (const b of y.bank) if (b.type === "card" && b.week != null) {
      const es = y.books.filter(e => e.group === "card" && e.day >= b.week! && e.day < b.week! + 7);
      const net = es.reduce((s, e) => s + e.cents, 0);
      if (es.length) pts.push({ net, n: es.length, gap: net - b.cents });
    }
    let best: Fee | null = null;
    const score = (rate: number, each: number) => pts.filter(p => Math.abs(p.net * rate + each * p.n - p.gap) <= 1.01).length;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const a = pts[i], b = pts[j], det = a.net * b.n - b.net * a.n;
      if (Math.abs(det) < 1e4) continue;
      const rate = Math.round(((a.gap * b.n - b.gap * a.n) / det) * 1e4) / 1e4;
      const each = Math.round((a.gap - rate * a.net) / a.n);
      if (rate < 0 || rate > 0.08 || each < 0 || each > 200) continue;
      for (const e of [each - 1, each, each + 1, 0]) { if (e < 0) continue; const s = score(rate, e); if (!best || s > best.exact) best = { rate, each: e, weeks: pts.length, exact: s }; }
    }
    if (best && best.exact >= Math.max(4, pts.length * 0.35)) return best;
    // otherwise a plain share of the week, whatever the middle of them is
    const rs = pts.map(p => p.gap / p.net).filter(r => r >= 0 && r < 0.1).sort((a, b) => a - b);
    return rs.length ? { rate: rs[rs.length >> 1], each: 0, weeks: pts.length, exact: 0 } : null;
  }

  cards(fee: Fee | null): Candidate[] {
    const out: Candidate[] = [];
    if (!fee) return out;
    const { bank, books } = this.y;
    const expect = (es: Entry[]) => { const net = es.reduce((s, e) => s + e.cents, 0); return Math.round(net - net * fee.rate - fee.each * es.length); };
    const tol = fee.exact ? 2 : 0;
    const feeText = fee.exact ? `${(fee.rate * 100).toFixed(2).replace(/0$/, "").replace(/\.0$/, "")}%${fee.each ? ` and ${fee.each} cents an entry` : ""}` : `about ${(fee.rate * 100).toFixed(1)}%`;
    for (const b of bank) {
      if (b.type !== "card") continue;
      const monday = b.week ?? b.day - weekday(b.day) - 7;
      const week = books.filter(e => e.group === "card" && e.day >= monday && e.day < monday + 7);
      if (!week.length) continue;
      const span = `${shortDate(monday)} to ${shortDate(monday + 5)}`;
      const fits = (es: Entry[]) => fee.exact ? Math.abs(expect(es) - b.cents) <= tol : Math.abs(expect(es) - b.cents) <= Math.max(300, 0.004 * b.cents);
      const add = (es: Entry[], s: number, kind: DiffKind, facts: string[], doubts: string[], at?: Entry) => {
        const c = this.make([b.idx], es.map(e => e.idx).sort((x, z) => x - z), s, kind === "card-fee" ? "card" : "typo", facts, doubts, kind); out.push(c);
      };
      const base = [`the ${week.length} card entries from ${span}`, `the gap is exactly the card company's fee: ${feeText}`];
      if (fits(week)) { add(week, 14, "card-fee", base, []); continue; }
      // something in this week is off: look for the one thing that puts it right
      let solved = false;
      const others = books.filter(e => e.group === "card" && !week.includes(e) && e.day >= monday - 8 && e.day < monday + 15);
      for (const e of week) {                       // one too many
        const rest = week.filter(x => x !== e);
        if (rest.length && fits(rest)) {
          const twin = rest.find(x => x.cents === e.cents && x.kind === e.kind);
          add(rest, twin ? 12 : 7, "card-fee", [`the card entries from ${span}`, `without ${e.id} the gap is exactly the card company's fee`], [twin ? `${e.id} says the same as ${twin.id}` : `${e.id} does not fit in this week`]); solved = true;
        }
      }
      for (const e of others) if (fits([...week, e])) { // one that was written down in the wrong week
        add([...week, e], 6, "card-fee", [`the card entries from ${span} and ${e.id}`, `with it the gap is exactly the card company's fee`], [`${e.id} is dated ${shortDate(e.day)}, outside the week`]); solved = true;
      }
      for (const e of week) {                       // one typed wrong
        const net = week.reduce((s, x) => s + x.cents, 0);
        const right = Math.round((b.cents + fee.each * week.length) / (1 - fee.rate)) - (net - e.cents);
        for (const r of [right - 1, right, right + 1]) {
          const k = slip(r, e.cents);
          if (k === "unknown" || k === "none") continue;
          const fixed = week.map(x => (x === e ? { ...e, cents: r } : x));
          if (fee.exact && Math.abs(expect(fixed) - b.cents) > 1) continue;
          add(week, 11 + SLIP[k], k, [`the ${week.length} card entries from ${span}`, `with ${money(r)} for ${e.id} in place of ${money(e.cents)} the gap is exactly the fee`], [], e); solved = true; break;
        }
      }
      if (!solved || true) add(week, solved ? 4 : 10, "unknown", [`the ${week.length} card entries from ${span}`], [`the gap is ${money(week.reduce((s, x) => s + x.cents, 0) - b.cents)}, and the fee would be ${money(week.reduce((s, x) => s + x.cents, 0) - expect(week))}`]);
    }
    return out;
  }

  /**
   * What is still open when everything that fits has been matched. The pile is small by now, so a sum that is
   * one slip away from the payment means something here, where it would have meant nothing at the start.
   */
  leftovers(bankOpen: number[], booksOpen: number[]): Candidate[] {
    const out: Candidate[] = [];
    const { bank, books } = this.y;
    for (const i of bankOpen) {
      const b = bank[i], sign = Math.sign(b.cents); if (b.type === "charge" || b.type === "interest" || b.type === "card" || b.type === "check") continue;
      const pool = booksOpen.map(k => books[k]).filter(e => Math.sign(e.cents) === sign && e.group !== "card" && b.day - e.day >= -45 && b.day - e.day <= 80
        && (b.type === "deposit" ? e.group === "receipt" : this.names.odds(b, e.who) > 0) && (!b.refs.length || true));
      const by = new Map<string, Entry[]>(); for (const e of pool) { const k = b.type === "deposit" ? "" : e.who; by.set(k, [...(by.get(k) ?? []), e]); }
      for (const es of by.values()) {
        const cap = b.type === "deposit" && (b.count ?? 9) <= 5 ? 20 : 14, use = es.length > cap ? [...es].sort((x, z) => Math.abs(b.day - x.day) - Math.abs(b.day - z.day)).slice(0, cap) : es;
        const n = b.count ?? (b.refs.length > 1 ? b.refs.length : null), lo = n ?? 1, hi = n ?? 4, pick: Entry[] = []; let tried = 0;
        const found: { es: Entry[]; k: DiffKind; at: Entry }[] = [];
        const go = (from: number, sum: number) => {
          if (pick.length >= lo) { tried++; const d = sum - b.cents; if (d) { let best: { k: DiffKind; at: Entry } | null = null; for (const e of pick) { const k = slip(e.cents - d, e.cents); if (k !== "unknown" && k !== "none" && (!best || SLIP[k] > SLIP[best.k])) best = { k, at: e }; } if (best) found.push({ es: [...pick], ...best }); } else found.push({ es: [...pick], k: "none", at: pick[0] }); }
          if (pick.length === hi) return;
          for (let j = from; j < use.length; j++) { pick.push(use[j]); go(j + 1, sum + use[j].cents); pick.pop(); }
        };
        go(0, 0);
        for (const f of found) {
          const total = f.es.reduce((s, e) => s + e.cents, 0), named = f.es.filter(e => b.refs.includes(e.refNo)).length;
          let s = 3 + (f.k === "none" ? EXACT : SLIP[f.k]) - 0.8 * Math.log(Math.max(1, tried)) - 0.4 * f.es.length + named * 6 - (b.refs.length && !named ? 6 : 0) + (n != null ? 2 : 0);
          for (const e of f.es) { s += lagCost(b.day - e.day, b.type === "deposit" ? 22 : 12); if (b.type === "deposit" ? e.note === "check" : false) s += 2; if (e.checkNo) s -= 7; if (b.type === "customer" && e.note === "check") s -= 3; if (f.k !== "none" && (b.day - e.day > 30 || b.day - e.day < -5)) s -= 4; }
          const facts = [f.k === "none" ? (f.es.length > 1 ? `the ${f.es.length} entries add up to ${money(Math.abs(total))} to the cent` : `the same amount, ${money(Math.abs(total))}`) : f.es.length > 1 ? `the ${f.es.length} entries come to ${money(Math.abs(total))}, and with ${f.at.id} put right, to the cent` : `one slip away from the amount at the bank`, b.name ? `${b.name} is ${f.es[0].who}` : `as many checks as the bank counted`, "nothing else is left that fits"];
          const c = this.make([b.idx], f.es.map(e => e.idx).sort((x, z) => x - z), s, f.k === "none" ? (b.type === "deposit" ? "deposit" : f.es.length > 1 ? "several" : "name") : "typo", facts, f.es.filter(e => b.day - e.day > 30 || b.day - e.day < -3).map(e => `${e.id} is dated ${shortDate(e.day)}, far from the payment`), f.k);
          if (c.value > 0) out.push(c);
        }
      }
    }
    // a bill or invoice that came in pieces, typed wrong, or not all here by the end of the year
    for (const k of booksOpen) {
      const e = books[k]; if (e.group !== "receipt" && e.group !== "bill") continue;
      const sign = Math.sign(e.cents), want = Math.abs(e.cents), noted = /part/i.test(e.note);
      const lines = bankOpen.map(i => bank[i]).filter(b => Math.sign(b.cents) === sign && (b.type === "customer" || b.type === "transfer") && b.day >= e.day - 4 && b.day <= e.day + 110 && this.names.odds(b, e.who) > 0 && (!b.refs.length || b.refs.join() === e.refNo) && b.count == null).slice(0, 12);
      const add = (bs: BankLine[], luck: number) => {
        const total = bs.reduce((s, b) => s + b.cents, 0), kd = slip(total, e.cents), short = Math.abs(total) < want;
        const said = bs.filter(b => b.refs.length || b.part != null).length, late = this.y.lastDay - bs[bs.length - 1].day, near = late < 50;
        if (kd === "none" || (bs.length === 1 && kd !== "unknown")) return;
        // the first half of something whose second half falls in January: nothing says so but the name and the week
        const bare = kd === "unknown" && short && bs.length === 1 && !noted && !said && late < 30 && bs[0].day >= e.day && bs[0].day - e.day <= 12 && (bs[0].cents % 500 === 0 || this.y.lastDay - e.day > 8);
        if (kd === "unknown" && !bare && !(short && (noted || said) && (near || bs.length > 1 || said))) return;
        const kind: DiffKind = kd === "unknown" ? "unpaid" : kd;
        let s = 3 + (bare ? -11 + (bs[0].cents % 500 === 0 ? 1.5 : 0) + (5 - this.openBooks[e.idx]) * 0.8 : kind === "unpaid" ? (near ? -0.5 : -4) : SLIP[kind] - luck) + said * 5 + (noted ? 4 : 0) - (bs.length - 1);
        s += lagCost(bs[0].day - e.day, 20);
        const c = this.make(bs.map(b => b.idx), [e.idx], s, kind === "unpaid" ? "parts" : "typo", [kind === "unpaid" ? `less than the whole, and ${noted ? `the books say “${e.note}”` : bare ? "and the year ends soon after" : "the bank line says it is a part"}` : `the ${bs.length} payments come to ${money(Math.abs(total))}, one slip away from what was written down`, `${bs[0].name} is ${e.who}`, "nothing else is left that fits"], kind === "unpaid" ? [near ? "the rest may have come in January" : "the rest never came"] : [], kind);
        if (c.value > 0) out.push(c);
      };
      const N = lines.length;
      for (let i = 0; i < N; i++) { add([lines[i]], 0); for (let j = i + 1; j < N; j++) { add([lines[i], lines[j]], 0.8 * Math.log(Math.max(1, N - 1))); for (let m = j + 1; m < N; m++) add([lines[i], lines[j], lines[m]], 0.8 * Math.log(Math.max(1, (N - 1) * (N - 2) / 2))); } }
    }
    return out;
  }

  /** Checks from the drawer, taken to the bank together. `free` says how spoken for an entry already is. */
  deposits(free: (e: Entry) => number): Candidate[] {
    const out: Candidate[] = [];
    const { bank, books } = this.y;
    for (const b of bank) {
      if (b.type !== "deposit") continue;
      const pool = books.filter(e => e.group === "receipt" && b.day - e.day >= -3 && b.day - e.day <= 45 && free(e) < 7);
      const recent = pool.filter(e => b.day - e.day <= 24);
      const n = b.count;
      const seen = new Set<string>();
      const add = (es: Entry[], luck: number, kind: DiffKind, at?: Entry) => {
        const key = es.map(e => e.idx).sort((x, z) => x - z).join(); if (seen.has(key)) return; seen.add(key);
        let s = (kind === "none" ? EXACT + 1.5 - luck : SLIP[kind] - luck - 2) + (n != null ? 2 : 0) + 2;
        const noted = es.filter(e => e.note === "check").length;
        s += noted * 2 - es.reduce((t, e) => t + 0.25 * Math.max(0, free(e)), 0);
        for (const e of es) s += lagCost(b.day - e.day, 22) - (b.day < e.day ? 1.5 : 0);
        const facts = [es.length === 1 ? `one check for ${money(b.cents)}, and this is the only amount like it still open` : `${es.length} checks that add up to ${money(b.cents)}${kind === "none" ? " to the cent" : ""}`, `none of them came any other way`];
        if (noted) facts.push(noted === es.length ? (noted === 1 ? `the books say “check”` : `the books say “check” at each`) : `the books say “check” at ${noted} of them`);
        const c = this.make([b.idx], es.map(e => e.idx).sort((x, z) => x - z), s, kind === "none" ? "deposit" : "typo", facts, [], kind);
        if (c.value > 0) out.push(c);
      };
      const lo = n ?? 1, hi = n ?? 5;
      const asItems = (es: Entry[]) => es.map(e => ({ i: e.idx, c: e.cents }));
      const found = sums(asItems(pool), b.cents, lo, hi, 800);
      for (const p of found) add(p.map(i => books[i]), lnChoose(Math.max(recent.length, p.length), p.length) * 0.35, "none");
      // a check typed wrong: the others are right, one is a slip away
      if (n != null && n <= 5) {
        const use = recent.length > 26 ? [...recent].sort((x, z) => free(x) - free(z)).slice(0, 26) : recent;
        const pick: Entry[] = [];
        const go = (from: number, sum: number) => {
          if (pick.length === n) {
            const d = sum - b.cents; if (!d || Math.abs(d) > b.cents) return;
            for (const e of pick) { const k = slip(e.cents - d, e.cents); if (k === "swapped" || k === "decimal" || (k === "digit" && n <= 2)) { add([...pick], lnChoose(use.length, n) * 0.5 + (k === "digit" ? 2 : 0), k, e); break; } }
            return;
          }
          for (let i = from; i < use.length; i++) { pick.push(use[i]); go(i + 1, sum + use[i].cents); pick.pop(); }
        };
        if (lnChoose(use.length, n) < 11) go(0, 0);
      }
    }
    return out;
  }
}
