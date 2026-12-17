// Checks that the things a pinball player relies on actually happen.
//   node scripts/physics-test.ts
import fs from 'node:fs';
import { playGame } from '../src/engine/headless.ts';
import { crosses, FREE, World } from '../src/engine/physics.ts';
import { C_DROP, C_GATE, compileTable, distSeg } from '../src/engine/table.ts';

const table = compileTable(JSON.parse(fs.readFileSync(new URL('../tables/abyss.json', import.meta.url), 'utf8')));
let failed = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`);
  if (!ok) failed++;
};
const put = (w: World, x: number, y: number, vx = 0, vy = 0) => {
  const b = w.addBall();
  Object.assign(b, { mode: FREE, x, y, vx, vy, wx: vy / 13.5, wy: -vx / 13.5, ax: x, ay: y });
  return b;
};
const run = (w: World, s: number) => {
  for (let i = 0; i < s * 1000; i++) w.step();
};

// 1. cradle: a ball dropped on a raised flipper settles and stays
{
  const w = new World(table, 1);
  w.setFlipper('left', true);
  run(w, 0.2);
  const b = put(w, 190, 880);
  run(w, 3);
  const at = [b.x, b.y];
  run(w, 2);
  check('ball cradles on a held flipper', Math.hypot(b.x - at[0], b.y - at[1]) < 1 && Math.hypot(b.vx, b.vy) < 8 && b.y < 960, `rests at ${b.x.toFixed(0)},${b.y.toFixed(0)}`);
}

// 2. shot spread: a ball rolling down the inlane can be aimed by timing
{
  const reach: string[] = [];
  const heights: number[] = [];
  for (let delay = 0.3; delay <= 1.0; delay += 0.02) {
    const w = new World(table, 1);
    const b = put(w, 68, 840, 0, 100);
    let minY = 2000;
    let xAt = -1;
    for (let i = 0; i < 2500; i++) {
      if (i === Math.round(delay * 1000)) w.setFlipper('left', true);
      w.step();
      if (b.mode !== FREE) {
        if (b.mode === 1) reach.push(`${delay.toFixed(2)}:ramp`);
        if (b.mode === 2) reach.push(`${delay.toFixed(2)}:kraken`);
        break;
      }
      if (b.y < minY) minY = b.y;
      if (xAt < 0 && b.y < 620 && b.vy < 0) xAt = b.x;
    }
    heights.push(minY);
    if (xAt >= 0) reach.push(`${delay.toFixed(2)}:x=${xAt.toFixed(0)}`);
  }
  const xs = reach.filter((r) => r.includes('x=')).map((r) => Number(r.split('x=')[1]));
  check('flip timing aims the ball across the table', xs.length > 4 && Math.max(...xs) - Math.min(...xs) > 150, reach.join(' '));
  check('a good flip reaches the top of the table', Math.min(...heights) < 250, `best height y=${Math.min(...heights).toFixed(0)}`);
}

// 3. nothing tunnels: fast balls from everywhere with flippers hammering
{
  const w = new World(table, 3);
  let n = 0;
  let outside = 0;
  for (let k = 0; k < 4000; k++) {
    w.balls.length = 0;
    const x = w.rng.range(60, 420);
    const y = w.rng.range(200, 940);
    const a = w.rng.range(0, Math.PI * 2);
    const sp = w.rng.range(2000, 6500);
    put(w, x, y, Math.cos(a) * sp, Math.sin(a) * sp);
    for (let i = 0; i < 500; i++) {
      if (i % 37 === 0) w.setFlipper(i % 74 ? 'left' : 'right', w.rng.next() < 0.5);
      w.step();
    }
    n++;
    outside = w.escaped;
  }
  check('no ball leaves the table at up to 6.5 m/s', outside === 0, `${n} launches, ${outside} escapes`);
}

// 4. walls never add energy
{
  let worst = 0;
  const w = new World(table, 5);
  for (let k = 0; k < 500; k++) {
    w.balls.length = 0;
    const b = put(w, 20, w.rng.range(300, 560), -w.rng.range(500, 3000), w.rng.range(-200, 200));
    const v0 = Math.hypot(b.vx, b.vy);
    run(w, 0.03);
    worst = Math.max(worst, Math.hypot(b.vx, b.vy) / v0);
  }
  check('a wall bounce never speeds the ball up', worst <= 1.02, `worst ratio ${worst.toFixed(3)}`);
}

// 5. rolling: the ball ends up rolling, not sliding, down the incline
{
  const w = new World(table, 1);
  const b = put(w, 239, 600);
  run(w, 0.25);
  const slip = Math.abs(b.vy - 13.5 * b.wx);
  const a = b.vy / 0.25;
  check('a resting ball rolls at 5/7 of g·sin(incline)', Math.abs(a - (5 / 7) * w.gPar) < 90 && slip < 2, `${a.toFixed(0)} vs ${((5 / 7) * w.gPar).toFixed(0)} mm/s², slip ${slip.toFixed(2)}`);
}

// 6. whole games: no ball ever passes through a solid wall, post or flipper pivot
{
  let crossings = 0;
  let deepest = 0;
  let ticks = 0;
  for (const id of ['abyss', 'neon']) {
    const t = compileTable(JSON.parse(fs.readFileSync(new URL(`../tables/${id}.json`, import.meta.url), 'utf8')));
    for (let seed = 1; seed <= 100; seed++) {
      const last = new Map<number, [number, number]>();
      playGame(t, seed, 3, (g) => {
        ticks++;
        for (const b of g.world.balls) {
          if (b.mode !== FREE) {
            last.delete(b.id);
            continue;
          }
          const p = last.get(b.id);
          last.set(b.id, [b.x, b.y]);
          if (!p || Math.abs(b.x - p[0]) + Math.abs(b.y - p[1]) > 14) continue;
          for (const c of t.colliders) {
            if (c.type === C_GATE || (c.type === C_DROP && g.world.dropDown[c.el])) continue;
            if (Math.abs(b.x - c.ax) > 200 && Math.abs(b.x - c.bx) > 200) continue;
            if (c.seg && crosses(p[0], p[1], b.x, b.y, c.ax, c.ay, c.bx, c.by)) crossings++;
            const pen = 13.5 + c.r - distSeg(b.x, b.y, c.ax, c.ay, c.bx, c.by);
            // a drop target can reset beside a ball; everything else must hold
            if (c.type !== C_DROP && pen > deepest) deepest = pen;
          }
        }
      });
    }
  }
  check('no ball passes through a wall in 200 games', crossings === 0, `${(ticks / 1000 / 60).toFixed(0)} min of play, ${crossings} crossings, deepest overlap ${deepest.toFixed(2)} mm`);
}

process.exit(failed ? 1 : 0);
