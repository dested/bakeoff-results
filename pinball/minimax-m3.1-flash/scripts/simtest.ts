/**
 * Headless sanity harness: plays a few games per table and reports the
 * outcome plus a few diagnostics.  Run with:  node_modules/.bin/jiti scripts/simtest.ts
 */
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateTable } from '../src/engine/table';
import type { TableDef } from '../src/engine/table';
import { playGame } from '../src/engine/headless';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dir = resolve(__dirname, '../src/tables');

for (const f of readdirSync(dir).filter((x: string) => x.endsWith('.json'))) {
  const raw = JSON.parse(readFileSync(resolve(dir, f), 'utf8'));
  const table = validateTable(raw) as TableDef;
  console.log(`\n=== ${table.name} (${table.id}) ===`);
  for (const seed of [1, 2, 7, 12345]) {
    const t0 = Date.now();
    const r = playGame(table, seed, 3);
    const ms = Date.now() - t0;
    console.log(
      `seed ${String(seed).padStart(6)}  score ${String(r.score).padStart(9)}  drained ${r.drained}  escaped ${r.escaped}  ${r.seconds}s sim  (${ms}ms)`,
    );
  }
}
