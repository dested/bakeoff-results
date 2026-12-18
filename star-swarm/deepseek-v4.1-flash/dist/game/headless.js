import { DT, MAX_MATCH_SECONDS } from './constants.js';
import { seedMap, getMap } from './maps.js';
import { Sim } from './engine.js';
import { createAIs } from './ai.js';

export function playMatch(opts = {}) {
  const {
    seed = 'first-light',
    sides = ['hard', 'random'],
    mapId = 'seed',
    maxSeconds = MAX_MATCH_SECONDS,
    events = false,
    onTick = null,
  } = opts;
  const n = sides.length;
  const map = mapId === 'seed' ? seedMap(seed, n) : getMap({ seed, sides: n, mapId });
  const sim = new Sim(map, sides, { seed: `${seed}:${n}`, events, maxSeconds });
  const ais = createAIs(sides, `${seed}:${n}`);
  let steps = 0;
  while (!sim.over) {
    for (const ai of ais) ai.update(sim);
    sim.step(DT);
    steps++;
    if (onTick) onTick(sim);
    if (steps > 10_000_000) break;
  }
  return {
    winner: sim.winner,
    seconds: Math.round(sim.time * 100) / 100,
    orders: sim.totalOrders,
    ordersBySide: sim.sides.map((s) => s.orders),
    map: map.name,
    reason: sim.reason,
    stars: sim.stars.map((s) => s.owner),
  };
}
