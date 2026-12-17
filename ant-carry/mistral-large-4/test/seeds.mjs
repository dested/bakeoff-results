// Runs N seeds headlessly through the pure sim and reports outcomes.
// Usage: node test/seeds.mjs [firstSeed] [count] [maxSimSeconds]
import { createSim } from '../src/sim.js';

const first = Number(process.argv[2] ?? 1);
const count = Number(process.argv[3] ?? 10);
const cap = Number(process.argv[4] ?? 1500);

const rows = [];
for (let s = first; s < first + count; s++) {
  const sim = createSim(s, {});
  const t0 = Date.now();
  let lastThrough = 0, slitTimes = {};
  while (!sim.done) {
    sim.advance(0.5);
    if (sim.through !== lastThrough) {
      lastThrough = sim.through;
      slitTimes[lastThrough] = sim.time.toFixed(1);
    }
    if (sim.time > cap) break;
  }
  const ok = sim.through === 2 && !sim.gaveUp;
  rows.push({
    seed: s,
    result: ok ? 'THROUGH' : (sim.through === 2 ? 'slit2 but not nest' : `stuck at ${sim.through}/2`),
    through: sim.through,
    time: sim.time.toFixed(1),
    slitTimes: JSON.stringify(slitTimes),
    wall: `x=${sim.load.x.toFixed(0)} y=${sim.load.y.toFixed(0)} th=${(sim.load.theta * 180 / Math.PI).toFixed(0)}`,
    ms: Date.now() - t0,
  });
}
for (const r of rows) console.log(JSON.stringify(r));
console.log(`\n${rows.filter(r => r.result === 'THROUGH').length}/${rows.length} seeds through both slits`);
