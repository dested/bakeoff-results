import { createMatch, stepMatch } from '../public/js/match.js';
const m = createMatch(2, ['hard','hard','hard','hard'], { events: true });
const sim = m.sim;
while (sim.time < 150) stepMatch(m);
sim.drainEvents(); sim.kn = 0;
const t0 = performance.now(); let k = 0;
for (let i = 0; i < 300; i++) { stepMatch(m); sim.drainEvents(); sim.kn = 0; k++; }
console.log('units', sim.n, 'ms/tick', ((performance.now() - t0) / k).toFixed(3));
