import { Sim } from './sim.js';
import { Bot } from './bot.js';
/** Plays world `seed` for up to `bounces` bounces, as fast as the machine allows. */
export function solve(seed, bounces = 300) {
  const sim = new Sim(seed), bot = new Bot({ care: 1 });
  while (sim.state === 'run' && sim.bounces < bounces) { sim.step(bot.target(sim)); sim.events.length = 0; }
  const survived = sim.state === 'run';
  let reason = 'reached the bounce limit';
  if (!survived) {
    const w = sim.why;
    reason = sim.reason === 'missed' ? `missed the ${w.shape.kind} on row ${w.row.i} by ${w.by.toFixed(2)}` : `hit a ${w.obstacle.kind} after row ${w.row.i}`;
  }
  return { survived, bounces: sim.bounces, reason };
}
