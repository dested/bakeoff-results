import { play } from '../web/sim.js';
import { MAP, TOWERS } from '../web/data.js';
// Scripts a typical author might write: fixed rotation of towers, K builds per wave, spots in list order, some upgrades.
function script(rot, perWave, upEvery, order) {
  const o = []; let si = 0; let ri = 0; const placed = [];
  for (let w = 1; w <= 30; w++) {
    for (let k = 0; k < perWave && si < order.length; k++) {
      const sp = MAP.spots[order[si++]]; const type = rot[ri++ % rot.length];
      o.push({ wave: w, action: 'build', tower: type, x: sp.x, y: sp.y }); placed.push({ type, sp });
    }
    if (upEvery && w % upEvery === 0) for (const p of placed.slice(0, 6)) o.push({ wave: w, action: 'upgrade', tower: p.type, x: p.sp.x, y: p.sp.y });
  }
  return o;
}
const idx = MAP.spots.map((s) => s.id);
const rev = idx.slice().reverse();
const rots = {
  balanced: ['shrimp', 'urchin', 'jelly', 'eel', 'cone', 'archer', 'lantern', 'shrimp'],
  dps: ['shrimp', 'shrimp', 'urchin', 'eel', 'cone'],
  ecoFirst: ['clam', 'clam', 'shrimp', 'urchin', 'eel', 'cone', 'jelly', 'archer', 'lantern'],
};
for (const [name, rot] of Object.entries(rots)) for (const perWave of [1, 2, 3]) for (const up of [0, 3]) for (const [on, ord] of [['idx', idx], ['rev', rev]]) {
  const r = play(1, script(rot, perWave, up, ord));
  console.log(name.padEnd(9), 'K=' + perWave, 'up=' + up, on, JSON.stringify(r));
}
