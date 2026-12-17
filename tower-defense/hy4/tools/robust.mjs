import { evaluate } from './search.mjs';
import { UPGRADES } from '../src/engine.js';
const ALL = UPGRADES.map((u) => u.id);
const kinds = ['lantern', 'compost', 'trellis', 'beehive', 'scarecrow', 'mycelium'];

function perms(a) {
  if (a.length <= 1) return [a];
  const out = [];
  for (let i = 0; i < a.length; i++) {
    const rest = [...a.slice(0, i), ...a.slice(i + 1)];
    for (const p of perms(rest)) out.push([a[i], ...p]);
  }
  return out;
}
const P = perms(['lantern', 'compost', 'trellis', 'beehive', 'scarecrow', 'mycelium']).slice(0, 40);
const plans = [ALL, ALL.filter((u) => !['effigy', 'swarm', 'tithe', 'loam', 'bramble'].includes(u))];
const results = [];
for (let pi = 0; pi < P.length; pi++) {
  for (let qi = 0; qi < plans.length; qi++) {
    const out = [];
    for (const seed of [1, 2, 3]) {
      const r = evaluate(P[pi], plans[qi], seed);
      out.push(r.result);
    }
    const wins = out.filter((r) => r.won).length;
    results.push({ pi, qi, wins, out, p: P[pi], q: plans[qi].length });
    console.log(pi, qi, 'wins', wins, out.map((r) => (r.won ? 'W' + r.lives : 'L' + r.wave)).join(' '), P[pi].join(','));
  }
}
results.sort((a, b) => b.wins - a.wins || (a.out[0].won ? a.out[0].lives - b.out[0].lives : 0));
console.log('BEST');
for (const r of results.slice(0, 10)) console.log(r.wins, r.out.map((x) => (x.won ? 'W' + x.lives : 'L' + x.wave)).join(' '), r.p.join(','), r.q);
