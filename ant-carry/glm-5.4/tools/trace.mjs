// Headless trace: node tools/trace.mjs <seed> [seconds] [every]
import { Colony } from '../src/sim.js';
const seed = +(process.argv[2] || 1), secs = +(process.argv[3] || 30), every = +(process.argv[4] || 1);
const col = new Colony({ seed, ants: +(process.env.ANTS || 160) });
col.trail.length = 0;
console.log('slots', col.slots.length, 'I', col.inertia.toFixed(3));
let maxPen = 0, penAt = null;
const h = 1 / 240;
const n0 = Math.round(col.time / h);
for (let i = 0; i < secs * 240; i++) {
  col.substep();
  if (col.contacts.length) for (const ct of col.contacts) if (ct.depth > maxPen) { maxPen = ct.depth; penAt = { t: col.time.toFixed(2), x: col.x.toFixed(2), y: col.y.toFixed(2), a: (col.a * 180 / Math.PI).toFixed(1), d: ct.depth.toFixed(3), n: [ct.nx.toFixed(2), ct.ny.toFixed(2)], p: [ct.px.toFixed(2), ct.py.toFixed(2)] }; }
  if ((i + 1) % Math.round(every * 240) === 0) {
    const c = col.counts();
    console.log(`t ${col.time.toFixed(1)} pos (${col.x.toFixed(2)},${col.y.toFixed(2)}) ang ${(col.a * 180 / Math.PI).toFixed(0)} v ${Math.hypot(col.vx, col.vy).toFixed(2)} w ${col.w.toFixed(2)} cons ${col.contacts.length} modes ${c.scent}/${c.conform}/${c.random}/${c.hold} walk ${c.walk} thr ${col.through}`);
  }
}
console.log('maxPen', maxPen.toFixed(3), JSON.stringify(penAt));
