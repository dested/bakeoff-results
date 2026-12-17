// hill-climb a script: insert the single purchase that most improves the outcome, repeat.
// usage: node tools/improve.js in.json out.json [minLives] [maxIter]
const fs = require('fs');
const { T, D, rankSpots } = require('./lib.js');
const TD = D.TOWERS;
function run(orders, seed) {
  const lv = [];
  const r = T.play(seed || 1, orders, { onWave: (w, S) => lv.push(S.lives) });
  const before = lv.length >= 2 ? lv[lv.length - 2] : 20;
  r.score = r.won ? 100000 + r.lives : r.wave * 100 + before;
  r.lv = lv;
  return r;
}
function stateAt(orders, w) { // sim state just after wave w's orders are applied
  const S = T.create(1), by = T.bucket(orders);
  for (let i = 1; i <= w; i++) { for (const o of by[i]) T.order(S, o); if (i < w) { T.startWave(S); T.runWave(S); if (S.phase !== 'build') break; } }
  return S;
}
function cands(orders, w) {
  const S = stateAt(orders, w), out = [];
  for (const id of ['dumpling', 'lantern', 'tea', 'floss', 'wok', 'skewer', 'cracker']) {
    const seen = new Set();
    for (const wr of [0.25, 2.5]) { let k = 0; for (const s of rankSpots(TD[id].base.range, wr)) { if (T.towerAt(S, s.x, s.y)) continue; if (!seen.has(s.x + ',' + s.y)) { seen.add(s.x + ',' + s.y); out.push({ wave: w, action: 'build', tower: id, x: s.x, y: s.y }); } if (++k >= 3) break; } }
  }
  for (const tw of S.towers) if (tw.tier < 2) for (const p of (tw.path ? [tw.path] : ['A', 'B'])) out.push({ wave: w, action: 'upgrade', tower: p, x: tw.x, y: tw.y });
  return out;
}
function insert(orders, c, front) {
  const o = orders.slice();
  let i = front ? o.findIndex(q => q.wave >= c.wave) : o.findIndex(q => q.wave > c.wave);
  if (i < 0) i = o.length;
  o.splice(i, 0, c);
  return o;
}
function improve(orders, minLives, maxIter) {
  let cur = run(orders);
  for (let it = 0; it < maxIter; it++) {
    if (cur.won && cur.lives >= minLives) break;
    // waves to work on: where lanterns were lost most recently
    const lossW = [];
    for (let i = cur.lv.length - 1; i >= 0 && lossW.length < 2; i--) if ((i ? cur.lv[i - 1] : 20) > cur.lv[i]) lossW.push(i + 1);
    const ws = new Set();
    for (const w of lossW) { ws.add(w); if (w > 1) ws.add(w - 1); }
    let best = null, bs = cur.score;
    for (const w of ws) for (const c of cands(orders, w)) for (const front of [false, true]) {
      const o2 = insert(orders, c, front), r = run(o2);
      if (r.score > bs) { bs = r.score; best = o2; }
    }
    if (!best) { console.error('stuck at', JSON.stringify({ wave: cur.wave, lives: cur.lives, won: cur.won })); break; }
    orders = best; cur = run(orders);
    console.error('iter', it, JSON.stringify({ wave: cur.wave, lives: cur.lives, won: cur.won }), 'orders', orders.length);
  }
  return orders;
}
// drop orders that never succeed, so the file is exactly what happened
function clean(orders) {
  const S = T.create(1), by = T.bucket(orders), out = [];
  for (let w = 1; w <= 30 && S.phase === 'build'; w++) { for (const o of by[w]) if (T.order(S, o)) out.push({ wave: w, action: o.action, tower: o.tower, x: o.x, y: o.y }); T.startWave(S); T.runWave(S); }
  return out;
}
module.exports = { improve, clean, run, stateAt };
if (require.main === module) {
  const [inp, out, minLives, maxIter] = process.argv.slice(2);
  let o = JSON.parse(fs.readFileSync(inp, 'utf8'));
  o = clean(improve(o, +(minLives || 1), +(maxIter || 30)));
  const r = T.play(1, o);
  console.log(JSON.stringify(r), 'orders', o.length);
  fs.writeFileSync(out, JSON.stringify(o).replace(/\},/g, '},\n'));
}
