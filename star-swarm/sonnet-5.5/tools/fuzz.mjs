// Invariant fuzzing: garrison counters match reality, positions finite, units within sane bounds.
import { createMatch, stepMatch } from '../public/js/match.js';
import { GS } from '../public/js/sim.js';
import { makeRng } from '../public/js/rng.js';
const rng = makeRng('fuzz'); const kinds = ['easy', 'medium', 'hard', 'random'];
const N = +process.argv[2] || 60;
let bad = 0;
for (let g = 0; g < N; g++) {
  const n = rng.int(2, 6); const sides = Array.from({ length: n }, () => rng.pick(kinds));
  const seed = rng.int(1, 100000);
  const m = createMatch(seed, sides, { events: g % 2 === 0 });
  const sim = m.sim;
  while (!sim.ended && sim.time < 300) {
    stepMatch(m);
    if (sim.tick % 450 === 0) {
      const gar = new Int32Array(sim.ns * GS);
      for (let i = 0; i < sim.n; i++) {
        if (!Number.isFinite(sim.x[i]) || !Number.isFinite(sim.y[i])) { console.log('NaN position', seed, sides); bad++; break; }
        if (sim.x[i] < -300 || sim.x[i] > sim.w + 300 || sim.y[i] < -300 || sim.y[i] > sim.h + 300) { console.log('far unit', seed, sim.x[i], sim.y[i], sim.state[i]); bad++; break; }
        if (sim.state[i] === 0) gar[sim.ustar[i] * GS + sim.owner[i] + 1]++;
      }
      for (let k = 0; k < gar.length; k++) if (gar[k] !== sim.gar[k]) { console.log('gar mismatch', seed, sides, k); bad++; break; }
    }
    if (sim.events.length > 5000) sim.drainEvents();
  }
}
console.log('fuzz done, problems:', bad);
