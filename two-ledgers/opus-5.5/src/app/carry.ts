// What was on its way when one year ended turns up at the bank in the next, where the books know nothing of it.
import type { Finding, Loose } from "../engine/types.ts";
import type { Worked } from "../engine/index.ts";
import { looksLike } from "../engine/names.ts";
import { sums } from "../engine/amounts.ts";
import { money, shortDate } from "../engine/parse.ts";
import { list } from "../engine/explain.ts";

export interface Carried { id: string; year: number; who: string; ref: string; cents: number; day: number; card: boolean; checkNo: string | null; receipt: boolean }

/** Finds last year's leftovers among the lines without a partner, and says so on each. Changes the loose lines it recognises. */
export function carryOver(w: Worked, before: Carried[]): void {
  if (!before.length) return;
  const { y, names, fee } = w, left = new Set(before), year = before[0].year;
  const own = (l: Loose, cs: Carried[]) => {
    cs.forEach(c => left.delete(c)); l.reason = "last-year-check"; l.sure = true; l.rivals = []; l.twin = undefined;
    l.why = cs[0].card ? `The card takings of ${list(cs.map(c => shortDate(c.day)))} ${year}, less the card company's fee. They were on their way when ${year} ended and belong to that year's books.`
      : `${list(cs.map(c => `${c.ref ? c.ref + ", " : ""}${c.who} (${c.id})`))} ${cs.length > 1 ? "were" : "was"} on ${cs.length > 1 ? "their" : "its"} way when ${year} ended. ${cs.length > 1 ? "They belong" : "It belongs"} to that year's books.`;
  };
  const lines = w.loose.filter(l => l.side === "bank" && !["bank-charge", "interest"].includes(l.reason) && y.bank[l.idx].day < y.firstDay + 120);
  for (const l of lines) {
    const b = y.bank[l.idx], open = [...left].filter(c => Math.sign(c.cents) === Math.sign(b.cents) || c.card);
    if (b.type === "card") {
      const cs = open.filter(c => c.card && b.week != null && c.day >= b.week && c.day < b.week + 7), net = cs.reduce((s, c) => s + c.cents, 0);
      if (cs.length && fee && Math.abs(net - net * fee.rate - fee.each * cs.length - b.cents) < (fee.exact ? 3 : Math.max(300, net * 0.005))) own(l, cs); continue;
    }
    const plain = open.filter(c => !c.card);
    if (b.type === "check") { const c = plain.find(c => c.checkNo === b.checkNo && c.cents === b.cents); if (c) own(l, [c]); continue; }
    if (b.type === "deposit") { const n = b.count ?? 1, rs = plain.filter(c => c.receipt), p = sums(rs.map((c, i) => ({ i, c: c.cents })), b.cents, n, n, 2); if (p.length === 1) own(l, p[0].map(i => rs[i])); continue; }
    const c = plain.find(c => c.cents === b.cents && (names.who(b) === c.who || looksLike(b.name, c.who) > 0.5) && (!b.refs.length || b.refs.some(r => c.ref.includes(r)))); if (c) own(l, [c]);
  }
  const late = [...left].filter(c => !c.card);
  if (late.length) w.findings.push({ id: "late", level: "check", title: `${late.length === 1 ? "Something" : "Some things"} from ${year} never came to the bank`, who: null, bank: [], books: [], cents: late.reduce((s, c) => s + c.cents, 0), quiet: "",
    why: `On December 31, ${year} ${late.length === 1 ? "this was" : "these were"} on ${late.length === 1 ? "its" : "their"} way, and ${y.year}'s bank statement does not have ${late.length === 1 ? "it" : "them"}.`, rests: late.map(c => `${c.id}, ${shortDate(c.day)}, ${c.who}${c.ref ? ", " + c.ref : ""}, ${money(c.cents)}.`), unknown: [], ask: ["Take them out of last year's books, or ask about them."] } satisfies Finding);
}
