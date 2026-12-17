// node tools/bench.mjs <n> <sideA,sideB,...> [startSeed] [map]
import { play } from '../web/js/game.js';
const n = +(process.argv[2] || 10);
const sides = (process.argv[3] || 'hard,random').split(',');
const start = +(process.argv[4] || 1);
const map = process.argv[5] || null;
const wins = new Array(sides.length + 1).fill(0);
let secs = 0, t0 = Date.now(), timeouts = 0;
for (let i = 0; i < n; i++) {
  // rotate seats so no side always gets the same seat
  const rot = i % sides.length;
  const seat = sides.map((_, k) => sides[(k + rot) % sides.length]);
  const r = play(start + i, seat, { map });
  const orig = r.winner >= 0 ? (r.winner + rot) % sides.length : -1;
  wins[orig + 1]++;
  secs += r.seconds;
  if (r.seconds >= 1199) timeouts++;
  if (process.env.V) console.log(i, seat.join(','), 'winner', r.winnerSide, r.seconds, 'orders', r.ordersBySide.join('/'));
}
console.log(`${sides.join(' vs ')}: ` + sides.map((s, k) => `${s}#${k}=${wins[k + 1]}`).join(' ') + ` none=${wins[0]} avgSec=${(secs / n).toFixed(0)} timeouts=${timeouts} wall=${((Date.now() - t0) / 1000).toFixed(1)}s`);
