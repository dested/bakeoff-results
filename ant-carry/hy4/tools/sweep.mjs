import { World, countCleared, TUNE } from '../src/sim.js';

for (const k of Object.keys(TUNE)) if (process.env['T_' + k] != null) TUNE[k] = Number(process.env['T_' + k]);
const antCount = Number(process.env.ANTS || 96);
const maxTime = Number(process.env.MAXTIME || 400);
const dt = 1 / 120;
const NSEED = Number(process.env.NSEED || 10);
const seeds = Array.from({length: NSEED}, (_, i) => i + 1);
let passed = 0, tot = 0;
const fail = [];
for (const seed of seeds) {
  const w = new World(seed, { antCount, maxTime });
  while (!w.done) w.step(dt);
  const th = countCleared(w);
  if (th >= 2) { passed++; tot += w.time; } else fail.push(`${seed}:${th}`);
}
console.log(`ANTS=${antCount} MAXTIME=${maxTime} ` +
  Object.entries(TUNE).map(([k,v])=>`${k}=${v}`).join(' ') +
  ` | PASS ${passed}/${NSEED} avgT=${passed?(tot/passed).toFixed(0):'-'} fail=[${fail.join(',')}]`);
