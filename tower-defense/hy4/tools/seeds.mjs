import { evaluate } from './search.mjs';
import { play } from '../src/engine.js';
const D = ['compost', 'lantern', 'beehive', 'scarecrow', 'trellis', 'mycelium'];
const ALL = (await import('../src/engine.js')).UPGRADES.map((u) => u.id);
for (const seed of [1, 2, 3, 4, 5]) {
  const r = evaluate(D, ALL, seed);
  console.log('seed', seed, r.result, 'gametime', r.g.t.toFixed(1), 'orders', r.orders.length, 'leaks', r.g.leaks.length, 'verify', play(seed, r.orders));
}
