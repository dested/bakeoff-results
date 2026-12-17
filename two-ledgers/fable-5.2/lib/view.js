'use strict';
// Turns the matcher's result into what the app in the browser needs.
const { reconcile, answer } = require('./engine.js');

function buildYear(bankCsv, booksCsv) {
  const r = reconcile(bankCsv, booksCsv);
  const open = {};
  for (const o of r.open_bank) open[o.id] = { tag: o.tag || 'missing', why: o.why || '', twin: o.twin || null, series: o.series || null };
  for (const o of r.open_books) open[o.id] = { tag: o.tag || 'not-in-bank', why: o.why || '', twin: o.twin || null };
  const first = r.bank[0], last = r.bank[r.bank.length - 1];
  const openingBank = first && first.bal !== null ? first.bal - first.c : 0;
  const closingBank = last && last.bal !== null ? last.bal : openingBank + r.bank.reduce((s, b) => s + b.c, 0);
  // does the bank's own arithmetic hold?
  let running = openingBank, statementOk = true;
  for (const b of r.bank) { running += b.c; if (b.bal !== null && b.bal !== running) { statementOk = false; break; } }
  const year = first ? first.date.slice(0, 4) : '';
  // lines to set beside a finding, so the claim can be checked by eye
  for (const f of (r.findings || [])) {
    const m = /^acct-(person|split):(.+):(\d+)$/.exec(f.key || '');
    if (!m) continue;
    const name = m[2], acct = m[3];
    const sameAcct = r.bank.filter(b => b.p.type === 'transfer' && b.p.acct === acct && b.p.name !== name);
    const sameName = r.bank.filter(b => b.p.type === 'transfer' && b.p.name === name && b.p.acct !== acct);
    f.compare = [];
    if (sameAcct.length) f.compare.push({ title: `The same account, ..${acct}, under another name`, bank: sameAcct.slice(0, 8).map(b => b.id), more: Math.max(0, sameAcct.length - 8), hot: true });
    if (sameName.length) f.compare.push({ title: `For comparison: the other payments to ${name.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase())}`, bank: sameName.slice(0, 5).map(b => b.id), more: Math.max(0, sameName.length - 5), hot: false });
  }
  const names = {}; // what the bank calls them -> what the books call them
  for (const a of (r.alias || [])) names[a.bank] = a.who;
  for (const [k, v] of (r.outNames || [])) if (v) names[k] = v;
  return {
    name: 'Tern Street Bindery', year,
    bank: r.bank.map(b => ({ id: b.id, date: b.date, text: b.text, c: b.c, bal: b.bal, type: b.p.type, name: b.p.name || '', acct: b.p.acct || null })),
    books: r.books.map(e => ({ id: e.id, date: e.date, kind: e.kind, who: e.who, ref: e.ref, c: e.c, by: e.by, note: e.note })),
    groups: r.groups.map(g => ({ id: g.id, bank: g.bank, books: g.books, difference_cents: g.difference_cents, rule: g.rule, conf: g.conf, why: g.why, issue: g.issue || null })),
    open, suggestions: r.suggestions || [], findings: r.findings || [],
    meta: { openingBank, closingBank, statementOk, cardModel: r.cardModel || null, alias: r.alias || [], names },
    answer: answer(r),
  };
}
module.exports = { buildYear };
