// Headless seed harness: node test/harness.mjs [seeds] [--trace seed]
// Runs the sim deterministically and reports per-seed results.
import { Sim } from '../js/sim.js';

const args = process.argv.slice(2);
let nSeeds = parseInt(args[0] || '10', 10);
if (isNaN(nSeeds)) nSeeds = 10;
const traceSeed = args.includes('--trace') ? parseInt(args[args.indexOf('--trace') + 1], 10) : null;
const antCount = args.includes('--ants') ? parseInt(args[args.indexOf('--ants') + 1], 10) : 200;
const Tmax = args.includes('--tmax') ? parseFloat(args[args.indexOf('--tmax') + 1]) : 300;

function runSeed(seed, trace) {
  const sim = new Sim({ seed, antCount });
  let steps = 0;
  const maxSteps = Math.ceil(Tmax / sim.P.dt);
  const traceRows = [];
  while (steps < maxSteps && !sim.done) {
    sim.step();
    steps++;
    if (trace && steps % 600 === 0) { // every 5 sim-seconds
      traceRows.push([
        sim.time.toFixed(1),
        sim.load.x.toFixed(0), sim.load.y.toFixed(0),
        (sim.load.a * 180 / Math.PI % 360).toFixed(0),
        sim.through, sim.stats.hauling, sim.stats.stuck, sim.jammed ? 'JAM' : '',
      ].join('\t'));
    }
  }
  return {
    seed,
    done: sim.done,
    through: sim.through,
    time: sim.time,
    t1: sim.events.through1,
    t2: sim.events.through2,
    delivered: sim.delivered,
    jams: sim.events.jams,
    reverses: sim.events.reverses,
    angleShifts: sim.events.angleShifts,
    slides: sim.events.slides,
    backoffs: sim.events.backoffs,
    openings: sim.events.openings,
    grips: sim.events.grips,
    final: { x: sim.load.x.toFixed(0), y: sim.load.y.toFixed(0), a: (sim.load.a * 180 / Math.PI % 360).toFixed(0) },
    traceRows,
  };
}

const results = [];
const t0 = Date.now();
for (let s = 1; s <= nSeeds; s++) {
  const r = runSeed(s, s === traceSeed);
  results.push(r);
  const line = `seed ${String(r.seed).padStart(2)}  ${r.done ? 'DONE' : 'fail'}  through=${r.through}  t=${r.time.toFixed(1)}s` +
    (r.t1 != null ? `  slit1@${r.t1.toFixed(1)}` : '') +
    (r.t2 != null ? `  slit2@${r.t2.toFixed(1)}` : '') +
    (r.delivered ? '  delivered' : '') +
    `  jams=${r.jams} rev=${r.reverses} ang=${r.angleShifts} slide=${r.slides} back=${r.backoffs} open=${r.openings} grip=${r.grips}  end=(${r.final.x},${r.final.y},${r.final.a}deg)`;
  console.log(line);
  if (s === traceSeed && r.traceRows.length) {
    console.log('--- trace (t, x, y, angle, through, hauling, stuck, jam) ---');
    for (const row of r.traceRows) console.log(row);
  }
}
const ok = results.filter(r => r.done).length;
console.log(`\n${ok}/${nSeeds} seeds delivered in <=${Tmax}s sim time. wall time ${((Date.now() - t0) / 1000).toFixed(1)}s`);
if (args.includes('--json')) console.log(JSON.stringify(results.map(({ traceRows, ...r }) => r), null, 1));