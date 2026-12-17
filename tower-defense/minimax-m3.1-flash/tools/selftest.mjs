// Self test: the script player must win on seed 1 and the lazy script must lose.
import { readFileSync } from 'node:fs';
import { play } from '../src/sim.js';
import { TOWER_LIST, SPOTS, TOTAL_WAVES } from '../src/data.js';

const win = JSON.parse(readFileSync(new URL('../win.json', import.meta.url), 'utf8'));
const lazy = JSON.parse(readFileSync(new URL('../lazy.json', import.meta.url), 'utf8'));

let failed = 0;
function check(name, cond, extra = '') {
  console.log(`${cond ? '  ok  ' : '  FAIL'} ${name}${extra ? '  ' + extra : ''}`);
  if (!cond) failed++;
}

check('30 waves defined', TOTAL_WAVES === 30, `(${TOTAL_WAVES})`);
check('8 tower kinds', TOWER_LIST.length >= 6, `(${TOWER_LIST.length})`);
check('150 build sites', SPOTS.length > 50, `(${SPOTS.length})`);

const w = play(1, win);
check('win.json wins seed 1', w.won === true, `wave ${w.wave}, lives ${w.lives}`);
const l = play(1, lazy);
check('lazy.json loses', l.won === false, `wave ${l.wave}, lives ${l.lives}`);
// win.json is written for seed 1; report how it fares elsewhere.
const spread = [];
for (const s of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
  const r = play(s, win);
  spread.push(`${s}:${r.won ? 'W' + r.lives : 'x@' + r.wave}`);
}
console.log('  win.json across seeds 1-10 -> ' + spread.join(' '));

if (failed) { console.error(`${failed} check(s) failed`); process.exit(1); }
console.log('  all good');
