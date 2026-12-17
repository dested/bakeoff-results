'use strict';
// Quick checks run by ./build: every line is in exactly one place, and the sums hold.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const { parseCSV, toCents } = require(path.join(root, 'lib', 'engine.js'));
const m = JSON.parse(fs.readFileSync(path.join(root, 'matches.json'), 'utf8'));
const bank = parseCSV(fs.readFileSync(path.join(root, 'seed', 'bank.csv'), 'utf8'));
const books = parseCSV(fs.readFileSync(path.join(root, 'seed', 'books.csv'), 'utf8'));
const amt = new Map(); bank.forEach(b => amt.set(b.line, toCents(b.amount))); books.forEach(e => amt.set(e.entry, toCents(e.amount)));
const seen = new Map();
const see = id => seen.set(id, (seen.get(id) || 0) + 1);
for (const g of m.matches) {
  g.bank.forEach(see); g.books.forEach(see);
  const d = g.bank.reduce((s, i) => s + amt.get(i), 0) - g.books.reduce((s, i) => s + amt.get(i), 0);
  if (d !== g.difference_cents) throw new Error('difference wrong in ' + JSON.stringify(g));
  if (!g.bank.length || !g.books.length || !g.why) throw new Error('empty side or no reason: ' + JSON.stringify(g));
}
m.only_in_bank.forEach(o => see(o.id)); m.only_in_books.forEach(o => see(o.id));
for (const id of amt.keys()) if (seen.get(id) !== 1) throw new Error(id + ' appears ' + (seen.get(id) || 0) + ' times');
if (seen.size !== amt.size) throw new Error('unknown ids in the answer');
console.log(`selftest ok: ${m.matches.length} matches, ${m.only_in_bank.length} only in bank, ${m.only_in_books.length} only in books, every line in exactly one place`);
