// node tools/eval.mjs hard,random 200 [startSeed]   — runs matches, prints win table
import { play } from '../web/js/match.js';
const sides = (process.argv[2] || 'hard,random').split(',');
const N = +(process.argv[3] || 50), s0 = +(process.argv[4] || 1);
const map = process.argv[5];
const wins = new Array(sides.length).fill(0);
let secs = 0, orders = 0, to = 0, maxSec = 0;
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  // rotate seats so nobody benefits from a seat
  const rot = i % sides.length;
  const seated = sides.map((_, k) => sides[(k + rot) % sides.length]);
  const r = play(s0 + i, seated, map ? { map } : {});
  if (r.winner >= 0) wins[(r.winner + rot) % sides.length]++;
  secs += r.seconds; orders += r.orders; if (r.timedOut) to++; if (r.seconds > maxSec) maxSec = r.seconds;
  if (process.env.V) console.log(s0 + i, seated.join(','), '→', r.winner, r.seconds, r.orders, r.timedOut ? 'TIMEOUT' : '', r.kills);
}
console.log(sides.map((s, i) => `${s}:${wins[i]}`).join('  '), `| n=${N} avg ${(secs / N).toFixed(0)}s max ${maxSec.toFixed(0)}s orders/match ${(orders / N).toFixed(0)} timeouts ${to} | wall ${((Date.now() - t0) / 1000).toFixed(1)}s`);
