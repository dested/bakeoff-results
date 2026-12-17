import { runPolicy, TOWER_ORDER, MAP } from './lib.mjs';
import { upgradeChoices } from '../web/sim.js';
import { TOWERS } from '../web/data.js';
// index-order spot filling, three upgrade styles, both fork branches
function monoIdx(type, style, br) {
  return (g, w, act) => {
    for (let guard = 0; guard < 200; guard++) {
      let did = false;
      if (style === 'upfirst') for (const t of g.towers.slice()) if (act.upgrade(t.spot, br)) did = true;
      if (!did) for (const sp of MAP.spots) if (g.spotFree(sp.id)) { if (act.build(type, sp.id)) did = true; break; }
      if (!did && style === 'upafter') for (const t of g.towers.slice()) if (act.upgrade(t.spot, br)) did = true;
      if (!did) break;
    }
  };
}
let worst = 0;
for (const t of TOWER_ORDER) for (const style of ['none', 'upfirst', 'upafter']) for (const br of ['a', 'b']) {
  if (style === 'none' && br === 'b') continue;
  const r = runPolicy(1, monoIdx(t, style, br));
  worst = Math.max(worst, r.result.wave);
  console.log(t.padEnd(8), style.padEnd(8), br, JSON.stringify(r.result));
}
console.log('worst', worst);
