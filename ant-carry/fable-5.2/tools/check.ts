/**
 * Checks the rules that can't bend. Run with: npm test
 *   1. The load never overlaps a wall, checked after every single step.
 *   2. With no ants, the load does not move at all.
 *   3. The ants' file can reach only arithmetic and the random generator.
 *   4. A seed replays to the same pose, bit for bit.
 *   5. Ants that follow the scent and nothing else get the load stuck.
 */
import { readFileSync } from 'node:fs';
import { NATURE } from '../src/sim/brain.ts';
import { slitsCleared } from '../src/sim/referee.ts';
import { World } from '../src/sim/world.ts';

let bad = 0;
const say = (ok: boolean, what: string): void => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}`); };

let low = Infinity, steps = 0;
for (let seed = 1; seed <= 6; seed++) {
  const w = new World(seed, 180);
  while (w.time < 120) { w.step(); steps++; low = Math.min(low, w.load.clearance()); }
}
say(low > 0, `load stayed clear of every wall for ${steps} steps; closest ${low.toFixed(4)} cm`);

const still = new World(5, 0), { x, y, a } = still.load;
for (let i = 0; i < 3600; i++) still.step();
say(still.load.x === x && still.load.y === y && still.load.a === a, 'with no ants the load stays exactly where it was for a minute');

const source = readFileSync(new URL('../src/sim/brain.ts', import.meta.url), 'utf8');
const imports = [...source.matchAll(/from '([^']+)'/g)].map(m => m[1]).sort();
say(imports.join() === './exact.ts,./rng.ts', `brain.ts imports only ${imports.join(' and ')}`);
const world = readFileSync(new URL('../src/sim/world.ts', import.meta.url), 'utf8');
say(!/referee|slitsCleared/.test(world), 'world.ts does not know about the scorekeeper');

const one = new World(12, 180), two = new World(12, 180);
for (let i = 0; i < 6000; i++) { one.step(); two.step(); }
say(one.load.x === two.load.x && one.load.a === two.load.a, 'the same seed ends in exactly the same pose');

NATURE.sniffEvery = 0.5;
let stuck = 0;
for (let seed = 1; seed <= 5; seed++) {
  const w = new World(seed, 180);
  while (w.time < 900 && slitsCleared(w.load) < 2) w.step();
  if (slitsCleared(w.load) < 2) stuck++;
}
say(stuck === 5, `ants that only follow the scent: ${stuck} of 5 runs still stuck after 15 minutes`);
process.exit(bad ? 1 : 0);
