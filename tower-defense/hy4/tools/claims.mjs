import { sim, TOP } from './strategy.mjs';
import { TOWERS, UPGRADES } from '../src/engine.js';

const mono = (id) => (g) => {
  const list = [];
  let i = 0;
  const cost = TOWERS.find((t) => t.id === id).cost;
  while (g.credits >= cost && i < TOP.length) {
    const s = TOP[i++];
    if (!g.bySpot.has(s.x + ',' + s.y)) list.push({ action: 'build', tower: id, x: s.x, y: s.y });
  }
  return list.slice(0, 8);
};
console.log('MONO-TOWER SPAM (best pads, no upgrades), seed 1');
for (const t of TOWERS) {
  const r = sim(mono(t.id), 1);
  console.log(' ', t.id.padEnd(11), 'loses at wave', String(r.result.wave).padStart(2), 'towers', r.g.towers.length);
}
