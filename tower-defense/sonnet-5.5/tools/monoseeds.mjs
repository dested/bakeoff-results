import { runPolicy, TOWER_ORDER, MAP } from './lib.mjs';
const idx = MAP.spots.map((s) => s.id);
function monoIdx(type, style, br) {
  return (g, w, act) => {
    for (let guard = 0; guard < 200; guard++) {
      let did = false;
      if (style === 'upfirst') for (const t of g.towers.slice()) if (act.upgrade(t.spot, br)) did = true;
      if (!did) for (const id of idx) if (g.spotFree(id)) { if (act.build(type, id)) did = true; break; }
      if (!did && style === 'upafter') for (const t of g.towers.slice()) if (act.upgrade(t.spot, br)) did = true;
      if (!did) break;
    }
  };
}
const worstAll = {};
for (const t of TOWER_ORDER) {
  let worst = 0;
  for (const seed of [1, 2, 3, 4, 5]) for (const style of ['none', 'upfirst', 'upafter']) for (const br of ['a', 'b']) worst = Math.max(worst, runPolicy(seed, monoIdx(t, style, br)).result.wave);
  worstAll[t] = worst;
}
console.log(JSON.stringify(worstAll));
