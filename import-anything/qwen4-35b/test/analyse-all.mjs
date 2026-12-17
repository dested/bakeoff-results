import { readFile, readdir } from 'node:fs/promises';
import { analyse } from '../lib/import.mjs';
import { createBook, commitImport, undoImport, publicCustomer } from '../lib/book.mjs';

const dir = new URL('../seed/', import.meta.url).pathname;
const files = (await readdir(dir)).filter((f) => f.endsWith('.csv')).sort();
const only = process.argv[2];
const show = Number(process.argv[3] || 0);

for (const f of files) {
  if (only && !f.includes(only)) continue;
  const buf = await readFile(dir + f);
  const imp = analyse(buf, f);
  const book = createBook();
  const result = commitImport(imp, book);
  console.log('='.repeat(96));
  console.log(f, '|', imp.encoding, imp.delimiter, imp.hasHeadings ? 'headings@' + imp.headerLine : 'NO HEADINGS');
  const c = imp.counts;
  console.log(`  lines ${c.lines} = blank ${c.blank} + heading ${c.heading} + title ${c.title} + footer ${c.footer} + data ${c.data}`);
  console.log(`  data ${c.data} = ready ${c.ready} + waiting rows ${new Set(imp.waiting.map((w) => w.line)).size}`);
  console.log(`  commit ${JSON.stringify(result)} -> book ${book.customers.size}`);
  if (show) {
    let n = 0;
    for (const cust of book.customers.values()) {
      if (n++ >= show) break;
      console.log('    ', JSON.stringify(publicCustomer(cust)));
    }
  }
  const undo = undoImport(imp, book);
  console.log(`  undo ${JSON.stringify(undo)} -> book ${book.customers.size}`);
  const groups = new Map();
  for (const w of imp.waiting) {
    const k = `${w.field} :: ${w.reason}`;
    groups.set(k, (groups.get(k) || 0) + 1);
  }
  for (const [k, v] of [...groups].sort((a, b) => b[1] - a[1])) console.log(`    ${v} x ${k}`);
}
