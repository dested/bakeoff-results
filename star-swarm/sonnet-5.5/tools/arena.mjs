// usage: node tools/arena.mjs <games> <side0> <side1> ... [--seed0 N]
import { play } from '../public/js/match.js';
const args = process.argv.slice(2);
const games = parseInt(args[0]);
const si0 = args.indexOf('--seed0');
const sides = args.slice(1, si0 >= 0 ? si0 : undefined);
let seed0 = 1;
const si = args.indexOf('--seed0'); if (si >= 0) seed0 = parseInt(args[si+1]);
const wins = new Array(sides.length).fill(0); let draws = 0;
let tsum = 0, osum = 0, t0 = performance.now(), maxT = 0, timeouts = 0;
const bySeat = new Array(sides.length).fill(0);
for (let g = 0; g < games; g++) {
  // rotate seating so seat bias cancels: shift sides by g
  const rot = g % sides.length;
  const seating = sides.map((_, i) => sides[(i + rot) % sides.length]);
  const r = play(seed0 + g, seating);
  if (r.winner < 0) draws++; else { const idx = (r.winner + rot) % sides.length; wins[idx]++; bySeat[r.winner]++; }
  tsum += r.seconds; osum += r.orders; if (r.seconds > maxT) maxT = r.seconds; if (r.timedOut) timeouts++;
}
console.log(`games ${games} sides ${sides.join(',')}`);
console.log('wins', sides.map((s, i) => `${s}#${i}:${wins[i]}(${(100*wins[i]/games).toFixed(0)}%)`).join('  '), 'draws', draws, 'timeouts', timeouts);
console.log('bySeat', bySeat.join(','), 'avg seconds', (tsum/games).toFixed(0), 'max', maxT.toFixed(0), 'avg orders', (osum/games).toFixed(0), 'wall ms/game', ((performance.now()-t0)/games).toFixed(0));
