// Checks the two promises that matter most, without trusting the simulation's own collision code:
//   node tools/check.mjs [seeds=5]
//  1. The load never overlaps a wall: after every step its outline is clipped against every wall.
//  2. Only ants move it: with no ants it stays exactly where it is, and with the ants taken away mid-run it stops.
//  3. The ant's mind imports nothing but its dice and plain arithmetic.
import { readFileSync } from 'node:fs';
import { OUTLINE, PARTS, WALLS } from '../src/sim/arena.ts';
import { World } from '../src/sim/world.ts';

const seeds = Number(process.argv[2] ?? 5);

/** Area of a convex polygon clipped to a rectangle (Sutherland-Hodgman). */
function overlapArea(poly, r) {
  const cut = (pts, inside, cross) => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if (inside(a)) out.push(a);
      if (inside(a) !== inside(b)) out.push(cross(a, b));
    }
    return out;
  };
  const atX = (x) => (a, b) => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])];
  const atY = (y) => (a, b) => [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y];
  let p = poly;
  p = cut(p, (q) => q[0] > r.x0, atX(r.x0));
  if (p.length) p = cut(p, (q) => q[0] < r.x1, atX(r.x1));
  if (p.length) p = cut(p, (q) => q[1] > r.y0, atY(r.y0));
  if (p.length) p = cut(p, (q) => q[1] < r.y1, atY(r.y1));
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i];
    const b = p[(i + 1) % p.length];
    s += a[0] * b[1] - a[1] * b[0];
  }
  return Math.abs(s) / 2;
}

const place = (l, r) =>
  [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]].map(([x, y]) => [l.x + Math.cos(l.a) * x - Math.sin(l.a) * y, l.y + Math.sin(l.a) * x + Math.cos(l.a) * y]);

let worst = 0;
let steps = 0;
let jump = 0;
for (let seed = 1; seed <= seeds; seed++) {
  const w = new World(seed);
  while (!w.done && w.time < 1800) {
    const { x, y, a } = w.load;
    w.step();
    steps++;
    jump = Math.max(jump, Math.hypot(w.load.x - x, w.load.y - y) + Math.abs(w.load.a - a) * 4.7);
    for (const part of PARTS) {
      const poly = place(w.load, part);
      for (const wall of WALLS) worst = Math.max(worst, overlapArea(poly, wall));
    }
  }
}
console.log(`${steps} steps over ${seeds} seeds: largest overlap of load and wall ${worst.toExponential(1)} cm2, longest move of any point in one step ${jump.toFixed(3)} cm`);

const empty = new World(1, 0);
const at = { ...empty.load };
for (let i = 0; i < 3000; i++) empty.step();
const still = empty.load.x === at.x && empty.load.y === at.y && empty.load.a === at.a;
console.log(`no ants, 100 s: the load ${still ? 'has not moved at all' : 'MOVED'}`);

const left = new World(1);
for (let i = 0; i < 300; i++) left.step();
while (left.ants.length) left.remove(left.ants[0]);
for (let i = 0; i < 60; i++) left.step();
const v = Math.hypot(left.load.vx, left.load.vy) + Math.abs(left.load.va);
console.log(`all ants taken away at 10 s: speed two seconds later ${v.toExponential(1)} cm/s`);

const imports = [...readFileSync(new URL('../src/sim/ant.ts', import.meta.url), 'utf8').matchAll(/^import .*$/gm)].map((m) => m[0]);
const clean = imports.every((l) => l.includes("'./math.ts'") || l.startsWith('import type { Rng }'));
console.log(`ant.ts imports: ${imports.join(' | ')}`);
const ok = worst < 1e-9 && still && v < 1e-3 && clean && OUTLINE.length === 8;
console.log(ok ? 'All good.' : 'SOMETHING IS WRONG.');
process.exit(ok ? 0 : 1);
