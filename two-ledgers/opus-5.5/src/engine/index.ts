import { readYear } from "./parse.ts";
import { learnNames, type NameBook } from "./names.ts";
import { Finder, type Fee } from "./candidates.ts";
import { best, components, solve } from "./solve.ts";
import { classifyLoose, dateWords, sameBank, whyMatch } from "./explain.ts";
import { lookFurther } from "./findings.ts";
import type { Candidate, Finding, Loose, Match, Year } from "./types.ts";

export interface Worked { y: Year; names: NameBook; finder: Finder; fee: Fee | null; cands: Candidate[]; matches: Match[]; loose: Loose[]; findings: Finding[] }

export const SURE = 5;   // log-odds: about 150 to 1 against the next best story

export function reconcile(bankCsv: string, booksCsv: string): Worked {
  const y = readYear(bankCsv, booksCsv);
  const names = learnNames(y.bank, y.books);
  const finder = new Finder(y, names);
  const fee = Finder.fee(y);
  const nb = y.bank.length;
  const base = [...finder.customers(), ...finder.parts(), ...finder.moneyOut(), ...finder.cards(fee)];
  const first = solve(base, nb, false);
  const spoken = new Map<number, number>();
  for (const k of first.chosen) if (base[k].diffKind === "none") for (const e of base[k].books) spoken.set(e, first.margin.get(k)!);
  let cands = [...base, ...finder.deposits(e => spoken.get(e.idx) ?? 0)], s = solve(cands, nb);
  {
    // a match that leaves part of the money unexplained does not count as settled: its lines are looked at again
    const firm = s.chosen.filter(k => !["unpaid", "unknown", "digit", "missing"].includes(cands[k].diffKind));
    const b1 = new Set(firm.flatMap(k => cands[k].bank)), e1 = new Set(firm.flatMap(k => cands[k].books));
    const known = new Set(cands.filter(c => c.diffKind !== "unknown").map(c => c.bank.join() + "|" + c.books.join()));
    const more = finder.leftovers(y.bank.filter(b => !b1.has(b.idx)).map(b => b.idx), y.books.filter(e => !e1.has(e.idx)).map(e => e.idx)).filter(c => !known.has(c.bank.join() + "|" + c.books.join()));
    if (more.length) { cands = [...cands, ...more]; s = solve(cands, nb); }
  }

  const usedB = new Set(s.chosen.flatMap(k => cands[k].bank)), usedE = new Set(s.chosen.flatMap(k => cands[k].books));
  const touch = new Map<number, number[]>();
  cands.forEach((c, k) => { for (const i of [...c.bank, ...c.books.map(e => e + nb)]) { const l = touch.get(i); if (l) l.push(k); else touch.set(i, [k]); } });
  // Which of two identical lines is used does not matter, so it must not count as doubt.
  const swapTwin = (c: Candidate, k: Candidate) => {
    if (c.bank.length !== k.bank.length || c.books.length !== k.books.length) return false;
    const db = k.bank.filter(i => !c.bank.includes(i)), db2 = c.bank.filter(i => !k.bank.includes(i));
    const de = k.books.filter(i => !c.books.includes(i)), de2 = c.books.filter(i => !k.books.includes(i));
    return db.length + de.length > 0 && db.every((i, n) => !usedB.has(db2[n]) && sameBank(y.bank[i], y.bank[db2[n]]))
      && de.every((i, n) => !usedE.has(de2[n]) && y.books[i].who === y.books[de2[n]].who && y.books[i].refNo === y.books[de2[n]].refNo && y.books[i].cents === y.books[de2[n]].cents && y.books[i].group === y.books[de2[n]].group);
  };
  const comps = components(cands, nb), compOf = new Map<number, number>();
  comps.forEach((c, i) => c.cands.forEach(k => compOf.set(k, i)));
  const matches: Match[] = s.chosen.map(k => {
    const c = cands[k]; c.slips = finder.slips(c, fee); if (c.slips.length) c.diffKind = c.slips[0].kind;
    const near = [...new Set([...c.bank, ...c.books.map(e => e + nb)].flatMap(i => touch.get(i)!))].filter(x => x !== k);
    const twins = near.filter(x => swapTwin(cands[x], c));
    let margin = s.margin.get(k)!;
    if (twins.length && margin < SURE * 2) {
      const list = comps[compOf.get(k)!].cands;
      const ban = new Set([k, ...twins]);
      margin = best(cands, list, nb).value - best(cands, list.filter(x => !ban.has(x)), nb).value;
    }
    const rivals = near.filter(x => !twins.includes(x) && !(cands[x].rule === "parts" && cands[x].diffKind === "unpaid" && cands[x].bank.every(b => c.bank.includes(b))))
      .map(x => cands[x]).sort((a, b) => b.value - a.value).slice(0, 4);
    for (const r of rivals) r.slips ??= finder.slips(r, fee);
    const settled = c.diffKind === "none" || c.diffKind === "card-fee" || c.diffKind === "bank-fee";
    const dateOff = finder.dateOff(c);
    return { ...c, margin, dateOff, sure: margin >= SURE && settled, rivals, why: dateOff ? `${whyMatch(y, { ...c, doubts: [] }, fee)} ${dateWords(y, dateOff)}` : whyMatch(y, c, fee) };
  }).sort((a, b) => a.bank[0] - b.bank[0]);
  const loose = classifyLoose(y, matches, names);
  for (const l of loose) l.rivals = (touch.get(l.side === "bank" ? l.idx : l.idx + nb) ?? []).map(k => cands[k]).sort((a, b) => b.value - a.value).slice(0, 4);
  for (const l of loose) for (const r of l.rivals) r.slips ??= finder.slips(r, fee);
  const findings = lookFurther(y, matches, loose, names);
  return { y, names, finder, fee, cands, matches, loose, findings };
}

/** The answer as a file. */
export function toFile(w: Worked) {
  const { y } = w;
  return {
    matches: w.matches.map(m => ({ bank: m.bank.map(i => y.bank[i].id), books: m.books.map(i => y.books[i].id), difference_cents: m.diff, why: m.why })),
    only_in_bank: w.loose.filter(l => l.side === "bank").map(l => ({ id: y.bank[l.idx].id, why: l.why })),
    only_in_books: w.loose.filter(l => l.side === "books").map(l => ({ id: y.books[l.idx].id, why: l.why })),
    tell_the_owner: w.findings.filter(f => f.level === "tell").map(f => ({ bank: f.bank.map(i => y.bank[i].id), books: f.books.map(i => y.books[i].id), why: f.why })),
  };
}
