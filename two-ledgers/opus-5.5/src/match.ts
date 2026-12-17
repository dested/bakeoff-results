import { readFileSync, writeFileSync } from "node:fs";
import { reconcile, toFile } from "./engine/index.ts";
import { money } from "./engine/parse.ts";

const [bank, books, out] = process.argv.slice(2);
if (!bank || !books || !out) { console.error("usage: ./match <bank.csv> <books.csv> <out.json>"); process.exit(2); }
const t = Date.now();
const w = reconcile(readFileSync(bank, "utf8"), readFileSync(books, "utf8"));
const f = toFile(w);
// Nothing leaves here unless every line is in exactly one place.
const seen = new Map<string, number>();
for (const id of [...f.matches.flatMap(m => [...m.bank, ...m.books]), ...f.only_in_bank.map(x => x.id), ...f.only_in_books.map(x => x.id)]) seen.set(id, (seen.get(id) ?? 0) + 1);
for (const x of [...w.y.bank, ...w.y.books]) if (seen.get(x.id) !== 1) throw new Error(`${x.id} is in ${seen.get(x.id) ?? 0} places`);
writeFileSync(out, JSON.stringify(f, null, 1) + "\n");
const gap = w.y.bank.reduce((s, b) => s + b.cents, 0) - w.y.books.reduce((s, e) => s + e.cents, 0);
console.log(`${f.matches.length} matches, ${f.only_in_bank.length} only in the bank, ${f.only_in_books.length} only in the books, ${f.tell_the_owner.length} to tell the owner. Bank less books: ${money(gap)}, every cent placed. ${Date.now() - t} ms`);
