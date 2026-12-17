// Generate win.json and lazy.json from the scripted players, then verify them.
import { writeFileSync } from 'node:fs';
import { TUNING } from '../src/data.js';
import { aiStrategy, lazyStrategy } from './strategies.mjs';
import { play } from '../src/sim.js';

const seed = 1;
const ai = aiStrategy(seed);
const lz = lazyStrategy(seed);
writeFileSync(new URL('../win.json', import.meta.url), JSON.stringify(ai.orders, null, 0));
writeFileSync(new URL('../lazy.json', import.meta.url), JSON.stringify(lz.orders, null, 0));
console.log('win.json orders', ai.orders.length, '->', ai.result);
console.log('lazy.json orders', lz.orders.length, '->', lz.result);
for (const s of [1, 2, 3, 7, 11]) {
  const w = play(s, ai.orders);
  const l = play(s, lz.orders);
  console.log(`seed ${s}: win -> wave ${w.wave} lives ${w.lives} ${w.won ? 'WON' : 'lost'} | lazy -> wave ${l.wave} lives ${l.lives}`);
}
