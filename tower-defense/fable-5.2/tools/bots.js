// live bots: a thoughtful first-timer and a lookahead expert
const { T, D, cover, rankSpots, runBot } = require('./lib.js');
const TD = D.TOWERS;
if (process.env.HPL) { const L = +process.env.HPL, base0 = D.hpMul; D.hpMul = w => base0(w) * (w > 20 ? Math.pow(L, w - 20) : 1); }
const origHp = D.hpMul;

function evalState(S, H, scale, fast) {
  // score of the next H waves with no further purchases: lanterns lost (+ a little for how hungry the leakers were)
  const c = T.clone(S);
  D.hpMul = scale === 1 ? origHp : (w => origHp(w) * scale);
  let sc = 0;
  for (let h = 0; h < H && c.phase === 'build'; h++) {
    const l0 = c.lives;
    T.startWave(c); T.runWave(c);
    sc += (l0 - c.lives);
    for (const l of c.leaks) sc += 0.25 * l.frac;
    if (c.phase === 'lost') { sc += 40 * (H - h); break; }
    if (fast && sc > 0.5) { sc += 0.01; break; } // the very next wave already leaks: judge on that alone
  }
  D.hpMul = origHp;
  return sc;
}
function free(S, s) { return !T.towerAt(S, s.x, s.y); }
function candidates(S, K, types) {
  const out = [], seen = new Set();
  for (const id of types) {
    const r = TD[id].base.range || 2.5;
    for (const wr of [0.25, 2.5]) {
      let k = 0;
      for (const s of rankSpots(r, wr)) {
        if (!free(S, s)) continue;
        const key = id + s.x + ',' + s.y;
        if (!seen.has(key)) { seen.add(key); out.push({ action: 'build', tower: id, x: s.x, y: s.y, cost: TD[id].cost }); }
        if (++k >= K) break;
      }
    }
  }
  // two-step ideas a one-step search cannot see: a Festival Lights lantern in the thick of the stalls
  if (S.wave >= 12) {
    const fr = T.spots.filter(q => free(S, q)).map(q => ({ q, n: S.towers.filter(t => t.type !== 'shrine' && !t.ward && (t.x - q.x) ** 2 + (t.y - q.y) ** 2 <= 2.6 * 2.6).length }));
    fr.sort((a, b) => b.n - a.n);
    for (const f of fr.slice(0, 3)) if (f.n >= 3) out.push({ action: 'build', tower: 'lantern', x: f.q.x, y: f.q.y, cost: TD.lantern.cost + TD.lantern.A[0].cost, then: { action: 'upgrade', tower: 'A', x: f.q.x, y: f.q.y } });
  }
  for (const tw of S.towers) {
    if (tw.tier >= 2) continue;
    for (const p of (tw.path ? [tw.path] : ['A', 'B'])) {
      const up = T.nextUpgrade(tw, p);
      out.push({ action: 'upgrade', tower: p, x: tw.x, y: tw.y, cost: up.cost });
    }
  }
  return out;
}
function expert(P) {
  P = Object.assign({ H: 2, stress: 1.2, tol: 0.0, K: 3, costW: 0.0003, ecoUntil: 16, maxShr: 5, reserve: 0, shrUp: 'B', maxSteps: 8,
    types: ['dumpling', 'lantern', 'tea', 'floss', 'wok', 'skewer', 'cracker'] }, P || {});
  const ecoSpots = rankSpots(2.5, 0.3).slice().reverse();
  return api => {
    const { S, w } = api;
    let safe = false, stuck = 0;
    for (let step = 0; step < P.maxSteps; step++) {
      const base = evalState(S, P.H, P.stress, true);
      if (base <= P.tol) { safe = true; break; }
      let best = null, bs = base - 1e-4;
      for (const c of candidates(S, P.K, P.types)) {
        if (c.cost > S.coins) continue;
        const cl = T.clone(S);
        T.order(cl, c); if (c.then) T.order(cl, c.then);
        const sc = evalState(cl, P.H, P.stress, true) + c.cost * P.costW;
        if (sc < bs) { bs = sc; best = c; }
      }
      if (!best) {
        // nothing helps on its own: buy the least-bad option anyway (twice at most) so pairs can work
        if (++stuck > 3) break;
        let ms = 1e9;
        for (const c of candidates(S, P.K, P.types)) {
          if (c.cost > S.coins || c.action !== 'build') continue;
          const cl = T.clone(S); T.order(cl, c);
          const sc = evalState(cl, P.H, P.stress * 1.25);
          if (sc < ms) { ms = sc; best = c; }
        }
        if (!best) break;
      }
      api.try(best); if (best.then) api.try(best.then);
    }
    if (safe && w <= P.ecoUntil) {
      let n = S.towers.filter(t => t.type === 'shrine').length;
      while (n < P.maxShr && S.coins >= TD.shrine.cost + P.reserve) {
        const s = ecoSpots.find(q => free(S, q));
        if (!s || !api.try({ action: 'build', tower: 'shrine', x: s.x, y: s.y })) break;
        n++;
      }
      if (P.shrUp) for (const tw of S.towers) if (tw.type === 'shrine' && tw.tier < 2 && S.coins >= T.nextUpgrade(tw, P.shrUp).cost + P.reserve + 60) api.try({ action: 'upgrade', tower: P.shrUp, x: tw.x, y: tw.y });
    }
  };
}

