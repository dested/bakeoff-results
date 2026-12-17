import { evaluate } from './search.mjs';
const patterns = {
  B: ['lantern', 'compost', 'trellis', 'beehive', 'mycelium', 'scarecrow'],
};
for (const plan of [['lens', 'prism', 'bloom', 'mark', 'relay', 'symbiosis'], ['lens', 'bloom', 'mark'], ['lens', 'prism', 'bloom', 'mark', 'relay', 'symbiosis', 'tithe', 'graft', 'bramble', 'loam', 'swarm', 'effigy']]) {
  const r = evaluate(patterns.B, plan, 1, 999);
  console.log('plan', plan.length, r.result, 'leaksByWave', Object.entries(r.g.leaks.reduce((a, l) => (a[l.wave] = (a[l.wave] || 0) + 1, a), {})).map(([k, v]) => k + ':' + v).join(' '));
  console.log('orders by wave', Object.entries(r.orders.reduce((a, o) => (a[o.wave] = (a[o.wave] || 0) + 1, a), {})).map(([k, v]) => k + ':' + v).join(' '));
  console.log('last leaks', r.g.leaks.slice(-4).map((l) => l.name + ' ' + l.reason));
}
