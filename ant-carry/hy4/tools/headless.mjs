import { World, countCleared, TUNE } from '../src/sim.js';

for (const k of Object.keys(TUNE)) {
  if (process.env['T_' + k] != null) TUNE[k] = Number(process.env['T_' + k]);
}

const antCount = Number(process.env.ANTS || 96);
const dt = 1 / 120;
const seeds = process.argv.slice(2).length ? process.argv.slice(2).map(Number) : [1,2,3,4,5,6,7,8,9,10];
const maxTime = Number(process.env.MAXTIME || 900);

let passed = 0;
for (const seed of seeds) {
  const w = new World(seed, { antCount, maxTime });
  let steps = 0;
  const t0 = Date.now();
  while (!w.done) { w.step(dt); steps++; }
  const wall = (Date.now() - t0) / 1000;
  const th = countCleared(w);
  if (th >= 2) passed++;
  const s = w.snapshot();
  console.log(`seed ${String(seed).padStart(3)} | through ${th} | t=${w.time.toFixed(1)}s | pos=(${s.x.toFixed(1)},${s.y.toFixed(1)}) a=${(s.a*180/Math.PI).toFixed(0)} | ${steps} steps ${wall.toFixed(2)}s wall | ${w.events.filter(e=>e.type==='slit').map(e=>'slit'+e.k+'@'+e.t.toFixed(0)).join(',')}`);
}
console.log(`\nPASSED ${passed}/${seeds.length}`);
