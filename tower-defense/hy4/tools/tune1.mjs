import { sim, TOP, verify } from './strategy.mjs';
import { TOWERS } from '../src/engine.js';

const cheapest = TOWERS.slice().sort((a, b) => a.cost - b.cost)[0].id;
console.log('cheapest', cheapest);

const lazy = (g) => {
  const list = [];
  let i = 0;
  while (g.credits >= TOWERS.find((t) => t.id === cheapest).cost && i < TOP.length) {
    const s = TOP[i++];
    if (!g.bySpot.has(s.x + ',' + s.y)) list.push({ action: 'build', tower: cheapest, x: s.x, y: s.y });
  }
  return list.slice(0, 8);
};
const r = sim(lazy, 1);
console.log('lazy', r.result, 'orders', r.orders.length, 'lastwave', r.orders.at(-1)?.wave);
console.log('verify', verify(1, r.orders));
console.log('wave credits', r.g.waveCredits.map((c) => c.wave + ':' + c.credits).join(' '));
console.log('leaks by wave', Object.entries(r.g.leaks.reduce((a, l) => (a[l.wave] = (a[l.wave] || 0) + 1, a), {})).map(([k, v]) => k + ':' + v).join(' '));
