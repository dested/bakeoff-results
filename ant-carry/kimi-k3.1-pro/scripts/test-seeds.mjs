import { AntSimulation } from '../src/sim.js';

const seeds = process.argv.slice(2).length ? process.argv.slice(2) : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
const limit = Number(process.env.TIME_LIMIT || 360);
const results = [];
for (const seed of seeds) {
  const sim = new AntSimulation(seed, Number(process.env.ANTS || 44));
  const started = performance.now();
  let first = null;
  let second = null;
  let minX = sim.load.position.x;
  let maxX = sim.load.position.x;
  while (sim.time < limit && !sim.done) {
    const events = sim.step();
    for (const event of events) {
      if (event.count === 1) first = sim.time;
      if (event.count === 2) second = sim.time;
    }
    minX = Math.min(minX, sim.load.position.x);
    maxX = Math.max(maxX, sim.load.position.x);
  }
  const elapsed = (performance.now() - started) / 1000;
  const result = {
    seed: String(seed), through: sim.through, done: sim.done, complete: sim.through === 2, time: +sim.time.toFixed(2),
    first: first && +first.toFixed(2), second: second && +second.toFixed(2),
    x: +sim.load.position.x.toFixed(1), y: +sim.load.position.y.toFixed(1),
    minX: +minX.toFixed(1), maxX: +maxX.toFixed(1),
    wallSeconds: +elapsed.toFixed(2), peakSpeed: +sim.peakSpeed.toFixed(1),
  };
  results.push(result);
  console.log(JSON.stringify(result));
}
console.log(`SUMMARY ${results.filter(r => r.through === 2).length}/${results.length} cleared both`);
