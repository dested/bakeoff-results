import { Game, ROUTES, routePoint, computeStats, upgradeChoices } from '../web/sim.js';
import { MAP, TOWERS, CFG, TOWER_ORDER } from '../web/data.js';

export { MAP, TOWERS, CFG, TOWER_ORDER, Game };

// path length of each route within radius R of each spot
const covCache = {};
export function coverage(R) {
  const key = Math.round(R);
  if (covCache[key]) return covCache[key];
  const out = MAP.spots.map(() => ({ g: 0, a: 0 }));
  const p = { x: 0, y: 0 };
  for (const rt of ['ground', 'air']) {
    const r = ROUTES[rt];
    for (let d = 0; d < r.len; d += 10) {
      routePoint(r, d, p);
      for (const sp of MAP.spots) if ((sp.x - p.x) ** 2 + (sp.y - p.y) ** 2 <= R * R) out[sp.id][rt === 'ground' ? 'g' : 'a'] += 10;
    }
  }
  return (covCache[key] = out);
}

// spots ranked best-first for a tower type (by how much of the relevant routes they cover)
export function rankSpots(type) {
  const s = computeStats(type, []);
  const cov = coverage(s.range);
  const sc = MAP.spots.map((sp) => {
    let v = 0;
    if (type === 'clam') v = -sp.x * 0.01 + sp.y * 0.0; // clams go out of the way (low coverage value) but any spot
    else v = (s.ground ? cov[sp.id].g : 0) + (s.air ? cov[sp.id].a * 0.7 : 0);
    return [sp.id, v];
  });
  sc.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  return sc.map((x) => x[0]);
}

export function makeActor(g, orders, getWave) {
  return {
    g,
    build(type, spot) {
      const sp = MAP.spots[spot];
      const o = { wave: getWave(), action: 'build', tower: type, x: sp.x, y: sp.y };
      if (g.build(type, spot)) { orders.push(o); return true; }
      return false;
    },
    upgrade(spot, branch) {
      const t = g.spotTower[spot]; if (!t) return false;
      const sp = MAP.spots[spot];
      const o = { wave: getWave(), action: 'upgrade', tower: t.type, x: sp.x, y: sp.y };
      if (t.ups.length === 1) o.path = branch || 'a';
      if (g.upgrade(t, branch || 'a')) { orders.push(o); return true; }
      return false;
    },
    sell(spot) {
      const t = g.spotTower[spot]; if (!t) return false;
      const sp = MAP.spots[spot];
      const o = { wave: getWave(), action: 'sell', tower: t.type, x: sp.x, y: sp.y };
      if (g.sell(t)) { orders.push(o); return true; }
      return false;
    },
  };
}

// Run a policy that acts at wave starts. Returns {result, orders, g}.
export function runPolicy(seed, policy, opts = {}) {
  const g = new Game(seed, opts);
  const orders = [];
  let w = 1;
  const act = makeActor(g, orders, () => w);
  policy(g, 1, act);
  while (g.phase === 'play') {
    if (g.wave < CFG.totalWaves && g.nextWaveT - CFG.dt <= 0) { w = g.wave + 1; if (w > 1) policy(g, w, act); }
    g.step();
  }
  return { result: g.result(), orders, g };
}

export function towersAt(g, type) { return g.towers.filter((t) => t.type === type); }
