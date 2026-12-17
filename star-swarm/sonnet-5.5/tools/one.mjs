import { createMatch, stepMatch } from '../public/js/match.js';
const sides = process.argv.slice(3);
const seed = parseInt(process.argv[2]);
const m = createMatch(seed, sides, { events: false });
const sim = m.sim; const t0 = performance.now();
let maxN = 0;
while (!sim.ended && sim.tick < 30*60*14) {
  stepMatch(m);
  if (sim.n > maxN) maxN = sim.n;
  if (sim.tick % (30*20) === 0) console.log(`t=${sim.time.toFixed(0)} n=${sim.n} stars=${Array.from(sim.sideStars.slice(0,sides.length))} units=${Array.from(sim.sideUnits.slice(0,sides.length))} orders=${sim.orders} ms=${(performance.now()-t0).toFixed(0)}`);
}
console.log('end', sim.winner, sim.time.toFixed(0), 'maxN', maxN, 'ms', (performance.now()-t0).toFixed(0));
