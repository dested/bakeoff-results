// shared helpers for balance bots (node only)
const T = require('../src/sim.js');
const D = T.D;
if (process.env.HPG) { const g = +process.env.HPG, k = +(process.env.HPK || 0.012); D.hpMul = w => Math.pow(g, w - 1) * (1 + k * Math.max(0, w - 15)); }
const _p = { x: 0, y: 0 };
function cover(x, y, r, ri) {
  const R = T.ROUTES[ri]; let n = 0;
  for (let d = 0; d < R.len; d += 0.25) { T.posAt(ri, d, 0, _p); const dx = _p.x - (x + 0.5), dy = _p.y - (y + 0.5); if (dx * dx + dy * dy <= r * r) n++; }
  return n * 0.25;
}
const _rc = {};
function rankSpots(r, wRoof) {
  const k = r + '|' + wRoof;
  if (_rc[k]) return _rc[k];
  const a = T.spots.map(s => ({ x: s.x, y: s.y, main: cover(s.x, s.y, r, 0), roof: cover(s.x, s.y, r, 1) }));
  a.forEach(s => { s.v = s.main + wRoof * s.roof; });
  a.sort((p, q) => q.v - p.v);
  return (_rc[k] = a);
}
// run a live bot: decide(api) is called before each wave; returns result + the orders that succeeded
function runBot(seed, decide, opts) {
  const S = T.create(seed), done = [], N = D.WAVES.length;
  const hist = [];
  for (let w = 1; w <= N; w++) {
    const api = {
      S, w, T, D,
      try(o) { const ok = T.order(S, o); if (ok) done.push({ wave: w, action: o.action, tower: o.tower, x: o.x, y: o.y }); return ok; },
    };
    if (opts && opts.prefix && w <= opts.upto) { for (const o of opts.prefix) if (o.wave === w) api.try(o); } else decide(api);
    const l0 = S.lives;
    T.startWave(S); T.runWave(S);
    hist.push(l0 - S.lives);
    if (opts && opts.onWave) opts.onWave(w, S, l0 - S.lives);
    if (S.phase === 'lost' || S.phase === 'wave') return { res: { wave: w, lives: 0, won: false }, orders: done, hist, S };
  }
  return { res: { wave: N, lives: S.lives, won: true }, orders: done, hist, S };
}
function monoOrders(id, opt) {
  opt = opt || {};
  const spots = opt.rank ? rankSpots(D.TOWERS[id].base.range || 2.5, opt.wRoof == null ? 0.3 : opt.wRoof) : T.spots;
  const cap = opt.cap || spots.length;
  const o = [];
  for (let w = 1; w <= 30; w++) {
    const ups = [], bl = [];
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      if (i < cap || w >= (opt.capUntil || 99)) bl.push({ wave: w, action: 'build', tower: id, x: s.x, y: s.y });
      if (opt.up) ups.push({ wave: w, action: 'upgrade', tower: opt.up, x: s.x, y: s.y });
    }
    if (opt.upFirst) o.push(...ups, ...bl); else o.push(...bl, ...ups);
  }
  return o;
}
function monoVariants(id) {
  const v = [];
  v.push(['list', monoOrders(id)]);
  for (const wr of [0, 0.3, 1]) v.push(['rank' + wr, monoOrders(id, { rank: true, wRoof: wr })]);
  for (const up of ['A', 'B']) {
    v.push(['list+' + up, monoOrders(id, { up, upFirst: true })]);
    v.push(['rank+' + up + 'first', monoOrders(id, { rank: true, up, upFirst: true })]);
    for (const cap of [4, 8, 14]) v.push(['rank cap' + cap + '+' + up, monoOrders(id, { rank: true, up, cap })]);
    for (const cap of [8]) v.push(['rank cap' + cap + '+' + up + ' wr1', monoOrders(id, { rank: true, wRoof: 1, up, cap })]);
  }
  return v;
}
// two-tower lazy mix: alternate a and b down the ranked list, optional upgrades
function mixOrders(a, b, every, up) {
  const spots = rankSpots(2.6, 0.3), o = [];
  for (let w = 1; w <= 30; w++) {
    spots.forEach((s, i) => o.push({ wave: w, action: 'build', tower: (i % every === every - 1) ? b : a, x: s.x, y: s.y }));
    if (up) spots.forEach(s => o.push({ wave: w, action: 'upgrade', tower: up, x: s.x, y: s.y }));
  }
  return o;
}
if (process.env.LATE) { const L = +process.env.LATE, b0 = D.hpMul; D.hpMul = w => b0(w) * (w >= 28 ? L : 1); }
module.exports = { T, D, cover, rankSpots, runBot, monoOrders, monoVariants, mixOrders };
