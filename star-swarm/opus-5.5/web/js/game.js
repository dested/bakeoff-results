// Match setup and the headless runner behind window.__swarm.play.
import { Sim, DT } from './sim.js';
import { generateMap, handMap } from './maps.js';
import { makeController } from './ai.js';

export function createMatch({ seed = 1, sides = ['human', 'hard'], map = null, simOpts = {} } = {}) {
  const n = Math.max(2, Math.min(6, sides.length));
  const m = map ? (typeof map === 'string' ? handMap(map) : map) : generateMap(seed, n);
  const sim = new Sim(m, simOpts);
  const controllers = [];
  for (let i = 0; i < m.players; i++) controllers.push(makeController(sides[i] || 'medium', i + 1, `${seed}:${i}`));
  return { sim, map: m, controllers, sides: sides.slice(0, m.players) };
}

// Plays a whole match as fast as possible without drawing.
// winner: 0-based index into `sides` (or -1 if nobody), seconds: game seconds, orders: total orders issued.
export function play(seed, sides, opts = {}) {
  if (!Array.isArray(sides) || sides.length < 2) sides = ['hard', 'random'];
  sides = sides.slice(0, 6).map((s) => { s = String(s).toLowerCase(); return ['easy', 'medium', 'hard', 'random'].includes(s) ? s : 'random'; });
  const match = createMatch({ seed, sides, map: opts.map || null });
  const { sim, controllers } = match;
  const maxTicks = Math.ceil((opts.maxSeconds || 1200) / DT);
  while (sim.winner < 0 && sim.tick < maxTicks) {
    for (const c of controllers) c && c.update(sim);
    sim.step();
  }
  if (sim.winner < 0) sim.recount(true); // the time limit names the strongest side
  let ordersTotal = 0; const ordersBySide = [];
  for (let i = 0; i < sides.length; i++) { ordersBySide.push(sim.orders[i + 1]); ordersTotal += sim.orders[i + 1]; }
  const winner = sim.winner > 0 ? sim.winner - 1 : -1;
  return {
    winner, seconds: Math.round(sim.time * 10) / 10, orders: ordersTotal,
    winnerSide: winner >= 0 ? sides[winner] : null, ordersBySide, sides,
  };
}
