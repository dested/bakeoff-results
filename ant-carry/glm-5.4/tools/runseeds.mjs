// Headless: run seeds without a browser.  node tools/runseeds.mjs [first] [count] [maxSeconds]
import { Colony } from '../src/sim.js';
const first = +(process.argv[2] || 1), count = +(process.argv[3] || 10), cap = +(process.argv[4] || 600);
const ants = +(process.env.ANTS || 160);
let ok = 0; const t0 = Date.now();
for (let s = first; s < first + count; s++) {
  const col = new Colony({ seed: s, ants });
  const w0 = Date.now();
  while (!col.done && col.time < cap) col.step(0.5);
  if (col.done) ok++;
  const c = col.counts();
  console.log(`seed ${String(s).padStart(3)}  through ${col.through}  t1 ${col.tThrough[0] ? col.tThrough[0].toFixed(1) : '-'}  t2 ${col.tThrough[1] ? col.tThrough[1].toFixed(1) : '-'}  ` +
    `maxPen ${(col.maxPen * 10).toFixed(3)}mm  jam ${(col.jamTime / col.time * 100).toFixed(0)}%  wall ${((Date.now() - w0) / 1000).toFixed(1)}s  ` +
    `pos (${col.x.toFixed(1)},${col.y.toFixed(1)}) a ${(col.a * 180 / Math.PI).toFixed(0)}  modes ${c.scent}/${c.conform}/${c.random}/${c.hold} walk ${c.walk}`);
}
console.log(`${ok}/${count} through in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
