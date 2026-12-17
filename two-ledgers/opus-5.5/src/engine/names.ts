import type { BankLine, Entry, NameLink } from "./types.ts";

const STOP = new Set(["the", "of", "and", "co", "company", "inc", "llc", "ltd", "dr", "mr", "mrs", "ms", "st", "a", "an"]);
export const words = (s: string): string[] => s.toLowerCase().replace(/['’`.]/g, "").split(/[^a-z0-9]+/).filter(Boolean);

/** How much two names look alike, 0 to 1. Banks cut names short, so "PENHALLOW AUCT" is as good as "Penhallow Auctions". */
export function looksLike(bankName: string, who: string): number {
  const a = words(bankName), b = words(who);
  if (!a.length || !b.length) return 0;
  let got = 0, all = 0;
  for (const t of a) {
    const w = STOP.has(t) ? 0.4 : t.length === 1 ? 0.5 : Math.min(t.length, 7);
    all += w;
    let best = 0;
    for (const u of b) {
      if (t === u) best = Math.max(best, 1);
      else if (t.length === 1 || u.length === 1) best = Math.max(best, t[0] === u[0] ? 0.8 : 0);
      else if (t.length >= 3 && u.startsWith(t)) best = Math.max(best, t.length >= 4 ? 0.95 : 0.8);
      else if (u.length >= 3 && t.startsWith(u)) best = Math.max(best, 0.8);
      else if (consonants(t) === consonants(u) && t[0] === u[0]) best = Math.max(best, 0.7);
      else if (t.length >= 3 && t[0] === u[0] && isSubsequence(t, u)) best = Math.max(best, 0.6);
    }
    got += w * best;
  }
  // the part of the bindery's own name that the bank leaves out counts a little
  const left = b.filter(u => !STOP.has(u) && !a.some(t => t[0] === u[0])).length;
  return Math.max(0, got / all - 0.05 * left);
}
const consonants = (s: string) => s.replace(/[aeiou]/g, "").replace(/s$/, "");
function isSubsequence(a: string, b: string) { let i = 0; for (const c of b) if (c === a[i]) i++; return i === a.length; }

export interface NameBook {
  /** log-odds that the one this bank line names is this party */
  odds(b: BankLine, who: string): number;
  who(b: BankLine): string | null;
  links: NameLink[];
}

/** Money we send and money we get are learned apart: "I THORNBURY" may pay an invoice and be another I. Thornbury who works here. */
const way = (b: BankLine) => (b.cents < 0 && b.type !== "refund" ? "out " : "in ") + b.name;

/**
 * Works out who is behind every name the bank prints. Likeness is a hint, and it can mislead
 * ("BIRCH GROUP" is not Birchmere). Invoice numbers and exact amounts settle it.
 */
export function learnNames(bank: BankLine[], books: Entry[]): NameBook {
  const here = books.filter(e => e.group !== "card" && e.group !== "wages"), ins = new Set(here.filter(e => e.group === "receipt" || e.group === "refund").map(e => e.who)), outs = new Set(here.filter(e => e.group !== "receipt" && e.group !== "refund").map(e => e.who));
  const byRef = new Map<string, Entry[]>(), byAmount = new Map<number, Entry[]>();
  for (const e of here) {
    if (e.group === "receipt") byRef.set(e.refNo, [...(byRef.get(e.refNo) ?? []), e]);
    byAmount.set(e.cents, [...(byAmount.get(e.cents) ?? []), e]);
  }
  const names = new Map<string, BankLine[]>();
  for (const b of bank) if (b.name && b.type !== "wages" && b.type !== "card") names.set(way(b), [...(names.get(way(b)) ?? []), b]);

  const table = new Map<string, Map<string, { s: number; ref: number; amt: number; like: number }>>();
  for (const [key, lines] of names) {
    const people = key.startsWith("in ") ? ins : outs;
    const row = new Map<string, { s: number; ref: number; amt: number; like: number }>();
    for (const who of people) row.set(who, { s: 0, ref: 0, amt: 0, like: looksLike(lines[0].name, who) });
    for (const b of lines) {
      for (const r of b.refs) for (const who of new Set((byRef.get(r) ?? []).map(e => e.who))) { const v = row.get(who); if (v) v.ref++; }
      const same = new Set((byAmount.get(b.cents) ?? []).filter(e => b.day - e.day > -4 && b.day - e.day < 21 && people.has(e.who)).map(e => e.who));
      for (const who of same) row.get(who)!.amt += 1 / same.size;
    }
    for (const v of row.values()) v.s = 9 * v.like ** 2 + 3 * Math.min(v.ref, 8) + 2.2 * Math.min(v.amt, 8);
    table.set(key, row);
  }
  const best = new Map<string, { who: string; s: number; second: number }>();
  for (const [key, row] of table) {
    const o = [...row].sort((a, b) => b[1].s - a[1].s);
    if (o.length) best.set(key, { who: o[0][0], s: o[0][1].s, second: o[1]?.[1].s ?? 0 });
  }
  const links: NameLink[] = [...best].filter(([, b]) => b.s >= 4).map(([key, b]) => {
    const v = table.get(key)!.get(b.who)!, lines = names.get(key)!;
    return { bankName: lines[0].name, who: b.who, score: b.s, byRef: v.ref, named: lines.filter(l => l.refs.some(r => (byRef.get(r) ?? []).some(e => e.who === b.who))).length, byAmount: Math.round(v.amt), lines: lines.length, different: v.like < 0.5 };
  });
  return {
    links,
    who: line => { const b = best.get(way(line)); return b && b.s >= 4 && b.s - b.second > 1 ? b.who : null; },
    odds(line, who) {
      const b = best.get(way(line)), v = table.get(way(line))?.get(who);
      if (!b || !v) return -3;
      const known = b.s >= 4;
      if (!known) return v.like > 0.3 ? 0 : line.type === "debit" ? -14 : -3;
      if (b.who === who) return 3;
      return Math.max(-14, 2 - 1.6 * (b.s - v.s));
    },
  };
}
