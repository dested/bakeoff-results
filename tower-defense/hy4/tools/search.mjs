import { sim, TOP, verify } from './strategy.mjs';
import { TOWERS, UPG_FOR, UPG } from '../src/engine.js';
import { writeFileSync } from 'node:fs';

export function shopping(list, cap = 999) {
  return (g) => {
    const out = [];
    let n = 0;
    for (const it of list) {
      if (n >= cap) break;
      if (it.action === 'build') {
        if (g.bySpot.has(it.x + ',' + it.y)) continue;
        if (g.credits < TOWERS.find((t) => t.id === it.tower).cost) continue;
      } else {
        const t = g.bySpot.get(it.x + ',' + it.y);
        if (!t || t.ups.has(it.tower) || g.credits < UPG[it.tower].cost) continue;
      }
      out.push(it);
      n++;
    }
    return out;
  };
}
const S = (i) => TOP[i % TOP.length];
export const B = (tower, i) => ({ action: 'build', tower, x: S(i).x, y: S(i).y });
export const U = (tower, i) => ({ action: 'upgrade', tower, x: S(i).x, y: S(i).y });

export function genList(pattern, upgradePlan, nSpots = 45) {
  const list = [];
  const idxOfTower = [];
  for (let i = 0; i < nSpots; i++) {
    const t = pattern[i % pattern.length];
    list.push(B(t, i));
    idxOfTower.push(i);
    for (const u of UPG_FOR(t)) {
      if (upgradePlan === 'all' || (Array.isArray(upgradePlan) && upgradePlan.includes(u.id))) list.push(U(u.id, i));
    }
  }
  return list;
}

export function evaluate(pattern, plan, seed = 1, cap = 999) {
  const r = sim(shopping(genList(pattern, plan), cap), seed);
  return r;
}

if (process.argv[1].endsWith('search.mjs')) {
  const patterns = {
    hand: null,
    A: ['lantern', 'trellis', 'beehive', 'compost', 'scarecrow', 'mycelium'],
    B: ['lantern', 'compost', 'trellis', 'beehive', 'mycelium', 'scarecrow'],
    C: ['lantern', 'compost', 'scarecrow', 'trellis', 'beehive', 'mycelium'],
    D: ['compost', 'lantern', 'beehive', 'scarecrow', 'trellis', 'mycelium'],
    E: ['lantern', 'compost', 'trellis', 'lantern', 'beehive', 'compost', 'scarecrow', 'mycelium'],
  };
  for (const [k, p] of Object.entries(patterns)) {
    if (!p) continue;
    for (const plan of [['lens', 'prism', 'bloom', 'mark', 'relay', 'symbiosis', 'tithe', 'graft', 'bramble', 'loam', 'swarm', 'effigy'], ['lens', 'prism', 'bloom', 'mark', 'relay', 'symbiosis'], []]) {
      const r = evaluate(p, plan, 1, 999);
      console.log(k, plan.length, r.result, 'orders', r.orders.length, 'towers', r.g.towers.length, 'credits', r.g.credits,
        'leaks', r.g.leaks.length);
    }
  }
}
