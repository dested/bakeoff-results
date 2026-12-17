import { sim, TOP, verify } from './strategy.mjs';
import { evaluate } from './search.mjs';
import { TOWERS, UPGRADES, play, SPOTS } from '../src/engine.js';
import { writeFileSync } from 'node:fs';

const PATTERN = ['lantern', 'compost', 'beehive', 'trellis', 'scarecrow', 'mycelium'];
const ALL = UPGRADES.map((u) => u.id);
const win = evaluate(PATTERN, ALL, 1);
console.log('win', win.result, 'orders', win.orders.length, 'gametime', win.g.t.toFixed(1), 'verify', play(1, win.orders));
const winOrders = win.orders.map(({ wave, action, tower, x, y }) => ({ wave, action, tower, x, y }));
writeFileSync('win.json', JSON.stringify(winOrders, null, 1) + '\n');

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
const lz = sim(lazy, 1);
console.log('lazy', lz.result, 'orders', lz.orders.length, 'verify', play(1, lz.orders));
const lazyOrders = lz.orders.map(({ wave, action, tower, x, y }) => ({ wave, action, tower, x, y }));
writeFileSync('lazy.json', JSON.stringify(lazyOrders, null, 1) + '\n');
console.log('sizes', winOrders.length, lazyOrders.length);
console.log('win leak waves', Object.entries(win.g.leaks.reduce((a, l) => (a[l.wave] = (a[l.wave] || 0) + 1, a), {})).map(([k, v]) => k + ':' + v).join(' '));
