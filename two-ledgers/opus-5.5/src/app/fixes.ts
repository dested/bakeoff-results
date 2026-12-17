// What has to be written, struck or changed in the books so that they come to what they should.
// Added up, these are exactly the way from the books as they stand to the books put right.
import type { Book, Group } from "./state.ts";
import { cap } from "../engine/explain.ts";

export interface Fix { act: "Change" | "Change the date" | "Strike" | "Write down"; id: string; date: string; kind: string; who: string; ref: string; old?: number; cents: number; delta: number; why: string; when?: string }

export const nice = (s: string) => cap(s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()));
export function fixes(B: Book): { single: Fix[]; regular: { id: string; name: string; what: string; lines: Fix[] }[]; total: number } {
  const r = B.totals().rows, single: Fix[] = [];
  const line = (i: number, kind: string, ref = ""): Fix => { const b = B.bank(i), s = B.atBank[i]; return { act: "Write down", id: b.id, date: b.date, kind, who: B.w.names.who(b) ?? (b.name ? nice(b.name) : "The bank"), ref: ref || b.refs.map(x => "INV " + x).join(", "), cents: b.cents, delta: b.cents, why: s?.why ?? "" }; };
  const part = (g: Group, kind: string, who: string, cents: number, ref = ""): Fix => { const b = B.bank(g.bank[0]); return { act: "Write down", id: b.id, date: b.date, kind, who, ref, cents, delta: cents, why: g.why }; };
  for (const g of r.typed) { const e = B.entry(g.fix?.at ?? g.match?.slips?.[0]?.at ?? g.books[0]), d = B.slipOf(g), known = g.fix || g.match?.slips?.length || g.books.length === 1;
    if (!known) { single.push({ act: "Change", id: `one of ${g.books.length}`, date: e.date, kind: e.kind, who: new Set(g.books.map(i => B.entry(i).who)).size > 1 ? "several" : e.who, ref: B.bookIds(g.books).join(", "), cents: d, delta: d, why: `${g.why} Orla did not say which of these entries is wrong.` }); continue; }
    single.push({ act: "Change", id: e.id, date: e.date, kind: e.kind, who: e.who, ref: e.ref, old: e.cents, cents: e.cents + d, delta: d, why: g.why }); }
  for (const g of B.groups.values()) if (g.date) { const e = B.entry(g.date.at); single.push({ act: "Change the date", id: e.id, date: e.date, kind: e.kind, who: e.who, ref: e.ref, cents: e.cents, delta: 0, why: g.why, when: new Date(g.date.day * 864e5).toISOString().slice(0, 10) }); }
  for (const i of [...r.twice, ...r.never]) { const e = B.entry(i); single.push({ act: "Strike", id: e.id, date: e.date, kind: e.kind, who: e.who, ref: e.ref, cents: e.cents, delta: -e.cents, why: B.atBooks[i]!.why }); }
  for (const i of r.missing) single.push(line(i, B.bank(i).cents > 0 ? "invoice paid" : "bill paid"));
  for (const i of r.paidTwice) single.push(line(i, B.bank(i).cents < 0 ? "paid twice" : "paid to us twice"));
  for (const g of r.owed) { const e = B.entry(g.books[0]), less = Math.abs(g.books.reduce((s, i) => s + B.entry(i).cents, 0)) > Math.abs(g.bank.reduce((s, i) => s + B.bank(i).cents, 0)); single.push(part(g, e.cents > 0 ? (less ? "still owed to us" : "paid too much") : less ? "still to pay" : "we paid too much", e.who, g.diff, e.ref)); }
  const regular: { id: string; name: string; what: string; lines: Fix[] }[] = [];
  for (const nm of new Set(r.subscription.map(i => B.bank(i).name))) { const xs = r.subscription.filter(i => B.bank(i).name === nm); regular.push({ id: "sub" + nm, name: nice(nm), what: B.bank(xs[0]).type === "debit" ? "direct debit" : "regular payment", lines: xs.map(i => line(i, "bill paid", "direct debit")) }); }
  const push = (id: string, name: string, what: string, lines: Fix[]) => { if (lines.length) regular.push({ id, name, what, lines }); };
  push("charge", "The bank", "account charge", r.charge.map(i => line(i, "bank charge"))); push("interest", "The bank", "interest", r.interest.map(i => line(i, "interest")));
  push("cardfee", "The card company", "fee", r.cardFee.map(g => part(g, "card fee", "The card company", B.feeOf(g)))); push("bankfee", "The bank", "fee kept on a payment", r.bankFee.map(g => part(g, "bank fee", "The bank", g.diff, B.entry(g.books[0]).ref)));
  const all = [...single, ...regular.flatMap(x => x.lines)];
  return { single, regular, total: all.reduce((s, f) => s + f.delta, 0) };
}
