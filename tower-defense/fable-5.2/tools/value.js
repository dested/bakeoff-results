// node tools/value.js [wave ...] — what is each purchase worth? Takes the win.json game just before a wave, strips
// its newest stalls so the wave hurts, then tries every stall + recipe on its best free plots and reports what
// the purchase saved over the next two waves, per 100 coins. A rough guide for balance, not a proof.
const path = require('path'), fs = require('fs');
const T = require('../src/sim.js'), D = T.D;
const win = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'win.json'), 'utf8'));
const waves = process.argv.slice(2).map(Number).filter(Boolean);
function stateAt(w, strip) {
  const S = T.create(1), by = T.bucket(win);
  for (let i = 1; i < w; i++) { for (const o of by[i]) T.order(S, o); T.startWave(S); T.runWave(S); }
  for (const o of by[w]) T.order(S, o);
  // remove the most recent non-shrine stalls
  let n = strip; for (let i = S.towers.length - 1; i >= 0 && n > 0; i--) if (S.towers[i].st.kind !== 'eco') { S.towers.splice(i, 1); n--; }
  T.recalc(S); S.lives = 1e6; S.coins = 1e6;
  return S;
}
function score(S) { // hunger that got through over the next two waves, in wanderer-equivalents
  const C = T.clone(S); let leaked = 0;
  for (let k = 0; k < 2 && C.phase === 'build'; k++) { T.startWave(C); T.runWave(C); for (const l of C.leaks) leaked += l.lives * (0.3 + 0.7 * l.frac); }
  return leaked;
}
function coverage(x, y, r) { let n = 0; const p = { x: 0, y: 0 }; for (let ri = 0; ri < 2; ri++) for (let d = 0; d < T.ROUTES[ri].len; d += 0.5) { T.posAt(ri, d, 0, p); if ((p.x - x - 0.5) ** 2 + (p.y - y - 0.5) ** 2 <= r * r) n += ri ? 0.5 : 1; } return n; }
for (const w of waves.length ? waves : [9, 14, 19, 24]) {
  const strip = Math.max(2, Math.round(w / 3));
  const S0 = stateAt(w, strip), base = score(S0);
  const free = T.spots.filter(s => !T.towerAt(S0, s.x, s.y)).map(s => ({ s, c: coverage(s.x, s.y, 2.6) })).sort((a, b) => b.c - a.c).slice(0, 9).map(o => o.s);
  console.log(`\nwave ${w} (stripped ${strip} stalls): ${base.toFixed(1)} lanterns' worth gets through over 2 waves. Saved per 100 coins:`);
  const rows = [];
  for (const id of D.TOWER_ORDER) for (const v of [['', 0], ['A', 1], ['A', 2], ['B', 1], ['B', 2]]) {
    const def = D.TOWERS[id]; let cost = def.cost; for (let i = 0; i < v[1]; i++) cost += def[v[0]][i].cost;
    let best = 0;
    for (const s of free) {
      const S = T.clone(S0);
      T.order(S, { action: 'build', tower: id, x: s.x, y: s.y }); for (let i = 0; i < v[1]; i++) T.order(S, { action: 'upgrade', tower: v[0], x: s.x, y: s.y });
      const sv = base - score(S); if (sv > best) best = sv;
    }
    rows.push([id + (v[1] ? ' ' + v[0] + v[1] + ' ' + def[v[0]][v[1] - 1].name : ''), cost, best, best / cost * 100]);
  }
  rows.sort((a, b) => b[3] - a[3]);
  for (const r of rows) console.log('  ' + r[0].padEnd(34) + String(r[1]).padStart(4) + 'c  saves ' + r[2].toFixed(1).padStart(5) + '   per100: ' + r[3].toFixed(2));
}
