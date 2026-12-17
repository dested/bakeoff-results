import { sim, TOP, verify } from './strategy.mjs';
import { TOWERS, UPG_FOR, UPG, WAVES } from '../src/engine.js';

export function shopping(list, cap = 4) {
  return (g) => {
    const out = [];
    let n = 0;
    for (const it of list) {
      if (n >= cap) break;
      if (it.action === 'build') {
        const k = it.x + ',' + it.y;
        if (g.bySpot.has(k)) continue;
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

const S = (i) => TOP[i];
const B = (tower, i) => ({ action: 'build', tower, x: S(i).x, y: S(i).y });
const U = (tower, i) => ({ action: 'upgrade', tower, x: S(i).x, y: S(i).y });

const list = [
  B('lantern', 3), B('trellis', 0), B('sprinkler', 5),
  U('lens', 3), B('beehive', 1), U('mark', 1),
  B('scarecrow', 2), B('compost', 4), U('bloom', 4),
  B('mycelium', 6), U('relay', 6), U('symbiosis', 6),
  U('prism', 3), B('lantern', 7), U('lens', 7), U('prism', 7),
  B('trellis', 8), U('graft', 8), U('bramble', 8), U('graft', 0), U('bramble', 0),
  B('compost', 9), U('bloom', 9), U('loam', 4), U('loam', 9),
  B('beehive', 10), U('mark', 10), U('swarm', 1),
  B('scarecrow', 11), U('tithe', 2), U('effigy', 2),
  B('lantern', 12), U('lens', 12), U('prism', 12),
  B('trellis', 13), U('graft', 13), U('bramble', 13),
  B('compost', 14), U('bloom', 14), U('loam', 14),
  B('lantern', 15), U('lens', 15), U('prism', 15),
  B('mycelium', 16), U('relay', 16), U('symbiosis', 16),
  B('beehive', 17), U('mark', 17), U('swarm', 10),
  B('compost', 18), U('bloom', 18),
  B('trellis', 19), U('graft', 19),
  B('lantern', 20), U('lens', 20), U('prism', 20),
  B('compost', 21), U('bloom', 21),
  B('trellis', 22), U('graft', 22), U('bramble', 22),
  B('lantern', 23), U('lens', 23), U('prism', 23),
  B('compost', 24), U('bloom', 24),
  B('beehive', 25), U('mark', 25),
  B('trellis', 26), U('graft', 26),
  B('compost', 27), U('bloom', 27),
  B('lantern', 28), U('lens', 28), U('prism', 28),
];

const r = sim(shopping(list, Number(process.argv[2] || 4)), 1);
console.log('hand', r.result, 'orders', r.orders.length, 'last', r.orders.at(-1)?.wave);
console.log('verify', verify(1, r.orders));
console.log('towers', r.g.towers.length, 'credits', r.g.credits, 'spent', r.g.spent);
console.log('leaks by wave', Object.entries(r.g.leaks.reduce((a, l) => (a[l.wave] = (a[l.wave] || 0) + 1, a), {})).map(([k, v]) => k + ':' + v).join(' '));
console.log('last leaks', r.g.leaks.slice(-5));
console.log('dmg', Object.entries(r.g.stats.byTower).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ':' + Math.round(v)).join(' '));
console.log('wave credits', r.g.waveCredits.map((c) => c.wave + ':' + c.credits).join(' '));
