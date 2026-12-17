import type { Candidate, DateOff, Entry, Loose, LooseReason, Match, Year } from "./types.ts";
import type { Fee } from "./candidates.ts";
import type { NameBook } from "./names.ts";
import { money, shortDate } from "./parse.ts";
import { slip, slipWords } from "./amounts.ts";

export const list = (xs: string[]): string => xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1];
const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
export const num = (n: number): string => NUM[n] ?? String(n);
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const abs = (c: number) => money(Math.abs(c));

/** One or two sentences that say why these lines belong together and where a difference comes from. */
export function whyMatch(y: Year, c: Candidate, fee: Fee | null): string {
  const bs = c.bank.map(i => y.bank[i]), es = c.books.map(i => y.books[i]);
  const b = bs[0], e = es[0];
  const slips = c.slips ?? [], at: Entry | undefined = slips.length ? y.books[slips[0].at] : undefined;
  /** "E0471 says 181.31 and may have been 182.31", for as many as could be the one. */
  const could = slips.slice(0, 4).map(s => `${y.books[s.at].id} (${abs(y.books[s.at].cents)} for ${abs(s.right)})`).join(", or ") + (slips.length > 4 ? ", or another" : "");
  const bankT = bs.reduce((s, x) => s + x.cents, 0), bookT = es.reduce((s, x) => s + x.cents, 0);
  const ref = e.ref || e.kind;
  const alias = facts(c, / is /);
  const lag = b.day - e.day;
  if (c.rule === "hand") return "Put together by hand.";
  if (b.type === "card") {
    const days = es.length;
    const head = `Card takings of the week from ${shortDate(b.week ?? e.day)}: ${num(days)} ${days === 1 ? "entry" : "entries"}, ${money(bookT)}.`;
    if (c.diffKind === "card-fee") return `${head} The card company kept its fee of ${abs(c.diff)}${fee?.exact ? ` (${pct(fee.rate)}${fee.each ? ` and ${fee.each} cents an entry` : ""})` : ""} and paid the rest.${c.doubts[0] ? ` ${cap(c.doubts[0])}.` : ""}`;
    if (slips.length === 1) return `${head} ${at!.id} says ${money(at!.cents)} and should say ${money(slips[0].right)}: ${slipWords[c.diffKind]}. With that, the gap is the card company's fee to the cent.`;
    if (slips.length) return `${head} One of them was typed wrong, and the amounts alone do not say which: ${could}. With any of these the gap is the card company's fee to the cent.`;
    return `${head} The gap of ${abs(c.diff)} is more than the card company's fee explains.`;
  }
  const slipText = (bank: number, book: number, en: Entry) => `The bank has ${abs(bank)}, the books have ${abs(book)}: ${slipWords[slip(bank, book)]}${es.length > 1 ? ` (${en.id})` : ""}.`;
  const total = `The bank has ${abs(bankT)}, the books have ${abs(bookT)} together. One of them was typed wrong, and the amounts alone do not say which: ${could}.`;
  if (bs.length > 1) {
    const pieces = list(bs.map(x => `${abs(x.cents)} on ${shortDate(x.day)}`));
    const head = `${e.ref || e.who} was paid in ${num(bs.length)} pieces: ${pieces}.`;
    if (c.diff === 0) return `${head} They add up to ${abs(bookT)} to the cent${named(c)}.`;
    if (c.diffKind === "unpaid") return `${head} ${abs(c.diff)} of the ${abs(bookT)} has not come.`;
    return `${head} Together ${abs(bankT)}, and the books have ${abs(bookT)}: ${slipWords[c.diffKind]}.`;
  }
  if (b.type === "deposit") {
    const head = es.length === 1 ? `One check taken to the bank: ${e.ref} from ${e.who}.` : `${cap(num(es.length))} checks taken to the bank together: ${list(es.map(x => `${x.ref} ${abs(x.cents)}`))}.`;
    if (c.diff === 0) return `${head} ${es.length === 1 ? "The same amount" : "They add up to the cent"}, and none of them came any other way.`;
    return `${head} ${slips.length > 1 ? total : at ? slipText(at.cents + c.diff, at.cents, at) : `The bank counted ${abs(bankT)}, the books ${abs(bookT)}.`}`;
  }
  if (c.diffKind === "bank-fee") return `${e.ref} from ${e.who}. The bank kept ${abs(c.diff)} as its fee for money from abroad: ${abs(bookT)} was sent, ${abs(bankT)} arrived.`;
  if (b.type === "check") {
    const head = e.checkNo === b.checkNo ? `Check ${b.checkNo} to ${e.who}` : `The bank says check ${b.checkNo}, the books say check ${e.checkNo}. Same amount, to ${e.who}`;
    return c.diff === 0 ? `${head}, the number and the amount are the same${lag > 45 ? `. It was cashed ${lag} days after it was written` : ""}.` : `${head}. ${slipText(bankT, bookT, e)}`;
  }
  if (c.diffKind === "unpaid") return `A first payment on ${e.ref}: ${abs(bankT)} of ${abs(bookT)} came on ${shortDate(b.day)}, and ${abs(c.diff)} is still missing.`;
  if (es.length > 1) {
    const head = `One payment for ${num(es.length)} ${e.group === "receipt" ? "invoices" : "bills"} ${e.group === "receipt" ? "from" : "to"} ${e.who}: ${list(es.map(x => `${x.ref} ${abs(x.cents)}`))}.`;
    if (c.diff === 0) return `${head} They add up to the cent${b.refs.length ? ", and the bank line names them" : b.count ? `, and the bank says ${b.count} invoices` : ""}.${alias && different(alias) ? ` ${alias}.` : ""}`;
    return `${head} ${slips.length > 1 ? total : at ? slipText(at.cents + c.diff, at.cents, at) : `The bank has ${abs(bankT)}, the books ${abs(bookT)}.`}`;
  }
  if (c.diff !== 0) {
    const head = b.refs.includes(e.refNo) ? `Both sides say ${e.ref} from ${e.who}.` : `${e.ref ? e.ref + " " : ""}${e.group === "receipt" ? "from" : "to"} ${e.who}, ${Math.abs(lag) < 2 ? "the same day or the next" : `${num(Math.abs(lag))} days ${lag > 0 ? "later" : "earlier"} at the bank`}, and nothing else fits either line.`;
    return `${cap(head)} ${slipText(bankT, bookT, e)}`;
  }
  const who = `${e.group === "receipt" || e.cents > 0 ? "from" : "to"} ${e.who}`;
  if (b.refs.includes(e.refNo)) return `Both sides say ${e.ref}, ${abs(bankT)}, ${who}.${alias && different(alias) ? ` ${alias}.` : ""}`;
  if (b.type === "wages") return `Wages for ${e.ref.replace(/^wages\s*/i, "") || "the month"}, the same amount.`;
  const days = lag === 0 ? "the same day" : lag === 1 ? "a day later at the bank" : lag > 0 ? `${num(lag)} days later at the bank` : `${num(-lag)} days earlier at the bank`;
  const odd = c.doubts.length ? ` ${cap(c.doubts[0])}.` : "";
  return `${cap(ref)} ${who}: the same name and the same amount, ${abs(bankT)}, ${days}.${alias && different(alias) ? ` ${alias}.` : ""}${odd}`;
}
export const dateWords = (y: Year, d: DateOff): string => `${y.books[d.at].id} is dated ${shortDate(y.books[d.at].day)}${d.next ? `, and ${d.next}` : ""}. It was probably meant to be ${shortDate(d.day)}.`;
const facts = (c: Candidate, re: RegExp) => c.facts.find(f => re.test(f) && /^[A-Z]/.test(f));
const different = (alias: string) => { const [a, b] = alias.split(" is "); return !b || a.slice(0, 3).toLowerCase() !== b.replace(/^(Dr\. |Town of |Little |St\. )/, "").slice(0, 3).toLowerCase() && !/^[A-Z] /.test(a) && !b.toLowerCase().includes(a.split(" ")[0].toLowerCase()) || /HOLDINGS|LLC|TRUST|GROUP/.test(a) && !b.toLowerCase().includes(a.split(" ")[1]?.toLowerCase() ?? "~"); };
const named = (c: Candidate) => { const f = c.facts.find(x => /carr/.test(x)); return f ? `, and ${f}` : ""; };
export const pct = (r: number) => `${(r * 100).toFixed(2).replace(/0$/, "").replace(/\.0$/, "")}%`;

