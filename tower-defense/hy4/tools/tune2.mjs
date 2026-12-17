import { sim, TOP, verify } from './strategy.mjs';
import { TOWERS, UPG_FOR } from '../src/engine.js';

const kinds = ['lantern', 'compost', 'trellis', 'beehive', 'scarecrow', 'mycelium', 'sprinkler'];
const supers = (g) => {
  g.credits = 100000;
  const list = [];
  for (let i = 0; i < 60; i++) {
    const s = TOP[i];
    if (g.bySpot.has(s.x + ',' + s.y)) continue;
    list.push({ action: 'build', tower: kinds[i % kinds.length], x: s.x, y: s.y });
  }
  for (const t of g.towers) for (const u of UPG_FOR(t.id)) list.push({ action: 'upgrade', tower: u.id, x: t.x, y: t.y });
  return list;
};
const r = sim(supers, 1);
console.log('super', r.result, 'towers', r.g.towers.length, 'orders', r.orders.length);
console.log('leaks by wave', Object.entries(r.g.leaks.reduce((a, l) => (a[l.wave] = (a[l.wave] || 0) + 1, a), {})).map(([k, v]) => k + ':' + v).join(' '));
console.log('dmg', Object.entries(r.g.stats.byTower).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ':' + Math.round(v)).join(' '));
console.log('blocked', Object.entries(r.g.stats.blocked).sort((a, b) => b[1] - a[1]).slice(0, 8));
