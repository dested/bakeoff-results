'use strict';
/*
 * What is more than a mistake, and what is only worth a question.
 * level: 'serious'  -> goes to tell_the_owner
 *        'ask'      -> a question for somebody, nobody is accused
 *        'cleared'  -> looked odd, was checked, is fine
 */
function findings(res, h) {
  const { money, niceDate, plural, sum, nameSim, titleCase } = h;
  const out = [];
  const B = new Map(res.bank.map(b => [b.id, b])), E = new Map(res.books.map(e => [e.id, e]));
  const groupOfB = new Map();
  for (const g of res.groups) for (const id of g.bank) groupOfB.set(id, g);
  const outNames = new Map(res.outNames);
  const shape = s => String(s).replace(/[0-9]/g, '9').replace(/[A-Za-z]/g, 'A');
  const list = a => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const people = new Set(res.books.filter(e => e.kind === 'expenses').map(e => e.who));
  const personOfBy = by => { for (const p of people) if (p.toLowerCase().split(/\s+/)[0] === String(by).toLowerCase()) return p; return null; };

  // ---- A. one payee, two accounts ----
  const transfers = res.bank.filter(b => b.p.type === 'transfer' && b.p.acct);
  const byName = new Map();
  for (const b of transfers) { if (!byName.has(b.p.name)) byName.set(b.p.name, new Map()); const m = byName.get(b.p.name); if (!m.has(b.p.acct)) m.set(b.p.acct, []); m.get(b.p.acct).push(b); }
  const acctPerson = new Map(); // account -> person it belongs to
  for (const [name, m] of byName) { const w = outNames.get(name); if (w && people.has(w)) { let top = null; for (const [a, ls] of m) if (!top || ls.length > m.get(top).length) top = a; acctPerson.set(top, { who: w, bankName: name, lines: m.get(top) }); } }
  for (const [name, m] of byName) {
    const w = outNames.get(name) || titleCase(name);
    if (people.has(w) || m.size < 2) continue;
    // the supplier's own account is the busiest one that is not somebody's personal account
    const accts = [...m.entries()].sort((x, y) => (acctPerson.has(x[0]) ? 1 : 0) - (acctPerson.has(y[0]) ? 1 : 0) || y[1].length - x[1].length || x[1][0].day - y[1][0].day);
    const main = accts[0];
    for (const [acct, lines] of accts.slice(1)) {
      const entries = []; for (const b of lines) { const g = groupOfB.get(b.id); if (g) for (const id of g.books) entries.push(E.get(id)); }
      const mainEntries = []; for (const b of main[1]) { const g = groupOfB.get(b.id); if (g) for (const id of g.books) mainEntries.push(E.get(id)); }
      const total = -sum(lines, b => b.c);
      const bys = [...new Set(entries.map(e => e.by))];
      const mainBys = [...new Set(mainEntries.map(e => e.by))];
      const shapes = [...new Set(entries.map(e => shape(e.ref)))], mainShapes = new Set(mainEntries.map(e => shape(e.ref)));
      const oddRefs = entries.length > 0 && shapes.every(s => !mainShapes.has(s));
      const person = acctPerson.get(acct);
      const interleaved = main[1].some(x => x.day > lines[0].day) && main[1].some(x => x.day < lines[lines.length - 1].day);
      // how often the payments hop between the two accounts: once is a change of bank, many times is not
      const seq = main[1].map(b => ({ b, a: 0 })).concat(lines.map(b => ({ b, a: 1 }))).sort((x, y) => x.b.seq - y.b.seq);
      let hops = 0; for (let i = 1; i < seq.length; i++) if (seq[i].a !== seq[i - 1].a) hops++;
      const altIsOld = !interleaved && lines[lines.length - 1].day <= main[1][0].day;
      const limit = 100000;
      const under = lines.every(b => -b.c < limit), nearLimit = lines.filter(b => -b.c >= limit * 0.6).length;
      const bankIds = lines.map(b => b.id), bookIds = entries.map(e => e.id);
      if (person) {
        const rests = [
          `${w}'s real bills are paid to account ..${main[0]} (${plural(main[1].length, 'payment')} this year). These ${lines.length} went to ..${acct} instead.`,
          `Account ..${acct} is where ${person.who}'s expenses are paid: ${plural(person.lines.length, 'transfer')} marked "${person.bankName}" went to the same four digits.`,
        ];
        if (bys.length === 1 && entries.length > 1) rests.push(`All ${entries.length} were entered in the books by ${bys[0]}. ${w}'s other bills were entered by ${list(mainBys)}.`);
        if (oddRefs) rests.push(`Their bill numbers (${entries.slice(0, 3).map(e => e.ref).join(', ')}${entries.length > 3 ? ', …' : ''}) are not in the form ${w} uses (${mainEntries.slice(0, 2).map(e => e.ref).join(', ')}).`);
        if (under && nearLimit >= Math.ceil(lines.length / 2)) rests.push(`Every one is under $1,000, so none needed a second signature. They run from ${money(Math.min(...lines.map(b => -b.c)))} to ${money(Math.max(...lines.map(b => -b.c)))}; ${w}'s other bills are mostly smaller.`);
        if (interleaved) rests.push(`It is not a change of bank: payments to ..${main[0]} carry on in between, to the end of the year.`);
        const same = personOfBy(bys[0]) === person.who;
        out.push({
          key: 'acct-person:' + name + ':' + acct, level: 'serious', tell: true, amount: total, bank: bankIds, books: bookIds,
          title: `${money(total)} entered as ${w} bills went to ${person.who}'s account`,
          why: `${cap(numWord(lines.length))} payments written in the books as ${w} bills, ${money(total)} in all between ${niceDate(lines[0].date)} and ${niceDate(lines[lines.length - 1].date)}, did not go to ${w}'s account (..${main[0]}). They went to account ..${acct}, the account ${person.who}'s expenses are paid into (the statement prints the last four digits only).` +
            (bys.length === 1 && entries.length > 1 ? ` All ${numWord(lines.length)} were entered by ${bys[0]}${same ? '' : ''}.` : '') +
            (under ? ` Each is under the $1,000 that needs Orla's signature` + (oddRefs ? `, and their bill numbers (${entries[0].ref} and so on) are not in ${w}'s usual form.` : '.') : (oddRefs ? ` Their bill numbers are not in ${w}'s usual form.` : '')) +
            ` Before anyone is spoken to: ask ${w} for a statement of the year and see whether these ${numWord(lines.length)} bills are on it.`,
          rests: rests.concat([`What this does not show: the statement prints only the last four digits of an account, and it cannot say who set these payments up or why. That is why the first step is ${w}'s own statement, not a conversation.`]),
          next: `Ask ${w} for a statement of account for the year. If these ${lines.length} bills are not on it, the money was not owed to them.`,
        });
      } else if (interleaved && hops >= 4 && bys.length === 1 && entries.length >= 3 && mainBys.length > 1) {
        out.push({
          key: 'acct-split:' + name + ':' + acct, level: 'serious', tell: true, amount: total, bank: bankIds, books: bookIds,
          title: `${money(total)} of ${w} payments went to a second account`,
          why: `${cap(numWord(lines.length))} payments entered as ${w} bills, ${money(total)} in all, went to account ..${acct} while ${w}'s other bills kept going to ..${main[0]}. All ${numWord(lines.length)} were entered by ${bys[0]}${oddRefs ? ', with bill numbers that are not in ' + w + "'s usual form" : ''}. A supplier that changes bank does not keep using the old account. Ask ${w} for a statement before anyone is spoken to.`,
          rests: [`${plural(main[1].length, 'payment')} to ..${main[0]}, ${lines.length} to ..${acct}, mixed in time.`, `Entered by ${bys[0]} every time.`].concat(under ? ['All under $1,000, so no second signature.'] : []),
          next: `Ask ${w} which account is theirs.`,
        });
      } else {
        out.push({
          key: 'acct-change:' + name + ':' + acct, level: interleaved ? 'ask' : 'cleared', tell: false, amount: total, bank: bankIds, books: bookIds,
          title: `${w} changed bank account${interleaved ? '?' : ` in ${monthOf(altIsOld ? main[1][0].date : lines[0].date, h)}`}`,
          why: (altIsOld ? `${w} was paid on account ..${acct} until ${niceDate(lines[lines.length - 1].date)} (${plural(lines.length, 'payment')}, ${money(total)}) and on ..${main[0]} from ${niceDate(main[1][0].date)}.`
            : `${w} was paid on account ..${main[0]} and ${interleaved ? 'also' : `from ${niceDate(lines[0].date)}`} on ..${acct} (${plural(lines.length, 'payment')}, ${money(total)}).`) +
            (interleaved ? '' : ` It is a clean change: nothing went to the old account afterwards.`) +
            ` The bills keep ${w}'s usual numbering${bys.length > 1 ? ' and were entered by ' + list(bys) : ''}, and ${altIsOld ? 'neither account' : '..' + acct} is ${altIsOld ? 'one' : 'not an account'} anyone here is paid on. This looks like a supplier changing banks. One phone call to ${w}, on a number already on file, settles it.`.replace('neither account is one anyone here is paid on', 'neither account is one that anybody here is paid on'),
          rests: [`No transfer to anybody at the bindery uses ..${altIsOld ? main[0] : acct}.`, oddRefs ? 'Bill numbers changed form.' : `Bill numbers are in the same form as before (${entries.slice(0, 2).map(e => e.ref).join(', ')}).`, `Entered by ${list(bys)}.`],
          next: `Ring ${w} and confirm the new account.`,
        });
      }
    }
  }

  // ---- B. the wages run pays a different number of people ----
  {
    const wl = res.bank.filter(b => b.p.type === 'wages' && b.p.n);
    const tally = new Map(); for (const b of wl) tally.set(b.p.n, (tally.get(b.p.n) || 0) + 1);
    let usual = null; for (const [n, c] of tally) if (usual === null || c > tally.get(usual)) usual = n;
    const odd = wl.filter(b => b.p.n > usual);
    if (odd.length && wl.length >= 4 && odd.length <= wl.length / 2) {
      const ids = odd.map(b => b.id), bk = []; for (const b of odd) { const g = groupOfB.get(b.id); if (g) bk.push(...g.books); }
      out.push({
        key: 'wages-count', level: 'serious', tell: true, amount: -sum(odd, b => b.c), bank: ids, books: bk,
        title: `The wages run paid more than ${usual} people ${odd.length === 1 ? 'in ' + monthOf(odd[0].date, h) : plural(odd.length, 'time')}`,
        why: `The bank's wages run is ${usual} payments in ${plural(tally.get(usual), 'month')}, but ${odd.map(b => b.p.n + ' on ' + niceDate(b.date)).join(', ')}. ${cap(numWord(usual))} people work at the bindery. Ask the bank for the list of names on ${odd.length === 1 ? 'that run' : 'those runs'}.`,
        rests: odd.map(b => `${b.id} ${niceDate(b.date)}: "${b.text}" ${money(-b.c)}`),
        next: 'Ask the bank who was paid.',
      });
    }
  }

  // ---- C. money to somebody here with nothing written down behind it ----
  {
    const byPerson = new Map();
    for (const o of res.open_bank) { const b = B.get(o.id); if (b.p.type !== 'transfer') continue; const w = outNames.get(b.p.name); if (w && people.has(w) && o.tag !== 'twice') { if (!byPerson.has(w)) byPerson.set(w, []); byPerson.get(w).push(b); } }
    for (const [w, lines] of byPerson) {
      const total = -sum(lines, b => b.c);
      const serious = lines.length >= 2;
      out.push({
        key: 'unbacked:' + w, level: serious ? 'serious' : 'ask', tell: serious, amount: total, bank: lines.map(b => b.id), books: [],
        title: `${money(total)} paid to ${w} with no expenses entry`,
        why: `${plural(lines.length, 'transfer')} to ${w}, ${money(total)} in all (${lines.map(b => money(-b.c) + ' on ' + niceDate(b.date)).join(', ')}), ${lines.length === 1 ? 'has' : 'have'} no expenses entry in the books behind ${lines.length === 1 ? 'it' : 'them'}. ${serious ? 'Once could be a slip; this is a pattern. ' : ''}Ask for the receipts.`,
        rests: lines.map(b => `${b.id} ${niceDate(b.date)} ${money(-b.c)}: no entry`), next: `Ask ${w} for the receipts.`,
      });
    }
  }

  // ---- questions that accuse nobody ----
  const series = new Map();
  for (const o of res.open_bank) if (o.series) { if (!series.has(o.series)) series.set(o.series, []); series.get(o.series).push(B.get(o.id)); }
  for (const [name, lines] of series) {
    const total = -sum(lines, b => b.c);
    out.push({
      key: 'debit:' + name, level: 'ask', tell: false, amount: total, bank: lines.map(b => b.id), books: [],
      title: `A direct debit to ${titleCase(name)} that is not in the books`,
      why: `${titleCase(name)} has taken ${lines.length === 1 ? money(total) : money(-lines[0].c) + ' a month'} since ${niceDate(lines[0].date)}: ${plural(lines.length, 'time')}, ${money(total)} in all. No bill from them was ever entered. It may be something the shop uses and nobody told the books; find out who signed up for it, then enter it or cancel it.`,
      rests: lines.map(b => `${b.id} ${niceDate(b.date)} ${money(-b.c)}`), next: 'Find out who signed up; enter it or cancel it.',
    });
  }
  const twice = res.open_bank.filter(o => o.tag === 'twice').map(o => B.get(o.id));
  if (twice.length) {
    const total = sum(twice, b => Math.abs(b.c));
    out.push({
      key: 'paid-twice', level: 'ask', tell: false, amount: total, bank: twice.map(b => b.id), books: [],
      title: `${plural(twice.length, 'bill')} paid twice: ${money(total)} to get back`,
      why: twice.map(b => `${money(Math.abs(b.c))} to ${outNames.get(b.p.name) || titleCase(b.p.name)} on ${niceDate(b.date)}`).join('; ') + `. Each is the same amount to the same payee as a payment a few days earlier, and the books have only one bill. Ask for the money back or a credit.`,
      rests: twice.map(b => `${b.id} ${niceDate(b.date)} ${b.text} ${money(Math.abs(b.c))}`), next: 'Ask each supplier for a refund or credit.',
    });
  }
  const unrec = res.open_bank.filter(o => o.tag === 'missing' && B.get(o.id).p.type === 'customer').map(o => B.get(o.id));
  if (unrec.length) {
    const total = sum(unrec, b => b.c);
    out.push({
      key: 'unrecorded-in', level: 'ask', tell: false, amount: total, bank: unrec.map(b => b.id), books: [],
      title: `${plural(unrec.length, 'customer payment')} nobody wrote down: ${money(total)}`,
      why: `The money is in the bank, so nothing is lost, but ${unrec.length === 1 ? 'this invoice still shows' : 'these invoices still show'} as unpaid in the books and the customer may get chased for it.`,
      rests: unrec.map(b => `${b.id} ${niceDate(b.date)} ${b.text} ${money(b.c)}`), next: 'Enter them as paid.',
    });
  }
  const stale = res.open_books.filter(o => o.tag === 'uncashed').map(o => E.get(o.id));
  if (stale.length) out.push({
    key: 'stale-checks', level: 'ask', tell: false, amount: -sum(stale, e => e.c), bank: [], books: stale.map(e => e.id),
    title: `${plural(stale.length, 'check')} written months ago and never cashed`,
    why: stale.map(e => `${e.ref} to ${e.who}, ${money(-e.c)}, written ${niceDate(e.date)}`).join('; ') + '. Ask whether they still have the check.',
    rests: stale.map(e => `${e.id} ${e.ref} ${money(-e.c)}`), next: 'Ask the payee.',
  });
  const notIn = res.open_books.filter(o => o.tag === 'not-in-bank').map(o => E.get(o.id)).filter(e => e.kind === 'invoice paid');
  if (notIn.length) out.push({
    key: 'paid-not-banked', level: 'ask', tell: false, amount: sum(notIn, e => e.c), bank: [], books: notIn.map(e => e.id),
    title: `${plural(notIn.length, 'invoice')} marked paid with no money at the bank: ${money(sum(notIn, e => e.c))}`,
    why: `The books say these were paid, but no bank line and no check deposit accounts for them. Find the remittance or the check; if there is none, the invoice is still owed.`,
    rests: notIn.map(e => `${e.id} ${e.who} ${e.ref} ${money(e.c)} entered by ${e.by}`), next: 'Find the remittance or reopen the invoice.',
  });

  const rank = { serious: 0, ask: 1, cleared: 2 };
  out.sort((a, b) => rank[a.level] - rank[b.level] || b.amount - a.amount);
  return out;

  function cap(s) { s = String(s == null ? '' : s); return s ? s[0].toUpperCase() + s.slice(1) : s; }
  function numWord(n) { return ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] || String(n); }
  function monthOf(d, h) { return h.MONTHS[+d.slice(5, 7) - 1]; }
}
module.exports = { findings };
