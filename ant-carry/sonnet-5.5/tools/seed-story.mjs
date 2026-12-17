// What happens in each seed: when the walls are cleared and how much the load
// jams and backs off on the way. Used to choose the seed for the film.
//   node tools/seed-story.mjs [first] [count]
import { createWorld, stepWorld } from '../src/sim/world.js';

const first = Number(process.argv[2] ?? 1);
const count = Number(process.argv[3] ?? 40);
const rows = [];
for (let seed = first; seed < first + count; seed++) {
  const w = createWorld(seed);
  let t1 = null, still = 0, jams = 0, turned = 0, back = 0, far = 0, a = w.body.a;
  while (!w.done) {
    stepWorld(w);
    w.events.length = 0;
    if (w.through >= 1 && t1 === null) t1 = w.time;
    if (w.stats.speed < 0.3) {
      still += w.cfg.dt;
      if (still > 1.2 && still - w.cfg.dt <= 1.2) jams++;
    } else still = 0;
    turned += Math.abs(w.body.a - a);
    a = w.body.a;
    if (w.body.x > far) far = w.body.x;
    else if (far - w.body.x > 4) { back++; far = w.body.x; }
  }
  rows.push({ seed, first: +(t1 ?? -1).toFixed(1), through: +(w.solvedAt ?? -1).toFixed(1), jams, backedOff: back, turns: +(turned / 6.283).toFixed(1) });
}
console.table(rows);