// A thoughtful first-timer: builds a sensible mix, reads the leak report and answers each problem ONE wave after
// it hurt them, picks decent-but-not-best spots, upgrades whatever is working hardest, never sells, ignores economy.
function firstTimer(opt) {
  opt = Object.assign({ pick: 0.0, pickN: 2 }, opt || {});
  const seen = new Set();
  const todo = [];
  let roofWant = 0, lanternWant = 0;
  return api => {
    const { S, w } = api;
    if (w > 1) for (const g of D.WAVES[w - 2]) seen.add(g[0]);
    const count = id => S.towers.filter(t => t.type === id).length;
    const spot = (id, wr, n) => { const fr = rankSpots(TD[id].base.range || 2.5, wr == null ? 0.3 : wr).filter(s => free(S, s)); return fr[Math.min(fr.length - 1, (n == null ? opt.pickN : n) + Math.floor(fr.length * opt.pick))]; };
    const build = (id, wr, n) => { if (S.coins < TD[id].cost) return false; const s = spot(id, wr, n); return !!s && api.try({ action: 'build', tower: id, x: s.x, y: s.y }); };
    const pref = { dumpling: 'B', wok: 'A', tea: 'B', lantern: 'B', skewer: 'A', floss: 'A', cracker: 'A' };
    // read last wave's leak report
    const codes = {};
    for (const l of S.leaks) codes[l.code] = (codes[l.code] || 0) + 1;
    if (codes.roofs) roofWant += 1 + (codes.roofs > 3 ? 1 : 0);
    if (codes.unseen) lanternWant += 1 + (codes.unseen > 4 ? 1 : 0);
    if (codes.picky) todo.push('skewer');
    if (codes.tank || codes.boss) todo.push('floss');
    if (codes.healed) todo.push('skewer');
    if (codes.brood || codes.fast) todo.push('cracker');
    if (codes.dps || codes.close) todo.push('wok');
    for (let guard = 0; guard < 24; guard++) {
      const n = S.towers.length;
      if (lanternWant > 0) { if (build('lantern', 0.6, 1)) { lanternWant--; continue; } break; }
      if (roofWant > 0) { const id = (count('wok') + count('cracker')) % 2 ? 'cracker' : 'wok'; if (build(id, 8, 1)) { roofWant--; continue; } if (S.coins < TD[id].cost) break; roofWant = 0; }
      if (todo.length) { if (build(todo[0])) { todo.shift(); continue; } break; }
      let want = null;
      if (seen.has('sprite') && count('wok') < 1 + Math.floor(n / 6)) want = 'wok';
      else if (seen.has('picky') && count('skewer') < 1 + Math.floor(n / 6)) want = 'skewer';
      else if (count('tea') < Math.floor(n / 5)) want = 'tea';
      else if (seen.has('shy') && count('lantern') < 1 + Math.floor(n / 8)) want = 'lantern';
      else if (seen.has('glutton') && count('floss') < Math.floor(n / 7)) want = 'floss';
      else if (w >= 12 && count('cracker') < Math.floor(n / 8)) want = 'cracker';
      const upg = S.towers.filter(t => t.tier < 2 && t.type !== 'shrine').sort((a, b) => b.dealt - a.dealt)[0];
      const doUp = upg && n >= 5 && (S.towers.reduce((a, t) => a + t.tier, 0) < n * 1.0);
      if (!want && doUp) {
        const up = T.nextUpgrade(upg, pref[upg.type]);
        if (S.coins >= up.cost) { api.try({ action: 'upgrade', tower: pref[upg.type], x: upg.x, y: upg.y }); continue; }
        break;
      }
      if (!want) want = 'dumpling';
      if (!build(want)) break;
    }
  };
}
module.exports = { expert, firstTimer, evalState, candidates };

if (require.main === module) {
  const arg = process.argv[2] || 'ft';
  if (arg === 'ft') {
    for (const s of [1, 2, 3, 4, 5]) { const r = runBot(s, firstTimer()); console.log('first-timer seed', s, JSON.stringify(r.res), 'leaks/wave', r.hist.join(',')); }
  } else {
    const P = JSON.parse(process.argv[3] || '{}');
    const seed = +(process.argv[4] || 1);
    const t0 = Date.now();
    const pre = process.env.PREFIX ? JSON.parse(require('fs').readFileSync(process.env.PREFIX, 'utf8')) : null;
    const r = runBot(seed, expert(P), { prefix: pre, upto: +(process.env.UPTO || 0), onWave: (w, S, lost) => { if (process.env.V) console.error('w', w, 'lost', lost, 'lives', S.lives, 'coins', S.coins, 'towers', S.towers.length, ((Date.now() - t0) / 1000).toFixed(0) + 's'); } });
    const chk = T.play(seed, r.orders);
    console.log(JSON.stringify({ P, res: r.res, chk, hist: r.hist.join(','), secs: (Date.now() - t0) / 1000 }));
    if (arg !== 'x') require('fs').writeFileSync(arg, JSON.stringify(r.orders));
  }
}
