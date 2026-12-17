import type { BankLine, Entry, Finding, Loose, Match, Year } from "./types.ts";
import type { NameBook } from "./names.ts";
import { money, monthName, shortDate } from "./parse.ts";
import { cap, list, num, who1 } from "./explain.ts";

const abs = (c: number) => money(Math.abs(c));
const LIMIT = 100000;   // over this, the owner signs too
const span = (es: Entry[]) => es.length > 1 ? `${es[0].ref} to ${es[es.length - 1].ref}` : es[0]?.ref ?? "";
/** "HS-8805" and "75615" are not the same kind of number. */
const shape = (ref: string) => ref.replace(/\d+/g, "0").replace(/[A-Za-z]+/g, w => w);

/**
 * What is not a Friday-afternoon mistake. The bar for "tell" is high on purpose: there has to be something
 * in the files that an ordinary slip cannot produce. What is merely odd is "check", and what looked odd and
 * has an ordinary reason is "fine", so that nobody has to wonder about it twice.
 */
export function lookFurther(y: Year, matches: Match[], loose: Loose[], names: NameBook): Finding[] {
  const out = { list: [] as Finding[], push(f: Omit<Finding, "quiet"> & { quiet?: string }) { this.list.push({ quiet: `${cap(num(Math.max(f.bank.length, f.books.length)))} payments are in question. What is known about them is with the owner.`, ...f }); } };
  const mb = new Map<number, Match>(); for (const m of matches) m.bank.forEach(i => mb.set(i, m));
  const entriesOf = (bs: BankLine[]) => [...new Set(bs.flatMap(b => mb.get(b.idx)?.books ?? []))].map(i => y.books[i]).sort((a, b) => a.idx - b.idx);
  const staff = new Set(y.books.filter(e => e.group === "expenses").map(e => e.who));
  const total = (bs: { cents: number }[]) => bs.reduce((s, b) => s + b.cents, 0);
  const byShare = new Map<string, number>();
  const bills = y.books.filter(e => e.group === "bill" || e.group === "receipt");
  for (const e of bills) byShare.set(e.by, (byShare.get(e.by) ?? 0) + 1 / bills.length);
  const login = (who: string) => [...byShare.keys()].find(k => k && who.toLowerCase().split(/\s+/).includes(k.toLowerCase()));

  const acct = new Map<string, BankLine[]>(), payee = new Map<string, BankLine[]>();
  for (const b of y.bank) if (b.acct && b.cents < 0) {
    acct.set(b.acct, [...(acct.get(b.acct) ?? []), b]);
    const w = names.who(b) ?? b.name; payee.set(w, [...(payee.get(w) ?? []), b]);
  }
  const told = new Set<string>();

  // 1. Money for a supplier that goes to the account of somebody who works here
  for (const [no, lines] of acct) {
    const whoOf = (b: BankLine) => names.who(b) ?? b.name;
    const own = lines.filter(b => staff.has(whoOf(b))), odd = lines.filter(b => !staff.has(whoOf(b)));
    if (!own.length) {
      const ws = [...new Set(odd.map(whoOf))];
      if (ws.length > 1) out.push({ id: "shared-" + no, level: "check", title: `${list(ws)} are paid into the same account`, who: null, bank: odd.map(b => b.idx), books: entriesOf(odd).map(e => e.idx), cents: total(odd),
        why: `Payments to ${list(ws)} all go to the account ending ${no}.`, rests: [`${odd.length} transfers, ${abs(total(odd))}, to the account ending ${no}.`], unknown: ["Whose account it is. It may be one business under two names."], ask: ["Ask each of them for their bank details, on a number you already have."] });
      continue;
    }
    if (!odd.length) continue;
    const people = [...new Set(own.map(whoOf))];
    for (const sup of new Set(odd.map(whoOf))) {
      const bad = odd.filter(b => whoOf(b) === sup), es = entriesOf(bad), p = people[0];
      const good = (payee.get(sup) ?? []).filter(b => b.acct !== no), ge = entriesOf(good);
      const by = [...new Set(es.map(e => e.by))];
      const mine = login(p), sum = total(bad), top = Math.max(...bad.map(b => -b.cents));
      const rests: string[] = [];
      rests.push(`The bank prints the last four digits of the account a transfer went to. For these ${num(bad.length)} it is ${no}.`);
      rests.push(`${no} is also where ${list(people)}'s expenses are paid back: ${num(own.length)} times this year, ${abs(total(own))} in all, the first on ${shortDate(own[0].day)}.`);
      if (good.length) {
        const g = [...new Set(good.map(b => b.acct))];
        rests.push(`${sup} has another account, ending ${list(g as string[])}. ${cap(num(good.length))} transfers went there between ${shortDate(good[0].day)} and ${shortDate(good[good.length - 1].day)}, before, between and after these ones. So this is not a supplier that moved to another bank.`);
      }
      if (by.length === 1) {
        const others = [...new Set(ge.map(e => e.by))];
        rests.push(`All ${num(es.length)} were written down under one name, “${by[0]}”${good.length && !others.includes(by[0]) ? `. None of the ${ge.length} other ${sup} bills paid by transfer were: those were entered by ${list(others.map(who1))}` : ""}.`);
      } else rests.push(`They were written down by ${list(by.map(who1))}.`);
      const s1 = [...new Set(es.map(e => shape(e.ref)))], s2 = [...new Set(ge.map(e => shape(e.ref)))];
      if (s1.length === 1 && s2.length && !s2.includes(s1[0])) rests.push(`The bill numbers are of another kind. These run from ${span(es)}; the other ${sup} bills read ${list(ge.slice(0, 3).map(e => e.ref))} and so on.`);
      if (top < LIMIT) {
        const gmax = good.length ? Math.max(...good.map(b => -b.cents)) : 0;
        rests.push(`Every one is under $1,000, where a second signature is not needed. The largest is ${abs(top)}${gmax && gmax < top ? `; the largest to the other account is ${abs(gmax)}` : ""}.`);
      }
      out.push({
        id: "staff-" + no + "-" + sup, level: "tell", who: list(people), bank: bad.map(b => b.idx), books: es.map(e => e.idx), cents: sum,
        title: `${cap(num(bad.length))} ${sup} payment${bad.length > 1 ? "s" : ""}, ${abs(sum)}, went to an account with the same last four digits as ${p}'s`,
        why: [`${cap(num(bad.length))} payment${bad.length > 1 ? "s" : ""} written down as ${sup} bills, ${abs(sum)} in all (${shortDate(bad[0].day)} to ${shortDate(bad[bad.length - 1].day)}), went to an account ending ${no}. ${list(people)}'s expenses are paid back to an account ending in the same four digits.`,
          by.length === 1 ? `${bad.length > 1 ? `All ${num(bad.length)} were` : "It was"} entered under the name ${who1(by[0])}${s1.length === 1 && s2.length && !s2.includes(s1[0]) ? `, with bill numbers (${span(es)}) unlike the supplier's others (such as ${ge[0].ref})` : ""}.` : "",
          good.length ? `${sup}'s other ${good.length > 1 ? num(good.length) + " transfers" : "transfer"} went to ${list([...new Set(good.map(b => ".." + b.acct))])}, over the same months.` : "",
          top < LIMIT ? `${bad.length > 1 ? "Every one is" : "It is"} below $1,000, so ${bad.length > 1 ? "none" : "it never"} needed a second signature.` : "",
          `Four digits are not a whole account number: check it with the bank before anybody is accused.`].filter(Boolean).join(" "),
        quiet: `${cap(num(bad.length))} payment${bad.length > 1 ? "s" : ""} written down as ${sup} bills, ${abs(sum)} in all (${shortDate(bad[0].day)} to ${shortDate(bad[bad.length - 1].day)}), went to ${good.length ? `another account than the one ${sup} is otherwise paid into` : "an account that is in question"}. What else is known is with the owner.`,
        rests,
        unknown: [`The bank prints four digits, not the whole account number and not whose account it is. Two accounts can end the same way.`, `Whether ${sup} delivered anything for these bills. The files show the money, not the goods.`,
          mine && by.includes(mine) ? `Who sat at the keyboard. The books say “${mine}”; they do not say how that name got there.` : `Why it was done.`],
        ask: [`Ask the bank for the full account number and holder behind ${list(bad.slice(0, 2).map(b => b.id))}${bad.length > 2 ? " and the others" : ""}.`, `Ask ${sup} for a statement of 2025, on a number you already have. Do they know ${list(es.slice(0, 3).map(e => e.ref))}?`, `Keep the paper bills for these ${num(bad.length)} together, if there are any. Do this before talking to ${list(people)}.`],
      });
      told.add(sup);
    }
  }

  // 2. A supplier with more than one account
  for (const [who, lines] of payee) {
    if (staff.has(who) || told.has(who)) continue;
    const groups = new Map<string, BankLine[]>(); for (const b of lines) groups.set(b.acct!, [...(groups.get(b.acct!) ?? []), b]);
    if (groups.size < 2) continue;
    const gs = [...groups].sort((a, b) => a[1][0].day - b[1][0].day);
    const [a, b] = gs;
    const moved = gs.length === 2 && a[1][a[1].length - 1].day < b[1][0].day;
    const eb = entriesOf(b[1]), ea = entriesOf(a[1]);
    const one = new Set(eb.map(e => e.by)).size === 1;
    const alike = eb.every(e => ea.some(x => shape(x.ref) === shape(e.ref)));
    if (moved && b[1].length > 1 && alike) {
      out.push({ id: "moved-" + who, level: "fine", title: `${who} changed its bank account in ${monthName(b[1][0].day)}`, who: null, bank: b[1].map(x => x.idx), books: eb.map(e => e.idx), cents: total(b[1]),
        why: `Until ${shortDate(a[1][a[1].length - 1].day)} transfers went to ..${a[0]}, from ${shortDate(b[1][0].day)} on they all go to ..${b[0]}.`,
        rests: [`The old account was never used again after the new one began.`, `The bills are of the same kind as before, and were entered by ${list([...new Set(eb.map(e => who1(e.by)))])}.`, `Nobody who works here is paid into ..${b[0]}.`],
        unknown: [`The files cannot show who asked for the change.`], ask: [`If nobody remembers calling ${who} about it, call them once, on the number you had before ${shortDate(b[1][0].day)}.`] });
    } else {
      const small = [...groups].sort((x, z) => x[1].length - z[1].length)[0], es = entriesOf(small[1]);
      const rest = [...groups].filter(g => g !== small).flatMap(g => g[1]);
      const single = new Set(es.map(e => e.by)).size === 1 && !entriesOf(rest).some(e => e.by === es[0].by);
      const odd = !es.every(e => entriesOf(rest).some(x => shape(x.ref) === shape(e.ref)));
      const tell = small[1].length >= 3 && single && odd;
      out.push({ id: "two-" + who, level: tell ? "tell" : "check", title: `${who} is paid into two accounts at the same time`, who: null, bank: small[1].map(x => x.idx), books: es.map(e => e.idx), cents: total(small[1]),
        why: `${cap(num(small[1].length))} payment${small[1].length > 1 ? "s" : ""} to ${who}, ${abs(total(small[1]))}, went to the account ending ${small[0]}, while ${rest.length} others went to ${list([...new Set(rest.map(r => ".." + r.acct))])} over the same months.${single && es.length > 1 ? ` All of them were entered by ${who1(es[0].by)}, who entered none of the others.` : ""}${odd ? " The bill numbers are unlike the supplier's others." : ""} The files do not show whose account it is.`,
        rests: [`${list(small[1].map(b => b.id))} went to ..${small[0]}.`, `The other account was used before and after.`, ...(single && es.length > 1 ? [`All were entered by ${who1(es[0].by)}.`] : []), ...(odd ? [`Their bill numbers read ${list(es.slice(0, 2).map(e => e.ref))}; the others read ${list(entriesOf(rest).slice(0, 2).map(e => e.ref))}.`] : [])],
        unknown: ["Whose account it is."], ask: [`Ask ${who}, on a number you already have, which accounts are theirs.`] });
    }
  }

  // 3. Somebody only one person here has ever dealt with
  const sup = new Map<string, Entry[]>();
  for (const e of y.books) if (e.group === "bill" && e.kind.toLowerCase().includes("bill")) sup.set(e.who, [...(sup.get(e.who) ?? []), e]);
  for (const [who, es] of sup) {
    if (told.has(who) || es.length < 4) continue;
    const by = new Set(es.map(e => e.by)); if (by.size !== 1) continue;
    const share = byShare.get(es[0].by) ?? 1, chance = share ** es.length * sup.size;
    const under = es.every(e => -e.cents < LIMIT), high = es.filter(e => -e.cents > 60000).length;
    if (chance > 0.01 || !under) continue;
    const bs = es.flatMap(e => { const m = matches.find(m => m.books.includes(e.idx)); return m ? m.bank : []; });
    out.push({ id: "only-" + who, level: "check", title: `Every ${who} bill was entered by ${who1(es[0].by)}`, who: null, bank: [...new Set(bs)], books: es.map(e => e.idx), cents: total(es),
      why: `${es.length} bills from ${who}, ${abs(total(es))} in all, were every one entered by ${who1(es[0].by)}. Every other supplier is entered by several people. All are below $1,000, so none needed a second signature${high ? `, and ${high} are above 600` : ""}. This may simply be one person's job: look for the goods and the paper bills before thinking anything else.`,
      rests: [`${es.length} bills, ${shortDate(es[0].day)} to ${shortDate(es[es.length - 1].day)}, one name on all of them.`, `The largest is ${abs(Math.max(...es.map(e => -e.cents)))}, and the limit for a second signature is 1,000.00.`], unknown: ["Whether the goods came."], ask: [`Look ${who} up, and find what was delivered.`] });
  }

  // 4. Money written down as received that never came, again and again under one name
  const gone = loose.filter(l => l.side === "books" && l.reason === "never-arrived").map(l => y.books[l.idx]);
  const perBy = new Map<string, Entry[]>(); for (const e of gone) perBy.set(e.by, [...(perBy.get(e.by) ?? []), e]);
  for (const [by, es] of perBy) {
    const share = byShare.get(by) ?? 1;
    if (es.length >= 3 && es.length >= gone.length * 0.75 && share ** es.length * byShare.size < 0.05)
      out.push({ id: "gone-" + by, level: "tell", title: `${cap(num(es.length))} payments were written down as received and never reached the bank`, who: who1(by), bank: [], books: es.map(e => e.idx), cents: total(es),
        why: `${cap(num(es.length))} invoices, ${abs(total(es))} in all, are in the books as paid${es.every(e => e.note === "check") ? " by check" : ""}, and the money never reached the bank: ${list(es.map(e => `${e.ref} (${e.who})`))}. All of them were entered by ${who1(by)}. Ask the customers how and when they paid before thinking anything else.`,
        rests: [`No bank line fits any of them, under any name.`, `${who1(by)} entered ${Math.round(share * 100)}% of all payments and ${es.length === gone.length ? "all" : "most"} of the missing ones.`], unknown: ["Whether the customers paid at all."], ask: [`Ask ${list([...new Set(es.map(e => e.who))])} for proof of payment.`] });
  }

  // 5. More people on the wages than before
  const pay = y.bank.filter(b => b.type === "wages" && b.count);
  if (pay.length > 3) {
    const counts = new Map<number, BankLine[]>(); for (const b of pay) counts.set(b.count!, [...(counts.get(b.count!) ?? []), b]);
    if (counts.size > 1) {
      const usual = [...counts].sort((a, b) => b[1].length - a[1].length)[0][0];
      const odd = pay.filter(b => b.count !== usual);
      out.push({ id: "wages", level: "check", title: `The wages went to ${list([...new Set(odd.map(b => num(b.count!)))])} people in ${odd.length === 1 ? "one month" : num(odd.length) + " months"}, and to ${num(usual)} in the others`, who: null, bank: odd.map(b => b.idx), books: entriesOf(odd).map(e => e.idx), cents: total(odd),
        why: `The bank counts the payments in each wage run.`, rests: odd.map(b => `${b.id}, ${shortDate(b.day)}: ${b.count} payments, ${abs(b.cents)}.`), unknown: ["Who they were paid to."], ask: ["Compare with who worked here that month."] });
    }
  }

  // 6. Refunds that nearly all carry one name
  const back = y.books.filter(e => e.group === "refund" || (e.group === "card" && e.cents < 0)), shop = y.books.filter(e => e.group === "card" && e.cents > 0);
  for (const by of new Set(back.map(e => e.by))) {
    const es = back.filter(e => e.by === by), p = Math.max(0.05, shop.filter(e => e.by === by).length / Math.max(1, shop.length)); if (es.length < 6) continue;
    let tail = 0, c = 1; for (let k = 0; k <= back.length; k++) { if (k >= es.length) tail += c * p ** k * (1 - p) ** (back.length - k); c = (c * (back.length - k)) / (k + 1); }
    if (tail < 0.001) out.push({ id: "refunds-" + by, level: "check", title: `${cap(num(es.length))} of the ${num(back.length)} refunds were entered by ${who1(by)}`, who: null, bank: [], books: es.map(e => e.idx), cents: total(es),
      why: `${who1(by)} writes down about ${Math.round(p * 100)}% of the shop's takings, and ${Math.round((100 * es.length) / back.length)}% of the refunds. There may be a plain reason, such as who stands at the counter.`, rests: [`${es.length} refunds, ${abs(total(es))} together.`], unknown: ["Who got the money back."], ask: ["Look for the slips of the larger ones."] });
  }
  // 7. One bill number, two bills
  for (const [who, es] of sup) { const byNo = new Map<string, Entry[]>(); for (const e of es) if (e.refNo && !e.checkNo) byNo.set(e.refNo, [...(byNo.get(e.refNo) ?? []), e]);
    for (const [no, two] of byNo) if (two.length > 1 && two.some(e => e.cents !== two[0].cents) && !loose.some(l => l.side === "books" && two.some(e => e.idx === l.idx))) out.push({ id: "number-" + who + no, level: "check", title: `Two ${who} bills carry the number ${no}`, who: null, bank: two.flatMap(e => matches.find(m => m.books.includes(e.idx))?.bank ?? []), books: two.map(e => e.idx), cents: total(two),
      why: `${list(two.map(e => `${e.id} on ${shortDate(e.day)}, ${abs(e.cents)}`))}. Both were paid.`, rests: [`The amounts differ, so it is not one bill entered twice.`], unknown: ["Whether the number was copied wrong, or the supplier used it again."], ask: ["Look at the two pieces of paper."] }); }
  // 8. One bill after another just under the limit
  for (const [who, es] of sup) { const near = es.filter(e => -e.cents >= LIMIT * 0.9 && -e.cents < LIMIT); if (near.length >= 4 && near.length >= es.length / 2 && !told.has(who)) out.push({ id: "under-" + who, level: "check", title: `${cap(num(near.length))} ${who} bills stop just short of 1,000`, who: null, bank: near.flatMap(e => matches.find(m => m.books.includes(e.idx))?.bank ?? []), books: near.map(e => e.idx), cents: total(near),
    why: `Over $1,000 a second signature is needed. ${cap(num(near.length))} of ${es.length} bills from ${who} are between 900 and 1,000.`, rests: near.map(e => `${e.id}, ${shortDate(e.day)}, ${abs(e.cents)}, entered by ${who1(e.by)}.`), unknown: ["Whether a larger order was split."], ask: [`Compare the orders behind them.`] }); }

  // Looked odd, has an ordinary reason
  const twice = loose.filter(l => l.reason === "paid-twice" && y.bank[l.idx].cents < 0);
  if (twice.length) out.push({ id: "twice", level: "fine", title: `${cap(num(twice.length))} bill${twice.length > 1 ? "s were" : " was"} paid twice, ${abs(twice.reduce((s, l) => s + y.bank[l.idx].cents, 0))} to ask back`, who: null, bank: twice.flatMap(l => [l.twin!.bank!, l.idx]), books: [], cents: twice.reduce((s, l) => s + y.bank[l.idx].cents, 0),
    why: `An ordinary slip: both payments went to the supplier's usual account.`, rests: twice.map(l => l.why), unknown: [], ask: ["Ask for the money back, or for a credit."] });
  const regular = new Map<string, BankLine[]>(); for (const b of y.bank) if (b.type === "standing") regular.set(b.name, [...(regular.get(b.name) ?? []), b]);
  for (const [name, bs] of regular) {
    const steps = bs.filter((b, i) => i && b.cents !== bs[i - 1].cents);
    const w = names.who(bs[0]) ?? name;
    if (steps.length === 1) out.push({ id: "rent-" + name, level: "fine", title: `${cap(entriesOf(bs)[0]?.kind ?? w)} went from ${abs(bs[0].cents)} to ${abs(steps[0].cents)} in ${monthName(steps[0].day)}`, who: null, bank: bs.filter(b => b.day >= steps[0].day).map(b => b.idx), books: entriesOf(bs.filter(b => b.day >= steps[0].day)).map(e => e.idx), cents: steps[0].cents - bs[0].cents,
      why: `The bank and the books changed in the same month and have agreed since.`, rests: [`${bs.length} payments, all matched.`], unknown: [], ask: [] });
  }
  const rank = { tell: 0, check: 1, fine: 2 };
  return out.list.sort((a, b) => rank[a.level] - rank[b.level] || Math.abs(b.cents) - Math.abs(a.cents));
}
