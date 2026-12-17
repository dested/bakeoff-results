// Sweep the difficulty knobs and report where each archetype ends up.
import { TUNING } from '../src/data.js';
import { lazyStrategy, casualStrategy, aiStrategy } from './strategies.mjs';

const A = (process.env.SW_A || '0.06,0.08,0.10').split(',').map(Number);
const B = (process.env.SW_B || '0.010,0.013,0.016').split(',').map(Number);
const seeds = (process.env.SW_SEEDS || '1').split(',').map(Number);

console.log('hpA   hpB    seed | lazy | casual | ai');
for (const hpA of A) {
  for (const hpB of B) {
    TUNING.hpA = hpA; TUNING.hpB = hpB; TUNING.rangeK = 1.0;
    for (const seed of seeds) {
      const l = lazyStrategy(seed), c = casualStrategy(seed), a = aiStrategy(seed);
      console.log(
        `${hpA.toFixed(3)} ${hpB.toFixed(3)} ${String(seed).padEnd(4)} | ` +
        `w${String(l.result.wave).padStart(2)}(${String(l.result.lives).padStart(2)}) | ` +
        `w${String(c.result.wave).padStart(2)}(${String(c.result.lives).padStart(2)}) t${String(c.sim.towers.length).padStart(2)} | ` +
        `w${String(a.result.wave).padStart(2)}(${String(a.result.lives).padStart(2)}) t${String(a.sim.towers.length).padStart(2)} ${a.result.won ? 'WON' : ''}`
      );
    }
  }
}
