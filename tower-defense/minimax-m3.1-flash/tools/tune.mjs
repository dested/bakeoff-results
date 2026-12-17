// Balance harness: run the archetypes and print where each one dies.
import { lazyStrategy, casualStrategy, aiStrategy } from './strategies.mjs';
import { planWave } from '../src/ai.js';
import { Sim, play, DT } from '../src/sim.js';
import { readFileSync, existsSync } from 'node:fs';

const seeds = process.argv.slice(2).length ? process.argv.slice(2).map(Number) : [1, 2, 3, 7];
const mode = process.env.MODE || 'all';

function show(name, r) {
  const s = r.result;
  console.log(
    `${name.padEnd(8)} seed ${String(r.seed ?? '').padEnd(3)} wave ${String(s.wave).padStart(2)}  ` +
    `lives ${String(s.lives).padStart(2)}  gold ${String(s.gold).padStart(5)}  ` +
    `kills ${String(s.stats.kills).padStart(4)}  leaked ${String(s.stats.leaked).padStart(2)}  ` +
    `towers ${String(r.sim.towers.length).padStart(2)}  ${s.won ? 'WON' : 'lost'}`
  );
}

for (const seed of seeds) {
  if (mode === 'all' || mode === 'lazy') { const r = lazyStrategy(seed); r.seed = seed; show('lazy', r); }
  if (mode === 'all' || mode === 'casual') { const r = casualStrategy(seed); r.seed = seed; show('casual', r); }
  if (mode === 'all' || mode === 'ai') { const r = aiStrategy(seed); r.seed = seed; show('ai', r); }
  for (const f of ['win.json', 'lazy.json']) {
    const url = new URL('../' + f, import.meta.url);
    if (!existsSync(url)) continue;
    const orders = JSON.parse(readFileSync(url, 'utf8'));
    const res = play(seed, orders);
    console.log(`${f.padEnd(8)} seed ${String(seed).padEnd(3)} wave ${String(res.wave).padStart(2)}  lives ${String(res.lives).padStart(2)}  ${res.won ? 'WON' : 'lost'}`);
  }
  console.log('');
}
