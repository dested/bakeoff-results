// quick sanity bots: mono-tower spam for every tower, timing
const T = require('../src/sim.js');
const D = T.D;
function mono(id, upg) {
  const o = [];
  for (let w = 1; w <= 30; w++) {
    for (const s of T.spots) o.push({ wave: w, action: 'build', tower: id, x: s.x, y: s.y });
    if (upg) for (const s of T.spots) o.push({ wave: w, action: 'upgrade', tower: upg, x: s.x, y: s.y });
  }
  return o;
}
const t0 = Date.now();
for (const id of D.TOWER_ORDER) {
  console.log(id.padEnd(9), 'plain', JSON.stringify(T.play(1, mono(id))), 'A', JSON.stringify(T.play(1, mono(id, 'A'))), 'B', JSON.stringify(T.play(1, mono(id, 'B'))));
}
console.log('ms', Date.now() - t0);
console.log('empty', T.play(1, []));
