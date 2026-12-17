// Run a set of seeds headlessly and print a table.
//   node tools/run-seeds.mjs [first] [count] [ants]
//
// The numbers in RULES.md come from this script.

import { World } from '../src/sim/world.js';
import { collideBoxBox, partBox } from '../src/sim/body.js';

const first = parseInt(process.argv[2] || '1', 10);
const count = parseInt(process.argv[3] || '10', 10);
const ants = parseInt(process.argv[4] || '26', 10);
const limit = 300; // seconds of simulated time per seed

function run(seed) {
  const w = new World({ seed, ants });
  const b = w.body;
  const dt = w.cfg.dt;
  let maxPen = 0;
  let jams = 0;
  let wasBacking = false;
  let firstJam = null;
  let turns = 0;
  let lastAng = b.a;
  while (w.time < limit && !w.done) {
    w.step(dt);
    for (const p of b.parts) {
      const bx = partBox(p, b);
      for (const wl of w.walls) {
        const hit = collideBoxBox(bx, wl);
        if (hit && hit.depth > maxPen) maxPen = hit.depth;
      }
    }
    const backing = w.ants.some((a) => a.state === 'backoff');
    if (backing && !wasBacking) {
      jams++;
      if (firstJam === null) firstJam = w.time;
    }
    wasBacking = backing;
    // count how many times the load swings through a big angle change
    let da = b.a - lastAng;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    if (Math.abs(da) > 0.12) turns++;
    lastAng = b.a;
  }
  const outcome = w.through >= 2 ? 'both slits' : w.through === 1 ? 'one slit' : 'no slit';
  return {
    seed,
    outcome,
    through: w.through,
    time: w.time,
    done: w.done,
    jams,
    firstJam,
    turns,
    maxPen,
    x: b.x,
    y: b.y,
    ang: ((b.a * 180) / Math.PI + 360) % 360,
  };
}

const rows = [];
for (let s = first; s < first + count; s++) rows.push(run(s));

console.log('| seed | outcome | slits | sim time | jams | load | angle | worst overlap |');
console.log('| ---: | --- | ---: | ---: | ---: | --- | ---: | ---: |');
for (const r of rows) {
  console.log(
    `| ${r.seed} | ${r.outcome} | ${r.through}/2 | ${r.time.toFixed(1)} s | ${r.jams} | ` +
    `${r.x.toFixed(2)}, ${r.y.toFixed(2)} | ${r.ang.toFixed(0)}° | ${r.maxPen.toFixed(4)} |`,
  );
}
const ok = rows.filter((r) => r.through >= 2).length;
const times = rows.filter((r) => r.through >= 2).map((r) => r.time).sort((a, b) => a - b);
console.log('');
console.log(`${ok}/${rows.length} seeds carried the load through both slits.`);
if (times.length) {
  console.log(`fastest ${times[0].toFixed(1)} s, slowest ${times[times.length - 1].toFixed(1)} s.`);
}
console.log(`worst overlap with a wall in any run: ${Math.max(...rows.map((r) => r.maxPen)).toFixed(4)} world units.`);
