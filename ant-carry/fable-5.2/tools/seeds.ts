/**
 * Run seeds without a browser and report.
 *   node tools/seeds.ts [first=1] [count=10] [ants=180] [limit seconds=3600]
 * Settings can be overridden for experiments: SET="patience=4,follow=2"
 */
import { NATURE } from '../src/sim/brain.ts';
import { slitsCleared } from '../src/sim/referee.ts';
import { World } from '../src/sim/world.ts';

const [first = 1, count = 10, ants = 180, limit = 3600] = process.argv.slice(2).map(Number);
for (const kv of (process.env.SET ?? '').split(',').filter(Boolean)) {
  const [k, v] = kv.split('='); (NATURE as Record<string, number>)[k] = Number(v);
}
const times: number[] = []; let failed = 0, worst = Infinity;
const t0 = performance.now(); let sim = 0;
for (let seed = first; seed < first + count; seed++) {
  const w = new World(seed, ants);
  let one = -1, two = -1, held = 0, back = 0, was = 0, low = Infinity;
  while (w.time < limit) {
    w.step();
    if (w.steps % 6 === 0) low = Math.min(low, w.load.clearance());
    const n = slitsCleared(w.load);
    if (n < was) back++;
    was = n;
    if (n >= 1 && one < 0) one = w.time;
    if (n === 2) { two = w.time; break; }
    if (w.steps % 60 === 0) held += w.ants.filter(a => a.holding).length;
  }
  sim += w.time; worst = Math.min(worst, low);
  if (two < 0) failed++; else times.push(two);
  if (!process.env.QUIET) console.log(`seed ${String(seed).padStart(3)}  ${two < 0 ? 'FAILED ' : 'through'}  slit 1 ${one.toFixed(0).padStart(5)} s  slit 2 ${two.toFixed(0).padStart(5)} s  slipped back ${back}  holding ${(held / w.time).toFixed(0)}  min gap ${low.toFixed(4)} cm`);
}
times.sort((a, b) => a - b);
const q = (p: number): string => (times[Math.max(0, Math.ceil(p * times.length) - 1)] ?? NaN).toFixed(0);
console.log(`${process.env.SET ?? ''} ants ${ants}: ${times.length}/${count} through, failed ${failed}; median ${q(0.5)} s, 80% ${q(0.8)}, 90% ${q(0.9)}, slowest ${q(1)}; min gap ${worst.toFixed(4)}; ${(sim * 1000 / (performance.now() - t0)).toFixed(0)}x real time`);
