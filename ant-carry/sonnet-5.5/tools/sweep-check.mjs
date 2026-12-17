// How far into a wall does the load ever get, including between steps?
//   node tools/sweep-check.mjs [seed ...]
// Takes real runs, fills in 20 poses between each pair of steps, and measures
// overlap with its own code, not the physics code's.
import { createWorld, stepWorld } from '../src/sim/world.js';

function depth(part, x, y, c, s, r) {
  const load = [[part.x0, part.y0], [part.x1, part.y0], [part.x1, part.y1], [part.x0, part.y1]]
    .map(([a, b]) => [x + a * c - b * s, y + a * s + b * c]);
  const wall = [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]];
  let least = Infinity;
  for (const [ax, ay] of [[1, 0], [0, 1], [c, s], [-s, c]]) {
    const span = (points) => points.map(([px, py]) => px * ax + py * ay);
    const p = span(load);
    const q = span(wall);
    const over = Math.min(Math.max(...p) - Math.min(...q), Math.max(...q) - Math.min(...p));
    if (over <= 0) return 0;
    least = Math.min(least, over);
  }
  return least;
}

const seeds = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 94];
let poses = 0;
let worst = 0;
for (const seed of seeds) {
  const world = createWorld(seed);
  let was = { x: world.body.x, y: world.body.y, a: world.body.a };
  while (!world.done) {
    stepWorld(world);
    world.events.length = 0;
    const is = world.body;
    for (let i = 1; i <= 20; i++) {
      const t = i / 20;
      const x = was.x + (is.x - was.x) * t;
      const y = was.y + (is.y - was.y) * t;
      const a = was.a + (is.a - was.a) * t;
      poses++;
      for (const part of world.shape.parts) {
        for (const rect of world.arena.rects) worst = Math.max(worst, depth(part, x, y, Math.cos(a), Math.sin(a), rect));
      }
    }
    was = { x: is.x, y: is.y, a: is.a };
  }
  console.log(`seed ${seed}: ${world.through}/2 slits, deepest so far ${worst.toExponential(1)}`);
}
console.log(`${poses} poses, deepest overlap ${worst.toExponential(1)} body lengths`);
