// Midnight Market — deterministic simulation core. No DOM, no Math.random, fixed 60 Hz step.
// Runs identically in node and in the browser: same seed + same orders = same result.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./data.js'));
  else root.TDSim = factory(root.TDData);
})(typeof self !== 'undefined' ? self : this, function (D) {
  const DT = 1 / 60;
  const ED = D.ENEMIES, TD = D.TOWERS;

  // ---------------------------------------------------------------- routes
  function mkRoute(pts) {
    const p = pts.map(q => [q[0] + 0.5, q[1] + 0.5]);
    const cum = [0];
    for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.abs(p[i][0] - p[i - 1][0]) + Math.abs(p[i][1] - p[i - 1][1]));
    return { p, cum, len: cum[cum.length - 1] };
  }
  const ROUTES = [mkRoute(D.STREET), mkRoute(D.ROOFS)];
  const _o = { x: 0, y: 0 };
  function posAt(ri, d, off, out) {
    const r = ROUTES[ri], p = r.p, cum = r.cum;
    out = out || _o;
    if (d < 0) d = 0;
    let i = 1;
    while (i < cum.length - 1 && cum[i] < d) i++;
    const a = p[i - 1], b = p[i], L = cum[i] - cum[i - 1];
    const f = Math.min(1, (d - cum[i - 1]) / L);
    const dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
    out.x = a[0] + (b[0] - a[0]) * f - dy * off;
    out.y = a[1] + (b[1] - a[1]) * f + dx * off;
    return out;
  }

  const SPOT = {};
  D.SPOTS.forEach((s, i) => { SPOT[s.x + ',' + s.y] = i; });

  // ---------------------------------------------------------------- rng (state lives in S so clones replay)
  function rnd(S) {
    S.rs = (S.rs + 0x6D2B79F5) | 0;
    let t = Math.imul(S.rs ^ (S.rs >>> 15), 1 | S.rs);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // ---------------------------------------------------------------- state
  function create(seed) {
    return {
      seed: seed | 0, rs: (Math.imul((seed | 0) + 1, 0x9E3779B1) ^ 0x5bd1e995) | 0,
      t: 0, wave: 0, waveT: 0, phase: 'build',
      coins: D.START_COINS, lives: D.START_LIVES,
      towers: [], enemies: [], shots: [], patches: [], pops: [],
      spawnQ: [], spawnI: 0, nextId: 1,
      fx: false, ev: [], leaks: [], fed: 0, earned: 0, leakedTotal: 0,
    };
  }
  function clone(S) { const ev = S.ev; S.ev = []; const c = structuredClone(S); S.ev = ev; c.fx = false; return c; }

  // ---------------------------------------------------------------- stalls
  function statsFor(type, path, tier) {
    const def = TD[type];
    const st = Object.assign({}, def.base);
    if (path) for (let i = 0; i < tier; i++) Object.assign(st, def[path][i].set);
    return st;
  }
  function towerAt(S, x, y) { for (const tw of S.towers) if (tw.x === x && tw.y === y) return tw; return null; }
  function nextUpgrade(tw, want) {
    const def = TD[tw.type];
    if (tw.tier >= 2) return null;
    const path = tw.path || (want === 'B' ? 'B' : 'A');
    const node = def[path][tw.tier];
    return { path, tier: tw.tier + 1, node, cost: node.cost };
  }
  function parsePath(o) {
    const s = String(o.path || o.branch || o.tower || '');
    const m = /(?:^|[.:\-_ ])([AB])[12]?$/i.exec(s);
    return m ? m[1].toUpperCase() : 'A';
  }
  function recalc(S) {
    for (const tw of S.towers) { tw.rateMul = 1; tw.rangeMul = 1; tw.ward = false; }
    for (const l of S.towers) {
      const st = l.st;
      if (!st.buffR) continue;
      for (const tw of S.towers) {
        if (tw === l) continue;
        const dx = tw.x - l.x, dy = tw.y - l.y;
        if (dx * dx + dy * dy > st.buffR * st.buffR) continue;
        if (st.buffRate > tw.rateMul) tw.rateMul = st.buffRate;
        if (st.buffRange && st.buffRange > tw.rangeMul) tw.rangeMul = st.buffRange;
        if (st.ward) tw.ward = true;
      }
    }
  }
  // Returns true if the order was carried out. Orders that cannot be afforded or make no sense are skipped.
  function order(S, o) {
    if (!o || S.phase === 'won' || S.phase === 'lost') return false;
    const x = Math.floor(Number(o.x)), y = Math.floor(Number(o.y));
    if (o.action === 'build') {
      const def = Object.prototype.hasOwnProperty.call(TD, o.tower) ? TD[o.tower] : null;
      if (!def || SPOT[x + ',' + y] === undefined || towerAt(S, x, y) || S.coins < def.cost) return false;
      S.coins -= def.cost;
      const tw = {
        id: S.nextId++, type: o.tower, x, y, cx: x + 0.5, cy: y + 0.5, path: null, tier: 0, st: statsFor(o.tower, null, 0),
        cd: 0.2, cd2: 3, doused: 0, rateMul: 1, rangeMul: 1, ward: false, aim: 0, firing: 0, shotN: 0,
        dealt: 0, dealtWave: 0, kills: 0, spent: def.cost, mode: o.mode || 'first', builtAt: S.wave, earned: 0,
      };
      S.towers.push(tw); recalc(S);
      if (S.fx) S.ev.push({ k: 'build', x: tw.cx, y: tw.cy, type: tw.type });
      return true;
    }
    const tw = towerAt(S, x, y);
    if (!tw) return false;
    if (o.action === 'upgrade') {
      const up = nextUpgrade(tw, parsePath(o));
      if (!up || S.coins < up.cost) return false;
      S.coins -= up.cost; tw.spent += up.cost;
      tw.path = up.path; tw.tier = up.tier; tw.st = statsFor(tw.type, tw.path, tw.tier);
      recalc(S);
      if (S.fx) S.ev.push({ k: 'upgrade', x: tw.cx, y: tw.cy, type: tw.type });
      return true;
    }
    if (o.action === 'sell') {
      S.coins += Math.floor(tw.spent * D.SELL);
      S.towers.splice(S.towers.indexOf(tw), 1); recalc(S);
      if (S.fx) S.ev.push({ k: 'sell', x: tw.cx, y: tw.cy, type: tw.type });
      return true;
    }
    if (o.action === 'mode') { tw.mode = o.mode || 'first'; return true; }
    return false;
  }

  // ---------------------------------------------------------------- waves
  function startWave(S) {
    if (S.phase !== 'build' || S.wave >= D.WAVES.length) return false;
    S.wave++;
    const q = [];
    for (const g of D.WAVES[S.wave - 1]) {
      const [type, n, gap, start, m] = g;
      for (let i = 0; i < n; i++) q.push({ t: start + i * gap * (0.85 + 0.3 * rnd(S)), type, m: m || 1 });
    }
    q.sort((a, b) => a.t - b.t);
    S.spawnQ = q; S.spawnI = 0; S.waveT = 0; S.leaks = []; S.phase = 'wave';
    for (const tw of S.towers) tw.dealtWave = 0;
    if (S.fx) S.ev.push({ k: 'wave', n: S.wave });
    return true;
  }
  function spawn(S, type, dist, born, m) {
    const def = ED[type];
    const hp = def.hp * D.HP_BASE * D.hpMul(S.wave) * (m || 1);
    const e = {
      id: S.nextId++, type, route: def.fly ? 1 : 0, dist: dist || 0, off: (rnd(S) - 0.5) * 0.5, x: 0, y: 0,
      hp, maxHp: hp, speed: def.speed * (0.97 + 0.06 * rnd(S)), armor: def.armor ? def.armor + def.armorW * S.wave : 0,
      shy: !!def.shy, hidden: !!def.shy, revealT: 0, lit: false,
      aSlow: 0, strip: 0, mark: 0, moon: 0, moonTw: null,
      slowF: 0, slowT: 0, stunT: 0, stunImm: 0, vulnT: 0, noHealT: 0,
      burnT: 0, burnDps: 0, burnTw: null,
      sticky: 0, stickyT: 0, stackDps: 0, stackSlow: 0, stickyTw: null, pop: 0, popR: 0,
      abT: def.wail ? 2.5 : 0, court: def.court ? 3 : 0,
      dead: false, leaked: false, born: !!born, age: 0, taken: 0, blocked: 0, healed: 0, hiddenT: 0, lastHit: -9,
    };
    posAt(e.route, e.dist, e.off, e);
    S.enemies.push(e);
    return e;
  }

  // ---------------------------------------------------------------- damage
  // flags: 1 = ignores pickiness (damage over time, lucky coin)
  function hurt(S, e, amt, tw, flags) {
    if (e.dead) return;
    let a = amt;
    if (!(flags & 1) && e.armor > 0) {
      const arm = e.armor * (1 - e.strip);
      if (arm > 0) { const red = Math.min(arm, a * 0.85); e.blocked += red; a -= red; }
    }
    a *= 1 + e.mark;
    if (e.vulnT > 0) a *= 1.2;
    if (e.shy && e.revealT < 0.6) { e.revealT = 0.6; e.hidden = false; }
    e.hp -= a; e.taken += a;
    if (!(flags & 1)) e.lastHit = S.t;
    if (tw) { tw.dealt += a; tw.dealtWave += a; }
    if (e.hp <= 0) kill(S, e, tw);
  }
  function kill(S, e, tw) {
    const def = ED[e.type];
    e.dead = true; e.hp = 0;
    let coins = e.born ? 1 : def.bounty;
    let inc = 0, shr = null;
    for (const s of S.towers) {
      const st = s.st;
      if (!st.incense || st.incense <= inc || s.doused > 0) continue;
      const dx = s.cx - e.x, dy = s.cy - e.y;
      if (dx * dx + dy * dy <= st.range * st.range) { inc = st.incense; shr = s; }
    }
    if (shr) { shr.earned += inc; coins += inc; }
    S.coins += coins; S.earned += coins; S.fed++;
    if (tw) tw.kills++;
    if (S.fx) S.ev.push({ k: 'fed', x: e.x, y: e.y, type: e.type, coins, r: def.r, bonus: inc });
    if (e.pop > 0 && e.sticky > 0) S.pops.push({ x: e.x, y: e.y, dmg: e.pop * e.sticky, r: e.popR, t: 0.09, tw: e.stickyTw });
    if (def.brood) for (let i = 0; i < def.brood; i++) spawn(S, 'sprite', Math.max(0, e.dist - 0.15 - i * 0.28), true);
  }
  function stun(e, dur) {
    const res = ED[e.type].stunRes || 0;
    if (e.stunImm > 0 || e.dead) return;
    dur *= 1 - res;
    if (dur > e.stunT) e.stunT = dur;
  }
  function slow(e, f, dur) {
    if (e.slowT <= 0 || f > e.slowF) e.slowF = f;
    if (dur > e.slowT) e.slowT = dur;
  }
  function addSticky(e, st, tw, n) {
    e.sticky = Math.min(Math.max(st.maxStacks, e.sticky), e.sticky + n);
    e.stickyT = Math.max(e.stickyT, st.stackDur);
    if (st.stackDps > e.stackDps) e.stackDps = st.stackDps;
    if ((st.stackSlow || 0) > e.stackSlow) e.stackSlow = st.stackSlow;
    e.stickyTw = tw;
    if (st.pop && st.pop > e.pop) { e.pop = st.pop; e.popR = st.popR; }
  }

  // ---------------------------------------------------------------- targeting
  function acquire(S, tw, range, mode, skip) {
    const E = S.enemies, r2 = range * range;
    let best = null, bv = -1e18;
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (e.dead || e.hidden || e === skip) continue;
      const dx = e.x - tw.cx, dy = e.y - tw.cy;
      if (dx * dx + dy * dy > r2) continue;
      let v;
      if (mode === 'strong') v = e.hp;
      else if (mode === 'weak') v = -e.hp;
      else if (mode === 'last') v = ROUTES[e.route].len - e.dist;
      else v = e.dist - ROUTES[e.route].len;
      if (v > bv) { bv = v; best = e; }
    }
    return best;
  }
  function inRange(tw, e, r) { const dx = e.x - tw.cx, dy = e.y - tw.cy; return dx * dx + dy * dy <= r * r; }

  // A bolt lands on e: damage plus whatever the recipe adds.
  function boltHit(S, tw, st, e, crit) {
    const E = S.enemies;
    const dmg = st.dmg * (crit ? st.critX : 1);
    const ex = e.x, ey = e.y;
    if (st.sticky && !e.dead) addSticky(e, st, tw, st.sticky);
    hurt(S, e, dmg, tw, crit ? 1 : 0);
    if (st.stun) stun(e, st.stun);
    if (st.splash) {
      const r2 = st.splash * st.splash;
      for (let i = 0; i < E.length; i++) {
        const o = E[i];
        if (o.dead) continue;
        const dx = o.x - ex, dy = o.y - ey;
        if (dx * dx + dy * dy > r2) continue;
        if (o !== e) hurt(S, o, dmg * st.splashF, tw, 0);
        if (st.scald) slow(o, st.scald, 1.5);
      }
      if (S.fx) S.ev.push({ k: 'burst', x: ex, y: ey, r: st.splash, type: tw.type });
    }
    if (st.chain) {
      let cx = ex, cy = ey, d = dmg;
      const hit = [e], pts = [ex, ey];
      for (let j = 0; j < st.chain; j++) {
        let best = null, bd = st.chainR * st.chainR;
        for (let i = 0; i < E.length; i++) {
          const o = E[i];
          if (o.dead || o.hidden || hit.indexOf(o) >= 0) continue; // crackers only leap to ghosts someone can see
          const dx = o.x - cx, dy = o.y - cy, dd = dx * dx + dy * dy;
          if (dd < bd) { bd = dd; best = o; }
        }
        if (!best) break;
        d *= st.chainF; cx = best.x; cy = best.y; hit.push(best); pts.push(cx, cy);
        if (best.shy && best.revealT < 1.5) { best.revealT = 1.5; best.hidden = false; }
        hurt(S, best, d, tw, 0);
      }
      if (S.fx) S.ev.push({ k: 'chain', pts });
    }
  }
  function fireBolts(S, tw, st, range, n, kind) {
    // pick up to n distinct targets
    const E = S.enemies, r2 = range * range;
    let fired = 0;
    if (st.spread) {
      // floss: the ghost with the fewest stacks, front-most first
      const picked = [];
      for (let k = 0; k < n; k++) {
        let best = null, bv = 1e18;
        for (let i = 0; i < E.length; i++) {
          const e = E[i];
          if (e.dead || e.hidden || picked.indexOf(e) >= 0) continue;
          const dx = e.x - tw.cx, dy = e.y - tw.cy;
          if (dx * dx + dy * dy > r2) continue;
          const v = e.sticky * 1000 + (ROUTES[e.route].len - e.dist);
          if (v < bv) { bv = v; best = e; }
        }
        if (!best) break;
        picked.push(best);
      }
      for (const e of picked) { launch(S, tw, st, e, kind, false); fired++; }
      return fired;
    }
    let skipList = null;
    for (let k = 0; k < n; k++) {
      let best = null, bv = -1e18;
      for (let i = 0; i < E.length; i++) {
        const e = E[i];
        if (e.dead || e.hidden || (skipList && skipList.indexOf(e) >= 0)) continue;
        if (st.stun && e.stunT > 0) continue;
        const dx = e.x - tw.cx, dy = e.y - tw.cy;
        if (dx * dx + dy * dy > r2) continue;
        let v;
        if (tw.mode === 'strong') v = e.hp; else if (tw.mode === 'weak') v = -e.hp;
        else if (tw.mode === 'last') v = ROUTES[e.route].len - e.dist; else v = e.dist - ROUTES[e.route].len;
        if (v > bv) { bv = v; best = e; }
      }
      if (!best) break;
      (skipList || (skipList = [])).push(best);
      let crit = false;
      if (st.critN) { tw.shotN++; if (tw.shotN % st.critN === 0) crit = true; }
      launch(S, tw, st, best, kind, crit);
      fired++;
    }
    return fired;
  }
  function launch(S, tw, st, e, kind, crit) {
    const dx = e.x - tw.cx, dy = e.y - tw.cy;
    const T = Math.max(0.05, Math.sqrt(dx * dx + dy * dy) / st.speed);
    tw.aim = Math.atan2(dy, dx); tw.firing = 0.15;
    S.shots.push({ k: kind, tw, st, e, t: T, T, x0: tw.cx, y0: tw.cy, x: e.x, y: e.y, crit });
    if (S.fx) S.ev.push({ k: 'shoot', type: tw.type, x: tw.cx, y: tw.cy, crit });
  }

  // ---------------------------------------------------------------- per-stall update
  function stepTower(S, tw) {
    const st = tw.st, E = S.enemies;
    if (tw.firing > 0) tw.firing -= DT;
    if (tw.doused > 0) { tw.doused -= DT; return; }
    const range = st.range * tw.rangeMul;
    switch (st.kind) {
      case 'bolt': {
        if (st.clapCd) {
          tw.cd2 -= DT;
          if (tw.cd2 <= 0) {
            let any = false;
            for (let i = 0; i < E.length; i++) {
              const e = E[i];
              if (e.dead || !inRange(tw, e, range)) continue;
              any = true; stun(e, st.clapStun);
              if (e.shy && e.revealT < 3) { e.revealT = 3; e.hidden = false; }
              if (st.clapVuln) e.vulnT = Math.max(e.vulnT, st.clapVuln);
            }
            if (any) { tw.cd2 = st.clapCd; if (S.fx) S.ev.push({ k: 'clap', x: tw.cx, y: tw.cy, r: range }); }
          }
        }
        tw.cd -= DT * tw.rateMul;
        if (tw.cd <= 0) {
          if (fireBolts(S, tw, st, range, st.multi || 1, tw.type)) tw.cd = st.cd; else tw.cd = 0;
        }
        break;
      }
      case 'lob': {
        tw.cd -= DT * tw.rateMul;
        if (tw.cd <= 0) {
          const e = acquire(S, tw, range, tw.mode);
          if (!e) { tw.cd = 0; break; }
          tw.cd = st.cd;
          let sl = Math.max(e.aSlow, e.slowT > 0 ? e.slowF : 0);
          sl *= 1 - (ED[e.type].slowRes || 0);
          const lead = e.stunT > st.air ? 0 : e.speed * (1 - sl) * st.air;
          const p = posAt(e.route, e.dist + lead, e.off);
          tw.aim = Math.atan2(p.y - tw.cy, p.x - tw.cx); tw.firing = 0.2;
          S.shots.push({ k: 'lob', tw, st, e: null, t: st.air, T: st.air, x0: tw.cx, y0: tw.cy, x: p.x, y: p.y, crit: false });
          if (S.fx) S.ev.push({ k: 'shoot', type: 'wok', x: tw.cx, y: tw.cy });
        }
        break;
      }
      case 'cone': {
        tw.cd -= DT * tw.rateMul;
        const e = acquire(S, tw, range, tw.mode);
        if (!e) { if (tw.cd < 0) tw.cd = 0; break; }
        const want = Math.atan2(e.y - tw.cy, e.x - tw.cx);
        let da = want - tw.aim; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        const turn = 6 * DT; tw.aim += Math.max(-turn, Math.min(turn, da));
        tw.firing = 0.12;
        if (tw.cd <= 0) {
          tw.cd = st.cd;
          for (let i = 0; i < E.length; i++) {
            const o = E[i];
            if (o.dead || !inRange(tw, o, range)) continue;
            let a = Math.atan2(o.y - tw.cy, o.x - tw.cx) - tw.aim; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
            if (Math.abs(a) > st.cone) continue;
            hurt(S, o, st.dmg, tw, 0);
            if (st.singe) slow(o, st.singe, 0.7);
          }
          if (S.fx) S.ev.push({ k: 'flame', x: tw.cx, y: tw.cy, a: tw.aim, r: range, cone: st.cone });
        }
        break;
      }
      case 'aura': {
        const r2 = range * range;
        let any = false;
        for (let i = 0; i < E.length; i++) {
          const e = E[i];
          const dx = e.x - tw.cx, dy = e.y - tw.cy;
          if (e.dead || dx * dx + dy * dy > r2) continue;
          any = true;
          if (st.slow > e.aSlow) e.aSlow = st.slow;
          if (st.strip && st.strip > e.strip) e.strip = st.strip;
          if (st.calm) e.noHealT = 0.15;
        }
        if (any) tw.firing = 0.12;
        if (st.pearl) {
          tw.cd -= DT * tw.rateMul;
          if (tw.cd <= 0) { if (fireBolts(S, tw, st.pearl, range, st.pearl.n, 'pearl')) tw.cd = st.pearl.cd; else tw.cd = 0; }
        }
        break;
      }
      case 'light': {
        const r2 = range * range;
        let any = false;
        for (let i = 0; i < E.length; i++) {
          const e = E[i];
          const dx = e.x - tw.cx, dy = e.y - tw.cy;
          if (e.dead || dx * dx + dy * dy > r2) continue;
          any = true;
          e.lit = true;
          if (st.mark > e.mark) e.mark = st.mark;
          if (st.moon && st.moon > e.moon) { e.moon = st.moon; e.moonTw = tw; }
        }
        if (any) tw.firing = 0.12;
        break;
      }
      case 'line': {
        tw.cd -= DT * tw.rateMul;
        if (tw.cd <= 0) {
          const e = acquire(S, tw, range, tw.mode);
          if (!e) { tw.cd = 0; break; }
          tw.cd = st.cd;
          const dx = e.x - tw.cx, dy = e.y - tw.cy, dl = Math.sqrt(dx * dx + dy * dy) || 1;
          const ux = dx / dl, uy = dy / dl, len = st.pierce > 1 ? st.len * tw.rangeMul : dl;
          tw.aim = Math.atan2(dy, dx); tw.firing = 0.25;
          const hits = [];
          if (st.pierce > 1) {
            for (let i = 0; i < E.length; i++) {
              const o = E[i];
              if (o.dead || o.hidden) continue; // skewers pass straight through a ghost nobody can see
              const px = o.x - tw.cx, py = o.y - tw.cy, along = px * ux + py * uy;
              if (along < 0 || along > len) continue;
              const perp = Math.abs(px * uy - py * ux);
              if (perp > 0.3 + ED[o.type].r * 0.5) continue;
              hits.push([along, o]);
            }
            hits.sort((a, b) => a[0] - b[0]);
          } else hits.push([dl, e]);
          const n = Math.min(hits.length, st.pierce);
          for (let i = 0; i < n; i++) {
            const o = hits[i][1];
            let d = st.dmg * (1 + (st.ramp || 0) * i);
            if (st.pct) d += o.maxHp * st.pct * (ED[o.type].boss ? 0.3 : 1);
            if (st.glaze) slow(o, st.glaze, 2);
            hurt(S, o, d, tw, 0);
            if (st.pin) stun(o, st.pin);
          }
          const end = st.pierce > 1 ? (n < st.pierce || st.pierce > 50 ? len : hits[n - 1][0]) : dl;
          if (S.fx) S.ev.push({ k: 'skewer', x: tw.cx, y: tw.cy, x1: tw.cx + ux * end, y1: tw.cy + uy * end, n });
        }
        break;
      }
    }
  }

  // ---------------------------------------------------------------- per-ghost update
  function stepEnemy(S, e) {
    const def = ED[e.type], E = S.enemies;
    e.age += DT;
    if (e.shy) {
      if (e.lit || e.sticky > 0 || e.burnT > 0) e.revealT = 0.35;
      else if (e.revealT > 0) e.revealT -= DT;
      e.hidden = e.revealT <= 0;
      if (e.hidden) e.hiddenT += DT;
    }
    if (e.vulnT > 0) e.vulnT -= DT;
    if (e.noHealT > 0) e.noHealT -= DT;
    if (e.burnT > 0) { e.burnT -= DT; hurt(S, e, e.burnDps * DT, e.burnTw, 1); if (e.burnT <= 0) e.burnDps = 0; }
    if (e.sticky > 0) {
      e.stickyT -= DT;
      if (e.stickyT <= 0) { e.sticky = 0; e.stackDps = 0; e.stackSlow = 0; e.pop = 0; }
      else hurt(S, e, e.sticky * e.stackDps * DT * (e.burnT > 0 ? 1.5 : 1), e.stickyTw, 1);
    }
    if (e.moon > 0) hurt(S, e, e.moon * DT, e.moonTw, 1);
    if (e.dead) return;

    if (def.heal) {
      const r2 = def.healR * def.healR;
      for (let i = 0; i < E.length; i++) {
        const o = E[i];
        if (o === e || o.dead || o.hp >= o.maxHp || o.noHealT > 0 || ED[o.type].heal) continue;
        const dx = o.x - e.x, dy = o.y - e.y;
        if (dx * dx + dy * dy > r2) continue;
        const h = Math.min(o.maxHp - o.hp, o.maxHp * def.heal * (ED[o.type].boss ? 0.2 : 1) * DT);
        o.hp += h; o.healed += h;
      }
    }
    if (def.wail) {
      e.abT -= DT;
      if (e.abT <= 0 && e.stunT <= 0) {
        e.abT = def.wail;
        let n = 0;
        for (const tw of S.towers) {
          const dx = tw.cx - e.x, dy = tw.cy - e.y;
          if (dx * dx + dy * dy > def.wailR * def.wailR) continue;
          if (tw.ward) { if (S.fx) S.ev.push({ k: 'warded', x: tw.cx, y: tw.cy }); continue; }
          tw.doused = def.wailDur; n++;
        }
        if (S.fx) S.ev.push({ k: 'wail', x: e.x, y: e.y, r: def.wailR, n });
      }
    }
    if (def.court && e.court > 0 && e.hp <= e.maxHp * e.court * 0.25) {
      e.court--;
      for (let i = 0; i < def.court; i++) spawn(S, 'sprite', Math.max(0, e.dist - 0.4 - i * 0.3), true);
      if (S.fx) S.ev.push({ k: 'court', x: e.x, y: e.y });
    }

    if (e.stunT > 0) { e.stunT -= DT; e.stunImm = 1.3; }
    else {
      if (e.stunImm > 0) e.stunImm -= DT;
      let sl = e.aSlow;
      if (e.slowT > 0) { e.slowT -= DT; if (e.slowF > sl) sl = e.slowF; }
      const ss = e.sticky * e.stackSlow; if (ss > sl) sl = ss;
      if (sl > 0.7) sl = 0.7;
      if (def.slowRes) sl *= 1 - def.slowRes;
      e.dist += e.speed * (1 - sl) * DT;
    }
    const r = ROUTES[e.route];
    if (e.dist >= r.len) { leak(S, e); return; }
    posAt(e.route, e.dist, e.off, e);
  }

  function leakWhy(S, e) {
    const def = ED[e.type];
    const fed = Math.round(100 * (1 - e.hp / e.maxHp));
    const raw = e.taken + e.blocked;
    if (e.shy && e.hiddenT > e.age * 0.6) return { code: 'unseen', text: 'Never lit: no stall could see it. Put a Lantern on its route.' };
    if (def.fly) return { code: 'roofs', text: e.taken < e.maxHp * 0.5 ? 'Rode the rooftop draft past almost nothing. Guard the top row or right edge.' : 'Rode the rooftop draft: only ' + fed + '% fed. More stalls along the top row or right edge.' };
    if (e.armor > 0 && e.blocked > raw * 0.45) return { code: 'picky', text: 'Waved away ' + Math.round(100 * e.blocked / raw) + '% of every bite. Use big bites, burning, sticky, or Jasmine tea.' };
    if (e.healed > e.maxHp * 0.35) return { code: 'healed', text: 'A Mourner kept re-hungering it (' + Math.round(100 * e.healed / e.maxHp) + '% restored). Feed the Mourner first.' };
    if (e.born) return { code: 'brood', text: 'Spilled out of a Nesting Ghost too close to the gate.' };
    if (def.slowRes >= 1 && fed < 80) return { code: 'fast', text: 'Too fast to slow: only ' + fed + '% fed. Needs damage along more of the street.' };
    if (def.boss) return { code: 'boss', text: 'Only ' + fed + '% fed. Needs percent damage, sticky stacks and marks.' };
    if (e.hp > def.hp * D.HP_BASE * D.hpMul(S.wave) * 0.5 && def.hp >= 2) return { code: 'tank', text: 'Only ' + fed + '% fed. Too much appetite for area damage: focus it.' };
    if (fed >= 75) return { code: 'close', text: 'So close: ' + fed + '% fed. A little more near the gate.' };
    return { code: 'dps', text: 'Only ' + fed + '% fed. Not enough food on its route.' };
  }
  function leak(S, e) {
    const def = ED[e.type];
    e.dead = true; e.leaked = true;
    const why = leakWhy(S, e);
    S.lives -= def.lives; S.leakedTotal++;
    S.leaks.push({ type: e.type, frac: e.hp / e.maxHp, code: why.code, text: why.text, lives: def.lives });
    if (S.fx) S.ev.push({ k: 'leak', type: e.type, x: e.x, y: e.y, lives: def.lives, code: why.code, text: why.text });
    if (S.lives <= 0) { S.lives = 0; S.phase = 'lost'; if (S.fx) S.ev.push({ k: 'lost' }); }
  }

  // ---------------------------------------------------------------- tick
  function tick(S) {
    if (S.phase !== 'wave') return;
    S.t++; S.waveT += DT;
    const E = S.enemies, T = S.towers;
    while (S.spawnI < S.spawnQ.length && S.spawnQ[S.spawnI].t <= S.waveT) { const q = S.spawnQ[S.spawnI++]; spawn(S, q.type, 0, false, q.m); }

    for (let i = 0; i < E.length; i++) { const e = E[i]; e.aSlow = 0; e.strip = 0; e.mark = 0; e.moon = 0; e.lit = false; }
    // auras first so ghosts see this tick's light and steam
    for (let i = 0; i < T.length; i++) { const k = T[i].st.kind; if (k === 'aura' || k === 'light') stepTower(S, T[i]); }
    for (let i = 0, n = E.length; i < n; i++) if (!E[i].dead) stepEnemy(S, E[i]);
    if (S.phase !== 'wave') return;
    for (let i = 0; i < T.length; i++) { const k = T[i].st.kind; if (k !== 'aura' && k !== 'light' && k !== 'eco') stepTower(S, T[i]); else if (k === 'eco' && T[i].doused > 0) T[i].doused -= DT; }

    // shots in flight
    const SH = S.shots;
    for (let i = 0; i < SH.length; i++) {
      const sh = SH[i];
      sh.t -= DT;
      if (sh.e && !sh.e.dead) { sh.x = sh.e.x; sh.y = sh.e.y; }
      if (sh.t > 0) continue;
      if (sh.k === 'lob') {
        const st = sh.st, r2 = st.splash * st.splash;
        for (let j = 0; j < E.length; j++) {
          const o = E[j];
          if (o.dead) continue;
          const dx = o.x - sh.x, dy = o.y - sh.y;
          if (dx * dx + dy * dy <= r2) hurt(S, o, st.dmg, sh.tw, 0);
        }
        if (st.patchDps) S.patches.push({ x: sh.x, y: sh.y, r: st.patchR, t: st.patchDur, T: st.patchDur, dps: st.patchDps, tw: sh.tw, noHeal: !!st.noHeal });
        if (S.fx) S.ev.push({ k: 'burst', x: sh.x, y: sh.y, r: st.splash, type: 'wok' });
      } else if (!sh.e.dead) {
        boltHit(S, sh.tw, sh.st, sh.e, sh.crit);
        if (S.fx) S.ev.push({ k: 'hit', type: sh.k, x: sh.x, y: sh.y, crit: sh.crit });
      } else if (sh.st.splash) {
        // the ghost was fed mid-flight: a soup dumpling still bursts where it was
        const st = sh.st, r2 = st.splash * st.splash;
        for (let j = 0; j < E.length; j++) {
          const o = E[j];
          if (o.dead) continue;
          const dx = o.x - sh.x, dy = o.y - sh.y;
          if (dx * dx + dy * dy <= r2) { hurt(S, o, st.dmg * st.splashF, sh.tw, 0); if (st.scald) slow(o, st.scald, 1.5); }
        }
        if (S.fx) S.ev.push({ k: 'burst', x: sh.x, y: sh.y, r: st.splash, type: sh.tw.type });
      }
      SH[i] = SH[SH.length - 1]; SH.pop(); i--;
    }
    // burning oil
    const P = S.patches;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      p.t -= DT;
      const r2 = p.r * p.r;
      for (let j = 0; j < E.length; j++) {
        const o = E[j];
        if (o.dead) continue;
        const dx = o.x - p.x, dy = o.y - p.y;
        if (dx * dx + dy * dy > r2) continue;
        o.burnT = 0.6; if (p.dps > o.burnDps) { o.burnDps = p.dps; o.burnTw = p.tw; }
        if (p.noHeal) o.noHealT = 0.6;
      }
      if (p.t <= 0) { P[i] = P[P.length - 1]; P.pop(); i--; }
    }
    // pop candy
    const Q = S.pops;
    for (let i = 0; i < Q.length; i++) {
      const p = Q[i];
      p.t -= DT;
      if (p.t > 0) continue;
      const r2 = p.r * p.r, st = p.tw ? p.tw.st : null;
      for (let j = 0, n = E.length; j < n; j++) {
        const o = E[j];
        if (o.dead) continue;
        const dx = o.x - p.x, dy = o.y - p.y;
        if (dx * dx + dy * dy > r2) continue;
        if (st && st.sticky) addSticky(o, st, p.tw, 1);
        hurt(S, o, p.dmg, p.tw, 0);
      }
      if (S.fx) S.ev.push({ k: 'pop', x: p.x, y: p.y, r: p.r });
      Q[i] = Q[Q.length - 1]; Q.pop(); i--;
    }
    // sweep
    let w = 0;
    for (let i = 0; i < E.length; i++) if (!E[i].dead) E[w++] = E[i];
    E.length = w;

    if (S.phase === 'wave' && w === 0 && S.spawnI >= S.spawnQ.length && Q.length === 0) endWave(S);
  }
  function endWave(S) {
    let pay = D.waveBonus(S.wave), interest = 0, best = null;
    const bank = S.coins;
    for (const tw of S.towers) {
      const st = tw.st;
      if (st.kind !== 'eco') continue;
      tw.earned += st.pay; pay += st.pay;
      if (st.interest) { const it = Math.min(st.interestCap, Math.floor(bank * st.interest)); if (it > interest) { interest = it; best = tw; } }
    }
    if (best) { best.earned += interest; pay += interest; } // interest does not stack between shrines
    S.coins += pay; S.earned += pay;
    S.shots.length = 0; S.patches.length = 0;
    for (const tw of S.towers) { tw.doused = 0; tw.firing = 0; }
    if (S.fx) S.ev.push({ k: 'waveEnd', n: S.wave, pay, interest, leaks: S.leaks.length });
    if (S.wave >= D.WAVES.length) { S.phase = 'won'; if (S.fx) S.ev.push({ k: 'won' }); }
    else S.phase = 'build';
  }

  // ---------------------------------------------------------------- scripted play
  function bucket(orders) {
    const N = D.WAVES.length, by = [];
    for (let i = 0; i <= N; i++) by.push([]);
    if (typeof orders === 'string') { try { orders = JSON.parse(orders); } catch (e) { orders = null; } }
    if (Array.isArray(orders)) for (const o of orders) {
      if (!o) continue;
      let w = Math.floor(Number(o.wave)); if (!(w >= 1)) w = 1; if (w > N) continue;
      by[w].push(o);
    }
    return by;
  }
  // Orders for wave N are carried out, in the order listed, just before wave N is sent.
  function play(seed, orders, opts) {
    const S = create(seed), by = bucket(orders), N = D.WAVES.length;
    const log = opts && opts.log;
    for (let w = 1; w <= N; w++) {
      for (const o of by[w]) { const ok = order(S, o); if (log) log(w, o, ok, S); }
      startWave(S);
      let guard = 0;
      while (S.phase === 'wave' && guard++ < 60 * 900) tick(S);
      if (opts && opts.onWave) opts.onWave(w, S);
      if (S.phase === 'wave') { S.phase = 'lost'; S.lives = 0; }
      if (S.phase === 'lost') return { wave: w, lives: 0, won: false, coins: S.coins, fed: S.fed };
    }
    return { wave: N, lives: S.lives, won: true, coins: S.coins, fed: S.fed };
  }
  function runWave(S) { // finish the current/next wave headlessly
    if (S.phase === 'build') startWave(S);
    let guard = 0;
    while (S.phase === 'wave' && guard++ < 60 * 900) tick(S);
    return S;
  }

  const towerList = D.TOWER_ORDER.map(id => {
    const d = TD[id];
    const ups = [];
    for (const p of ['A', 'B']) d[p].forEach((n, i) => ups.push({ id: id + '.' + p + (i + 1), path: p, tier: i + 1, name: n.name, cost: n.cost }));
    return { id, name: d.name, cost: d.cost, role: d.role, upgrades: ups };
  });

  return { DT, D, ROUTES, posAt, create, clone, order, startWave, tick, play, runWave, bucket, towerAt, nextUpgrade, statsFor, recalc, towerList, spots: D.SPOTS.map(s => ({ x: s.x, y: s.y })) };
});
