import { Client, sleep, randName, report, summary, PORT } from './lib.mjs';
const c = await new Client(randName('Sp')).connect();
await c.snap(2);
const x0 = c.x, y0 = c.y;
// flood 500 'i' messages in <1s with huge vectors and bad q
let q = 1;
for (let i = 0; i < 500; i++) {
  c.send({ k: 'i', q: i % 2 === 0 ? q++ : -1, x: 1e9, y: Infinity });
  c.send({ k: 'i', q: q++, x: 'NaN', y: {} });
  c.send({ k: 'i', q: q++, x: 50, y: 50 }); // length ~70 vector
}
await sleep(1200);
const x1 = c.x, y1 = c.y;
const dist = Math.hypot(x1 - x0, y1 - y0);
// legal max distance in ~1.2s at speed 6.4 plus input-queue/credit slack
const legalMax = 6.4 * 1.2 * 1.6; // generous slack factor
report('speed-hack via huge/NaN/flooded i vectors clamped to legal speed', dist <= legalMax, `moved ${dist.toFixed(2)}u in ~1.2s (legal ~${(6.4*1.2).toFixed(2)}u), from (${x0.toFixed(1)},${y0.toFixed(1)}) to (${x1.toFixed(1)},${y1.toFixed(1)})`);
// teleport attempt via absolute coordinates interpreted as dx/dy (x is dx not absolute, so legit if clamped)
c.send({ k: 'i', q: q++, x: 1e9, y: 0 });
await sleep(100);
const x2 = c.x;
report('single huge-vector i does not teleport far', Math.abs(x2 - x1) < 2, `dx=${(x2-x1).toFixed(2)}`);
c.close();
summary();
