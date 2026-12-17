// Balance report: node tools/report.mjs
import fs from 'node:fs';
import { play } from '../web/sim.js';
import { MAP, TOWER_ORDER } from '../web/data.js';
import { runPolicy } from './lib.mjs';
import { thoughtful, casual } from './bots.mjs';
const root = new URL('..', import.meta.url).pathname;
const rd = (f) => JSON.parse(fs.readFileSync(root + f, 'utf8'));
console.log('win.json  seed1:', JSON.stringify(play(1, rd('win.json'))));
for (const s of [2, 3, 4]) console.log('win.json  seed' + s + ':', JSON.stringify(play(s, rd('win.json'))));
console.log('lazy.json seed1:', JSON.stringify(play(1, rd('lazy.json'))));
// same tower everywhere (best-first pads, several upgrade habits)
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
const row = [];
for (const t of TOWER_ORDER) {
  let worst = 0;
  for (const style of ['none', 'upfirst', 'upafter']) for (const br of ['a', 'b']) worst = Math.max(worst, runPolicy(1, monoIdx(t, style, br)).result.wave);
  row.push(`${t}:${worst}`);
}
console.log('same tower everywhere, best of 5 habits (wave reached):', row.join('  '));
const th = [1, 2, 3, 4, 5].map((s) => runPolicy(s, thoughtful()).result.wave);
console.log('thoughtful bot (reads previews, answers threats), seeds 1-5:', th.join(' '));
const ca = []; for (let s = 1; s <= 12; s++) ca.push(runPolicy(1 + (s % 3), casual(s * 31)).result.wave); ca.sort((a, b) => a - b);
console.log('casual random mix, 12 games:', ca.join(' '));
