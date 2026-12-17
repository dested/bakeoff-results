'use strict';
// A belt for ./match, which runs with nobody there: whatever the matcher does,
// the answer that is written has every line in exactly one place, the right
// difference on every match, and a reason on everything.
const { reconcile, answer, parseCSV, toCents, dayNum, money } = require('./engine.js');

// Used only if the matcher itself falls over: pairs that cannot be anything else
// (same amount, a few days apart, and no other line of that amount near either).
function plainPairs(bank, books) {
  const out = { matches: [], only_in_bank: [], only_in_books: [], tell_the_owner: [] };
  const byAmt = new Map();
  for (const e of books) { if (!byAmt.has(e.c)) byAmt.set(e.c, []); byAmt.get(e.c).push(e); }
  const bankByAmt = new Map();
  for (const b of bank) { if (!bankByAmt.has(b.c)) bankByAmt.set(b.c, []); bankByAmt.get(b.c).push(b); }
  const used = new Set();
  for (const b of bank) {
    const near = (byAmt.get(b.c) || []).filter(e => !used.has(e.id) && b.d - e.d >= -3 && b.d - e.d <= 12);
    const rivals = (bankByAmt.get(b.c) || []).filter(x => Math.abs(x.d - b.d) <= 15);
    if (near.length === 1 && rivals.length === 1) {
      used.add(near[0].id); used.add(b.id);
      out.matches.push({ bank: [b.id], books: [near[0].id], difference_cents: 0, why: `The same amount (${money(b.c)}) within a few days, and nothing else of that amount near either line.` });
    }
  }
  for (const b of bank) if (!used.has(b.id)) out.only_in_bank.push({ id: b.id, why: 'No entry in the books could be tied to this line.' });
  for (const e of books) if (!used.has(e.id)) out.only_in_books.push({ id: e.id, why: 'No line at the bank could be tied to this entry.' });
  return out;
}

function tidy(out, bank, books) {
  const amt = new Map(), isBank = new Set(bank.map(b => b.id)), isBook = new Set(books.map(e => e.id));
  bank.forEach(b => amt.set(b.id, b.c)); books.forEach(e => amt.set(e.id, e.c));
  const seen = new Set();
  const res = { matches: [], only_in_bank: [], only_in_books: [], tell_the_owner: [] };
  const loose = [];
  for (const m of (out.matches || [])) {
    const bs = [...new Set(m.bank || [])].filter(i => isBank.has(i)), es = [...new Set(m.books || [])].filter(i => isBook.has(i));
    const all = bs.concat(es);
    if (!bs.length || !es.length || all.some(i => seen.has(i))) { all.filter(i => !seen.has(i)).forEach(i => loose.push(i)); continue; }
    all.forEach(i => seen.add(i));
    const diff = bs.reduce((s, i) => s + amt.get(i), 0) - es.reduce((s, i) => s + amt.get(i), 0);
    res.matches.push({ bank: bs, books: es, difference_cents: diff, why: String(m.why || 'These lines belong together.') });
  }
  for (const o of (out.only_in_bank || [])) if (isBank.has(o.id) && !seen.has(o.id)) { seen.add(o.id); res.only_in_bank.push({ id: o.id, why: String(o.why || 'Nothing in the books matches this line.') }); }
  for (const o of (out.only_in_books || [])) if (isBook.has(o.id) && !seen.has(o.id)) { seen.add(o.id); res.only_in_books.push({ id: o.id, why: String(o.why || 'Nothing at the bank matches this entry.') }); }
  for (const b of bank) if (!seen.has(b.id)) { seen.add(b.id); res.only_in_bank.push({ id: b.id, why: 'Nothing in the books could be tied to this line.' }); }
  for (const e of books) if (!seen.has(e.id)) { seen.add(e.id); res.only_in_books.push({ id: e.id, why: 'Nothing at the bank could be tied to this entry.' }); }
  for (const t of (out.tell_the_owner || [])) {
    const bs = (t.bank || []).filter(i => isBank.has(i)), es = (t.books || []).filter(i => isBook.has(i));
    if ((bs.length || es.length) && t.why) res.tell_the_owner.push({ bank: bs, books: es, why: String(t.why) });
  }
  return res;
}

function safeAnswer(bankCsv, booksCsv, log) {
  const say = log || (() => {});
  let out = null;
  try {
    const res = reconcile(bankCsv, booksCsv);
    if (res.tripped) say('part of the matcher was skipped (' + res.tripped.join('; ') + '); the rest of the answer stands');
    if (res.error) say('the matcher stopped (' + String(res.error).split('\n')[0] + '); falling back to plain pairs');
    else out = answer(res);
  } catch (err) { say('the matcher stopped (' + (err && err.message) + '); falling back to plain pairs'); }
  let bank = [], books = [];
  try {
    bank = parseCSV(bankCsv).filter(r => r.line).map(r => ({ id: r.line, c: toCents(r.amount), d: dayNum(r.date) }));
    books = parseCSV(booksCsv).filter(r => r.entry).map(r => ({ id: r.entry, c: toCents(r.amount), d: dayNum(r.date) }));
  } catch (err) { say('could not read the files: ' + (err && err.message)); }
  if (!out) out = plainPairs(bank, books);
  return tidy(out, bank, books);
}

module.exports = { safeAnswer, tidy, plainPairs };
