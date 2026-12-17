// What ./build runs: every file is there and parses, and the ten lists read the way FILES.md says they do.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Book, publicCustomer } from '../engine/book.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const want = [ // file, rows, waiting, customers
  ['Halfmoon Yoga - Sheet1.csv', 620, 15, 605], ['Kundenliste Bootsverleih Ahlsee.csv', 240, 5, 235], ['bramble nursery customers.csv', 158, 2, 156],
  ['copperleaf_report_FINAL(2).csv', 331, 3, 328], ['fern-and-fable-books.csv', 184, 5, 179], ['members.csv', 506, 4, 502], ['old mill bakery.csv', 412, 6, 406],
  ['pocket_twine_customers_2026.csv', 1951, 5, 1844], ['saltbox-accounts-export.csv', 275, 6, 269], ['the long table.csv', 379, 5, 362],
];
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error('  ✗ ' + m); } };
for (const f of ['server.mjs', 'run', 'web/index.html', 'web/style.css', 'web/app.js', 'web/film.js', 'web/receipt.js', 'web/sound.js', 'web/say.js', 'web/foxglove.js', 'web/icon.svg', 'web/vendor/preact-htm.js', 'web/fonts/gabarito-latin-wght-normal.woff2']) ok(existsSync(join(root, f)), `${f} is missing`);
const book = new Book(); let total = 0; const look = () => JSON.stringify(book.customers().map(publicCustomer));
for (const [name, rows, waiting, people] of want) {
  const bytes = new Uint8Array(readFileSync(join(root, 'seed', name))), before = look(), i = book.add(bytes, name);
  ok(i.rows.size === rows, `${name}: ${i.rows.size} rows, not ${rows}`); ok(book.waitingRows(i).length === waiting, `${name}: ${book.waitingRows(i).length} waiting, not ${waiting}`);
  const r = book.commit(i); total += people; ok(r.added === people && r.changed === 0, `${name}: ${r.added} added, not ${people}`); ok(book.customers().length === total, `${name}: the book has ${book.customers().length}, not ${total}`);
  const p = book.foresee(i); ok(p.newRows + p.joinedFile + p.joinedBook + p.waiting.length === rows, `${name}: the rows don’t add up`);
  const after = look(), again = book.add(bytes, name), twice = book.commit(again); ok(twice.added === 0 && twice.changed === 0 && look() === after, `${name}: the same file twice changed something`); book.undo(again);
  book.undo(i); ok(look() === before, `${name}: taking it back didn’t leave the book as it was`); book.commit(i); ok(look() === after, `${name}: putting it back isn’t the same`);
}
// Two customers turn out to be one, and then that list is taken back: both return, under their own numbers.
{
  const b = new Book(), csv = t => new TextEncoder().encode('Name,Email,Phone,Owes\n' + t), see = () => JSON.stringify(b.customers().map(publicCustomer));
  b.commit(b.add(csv('Ann Lee,ann@post.example,,1.00\nBo Dunn,bo@post.example,555-201-2000,0.00\n'), 'a.csv')); b.commit(b.add(csv('Ann Lee,,555-201-1000,2.00\nBo Dunn,bo@post.example,,0.00\n'), 'b.csv'));
  const before = see(), c = b.add(csv('Ann Lee,ann@post.example,555-201-1000,3.00\nBo Dunn,bo@post.example,,9.00\n'), 'c.csv');
  b.commit(c); ok(b.customers().length === 2, 'three rows for Ann are one customer'); b.undo(c); ok(see() === before, 'taking back the list that joined two customers leaves them as they were');
}
if (bad) { console.error(`${bad} things are not right.`); process.exit(1); }
console.log(`Foxglove is ready. Ten lists read, ${total} customers, every row accounted for.`);
