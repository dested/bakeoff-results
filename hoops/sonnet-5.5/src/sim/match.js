// Headless matches: computer vs computer, no drawing. Used by window.__hoops.sim(seed) and tools/simrun.mjs.
import { World } from './world.js';
import { RNG } from './rng.js';

export function configForSeed(seed, opts = {}) {
  const r = new RNG(seed * 7919 + 13);
  const t0 = r.int(4); let t1 = r.int(4); if (t1 === t0) t1 = (t1 + 1 + r.int(3)) % 4;
  return Object.assign({ teams: [t0, t1], humans: [], difficulty: 1, seed }, opts);
}

export function runMatch(seed, opts = {}) {
  const w = new World(configForSeed(seed, opts));
  w.startMatch();
  const dt = 1 / 60;
  let steps = 0;
  const stats = { events: {}, };
  const limit = 60 * 3600;
  while (!w.done && steps < limit) {
    w.step(dt); steps++;
    if (w.events.length) { for (const e of w.events) stats.events[e.type] = (stats.events[e.type] || 0) + 1; w.events.length = 0; }
  }
  return { score: [w.score[0], w.score[1]], quarters: w.period, dunks: w.dunkCount, seconds: Math.round(w.totalSeconds * 10) / 10, steps, done: w.done, teams: w.config.teams, ev: stats.events, players: w.players.map((p) => ({ ...p.stats })) };
}
