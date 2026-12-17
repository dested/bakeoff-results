import { sim, TOP } from './strategy.mjs';
import { TOWERS, UPG_FOR, UPGRADES } from '../src/engine.js';

const S = (i) => TOP[i];
const patternD = ['compost', 'lantern', 'beehive', 'scarecrow', 'trellis', 'mycelium'];
const upOrder = ['lens', 'prism', 'bloom', 'mark', 'relay', 'symbiosis', 'graft', 'bramble', 'tithe', 'loam', 'swarm', 'effigy'];

function think(opts = {}) {
  return (g) => {
    const w = g.wave;
    const out = [];
    let spent = 0;
    const budget = opts.budget || 2;
    const startUp = opts.startUp || 10;
    if (w >= startUp) {
      for (const t of g.towers) {
        if (out.length >= 3) break;
        for (const u of UPG_FOR(t.id)) {
          if (t.ups.has(u.id) || g.credits - spent < u.cost) continue;
          if (upOrder.indexOf(u.id) > (w - startUp + 2) * 1.5) continue;
          out.push({ action: 'upgrade', tower: u.id, x: t.x, y: t.y });
          spent += u.cost;
          break;
        }
      }
    }
    for (let i = 0; i < TOP.length && out.length < budget + 3; i++) {
      const s = S(i);
      if (g.bySpot.has(s.x + ',' + s.y)) continue;
      const t = patternD[(i + (opts.shift || 0)) % patternD.length];
      const cost = TOWERS.find((z) => z.id === t).cost;
      if (g.credits - spent < cost) continue;
      out.push({ action: 'build', tower: t, x: s.x, y: s.y });
      spent += cost;
      if (out.length >= (w < 6 ? 2 : budget)) break;
    }
    return out;
  };
}
for (const o of [{}, { startUp: 8 }, { startUp: 13 }, { budget: 3 }, { budget: 3, startUp: 8 }, { budget: 2, startUp: 8, shift: 2 }, { budget: 1, startUp: 12 }]) {
  const r = sim(think(o), 1);
  console.log(JSON.stringify(o).padEnd(40), JSON.stringify(r.result).padEnd(42), 'towers', r.g.towers.length, 'orders', r.orders.length, 'leaks', r.g.leaks.length, 'leakwaves', Object.keys(r.g.leaks.reduce((a, l) => (a[l.wave] = 1, a), {})).join(','));
}
