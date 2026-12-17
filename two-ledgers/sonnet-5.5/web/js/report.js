// The page for the accountant. Built from the same state as the app, so it always says what is true now.
import * as C from './core.js';
const { money, fd, esc, plural, titleCase, B, E } = C;

const RULES = {
  standing: ['Rent', 'The standing order against the month\u2019s rent entry.'],
  debit: ['Electricity', 'The direct debit against the month\u2019s electricity entry.'],
  wages: ['Wages', 'The month\u2019s wages payout against the wages entry.'],
  check: ['Checks we wrote', 'The number on the cleared check against the number written in the entry\u2019s reference.'],
  refund: ['Refunds', 'A refund paid out against the refund entry for the same customer and amount.'],
  transfer: ['Transfers to suppliers and staff', 'The transfer\u2019s name against the supplier or person in the books; the amount equals one bill, or several bills added together, or the month\u2019s expenses.'],
  card: ['Card payouts', 'Cardpoint\u2019s weekly payout against that week\u2019s daily card sales (Monday to Saturday) less card refunds. The difference is Cardpoint\u2019s fee.'],
  invoice: ['Customer payments naming the invoice', 'The invoice number printed on the bank line against the entry with that number; the amounts agree.'],
  exact: ['Customer payments, same amount', 'No invoice number on the bank line; same customer (the company name is learned from the invoices) and the same amount, written down a few days earlier.'],
  partial: ['Invoices paid in pieces', 'One entry against two or more bank lines from the same customer that add up to it.'],
  multi: ['One payment, several invoices', 'One bank line against several entries of the same customer; it is the only combination that adds up to the cent.'],
  deposit: ['Check deposits', 'A deposit of n checks against the n customer entries that add up to it.'],
  wire: ['International wires', 'The invoice number against the entry; the bank received less, the difference is the wire fee.'],
  typo: ['Typed wrong', 'Same customer and invoice, amounts differ by a typing slip (two digits swapped, one digit off, the decimal point in the wrong place).'],
  late: ['Paid late', 'Same customer and amount, but the money came much later than the entry.'],
  hand: ['Matched by hand', 'Matched by the person who keeps the books.'],
};
const RULE_ORDER = ['standing', 'debit', 'wages', 'check', 'refund', 'transfer', 'card', 'invoice', 'exact', 'partial', 'multi', 'deposit', 'wire', 'typo', 'late', 'hand'];

function ruleOf(g) { return g.src === 'hand' ? 'hand' : g.rule; }
const sumB = ids => ids.reduce((a, i) => a + B.get(i).c, 0);
const sumE = ids => ids.reduce((a, i) => a + E.get(i).c, 0);

