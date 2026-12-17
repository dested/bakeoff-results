// Run seeds headless, with exactly the code the browser runs.
//   node tools/run-seeds.mjs [first=1] [count=10] [key=value ...]
// Keys are paths into src/sim/config.js, e.g. colony.ants=200 arena.gap1=8.5

import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import { createWorld, stepWorld } from '../src/sim/world.js';

function runSeed(seed, overrides) {
  const world = createWorld(seed, overrides);
  const at = [null, null];
  while (!world.done) {
    stepWorld(world);
    for (const e of world.events) if (e.type === 'slit') at[e.n - 1] = world.time;
    world.events.length = 0;
  }
  return { seed, through: world.through, time: world.solvedAt, first: at[0] };
}

if (!isMainThread) {
  parentPort.on('message', (seed) => parentPort.postMessage(runSeed(seed, workerData)));
} else {
  const args = process.argv.slice(2);
  const overrides = {};
  const plain = [];
  for (const a of args) {
    const [k, v] = a.split('=');
    if (v === undefined) plain.push(Number(a));
    else overrides[k] = Number(v);
  }
  const first = plain[0] ?? 1;
  const count = plain[1] ?? 10;
  const threads = Math.min(8, os.availableParallelism(), count);
  const results = [];
  let next = first;
  const started = Date.now();
  await Promise.all(Array.from({ length: threads }, () => new Promise((resolve, reject) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: overrides });
    const feed = () => {
      if (next < first + count) w.postMessage(next++);
      else w.terminate().then(resolve);
    };
    w.on('message', (r) => {
      results.push(r);
      feed();
    });
    w.on('error', reject);
    feed();
  })));
  results.sort((a, b) => a.seed - b.seed);
  const fmt = (t) => (t == null ? '-' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`);
  if (count <= 30) {
    for (const r of results) console.log(`seed ${r.seed}: ${r.through}/2 slits  first ${fmt(r.first)}  through ${fmt(r.time)}`);
  }
  const won = results.filter((r) => r.through === 2).map((r) => r.time).sort((a, b) => a - b);
  const one = results.filter((r) => r.through >= 1).length;
  console.log(`both slits ${won.length}/${count}, at least one ${one}/${count}, median ${fmt(won[Math.floor(won.length / 2)])}, ` +
    `quartiles ${fmt(won[Math.floor(won.length / 4)])} to ${fmt(won[Math.floor((won.length * 3) / 4)])}, ` +
    `wall clock ${((Date.now() - started) / 1000).toFixed(1)}s`);
}
