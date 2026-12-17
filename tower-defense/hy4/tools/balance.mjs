import { sim, TOP, verify } from './strategy.mjs';
import { evaluate } from './search.mjs';
import { TOWERS, UPG_FOR, UPGRADES, WAVES } from '../src/engine.js';

const B = ['lantern', 'compost', 'trellis', 'beehive', 'mycelium', 'scarecrow'];
const D = ['compost', 'lantern', 'beehive', 'scarecrow', 'trellis', 'mycelium'];
const ALL = UPGRADES.map((u) => u.id);
const SIX = ['lens', 'prism', 'bloom', 'mark', 'relay', 'symbiosis'];

const cheapest = TOWERS.slice().sort((a, b) => a.cost - b.cost)[0];
const lazy = (g) => {
  const list = [];
  let i = 0;
  while (g.credits >= cheapest.cost && i < TOP.length) {
    const s = TOP[i++];
    if (!g.bySpot.has(s.x + ',' + s.y)) list.push({ action: 'build', tower: cheapest.id, x: s.x, y: s.y });
  }
  return list.slice(0, 8);
};
const supers = (g) => {
  g.credits = 100000;
  const list = [];
  const kinds = ['lantern', 'compost', 'trellis', 'beehive', 'scarecrow', 'mycelium', 'sprinkler'];
  for (let i = 0; i < 60; i++) {
    const s = TOP[i];
    if (g.bySpot.has(s.x + ',' + s.y)) continue;
    list.push({ action: 'build', tower: kinds[i % kinds.length], x: s.x, y: s.y });
  }
  for (const t of g.towers) for (const u of UPG_FOR(t.id)) list.push({ action: 'upgrade', tower: u.id, x: t.x, y: t.y });
  return list;
};
const show = (name, r) => console.log(name.padEnd(14), JSON.stringify(r.result).padEnd(42), 'towers', String(r.g.towers.length).padStart(2), 'orders', String(r.orders.length).padStart(3), 'leaks', String(r.g.leaks.length).padStart(2), 'left', r.g.credits, 'leakwaves', Object.keys(r.g.leaks.reduce((a, l) => (a[l.wave] = 1, a), {})).join(','));
const t0 = Date.now();
show('lazy-mono', sim(lazy, 1));
show('super-cheat', sim(supers, 1));
for (const [k, p] of [['B', B], ['D', D]]) {
  for (const [n, plan] of [['all', ALL], ['six', SIX], ['none', []]]) show(k + '-' + n, evaluate(p, plan, 1));
}
console.log('ms', Date.now() - t0);
