// A match = a map + a simulation + one AI per computer-controlled side.
import { Sim, DT } from './sim.js';
import { genMap } from './maps.js';
import { makeAI } from './ai.js';

export function createMatch(seed, sides, opts = {}) {
  const n = Math.max(2, Math.min(6, sides.length));
  const map = opts.map || genMap(seed, n);
  const sim = new Sim(map, { seed, events: opts.events !== false });
  const ais = [];
  for (let i = 0; i < map.sides; i++) {
    const kind = String(sides[i] || 'medium').toLowerCase().trim();
    ais.push(kind === 'human' ? null : makeAI(kind, i, sim, seed));
  }
  return { sim, ais, map };
}

export function stepMatch(m) {
  for (const ai of m.ais) if (ai) ai.update(m.sim);
  m.sim.step();
}

// Plays a whole match without drawing, as fast as it can.
export function play(seed, sides, opts = {}) {
  const m = createMatch(seed, sides, { events: false, map: opts.map });
  const sim = m.sim;
  const maxTicks = opts.maxTicks || 30 * 60 * 16;
  while (!sim.ended && sim.tick < maxTicks) stepMatch(m);
  if (!sim.ended) { sim.checkEnd(); }
  return {
    winner: sim.winner, seconds: sim.time, orders: sim.orders, ordersBySide: Array.from(sim.ordersBySide.slice(0, m.map.sides)),
    stars: Array.from(sim.sideStars.slice(0, m.map.sides)), units: Array.from(sim.sideUnits.slice(0, m.map.sides)), timedOut: !!sim.timedOut,
  };
}
