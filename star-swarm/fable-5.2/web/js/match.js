// MURMUR — a match: a sim plus its players. Also the headless play() used by window.__swarm.
import { Sim, DT } from './sim.js';
import { Player } from './ai.js';
import { generateMap, designedMap } from './maps.js';

export const TIME_LIMIT = 900; // game seconds; after that the leader is declared

export function newMatch(map, kinds, seed, opts = {}) {
  // kinds: per side, 'easy' | 'medium' | 'hard' | 'random' | 'human'
  const sim = new Sim(map, seed, opts);
  const players = kinds.map((k, i) => (k === 'human' ? null : new Player(k, i, sim, (seed * 31 + 17) >>> 0)));
  return {
    sim, players, kinds, map,
    step() {
      for (let i = 0; i < players.length; i++) if (players[i] && sim.alive[i]) players[i].update();
      sim.step();
    },
  };
}

export function play(seed, sides, opts = {}) {
  opts = opts || {};
  seed = (seed | 0) >>> 0;
  if (!Array.isArray(sides) || sides.length < 2) sides = ['hard', 'random'];
  sides = sides.slice(0, 6).map(s => (['easy', 'medium', 'hard', 'random'].includes(s) ? s : 'random'));
  const map = opts.map ? designedMap(opts.map) : generateMap(seed, sides.length);
  while (sides.length < map.sides) sides.push('random');   // a hand-made map with more homes than names given
  if (sides.length > map.sides) sides.length = map.sides;
  const m = newMatch(map, sides, seed, { record: false });
  const sim = m.sim, limit = Math.round((opts.limit || TIME_LIMIT) / DT);
  while (!sim.over && sim.tick < limit) m.step();
  const timedOut = !sim.over;
  const winner = timedOut ? sim.leader() : sim.winner;
  let orders = 0; const bySide = [];
  for (let i = 0; i < sides.length; i++) { orders += sim.orders[i]; bySide.push(sim.orders[i]); }
  return { winner, seconds: Math.round(sim.time * 100) / 100, orders, ordersBySide: bySide, timedOut, map: map.name, units: sim.n, kills: sim.killTotal };
}
