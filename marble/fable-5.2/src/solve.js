import { World } from './world.js';
import { Sim } from './sim.js';
import { Bot } from './bot.js';
import { DT } from './rules.js';

export function solve(seed, bounces = 300) {
  const sim = new Sim(new World(Number(seed) || 0)), bot = new Bot(sim); let n = 0;
  while (sim.alive && sim.bounces < bounces) { if (n++ % 4 === 0) bot.update(DT * 4); sim.step(DT); sim.events.length = 0; }
  return { survived: sim.alive, bounces: sim.bounces, reason: sim.alive ? `reached ${bounces} bounces` : sim.reason };
}
