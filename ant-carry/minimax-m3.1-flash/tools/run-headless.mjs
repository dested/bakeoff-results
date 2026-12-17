// Headless driver: run seeds, report how far the load got.
//   node tools/run-headless.mjs [seed] [seconds] [ants]

import { World } from '../src/sim/index.js';
import { collideBoxBox, partBox } from '../src/sim/body.js';

const seed = Number(process.argv[2] ?? 1);
const seconds = Number(process.argv[3] ?? 240);
const ants = Number(process.argv[4] ?? 26);
const quiet = process.argv.includes('--quiet');

const world = new World({ seed, ants });
const dt = world.cfg.dt;
const steps = Math.round(seconds / dt);

let lastReport = 0;
let minDist = Infinity;
let maxPen = 0;
for (let i = 0; i < steps; i++) {
  world.step(dt);
  const b = world.body;
  const d = Math.hypot(b.x - world.nest.x, b.y - world.nest.y);
  if (d < minDist) minDist = d;
  // the load must never be inside a wall
  for (const p of b.parts) {
    const bx = partBox(p, b);
    for (const w of world.walls) {
      const hit = collideBoxBox(bx, w);
      if (hit && hit.depth > maxPen) maxPen = hit.depth;
    }
  }
  if (!quiet && world.time - lastReport >= 10) {
    lastReport = world.time;
    const deg = ((b.a * 180) / Math.PI) % 360;
    const states = {};
    for (const a of world.ants) states[a.state] = (states[a.state] || 0) + 1;
    console.log(
      `t=${world.time.toFixed(1).padStart(6)}  load=(${b.x.toFixed(2)},${b.y.toFixed(2)}) ang=${deg.toFixed(0).padStart(4)}  ` +
      `spd=${Math.hypot(b.vx, b.vy).toFixed(2)}  through=${world.through}  ` +
      Object.entries(states).map(([k, v]) => `${k}:${v}`).join(' ')
    );
  }
  if (world.done) break;
}
const b = world.body;
console.log(
  `seed ${seed}: t=${world.time.toFixed(1)} through=${world.through} done=${world.done} ` +
  `load=(${b.x.toFixed(2)},${b.y.toFixed(2)}) ang=${(((b.a * 180) / Math.PI) % 360).toFixed(0)} ` +
  `minDistToNest=${minDist.toFixed(2)} maxPen=${maxPen.toFixed(4)}`
);
