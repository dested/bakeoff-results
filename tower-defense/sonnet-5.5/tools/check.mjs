// Verifies the shipped order scripts against the simulation. `node tools/check.mjs [--strict]`
import fs from 'node:fs';
import { play } from '../web/sim.js';
const strict = process.argv.includes('--strict');
const dir = new URL('..', import.meta.url).pathname;
let bad = 0;
for (const [file, want] of [['win.json', true], ['lazy.json', false]]) {
  const p = dir + file;
  if (!fs.existsSync(p)) { console.log(`check: ${file} missing`); bad++; continue; }
  const orders = JSON.parse(fs.readFileSync(p, 'utf8'));
  const t0 = Date.now();
  const r = play(1, orders);
  const again = play(1, orders);
  const same = JSON.stringify(r) === JSON.stringify(again);
  const ok = r.won === want && same;
  console.log(`check: ${file}: ${orders.length} orders -> ${JSON.stringify(r)} ${same ? 'deterministic' : 'NONDETERMINISTIC'} ${ok ? 'OK' : 'UNEXPECTED'} (${Date.now() - t0}ms)`);
  if (!ok) bad++;
}
if (strict && bad) process.exit(1);
