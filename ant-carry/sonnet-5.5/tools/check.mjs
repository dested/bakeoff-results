// Quick checks run by ./build: the ant's brain stays closed off, the load never
// overlaps a wall, and the film seed still does what the camera expects.
import { readFileSync } from 'node:fs';
import { createWorld, stepWorld } from '../src/sim/world.js';
import { poseOverlaps } from '../src/sim/geometry.js';
import { FILM_SEED, FILM_MARKS } from '../src/view/director.js';

const fail = (why) => {
  console.error('check failed: ' + why);
  process.exit(1);
};

const brain = readFileSync(new URL('../src/sim/brain.js', import.meta.url), 'utf8');
const code = brain.replace(/\/\/.*$/gm, '');
const imports = code.match(/^\s*import\b.*$/gm) ?? [];
if (imports.some((line) => !line.includes("'./dmath.js'")) || /\bimport\(|\bworld\b|\.body\b|\bnest\b\./.test(code)) {
  fail('brain.js may import only arithmetic (dmath.js) and must not touch the world');
}

const world = createWorld(1);
for (let i = 0; i < 60 * 40; i++) {
  stepWorld(world);
  world.events.length = 0;
  const { x, y, a } = world.body;
  if (poseOverlaps(world.shape, world.arena, x, y, a)) fail(`load overlaps a wall at step ${i}`);
}
// The film camera is told when its seed clears each wall; make sure that is still true.
const film = createWorld(FILM_SEED);
let first = null;
while (!film.done) {
  stepWorld(film);
  film.events.length = 0;
  if (film.through >= 1 && first === null) first = film.time;
}
if (film.through !== 2) fail(`film seed ${FILM_SEED} no longer gets through`);
if (Math.abs(first - FILM_MARKS.first) > 0.5 || Math.abs(film.solvedAt - FILM_MARKS.through) > 0.5) {
  fail(`film timings are now first ${first.toFixed(1)}, through ${film.solvedAt.toFixed(1)}: update FILM_MARKS`);
}
console.log('checks passed: brain is self-contained, no wall overlap, film seed ' + FILM_SEED + ' on time');
