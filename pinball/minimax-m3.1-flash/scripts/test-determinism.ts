/**
 * Determinism / safety test.  Run with:  npm test
 *
 *  - the same seed must always produce the exact same score
 *  - different seeds must not produce identical scores
 *  - the ball must never escape the table (escaped === 0)
 *  - every game must terminate
 */
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateTable } from '../src/engine/table';
import type { TableDef } from '../src/engine/table';
import { playGame } from '../src/engine/headless';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dir = resolve(__dirname, '../src/tables');

let failures = 0;
function check(name: string, ok: boolean, detail = '') {
  if (ok) {
    console.log(`  ok   ${name}`);
  } else {
    failures++;
    console.log(`  FAIL ${name} ${detail}`);
  }
}

const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
check('tables found', files.length > 0, `(${files.length})`);

for (const f of files) {
  const raw = JSON.parse(readFileSync(resolve(dir, f), 'utf8'));
  const table = validateTable(raw) as TableDef;
  console.log(`\n=== ${table.name} (${table.id}) ===`);

  const a = playGame(table, 4242, 3);
  const b = playGame(table, 4242, 3);
  check('same seed -> same score', a.score === b.score && a.seconds === b.seconds, `${a.score} vs ${b.score}`);
  check('game terminates', a.seconds < 600, `${a.seconds}s`);
  check('balls drain', a.drained >= 3, `drained=${a.drained}`);
  check(
    'extra balls are granted, not lost',
    a.drained === 3 || a.drained === 4,
    `drained=${a.drained}`,
  );
  check('nothing escapes', a.escaped === 0, `escaped=${a.escaped}`);
  check('score is non zero', a.score > 0, `score=${a.score}`);

  const c = playGame(table, 99, 3);
  check('other seed -> other score', c.score !== a.score, `${c.score} vs ${a.score}`);
  check('other seed: nothing escapes', c.escaped === 0, `escaped=${c.escaped}`);

  console.log(
    `  seed 4242 -> ${String(a.score).padStart(9)} pts / ${a.seconds}s   seed 99 -> ${String(c.score).padStart(9)} pts / ${c.seconds}s`,
  );
}

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
if (failures > 0) process.exit(1);