export function renderReport(store, opts = {}) {
  const M = C.D.meta;
  const S = C.statement(store);
  const groups = [...store.groups.values()];
  const byRule = new Map();
  for (const g of groups) { const r = ruleOf(g); if (!byRule.has(r)) byRule.set(r, []); byRule.get(r).push(g); }
  const handN = groups.filter(g => g.src === 'hand').length;
  const acceptedN = groups.filter(g => g.src === 'accepted').length;
  const brokenN = store.broken.size;
  const openBank = store.openBankLines(), openBooks = store.openBookEntries();
  const expBank = C.D.bank.filter(l => store.explained.has(l.id)), expBooks = C.D.books.filter(e => store.explained.has(e.id));
  const unBank = C.D.bank.filter(l => !store.bankIn.has(l.id)), unBooks = C.D.books.filter(e => !store.bookIn.has(e.id));
  const sgn = n => `${n < 0 ? '\u2212' : ''}$${Math.floor(Math.abs(n) / 100).toLocaleString('en-US')}.${String(Math.abs(n) % 100).padStart(2, '0')}`;
  const sg2 = n => (n > 0 ? '+' : '') + sgn(n);

  let h = `<article class="report">
  <h1>Tern Street Bindery: the bank against the books, ${M.year}</h1>
  <p class="small">Made from <b>bank.csv</b> (${C.D.bank.length} lines) and <b>books.csv</b> (${C.D.books.length} entries). All amounts in dollars. Bank minus books throughout: a plus means the bank has more.</p>

  <h2>In short</h2>
  <p>The bank ends the year at <b>${sgn(S.bankClose)}</b> and the books at <b>${sgn(S.booksClose)}</b>; the bank is ${sgn(Math.abs(S.diff))} ${S.diff < 0 ? 'lower' : 'higher'}.
  ${S.unexplained === 0 ? '<span class="ok">Every cent of that difference is accounted for below.</span>' : `<b>${sgn(S.unexplained)} is not accounted for yet.</b>`}
  ${plural(groups.length, 'match', 'matches')} were made (${plural(store.bankIn.size, 'bank line')} of ${C.D.bank.length} and ${plural(store.bookIn.size, 'entry', 'entries')} of ${C.D.books.length}),
  ${handN + acceptedN ? `${handN} by hand and ${acceptedN} accepted after a check, ` : ''}the rest by the matcher${store.checked.size ? `; ${store.checked.size} of them have been looked at and ticked as checked` : ''}. ${plural(unBank.length, 'bank line')} and ${plural(unBooks.length, 'entry', 'entries')} have nothing on the other side, and each is explained in section 3.
  ${C.D.findings.length ? `<b>${plural(C.D.findings.length, 'matter')} for the owner</b> (section 4) ${C.D.findings.length === 1 ? 'is' : 'are'} not ordinary mistakes.` : ''}</p>

  <h2>1. How the two balances stand</h2>
  <table><tr><th></th><th class="r">Bank</th><th class="r">Books</th></tr>
  <tr><td>Start of the year</td><td class="r">${sgn(S.bankOpen)}</td><td class="r">${sgn(S.booksOpen)}</td></tr>
  <tr><td>Everything that moved in the year</td><td class="r">${sg2(S.bankClose - S.bankOpen)}</td><td class="r">${sg2(S.booksClose - S.booksOpen)}</td></tr>
  <tr class="tot"><td>End of the year (${fd(M.lastDate)})</td><td class="r">${sgn(S.bankClose)}</td><td class="r">${sgn(S.booksClose)}</td></tr></table>
  <p>The books began the year ${sgn(S.opening)} lower than the bank, because three checks written in December had not been cashed yet. They cleared in January and are listed in section 3.</p>
  <h3>What the ${sgn(Math.abs(S.diff))} difference is made of</h3>
  <table><tr><th>Item</th><th class="r">Lines</th><th class="r">Amount</th></tr>
  <tr><td>Where the two started (three December checks)</td><td class="r">3</td><td class="r">${sg2(S.opening)}</td></tr>
  ${S.rows.map(r => `<tr><td>${esc(r.label)}</td><td class="r">${r.bank.length + r.books.length}</td><td class="r">${sg2(r.amount)}</td></tr>`).join('')}
  <tr class="tot"><td>Bank minus books at the end of the year</td><td></td><td class="r">${sgn(S.diff)}</td></tr>
  <tr><td>Not accounted for</td><td></td><td class="r">${sgn(S.unexplained)}</td></tr></table>

  <h3>The same thing, the way an accountant writes a bank reconciliation</h3>
  <table><tr><th>Bank</th><th class="r">Lines</th><th class="r">Amount</th></tr>
  <tr><td>Balance per the bank at ${fd(M.lastDate)}</td><td></td><td class="r">${sgn(S.bankClose)}</td></tr>
  ${S.classic.bankAdj.map(r => `<tr><td>${esc(r.label)}</td><td class="r">${r.bank.length + r.books.length}</td><td class="r">${sg2(r.amount)}</td></tr>`).join('')}
  <tr class="tot"><td>Adjusted bank balance</td><td></td><td class="r">${sgn(S.classic.adjBank)}</td></tr></table>
  <table><tr><th>Books</th><th class="r">Lines</th><th class="r">Amount</th></tr>
  <tr><td>Balance per the books at ${fd(M.lastDate)}</td><td></td><td class="r">${sgn(S.booksClose)}</td></tr>
  ${S.classic.booksAdj.map(r => `<tr><td>${esc(r.label)}</td><td class="r">${r.bank.length + r.books.length}</td><td class="r">${sg2(r.amount)}</td></tr>`).join('')}
  <tr class="tot"><td>Adjusted books balance</td><td></td><td class="r">${sgn(S.classic.adjBooks)}</td></tr></table>
  <p>${S.classic.adjBank === S.classic.adjBooks ? '<span class="ok">The two adjusted balances agree.</span>' : `The two differ by ${sgn(S.classic.adjBank - S.classic.adjBooks)}.`} The three December checks are in neither list: the books took them out last year, the bank took them out in January. Each correction on the books side is something to write down or delete; each item on the bank side is something that will reach the bank in January.</p>

  <h2>2. What was matched</h2>
  <table><tr><th>Kind</th><th class="r">Matches</th><th class="r">Bank lines</th><th class="r">Entries</th><th class="r">Bank total</th><th>How</th></tr>
  ${RULE_ORDER.filter(r => byRule.has(r)).map(r => { const gs = byRule.get(r); return `<tr><td><b>${RULES[r][0]}</b></td><td class="r">${gs.length}</td><td class="r">${gs.reduce((a, g) => a + g.bank.length, 0)}</td><td class="r">${gs.reduce((a, g) => a + g.books.length, 0)}</td><td class="r">${sgn(gs.reduce((a, g) => a + sumB(g.bank), 0))}</td><td class="small">${RULES[r][1]}</td></tr>`; }).join('')}
  <tr class="tot"><td>All</td><td class="r">${groups.length}</td><td class="r">${store.bankIn.size}</td><td class="r">${store.bookIn.size}</td><td class="r">${sgn(groups.reduce((a, g) => a + sumB(g.bank), 0))}</td><td></td></tr></table>`;

  const withDiff = groups.filter(g => g.diff !== 0 && g.rule !== 'card').sort((a, b) => a.rule.localeCompare(b.rule));
  const cardDiff = groups.filter(g => g.rule === 'card');
  h += `<h3>Matches where the two sides differ</h3><p>Card payouts: ${plural(cardDiff.length, 'week')}, fees ${sgn(Math.abs(cardDiff.reduce((a, g) => a + g.diff, 0)))} in all (${(Math.abs(cardDiff.reduce((a, g) => a + g.diff, 0)) / Math.max(1, cardDiff.reduce((a, g) => a + sumE(g.books), 0)) * 100).toFixed(2)}% of the sales). The other ${withDiff.length}:</p>
  <table><tr><th>Bank</th><th>Books</th><th class="r">Bank</th><th class="r">Books</th><th class="r">Difference</th><th>Why</th></tr>
  ${withDiff.map(g => `<tr><td>${g.bank.join(', ')}</td><td>${g.books.join(', ')}</td><td class="r">${sgn(sumB(g.bank))}</td><td class="r">${sgn(sumE(g.books))}</td><td class="r">${sg2(g.diff)}</td><td class="small">${esc(g.why)}</td></tr>`).join('')}</table>`;

  const hand = groups.filter(g => g.src === 'hand' || g.src === 'accepted');
  if (hand.length || brokenN) {
    h += `<h3>Decisions made by the person keeping the books</h3><table><tr><th>Decision</th><th>Bank</th><th>Books</th><th class="r">Difference</th><th>Note</th></tr>
    ${hand.map(g => `<tr><td>${g.src === 'hand' ? 'Matched by hand' : 'Accepted a proposed match'}</td><td>${g.bank.join(', ')}</td><td>${g.books.join(', ')}</td><td class="r">${g.diff ? sg2(g.diff) : 'none'}</td><td class="small">${esc(g.note || g.why)}</td></tr>`).join('')}</table>
    ${brokenN ? `<p class="small">${plural(brokenN, 'automatic match', 'automatic matches')} ${brokenN === 1 ? 'was' : 'were'} taken apart.</p>` : ''}`;
  }

  // section 3
  const reasonText = (id, side) => { const x = store.explained.get(id); return x ? C.reasonLabel(side, x.reason) + (x.note ? ' (' + x.note + ')' : '') : ''; };
  const catRows = (ids, side) => {
    const get = side === 'bank' ? B : E; const byCat = new Map();
    for (const id of ids) { const c = C.catOf(id).cat; if (!byCat.has(c)) byCat.set(c, []); byCat.get(c).push(id); }
    const order = ['missing', 'paid twice', 'entered twice', 'bank only', 'last year', 'timing', 'open'];
    return [...byCat.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).map(([cat, list]) => {
      const total = list.reduce((a, i) => a + get.get(i).c, 0);
      return `<h3>${esc(C.CATS[cat].title)} \u00b7 ${plural(list.length, side === 'bank' ? 'line' : 'entry', side === 'bank' ? 'lines' : 'entries')} \u00b7 ${sg2(total)}</h3><p class="small">${esc(C.CATS[cat].hint)}</p>
      <table><tr><th>${side === 'bank' ? 'Line' : 'Entry'}</th><th>Date</th><th>${side === 'bank' ? 'The bank says' : 'The books say'}</th><th class="r">Amount</th><th>Why it has no other side</th></tr>
      ${list.map(id => { const x = get.get(id); const why = C.catOf(id).why; const dec = reasonText(id, side === 'bank' ? 'bank' : 'books'); return `<tr><td>${x.id}</td><td>${fd(x.date)}</td><td>${side === 'bank' ? esc(x.text) : esc(x.who + (x.ref ? ', ' + x.ref : '') + (x.note ? ' (' + x.note + ')' : '') + ', by ' + x.by)}</td><td class="r">${sgn(x.c)}</td><td class="small">${esc(why)}${dec ? `<br><b>Decision:</b> ${esc(dec)}` : ''}</td></tr>`; }).join('')}</table>`;
    }).join('');
  };
  h += `<h2>3. What was not matched, and why</h2><p>${plural(unBank.length, 'bank line')} with nothing in the books, and ${plural(unBooks.length, 'entry', 'entries')} with nothing at the bank.${expBank.length + expBooks.length ? ` ${expBank.length + expBooks.length} of them have been looked at and given a reason by hand.` : ''}</p>
  <h3 style="font-size:14px;margin-top:20px;border-bottom:1px solid #999">At the bank, not in the books</h3>${catRows(unBank.map(l => l.id), 'bank') || '<p>None.</p>'}
  <h3 style="font-size:14px;margin-top:26px;border-bottom:1px solid #999">In the books, not at the bank</h3>${catRows(unBooks.map(e => e.id), 'books') || '<p>None.</p>'}`;

  // section 4
  h += `<h2>4. For the owner</h2>`;
  if (!C.D.findings.length) h += `<p>Nothing that is not an ordinary mistake.</p>`;
  for (const f of C.D.findings) {
    h += `<div class="box"><b>${esc(f.title)}</b> \u00b7 ${sgn(f.amount)}<p>${esc(f.summary)}</p><ul>${f.evidence.map(ev => `<li>${esc(ev.text)}${ev.bank.length ? ` <span class="small">(${ev.bank.join(', ')})</span>` : ''}${ev.books.length ? ` <span class="small">(${ev.books.join(', ')})</span>` : ''}</li>`).join('')}</ul><p class="small">${esc(f.caveat)}</p></div>`;
  }
  if (C.D.notes.length) h += `<h3>Also worth knowing</h3>` + C.D.notes.map(n => `<div class="box note"><b>${esc(n.title)}</b><p>${esc(n.text)}</p></div>`).join('');

  const diffNames = (C.D.aliases || []).filter(a => a.differs);
  if (diffNames.length) h += `<h3>Customers whose bank name is not their name in the books</h3><table><tr><th>The bank prints</th><th>The books call them</th><th class="r">Bank lines</th><th>How it is known</th></tr>${diffNames.map(a => `<tr><td>${esc(a.payer)}</td><td>${esc(a.who)}</td><td class="r">${a.lines}</td><td class="small">${a.votes ? `the invoice numbers on ${a.votes} of its bank lines are this customer's` : 'the amounts match this customer\u2019s entries, nothing else does'}</td></tr>`).join('')}</table>`;
  h += `<h2>5. How to check this</h2><p>Every match above carries its reason (appendix). The matcher never guesses silently: where it was not sure it said so and left the choice to a person. Amounts are compared in whole cents. A bank line with several entries means one payment covered several bills; one entry with several bank lines means one bill was paid in pieces. When something was entered or paid twice, one of the two is in the match and the other is in section 3.</p>`;

  // appendix
  const all = groups.slice().sort((a, b) => B.get(a.bank[0] || 'B0001').date.localeCompare(B.get(b.bank[0] || 'B0001').date) || a.id.localeCompare(b.id));
  const short = { standing: 'rent', debit: 'electricity', wages: 'wages', check: 'check no.', refund: 'refund', transfer: 'transfer', card: 'card week', invoice: 'invoice no.', exact: 'same amount', partial: 'in pieces', multi: 'several bills', deposit: 'deposit', wire: 'wire', typo: 'typo', late: 'late', hand: 'by hand' };
  h += `<h2>Appendix: every match</h2><p class="small">One line each. The kind of match is explained in section 2; the reason is spelled out where the two sides differ, where the matcher was not sure, or where it was done by hand.</p>
  <table style="font-size:10.5px"><tr><th>Bank</th><th>Date</th><th>Text</th><th class="r">Amount</th><th>Books</th><th class="r">Amount</th><th class="r">Diff.</th><th>Kind</th></tr>
  ${all.map(g => { const nontrivial = g.diff !== 0 || g.conf < 0.95 || g.src === 'hand' || g.src === 'accepted'; return `<tr><td>${g.bank.join(', ')}</td><td>${g.bank.length ? fd(B.get(g.bank[0]).date) : ''}</td><td>${esc(g.bank.length > 2 ? g.bank.length + ' bank lines' : g.bank.map(i => B.get(i).text).join(' + '))}</td><td class="r">${sgn(sumB(g.bank))}</td><td>${g.books.length > 6 ? g.books[0] + ' to ' + g.books[g.books.length - 1] + ' (' + g.books.length + ')' : g.books.join(', ')}</td><td class="r">${sgn(sumE(g.books))}</td><td class="r">${g.diff ? sg2(g.diff) : ''}</td><td>${short[ruleOf(g)] || ruleOf(g)}</td></tr>` + (nontrivial ? `<tr><td></td><td colspan="7" class="small" style="padding-bottom:5px">${esc(g.why)}</td></tr>` : ''); }).join('')}</table>
  </article>`;
  return h;
}
