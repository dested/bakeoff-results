// node tools/perf.mjs [sides] [seed]  — step cost vs unit count
import { newMatch } from '../web/js/match.js';
import { generateMap, designedMap } from '../web/js/maps.js';
const sides = +(process.argv[2] || 6), seed = +(process.argv[3] || 3);
const map = process.argv[4] ? designedMap(process.argv[4]) : generateMap(seed, sides);
const m = newMatch(map, new Array(map.sides).fill('hard'), seed, { record: false });
let t0 = performance.now(), maxN = 0;
for (let k = 0; k < 40 && !m.sim.over; k++) {
  const a = performance.now();
  for (let i = 0; i < 300; i++) m.step();
  const ms = (performance.now() - a) / 300;
  maxN = Math.max(maxN, m.sim.n);
  console.log(`t=${m.sim.time.toFixed(0)}s units=${m.sim.n} step=${ms.toFixed(3)}ms stars=${Array.from(m.sim.nstars).slice(0, map.sides)} tot=${Array.from(m.sim.tot).slice(0, map.sides)} kills=${m.sim.killTotal}`);
}
console.log('over', m.sim.over, 'winner', m.sim.winner, 'max units', maxN);