export const reasonTitle: Record<LooseReason, string> = {
  "last-year-check": "From last year", "bank-charge": "The bank's own charge", interest: "Interest from the bank",
  "not-written-down": "Never written down", "paid-twice": "Paid twice", subscription: "A regular payment nobody wrote down",
  "entered-twice": "Entered twice", "year-end": "Not at the bank yet", "year-end-check": "A check not cashed yet", "year-end-card": "Card takings paid out in January",
  "never-arrived": "The money never came", "never-left": "The money never left", unknown: "Nothing found for it",
};

export function sameBank(a: Year["bank"][number], b: Year["bank"][number]): boolean {
  return a !== b && a.type === b.type && a.name === b.name && a.cents === b.cents && a.acct === b.acct && a.part === b.part && a.checkNo === b.checkNo && Math.abs(a.day - b.day) <= 45
    && (a.refs.join() === b.refs.join() || !a.refs.length || !b.refs.length);
}

export function classifyLoose(y: Year, matches: Match[], names: NameBook): Loose[] {
  const mb = new Map<number, Match>(), me = new Map<number, Match>();
  for (const m of matches) { m.bank.forEach(i => mb.set(i, m)); m.books.forEach(i => me.set(i, m)); }
  const out: Loose[] = [];
  const ourChecks = y.books.filter(e => e.checkNo).map(e => Number(e.checkNo));
  const cashed = matches.map(m => y.bank[m.bank[0]]).filter(b => b.type === "check").map(b => Number(b.checkNo));
  const lowest = Math.min(...(cashed.length ? cashed : ourChecks), Infinity);
  const lone = y.bank.filter(b => !mb.has(b.idx));
  for (const b of lone) {
    let reason: LooseReason = "unknown", why = "", twin: Loose["twin"], sure = true;
    const t = y.bank.find(x => mb.has(x.idx) && sameBank(b, x) && mb.get(x.idx)!.bank.length === 1 && (!b.refs.length || mb.get(x.idx)!.books.some(i => b.refs.includes(y.books[i].refNo))) && b.type !== "standing" && b.type !== "wages");
    const again = lone.filter(x => x.name === b.name && x.type === b.type && b.name);
    const who = names.who(b);
    if (b.type === "charge") { reason = "bank-charge"; why = "The bank's own monthly charge. It was never written down in the books."; }
    else if (b.type === "interest") { reason = "interest"; why = "Interest the bank paid. It was never written down in the books."; }
    else if (b.type === "check" && Number(b.checkNo) < lowest && b.day - y.firstDay < 150) { reason = "last-year-check"; why = `Check ${b.checkNo} was written before this year began: the first check in these books is ${lowest}. It belongs to last year's books.`; }
    else if (b.type === "check") { reason = "not-written-down"; why = `Check ${b.checkNo} was cashed and its number is nowhere in the books.`; sure = false; }
    else if (t) {
      reason = "paid-twice"; twin = { bank: t.idx };
      const e = y.books[mb.get(t.idx)!.books[0]];
      why = b.cents < 0 ? `${e.who} was paid ${abs(b.cents)} twice, on ${shortDate(Math.min(t.day, b.day))} and on ${shortDate(Math.max(t.day, b.day))}. The books have one bill for it, ${e.ref} (${e.id}). The second payment should come back.`
        : `${e.who} sent ${abs(b.cents)} twice, on ${shortDate(Math.min(t.day, b.day))} and on ${shortDate(Math.max(t.day, b.day))}. The books have one invoice for it, ${e.ref} (${e.id}). The second payment is theirs.`;
    } else if (!who && again.length >= 3) {
      reason = "subscription"; const n = again.length;
      why = `${cap(b.name.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()))} takes ${abs(b.cents)} by ${b.type === "debit" ? "direct debit" : b.type === "standing" ? "standing order" : "itself"}, ${n} times since ${shortDate(again[0].day)}. The books have nothing from that name all year.`;
    } else if (b.type === "customer" || b.type === "deposit") {
      reason = "not-written-down"; sure = b.refs.length > 0 && !y.books.some(e => b.refs.includes(e.refNo) && !me.has(e.idx));
      const refs = b.refs.map(r => "INV " + r);
      const other = y.books.find(e => e.group === "receipt" && b.refs.includes(e.refNo));
      why = b.type === "deposit" ? `A deposit of ${b.count === 1 ? "one check" : b.count ? `${num(b.count)} checks` : "checks"}, ${abs(b.cents)}, that ${b.count === 1 ? "no check in the books is the amount of" : "no checks in the books add up to"}.`
        : other ? `${who ?? b.name} paid ${abs(b.cents)} and named ${list(refs)}, which another payment already covers (${other.id}).`
        : refs.length ? `${who ?? b.name} paid ${abs(b.cents)} for ${list(refs)}. That number is nowhere in the books: the payment was never written down.`
        : `${who ?? b.name} paid ${abs(b.cents)}. No entry or group of entries in the books fits it.`;
      if (other) sure = false;
    } else {
      reason = "not-written-down"; sure = false;
      why = `${abs(b.cents)} ${b.cents < 0 ? "went to" : "came from"} ${who ?? (b.name || "nobody the bank names")}, and no entry in the books fits it.`;
    }
    out.push({ side: "bank", idx: b.idx, reason, why, twin, rivals: [], sure });
  }
  const payouts = new Set(y.bank.filter(b => b.type === "card").map(b => b.week));
  for (const e of y.books) {
    if (me.has(e.idx)) continue;
    let reason: LooseReason = "unknown", why = "", twin: Loose["twin"], sure = true;
    const left = y.lastDay - e.day;
    const t = y.books.find(x => x !== e && me.has(x.idx) && x.who === e.who && x.group === e.group && (e.group === "card" ? x.day === e.day && x.cents === e.cents && x.kind === e.kind
      : e.refNo !== "" && x.refNo === e.refNo && (x.cents === e.cents || slip(x.cents, e.cents) !== "unknown") && Math.abs(x.day - e.day) < 75))
      ?? (e.group === "expenses" || e.refNo === "" ? y.books.find(x => x !== e && me.has(x.idx) && x.who === e.who && x.group === e.group && e.group !== "card" && x.cents === e.cents && Math.abs(x.day - e.day) < 20) : undefined);
    const monday = e.day - (((e.day + 3) % 7) + 7) % 7;
    if (t) {
      const b = y.bank[me.get(t.idx)!.bank[0]];
      reason = "entered-twice"; twin = { books: t.idx };
      const by = t.by === e.by ? `both times by ${who1(e.by)}` : `once by ${who1(t.by)} and once by ${who1(e.by)}`;
      const two = [t, e].sort((a, z) => a.idx - z.idx), same = t.cents === e.cents;
      why = `${e.ref || cap(e.kind)}${e.group === "card" ? ` of ${shortDate(e.day)}` : ` ${e.cents > 0 ? "from" : "to"} ${e.who}`}${same ? `, ${abs(e.cents)},` : ""} is in the books twice: ${list(two.map(x => `${x.id} on ${shortDate(x.day)}${same ? "" : ` with ${abs(x.cents)}`}`))}, ${by}. ${e.group === "card" ? `The card company's payment for that week (${b.id}) has it once.` : `The money ${e.cents > 0 ? "came" : "left"} once, ${same ? "" : `${abs(b.cents)} `}on ${shortDate(b.day)} (${b.id}).`}`;
    } else if (e.group === "card" && !payouts.has(monday)) {
      reason = "year-end-card"; why = `Card takings of ${shortDate(e.day)}. The card company pays this week out in January, so the bank has it next year.`;
    } else if (e.cents < 0 && e.checkNo && left < 100) {
      reason = "year-end-check"; why = `Check ${e.checkNo} to ${e.who} was written on ${shortDate(e.day)} and had not been cashed when the year ended.`;
    } else if (left <= 14 || (e.note === "check" && left <= 35)) {
      reason = "year-end";
      why = e.cents > 0 ? `Written down on ${shortDate(e.day)}${e.note === "check" ? ", a check still in the drawer" : ""}. The bank did not have it by December 31, so it should show up in January.` : `Written down on ${shortDate(e.day)}. It had not left the bank by December 31, so it should show up in January.`;
    } else if (left <= 35 && e.cents > 0 && e.group === "receipt") {
      reason = "year-end"; sure = false;
      why = `Written down on ${shortDate(e.day)} by ${who1(e.by)}, and not at the bank by December 31. If it was a check it may still be in the drawer. If it is not on January's statement, the money never came.`;
    } else if (e.group === "card") { reason = "unknown"; sure = false; why = `${cap(e.kind)} of ${shortDate(e.day)} that the card company's payment for that week does not include.`; }
    else if (e.cents > 0) { reason = "never-arrived"; sure = false; why = `${e.ref || cap(e.kind)} from ${e.who} was written down as paid on ${shortDate(e.day)} by ${who1(e.by)}. ${abs(e.cents)} never reached the bank, under that name or any other.`; }
    else { reason = "never-left"; sure = false; why = `${e.ref || cap(e.kind)} to ${e.who} was written down as paid on ${shortDate(e.day)} by ${who1(e.by)}. ${abs(e.cents)} never left the bank.`; }
    out.push({ side: "books", idx: e.idx, reason, why, twin, rivals: [], sure });
  }
  return out;
}
export const who1 = (by: string) => by ? by.charAt(0).toUpperCase() + by.slice(1) : "nobody named";
