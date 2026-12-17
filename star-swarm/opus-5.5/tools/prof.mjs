// node tools/prof.mjs <n> <sides> [startSeed] [map] — time spent in AI vs sim
import { createMatch } from '../web/js/game.js';
import { DT } from '../web/js/sim.js';
const n = +(process.argv[2] || 5);
const sides = (process.argv[3] || 'hard,medium').split(',');
const start = +(process.argv[4] || 1);
const map = process.argv[5] || null;
let tAI = 0, tSim = 0, secs = 0;
for (let i = 0; i < n; i++) {
  const { sim, controllers } = createMatch({ seed: start + i, sides, map });
  while (sim.winner < 0 && sim.tick < 1200 / DT) {
    let t0 = performance.now();
    for (const c of controllers) c && c.update(sim);
    let t1 = performance.now();
    sim.step();
    tSim += performance.now() - t1; tAI += t1 - t0;
  }
  secs += sim.time;
}
console.log(`games=${n} avgGameSec=${(secs / n).toFixed(0)} ai=${(tAI / n).toFixed(0)}ms/game sim=${(tSim / n).toFixed(0)}ms/game`);
