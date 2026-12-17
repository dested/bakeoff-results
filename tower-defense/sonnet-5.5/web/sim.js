// LAST REEF — deterministic simulation core. Pure JS, no DOM. Runs in Node and in the browser.
import { CFG, MAP, TOWERS, ENEMIES, WAVES, hpScale, bountyScale } from './data.js';

export const MODES = ['first', 'last', 'strong', 'weak', 'close'];

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRoute(pts) {
  const n = pts.length, xs = [], ys = [], cum = [0], ang = [];
  for (let i = 0; i < n; i++) {
    xs.push(pts[i][0]); ys.push(pts[i][1]);
    if (i > 0) cum.push(cum[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]));
  }
  for (let i = 0; i < n - 1; i++) ang.push(Math.atan2(ys[i + 1] - ys[i], xs[i + 1] - xs[i]));
  ang.push(ang[n - 2]);
  return { xs, ys, cum, ang, n, len: cum[n - 1] };
}
export const ROUTES = { ground: makeRoute(MAP.ground), air: makeRoute(MAP.air) };

export function routePoint(route, d, out) {
  if (d < 0) d = 0; if (d > route.len) d = route.len;
  let s = 0;
  while (s < route.n - 2 && d > route.cum[s + 1]) s++;
  const f = (d - route.cum[s]) / (route.cum[s + 1] - route.cum[s]);
  out.x = route.xs[s] + (route.xs[s + 1] - route.xs[s]) * f;
  out.y = route.ys[s] + (route.ys[s + 1] - route.ys[s]) * f;
  out.ang = route.ang[s];
  return out;
}

export function computeStats(type, ups) {
  const def = TOWERS[type];
  const s = Object.assign({}, def.base);
  for (const code of ups) def.upgrades[code].apply(s);
  return s;
}

// Which upgrades are available given the chosen ones.
export function upgradeChoices(type, ups) {
  const def = TOWERS[type];
  const out = [];
  if (ups.length === 0) out.push('1');
  else if (ups.length === 1) { out.push('2a'); out.push('2b'); }
  else if (ups.length === 2) out.push(ups[1] === '2a' ? '3a' : '3b');
  return out.map((code) => ({ code, ...def.upgrades[code] }));
}

export class Game {
  constructor(seed = 1, opts = {}) {
    this.seed = seed;
    this.rand = mulberry32((seed * 2654435761) >>> 0 || 1);
    this.t = 0; this.tick = 0;
    this.lives = CFG.lives; this.maxLives = CFG.lives;
    this.gold = CFG.startGold;
    this.wave = 0; this.nextWaveT = CFG.firstWaveDelay; this.waveStartT = 0;
    this.phase = 'play';
    this.towers = []; this.enemies = []; this.zones = [];
    this.spawnQ = []; this.spawnHead = 0;
    this.spotTower = new Array(MAP.spots.length).fill(null);
    this.nextId = 1; this.nextUid = 1;
    this.ev = opts.events ? [] : null;
    this.leakLog = []; this.undoStack = [];
    this.waveLeaks = 0; this.waveIncome = 0; this.lastIncome = 0;
    this.stats = { kills: 0, leaks: 0, earned: 0, spent: 0, maxLeakWave: 0 };
    this.waveKills = 0;
    this._se = []; this._sk = []; this._tg = [];
    this._cand = {};
    this.over = false;
  }

  emit(e) { if (this.ev) this.ev.push(e); }
  drainEvents() { const e = this.ev; this.ev = []; return e; }

  // ------------------------------------------------------------ economy actions
  spotFree(i) { return i >= 0 && i < this.spotTower.length && !this.spotTower[i]; }
  canBuild(type, spot) {
    const d = TOWERS[type];
    return !!d && this.spotFree(spot) && this.gold + 1e-9 >= d.cost;
  }
  build(type, spot) {
    if (!this.canBuild(type, spot)) return null;
    const d = TOWERS[type], sp = MAP.spots[spot];
    this.gold -= d.cost; this.stats.spent += d.cost;
    const t = {
      uid: this.nextUid++, type, spot, x: sp.x, y: sp.y, ups: [], level: 0, branch: null, mode: d.mode,
      cd: 0.2, s: null, disabledT: 0, disabledBy: 0, bRate: 1, bDmg: 1, bRange: 1, range: 0,
      invested: d.cost, dmgTotal: 0, dmgAcc: 0, dps: 0, kills: 0, shots: 0, target: 0, angle: 0, lastShot: -9,
      pulseT: 0.3, mineT: 2, snapT: 2, flashT: 6, stunT: 6, zaps: 0, ramp: 0, rampE: 0, state: 'idle',
      sawHidden: false, sawUnreach: false, builtT: this.t, flash: 0,
    };
    t.s = computeStats(type, t.ups); t.range = t.s.range;
    this.towers.push(t); this.spotTower[spot] = t;
    this.undoStack.push({ k: 'build', uid: t.uid });
    this.emit({ k: 'build', x: t.x, y: t.y, type, uid: t.uid });
    return t;
  }
  upgradeInfo(t) { return upgradeChoices(t.type, t.ups); }
  canUpgrade(t, code) {
    const c = upgradeChoices(t.type, t.ups).find((u) => u.code === code);
    return c && this.gold + 1e-9 >= c.cost ? c : null;
  }
  upgrade(t, branch) {
    const ch = upgradeChoices(t.type, t.ups);
    if (!ch.length) return false;
    let c;
    if (ch.length === 1) c = ch[0];
    else { const br = String(branch == null ? 'a' : branch).toLowerCase(); c = ch.find((u) => u.code === '2' + (br === 'b' || br === '2b' || br === '1' ? 'b' : 'a')); }
    if (!c || this.gold + 1e-9 < c.cost) return false;
    this.undoStack.push({ k: 'upgrade', uid: t.uid, prev: t.ups.slice(), cost: c.cost, branch: t.branch });
    this.gold -= c.cost; this.stats.spent += c.cost;
    t.invested += c.cost; t.ups.push(c.code); t.level = t.ups.length;
    if (c.code.length === 2) t.branch = c.code[1];
    t.s = computeStats(t.type, t.ups);
    this.emit({ k: 'upgrade', x: t.x, y: t.y, type: t.type, code: c.code, uid: t.uid, level: t.level });
    return true;
  }
  sellValue(t) { return Math.floor(t.invested * CFG.sellRate); }
  sell(t) {
    if (!t || t.dead) return false;
    const v = this.sellValue(t);
    this.undoStack.push({ k: 'sell', t, v });
    this.gold += v; this.stats.spent -= v;
    this.removeTower(t);
    this.emit({ k: 'sell', x: t.x, y: t.y, type: t.type, v });
    return true;
  }
  removeTower(t) {
    t.dead = true;
    const i = this.towers.indexOf(t); if (i >= 0) this.towers.splice(i, 1);
    this.spotTower[t.spot] = null;
    for (const e of this.enemies) if (e.netTo === t) e.netTo = null;
    this.zones = this.zones.filter((z) => z.owner !== t);
  }
  canUndo() { return this.undoStack.length > 0; }
  undo() {
    const a = this.undoStack.pop();
    if (!a) return false;
    if (a.k === 'build') {
      const t = this.towers.find((x) => x.uid === a.uid);
      if (!t) return false;
      this.gold += t.invested; this.stats.spent -= t.invested;
      this.removeTower(t); this.emit({ k: 'undo', x: t.x, y: t.y });
    } else if (a.k === 'upgrade') {
      const t = this.towers.find((x) => x.uid === a.uid);
      if (!t) return false;
      t.ups = a.prev; t.level = t.ups.length; t.branch = a.branch; t.invested -= a.cost;
      t.s = computeStats(t.type, t.ups);
      this.gold += a.cost; this.stats.spent -= a.cost; this.emit({ k: 'undo', x: t.x, y: t.y });
    } else if (a.k === 'sell') {
      const t = a.t; t.dead = false; t.disabledT = 0;
      this.gold -= a.v; this.stats.spent += a.v;
      this.towers.push(t); this.spotTower[t.spot] = t; this.emit({ k: 'undo', x: t.x, y: t.y });
    }
    return true;
  }
  cycleMode(t, dir = 1) {
    const i = MODES.indexOf(t.mode);
    t.mode = MODES[(i + dir + MODES.length) % MODES.length];
  }

  nearestSpot(x, y, maxD = 45) {
    let best = -1, bd = maxD * maxD;
    for (const sp of MAP.spots) {
      const d = (sp.x - x) * (sp.x - x) + (sp.y - y) * (sp.y - y);
      if (d <= bd) { bd = d; best = sp.id; }
    }
    return best;
  }

  // Scripted order, used by __td.play
  applyOrder(o) {
    if (!o || typeof o !== 'object') return false;
    let spot = -1;
    if (typeof o.spot === 'number') spot = o.spot; else spot = this.nearestSpot(+o.x, +o.y);
    if (spot < 0) return false;
    const a = o.action;
    if (a === 'build') {
      if (!TOWERS[o.tower]) return false;
      return !!this.build(o.tower, spot);
    }
    const t = this.spotTower[spot];
    if (!t) return false;
    if (a === 'upgrade') return this.upgrade(t, o.path || o.branch || o.up || 'a');
    if (a === 'sell') return this.sell(t);
    return false;
  }

  // ------------------------------------------------------------ waves & spawns
  waveGap(n) { return n === 9 || n === 19 || n === 24 || n === 29 ? 31 : CFG.waveInterval; }

  startWave() {
    this.wave++;
    const n = this.wave;
    let income = CFG.waveBonus(n);
    for (const t of this.towers) {
      if (t.type === 'clam') {
        income += t.s.income;
        if (t.s.interest) income += Math.min(t.s.interestCap, this.gold * t.s.interest);
      }
    }
    if (n === 1) income = 0;
    this.gold += income; this.stats.earned += income; this.lastIncome = income;
    this.waveLeaks = 0; this.waveKills = 0;
    this.waveStartT = this.t;
    const groups = WAVES[n];
    const q = this.spawnQ;
    if (this.spawnHead > 0) { q.splice(0, this.spawnHead); this.spawnHead = 0; }
    for (const g of groups) {
      let at = this.t + g.delay;
      for (let i = 0; i < g.count; i++) {
        q.push({ at, type: g.type, hpMul: g.hpMul, wave: n, id: this.nextId++ });
        at += g.gap * (0.85 + 0.3 * this.rand());
      }
    }
    q.sort((a, b) => a.at - b.at || a.id - b.id);
    this.nextWaveT = n >= CFG.totalWaves ? Infinity : this.waveGap(n);
    this.emit({ k: 'wave', n, income });
  }

  callNextWave() {
    if (this.phase === 'play' && this.wave < CFG.totalWaves) this.nextWaveT = 0;
  }

  spawn(type, hpMul, wave, d0 = 0, noBounty = false, hpAbs = 0) {
    const def = ENEMIES[type], route = ROUTES[def.route];
    const hp = hpAbs || def.hp * hpScale(wave) * hpMul;
    const e = {
      id: this.nextId++, type, def, route, wave, x: 0, y: 0, px: 0, py: 0, ang: 0, d: d0, seg: 0,
      hp, maxHp: hp, bounty: noBounty ? 0 : Math.max(1, Math.round(def.bounty * bountyScale(wave))),
      spd: 0.96 + 0.08 * this.rand(), dead: false, leaked: false,
      stunT: 0, slowT: 0, slowAmt: 0, wetT: 0, markT: 0, markAmt: 0, markSlow: 0, markSpread: 0, markDur: 0,
      dazzleT: 0, dazzleAmt: 0, dazzleSlow: 0, revealT: 0, shredT: 0, shred: 0,
      venomT: 0, venomDps: 0, venomStacks: 0, venomSrc: null, conT: 0,
      abT: 2 + this.rand() * 2, lastHurt: -9, hits: 0, rawSum: 0, healed: 0, age: 0, cov: 0, samples: 0, revealedTicks: 0,
      netTo: null, air: def.route === 'air', flash: 0, r: def.r, knockSum: 0,
    };
    routePoint(route, d0, e); e.px = e.x; e.py = e.y; e.seg = 0;
    this.enemies.push(e);
    return e;
  }

  // ------------------------------------------------------------ damage
  hurt(e, raw, t, pierce = 0, trueDmg = false, quiet = false) {
    if (e.dead) return 0;
    let m = 1;
    if (e.markT > 0) m += e.markAmt;
    if (e.dazzleT > 0) m += e.dazzleAmt;
    let dmg = raw * m;
    if (!trueDmg) {
      const ar = Math.max(0, e.def.armor - (e.shredT > 0 ? e.shred : 0)) * (1 - pierce);
      if (ar > 0) dmg = Math.max(dmg - ar, dmg * 0.2);
    }
    const dealt = dmg > e.hp ? e.hp : dmg;
    e.hp -= dmg; e.lastHurt = this.t; e.hits++; e.rawSum += raw;
    if (t) { t.dmgAcc += dealt; t.dmgTotal += dealt; }
    if (!quiet && this.ev) this.ev.push({ k: 'hit', x: e.x, y: e.y, d: dmg, id: e.id, tt: t ? t.type : '' });
    if (e.hp <= 0) this.kill(e, t);
    return dmg;
  }
  heal(e, h) { if (!e.dead && e.hp < e.maxHp) { e.hp = Math.min(e.maxHp, e.hp + h); e.healed += h; } }
  slowE(e, amt, dur) {
    const a = amt * (1 - (e.def.slowResist || 0));
    if (e.slowT <= 0 || a > e.slowAmt) e.slowAmt = a;
    if (dur > e.slowT) e.slowT = dur;
  }
  stunE(e, dur) {
    const d = dur * (1 - (e.def.stunResist || 0));
    if (d > e.stunT) e.stunT = d;
  }
  venomE(e, dps, max, dur, t) {
    e.venomStacks = Math.min(max, e.venomStacks + 1);
    if (dps > e.venomDps) e.venomDps = dps;
    e.venomT = dur; e.venomSrc = t;
  }
  markE(e, amt, dur, slow, spread) {
    if (amt >= e.markAmt || e.markT <= 0) { e.markAmt = amt; e.markSlow = slow; e.markSpread = spread; }
    e.markT = Math.max(e.markT, dur); e.markDur = dur;
  }

  kill(e, t) {
    if (e.dead) return;
    e.dead = true; e.hp = 0;
    this.gold += e.bounty; this.stats.earned += e.bounty; this.stats.kills++; this.waveKills++;
    const src = t || e.venomSrc;
    if (src) src.kills++;
    if (e.def.splits) {
      const cnt = e.def.splits;
      for (let i = 0; i < cnt; i++) {
        const k = this.spawn('slick', 1, e.wave, Math.max(0, e.d - 14 * i + 14), true, ENEMIES.slick.hp * hpScale(e.wave) * 0.7);
        k.slowT = 0.5; k.slowAmt = 0.5; k.revealT = 0;
      }
    }
    if (e.markT > 0 && e.markSpread > 0) {
      let n = 0;
      for (const o of this.enemies) {
        if (o.dead || o === e) continue;
        if ((o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 160 * 160) { this.markE(o, e.markAmt, e.markDur || 5, e.markSlow, 0); if (++n >= e.markSpread) break; }
      }
    }
    if (e.netTo) e.netTo.disabledT = Math.min(e.netTo.disabledT, 0.1);
    this.emit({ k: 'kill', x: e.x, y: e.y, type: e.type, boss: !!e.def.boss, bounty: e.bounty, r: e.r, route: e.def.route, uid: src ? src.uid : 0 });
  }

  leak(e) {
    e.dead = true; e.leaked = true;
    const cost = e.def.leak;
    this.lives -= cost; this.stats.leaks++; this.waveLeaks += cost;
    const reasons = this.leakReasons(e);
    const rec = { wave: this.wave, enemyWave: e.wave, type: e.type, cost, reasons, hpFrac: e.hp / e.maxHp, t: this.t, x: e.x, y: e.y };
    this.leakLog.push(rec);
    if (this.leakLog.length > 200) this.leakLog.shift();
    this.emit({ k: 'leak', x: e.x, y: e.y, type: e.type, cost, reasons, hpFrac: rec.hpFrac });
    if (this.lives <= 0) { this.lives = 0; this.phase = 'lost'; this.emit({ k: 'lose' }); }
  }

  leakReasons(e) {
    const r = [], def = e.def;
    const hpFrac = e.hp / e.maxHp;
    const rev = e.age > 0 ? e.revealedTicks / Math.max(1, e.age * 60) : 1;
    const cov = e.samples ? e.cov / e.samples : 0;
    const avg = e.hits ? e.rawSum / e.hits : 0;
    if (def.camo && rev < 0.2) r.push('Invisible: no Lanternfish light (or shock/tag) ever revealed it');
    if (def.armor >= 3 && e.hits && avg < def.armor * 2.2) r.push(`Armor ${def.armor} shrugged off hits (avg ${avg.toFixed(0)} dmg each)`);
    else if (def.armor >= 3 && !e.hits) r.push(`Armor ${def.armor}: never even touched`);
    if (e.healed > e.maxHp * 0.25) r.push(`Healed ${Math.round(e.healed)} HP by a Red Tide`);
    if (def.route === 'air' && cov < 0.4) r.push('Surface drifter: nothing that hits the surface covered its path');
    else if (cov < 0.45) r.push(`Road uncovered: only ${Math.round(cov * 100)}% of its trip was inside a tower's reach`);
    if (def.speed >= 100 && r.length < 2) r.push('Too fast: slows are only 40% as strong on it');
    if (def.boss) r.push('Boss soaked ' + Math.round((1 - hpFrac) * 100) + '% of its health and kept going');
    if (!r.length) r.push(`Overwhelmed: only ${Math.round((1 - hpFrac) * 100)}% of its health was removed`);
    return r.slice(0, 3);
  }

  // ------------------------------------------------------------ targeting
  select(t, range, k, canG, canA, mode, minR2 = -1) {
    const E = this.enemies, tx = t.x, ty = t.y, r2 = range * range;
    const se = this._se, sk = this._sk;
    let n = 0;
    t.sawHidden = false; t.sawUnreach = false;
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (e.dead) continue;
      const dx = e.x - tx, dy = e.y - ty, d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      if (e.air ? !canA : !canG) { t.sawUnreach = true; continue; }
      if (e.def.camo && e.revealT <= 0) { t.sawHidden = true; continue; }
      if (d2 < minR2) continue;
      let key;
      switch (mode) {
        case 'first': key = e.d / e.route.len; break;
        case 'last': key = -e.d / e.route.len; break;
        case 'strong': key = e.hp; break;
        case 'weak': key = -e.hp; break;
        default: key = -d2;
      }
      if (n < k) {
        let j = n++;
        while (j > 0 && sk[j - 1] < key) { sk[j] = sk[j - 1]; se[j] = se[j - 1]; j--; }
        sk[j] = key; se[j] = e;
      } else if (key > sk[k - 1]) {
        let j = k - 1;
        while (j > 0 && sk[j - 1] < key) { sk[j] = sk[j - 1]; se[j] = se[j - 1]; j--; }
        sk[j] = key; se[j] = e;
      }
    }
    const tg = this._tg; tg.length = n;
    for (let i = 0; i < n; i++) tg[i] = se[i];
    return tg;
  }

  // ------------------------------------------------------------ main step
  step() {
    if (this.phase !== 'play') return;
    const dt = CFG.dt;
    if (this.undoStack.length) this.undoStack.length = 0;
    this.tick++; this.t += dt;
    this.nextWaveT -= dt;
    if (this.wave < CFG.totalWaves && this.nextWaveT <= 0) this.startWave();
    const q = this.spawnQ;
    while (this.spawnHead < q.length && q[this.spawnHead].at <= this.t) {
      const s = q[this.spawnHead++];
      this.spawn(s.type, s.hpMul, s.wave);
    }
    this.updateEnemies(dt);
    this.updateAuras(dt);
    this.updateTowers(dt);
    this.updateZones(dt);
    // cleanup
    const E = this.enemies;
    let j = 0;
    for (let i = 0; i < E.length; i++) if (!E[i].dead) E[j++] = E[i];
    E.length = j;
    if (this.phase === 'play' && this.wave >= CFG.totalWaves && this.spawnHead >= q.length && E.length === 0) {
      this.phase = 'won'; this.emit({ k: 'win' });
    }
    if (this.tick % 60 === 0) {
      for (const t of this.towers) { t.dps = t.dps * 0.6 + t.dmgAcc * 0.4; t.dmgAcc = 0; }
    }
    if (this.t > CFG.maxTime && this.phase === 'play') this.phase = 'lost';
  }

  updateEnemies(dt) {
    const E = this.enemies;
    const sampleTick = (this.tick % 20) === 0;
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (e.dead) continue;
      const def = e.def;
      e.px = e.x; e.py = e.y;
      e.age += dt;
      if (e.stunT > 0) e.stunT -= dt;
      if (e.slowT > 0) e.slowT -= dt;
      if (e.wetT > 0) e.wetT -= dt;
      if (e.markT > 0) e.markT -= dt;
      if (e.dazzleT > 0) e.dazzleT -= dt;
      if (e.revealT > 0) { e.revealT -= dt; e.revealedTicks++; }
      if (e.shredT > 0) e.shredT -= dt;
      if (e.flash > 0) e.flash -= dt;
      if (e.venomT > 0) {
        e.venomT -= dt;
        this.hurt(e, e.venomDps * e.venomStacks * dt, e.venomSrc, 0, true, true);
        if (e.dead) continue;
        if (e.venomT <= 0) { e.venomStacks = 0; e.venomDps = 0; }
      }
      if (def.regen && this.t - e.lastHurt > 2 && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * def.regen * dt);
      // abilities
      if (def.heal || def.id === 'net' || def.boss) {
        e.abT -= dt;
        if (e.abT <= 0) this.ability(e);
      }
      // movement
      if (e.stunT <= 0) {
        let f = 1;
        if (e.slowT > 0) f *= 1 - e.slowAmt;
        if (e.markT > 0 && e.markSlow > 0) f *= 1 - e.markSlow * (1 - (def.slowResist || 0));
        if (e.dazzleT > 0 && e.dazzleSlow > 0) f *= 1 - e.dazzleSlow * (1 - (def.slowResist || 0));
        if (f < 0.15) f = 0.15;
        e.d += def.speed * e.spd * f * dt;
      }
      if (e.d >= e.route.len) { this.leak(e); continue; }
      // position
      const r = e.route; let s = e.seg;
      while (s < r.n - 2 && e.d > r.cum[s + 1]) s++;
      while (s > 0 && e.d < r.cum[s]) s--;
      e.seg = s;
      const f = (e.d - r.cum[s]) / (r.cum[s + 1] - r.cum[s]);
      e.x = r.xs[s] + (r.xs[s + 1] - r.xs[s]) * f; e.y = r.ys[s] + (r.ys[s + 1] - r.ys[s]) * f; e.ang = r.ang[s];
      if (sampleTick) {
        e.samples++;
        const T = this.towers;
        for (let k = 0; k < T.length; k++) {
          const t = T[k];
          if (t.type === 'lantern' || (t.type === 'clam' && !t.s.snapCd)) continue;
          if (e.air ? !t.s.air : !t.s.ground) continue;
          const dx = t.x - e.x, dy = t.y - e.y;
          if (dx * dx + dy * dy <= t.range * t.range) { e.cov++; break; }
        }
      }
    }
  }

  ability(e) {
    const def = e.def;
    if (def.heal) {
      let any = false;
      for (const o of this.enemies) {
        if (o.dead || o === e || o.hp >= o.maxHp) continue;
        if ((o.x - e.x) ** 2 + (o.y - e.y) ** 2 < 125 * 125) { this.heal(o, o.maxHp * def.heal); any = true; }
      }
      e.abT = 1;
      if (any) this.emit({ k: 'heal', x: e.x, y: e.y, id: e.id });
    } else if (def.id === 'net') {
      e.abT = 6;
      this.entangleNear(e, 200, 1, 4.5);
    } else if (def.id === 'trawler') {
      e.trawlN = (e.trawlN || 0) + 1;
      e.abT = 2.4;
      for (let i = 0; i < 2; i++) this.spawn('bead', 1, e.wave, Math.max(0, e.d - 20 - i * 12), true, ENEMIES.bead.hp * hpScale(e.wave) * 0.7);
      if (e.trawlN % 3 === 0) this.entangleNear(e, 240, 2, 4);
    } else if (def.id === 'leviathan') {
      e.trawlN = (e.trawlN || 0) + 1;
      e.abT = 1.7;
      for (let i = 0; i < 3; i++) this.spawn('bead', 1, e.wave, Math.max(0, e.d - 20 - i * 12), true, ENEMIES.bead.hp * hpScale(e.wave) * 0.6);
      if (e.trawlN % 3 === 0) this.entangleNear(e, 260, 3, 4);
    }
  }

  entangleNear(e, range, count, dur) {
    const cand = [];
    for (const t of this.towers) {
      if (t.disabledT > 0) continue;
      const d2 = (t.x - e.x) ** 2 + (t.y - e.y) ** 2;
      if (d2 <= range * range) cand.push([d2, t]);
    }
    cand.sort((a, b) => a[0] - b[0] || a[1].uid - b[1].uid);
    for (let i = 0; i < Math.min(count, cand.length); i++) {
      const t = cand[i][1];
      t.disabledT = dur; t.disabledBy = e.id; e.netTo = t;
      this.emit({ k: 'net', x: e.x, y: e.y, tx: t.x, ty: t.y, uid: t.uid });
    }
  }

  updateAuras(dt) {
    const T = this.towers;
    for (let i = 0; i < T.length; i++) { const t = T[i]; t.bRate = 1; t.bDmg = 1; t.bRange = 1; }
    for (let i = 0; i < T.length; i++) {
      const L = T[i];
      if (L.type !== 'lantern' || L.disabledT > 0) continue;
      const s = L.s, r2 = L.range * L.range;
      for (let k = 0; k < T.length; k++) {
        const t = T[k];
        if (t === L) continue;
        if ((t.x - L.x) ** 2 + (t.y - L.y) ** 2 <= r2) {
          if (1 + s.rate > t.bRate) t.bRate = 1 + s.rate;
          if (1 + s.dmgB > t.bDmg) t.bDmg = 1 + s.dmgB;
          if (1 + s.rangeB > t.bRange) t.bRange = 1 + s.rangeB;
        }
      }
      let flash = false;
      if (s.flashEvery) { L.flashT -= dt; if (L.flashT <= 0) { flash = true; } }
      let any = false;
      const E = this.enemies;
      for (let k = 0; k < E.length; k++) {
        const e = E[k];
        if (e.dead) continue;
        if ((e.x - L.x) ** 2 + (e.y - L.y) ** 2 > r2) continue;
        any = true;
        if (e.def.camo && e.revealT < 2.5) e.revealT = 2.5;
        if (s.dazzle) { if (e.dazzleT <= 0 || s.dazzle > e.dazzleAmt) e.dazzleAmt = s.dazzle; e.dazzleT = 0.3; e.dazzleSlow = s.dazzleSlow; }
        if (flash) { this.stunE(e, s.flashStun); e.revealT = Math.max(e.revealT, 8); e.flash = 0.3; }
      }
      if (flash && any) { L.flashT = s.flashEvery; L.flash = 0.4; L.lastShot = this.t; this.emit({ k: 'flash', x: L.x, y: L.y, r: L.range }); }
      else if (flash) L.flashT = 0;
      if (any) L.lastShot = this.t - 0.2;
    }
  }

  updateTowers(dt) {
    const T = this.towers;
    for (let i = 0; i < T.length; i++) {
      const t = T[i], s = t.s;
      if (t.flash > 0) t.flash -= dt;
      if (t.disabledT > 0) { t.disabledT -= dt; t.state = 'disabled'; continue; }
      t.range = s.range * t.bRange;
      switch (t.type) {
        case 'shrimp': this.towerShrimp(t, s, dt); break;
        case 'urchin': this.towerUrchin(t, s, dt); break;
        case 'cone': this.towerCone(t, s, dt); break;
        case 'jelly': this.towerJelly(t, s, dt); break;
        case 'eel': this.towerEel(t, s, dt); break;
        case 'archer': this.towerArcher(t, s, dt); break;
        case 'lantern': t.state = this.t - t.lastShot < 0.6 ? 'active' : 'idle'; break;
        case 'clam': this.towerClam(t, s, dt); break;
      }
    }
  }

  ready(t, dt) { t.cd -= dt * t.bRate; return t.cd <= 0; }
  fired(t, s, tgt) {
    t.cd += s.cd; if (t.cd < -0.05) t.cd = 0;
    t.lastShot = this.t; t.shots++; t.state = 'active';
    if (tgt) { t.target = tgt.id; t.angle = Math.atan2(tgt.y - t.y, tgt.x - t.x); }
  }
  noTarget(t) {
    t.cd = 0;
    t.state = t.sawHidden ? 'blind' : t.sawUnreach ? 'unreach' : 'idle';
  }

  splashAt(x, y, r, dmg, t, pierce, air, exceptE, stun, trueDmg = false) {
    const E = this.enemies, r2 = r * r;
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (e.dead || e === exceptE || e.air !== air) continue;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 <= r2) {
        this.hurt(e, dmg, t, pierce, trueDmg);
        if (stun) this.stunE(e, stun);
      }
    }
  }

  towerShrimp(t, s, dt) {
    if (!this.ready(t, dt)) return;
    const tg = this.select(t, t.range, s.multi, s.ground, s.air, t.mode);
    if (!tg.length) return this.noTarget(t);
    const boom = s.nth && (t.shots + 1) % s.nth === 0;
    this.fired(t, s, tg[0]);
    for (let i = 0; i < tg.length; i++) {
      const e = tg[i];
      let dmg = s.dmg * t.bDmg * (i ? s.multiDmg : 1), crit = false;
      if (s.crit && this.rand() < s.crit) { dmg *= s.critMul; crit = true; }
      let pierce = s.pierce;
      if (boom && i === 0) { dmg *= s.nthMul; pierce = 1; }
      this.emit({ k: 'shot', t: 'shrimp', x: t.x, y: t.y, tx: e.x, ty: e.y, boom: !!(boom && i === 0), crit, uid: t.uid });
      const ex = e.x, ey = e.y, air = e.air;
      this.hurt(e, dmg, t, pierce);
      if (s.exec && !e.dead && !e.def.boss && e.hp < e.maxHp * s.exec) this.hurt(e, e.hp + 1, t, 1, true, true);
      if (boom && i === 0) {
        this.emit({ k: 'boom', x: ex, y: ey, r: s.nthR, c: '#ff9a6a' });
        this.splashAt(ex, ey, s.nthR, dmg * 0.5, t, 1, air, e, s.nthStun);
        if (!e.dead) this.stunE(e, s.nthStun);
      } else if (s.splash) {
        this.splashAt(ex, ey, s.splash, dmg * s.splashDmg, t, s.pierce, air, e, 0);
      }
    }
  }

  towerUrchin(t, s, dt) {
    if (s.mine) this.mineLayer(t, s, dt);
    if (!this.ready(t, dt)) return;
    const E = this.enemies, r2 = t.range * t.range;
    let hit = 0;
    const dmg = s.dmg * t.bDmg;
    let first = null;
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (e.dead || e.air) continue;
      if ((e.x - t.x) ** 2 + (e.y - t.y) ** 2 > r2) continue;
      if (!first) first = e;
      hit++;
      this.hurt(e, dmg, t, s.pierce);
      if (s.venom && !e.dead) this.venomE(e, s.venom, s.venomMax, s.venomDur, t);
    }
    let vol = 0;
    if (s.volley) {
      const tg = this.select(t, s.volleyRange * t.bRange, s.volley, true, false, t.mode, t.range * t.range);
      for (const e of tg) {
        this.emit({ k: 'shot', t: 'urchin', x: t.x, y: t.y, tx: e.x, ty: e.y, uid: t.uid });
        this.hurt(e, s.volleyDmg * t.bDmg, t, s.pierce);
        if (s.venom && !e.dead) this.venomE(e, s.venom, s.venomMax, s.venomDur, t);
        vol++;
      }
      if (!first && tg.length) first = tg[0];
    }
    if (!hit && !vol) { t.cd = 0; t.state = t.sawUnreach ? 'unreach' : 'idle'; t.sawUnreach = false; return; }
    if (hit) this.emit({ k: 'pulse', x: t.x, y: t.y, r: t.range, c: TOWERS.urchin.color, t: 'urchin', uid: t.uid });
    this.fired(t, s, first);
  }

  routeCandidates(t, range) {
    const key = t.spot + ':' + Math.round(range);
    let c = this._cand[key];
    if (!c) {
      c = [];
      const r = ROUTES.ground, p = { x: 0, y: 0, ang: 0 };
      for (let d = 30; d < r.len - 30; d += 18) {
        routePoint(r, d, p);
        if ((p.x - t.x) ** 2 + (p.y - t.y) ** 2 <= range * range) c.push(d);
      }
      this._cand[key] = c;
    }
    return c;
  }

  mineLayer(t, s, dt) {
    t.mineT -= dt * t.bRate;
    if (t.mineT > 0) return;
    let owned = 0;
    for (const z of this.zones) if (z.owner === t && z.kind === 'mine') owned++;
    if (owned >= s.mineMax) { t.mineT = 0.5; return; }
    const c = this.routeCandidates(t, t.range);
    if (!c.length) { t.mineT = 2; return; }
    // prefer spots just ahead of the current front enemy that are inside our range
    const d = c[Math.floor(this.rand() * c.length)];
    const p = { x: 0, y: 0 }; routePoint(ROUTES.ground, d, p);
    this.zones.push({ kind: 'mine', x: p.x, y: p.y, owner: t, dmg: s.mineDmg * t.bDmg, r: s.mineR, stun: s.mineStun, arm: 0.8, age: 0 });
    t.mineT = s.mine;
    this.emit({ k: 'mine', x: p.x, y: p.y, tx: t.x, ty: t.y });
  }

  towerCone(t, s, dt) {
    if (!this.ready(t, dt)) return;
    const tg = this.select(t, t.range, 1 + s.twin, s.ground, s.air, t.mode);
    if (!tg.length) return this.noTarget(t);
    this.fired(t, s, tg[0]);
    for (const e of tg.slice()) {
      let dmg = s.dmg * t.bDmg;
      if (s.bane && (e.def.boss || e.def.armor >= 4)) dmg *= 1 + s.bane;
      this.emit({ k: 'shot', t: 'cone', x: t.x, y: t.y, tx: e.x, ty: e.y, uid: t.uid, line: s.line });
      const ex = e.x, ey = e.y, air = e.air;
      this.hurt(e, dmg, t, s.pierce);
      if (s.mark && !e.dead) this.markE(e, s.mark, s.markDur, s.markSlow, s.spread);
      if (s.line) {
        const dx = ex - t.x, dy = ey - t.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
        const E = this.enemies;
        for (let i = 0; i < E.length; i++) {
          const o = E[i];
          if (o.dead || o === e || o.air !== air) continue;
          if (o.def.camo && o.revealT <= 0) continue;
          const px = o.x - t.x, py = o.y - t.y, along = px * ux + py * uy;
          if (along < L - 10 || along > L + s.line) continue;
          const perp = Math.abs(px * uy - py * ux);
          if (perp < 24 + o.r * 0.5) {
            this.hurt(o, dmg * 0.8, t, s.pierce);
            if (s.mark && !o.dead) this.markE(o, s.mark, s.markDur, s.markSlow, s.spread);
          }
        }
      }
    }
  }

  towerJelly(t, s, dt) {
    const E = this.enemies, r2 = t.range * t.range;
    // clump (continuous)
    if (s.clump) {
      let sg = 0, ng = 0, sa = 0, na = 0;
      for (let i = 0; i < E.length; i++) {
        const e = E[i];
        if (e.dead || (e.x - t.x) ** 2 + (e.y - t.y) ** 2 > r2) continue;
        if (e.air) { sa += e.d; na++; } else { sg += e.d; ng++; }
      }
      if (ng > 1 || na > 1) {
        const mg = sg / ng, ma = sa / na, c = s.clump * dt;
        for (let i = 0; i < E.length; i++) {
          const e = E[i];
          if (e.dead || (e.x - t.x) ** 2 + (e.y - t.y) ** 2 > r2) continue;
          const m = e.air ? ma : mg, diff = m - e.d, k = (e.def.boss ? 0.3 : 1) * c;
          e.d += diff > k ? k : diff < -k ? -k : diff;
        }
      }
    }
    if (s.stunEvery) {
      t.stunT -= dt;
      if (t.stunT <= 0) {
        let any = false;
        for (let i = 0; i < E.length; i++) {
          const e = E[i];
          if (e.dead || (e.x - t.x) ** 2 + (e.y - t.y) ** 2 > r2) continue;
          this.stunE(e, s.stunDur); any = true;
        }
        if (any) { t.stunT = s.stunEvery; this.emit({ k: 'pulse', x: t.x, y: t.y, r: t.range, c: '#c8f0ff', t: 'maelstrom', uid: t.uid }); t.lastShot = this.t; }
        else t.stunT = 0;
      }
    }
    t.pulseT -= dt * t.bRate;
    if (t.pulseT > 0) return;
    let n = 0, firstE = null;
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (e.dead || (e.x - t.x) ** 2 + (e.y - t.y) ** 2 > r2) continue;
      n++; if (!firstE) firstE = e;
      this.slowE(e, s.slow, s.dur);
      e.wetT = s.wet;
      if (e.def.camo && e.revealT < 2.5) e.revealT = 2.5;
      if (s.shred) { e.shred = Math.max(e.shredT > 0 ? e.shred : 0, s.shred); e.shredT = s.dur + 0.2; }
      if (s.dps) this.hurt(e, s.dps * s.cd * t.bDmg, t, 0.5, true, true);
    }
    t.pulseT = s.cd;
    if (n) {
      t.lastShot = this.t; t.state = 'active'; t.shots++; if (firstE) t.target = firstE.id;
      this.emit({ k: 'pulse', x: t.x, y: t.y, r: t.range, c: TOWERS.jelly.color, t: 'jelly', uid: t.uid });
    } else t.state = 'idle';
  }

  towerEel(t, s, dt) {
    if (!this.ready(t, dt)) return;
    const tg = this.select(t, t.range, 1, s.ground, s.air, t.mode);
    if (!tg.length) return this.noTarget(t);
    const e0 = tg[0];
    this.fired(t, s, e0);
    t.zaps++;
    const tick = this.tick;
    const chainE = [e0]; e0._zap = tick;
    let last = e0;
    const E = this.enemies;
    for (let j = 0; j < s.chain; j++) {
      let best = null, bd = s.jumpR * s.jumpR;
      for (let i = 0; i < E.length; i++) {
        const o = E[i];
        if (o.dead || o._zap === tick || o.air !== e0.air) continue;
        const d2 = (o.x - last.x) ** 2 + (o.y - last.y) ** 2;
        if (d2 < bd) { bd = d2; best = o; }
      }
      if (!best) break;
      best._zap = tick; chainE.push(best); last = best;
    }
    const pts = [[t.x, t.y]];
    let k = 1;
    for (let i = 0; i < chainE.length; i++) {
      const e = chainE[i];
      pts.push([e.x, e.y]);
      let dmg = s.dmg * t.bDmg * k;
      let m = 1;
      if (e.wetT > 0) m = (s.stun && e.stunT > 0) ? 2 : s.wetMul;
      if (s.stun && i < s.stunN) this.stunE(e, s.stun);
      if (s.reveal) e.revealT = Math.max(e.revealT, s.reveal);
      this.hurt(e, dmg * m, t, s.pierce);
      k *= s.decay;
    }
    this.emit({ k: 'zap', pts, uid: t.uid });
    if (s.pool) {
      if (this.zones.length < 120) this.zones.push({ kind: 'pool', x: e0.x, y: e0.y, r: 70, ttl: s.pool, dps: 24 * t.bDmg, owner: t, age: 0 });
    }
    if (s.stormEvery && t.zaps % s.stormEvery === 0) {
      const r2 = t.range * t.range, c = [];
      for (let i = 0; i < E.length; i++) {
        const o = E[i];
        if (o.dead) continue;
        if (o.def.camo && o.revealT <= 0) continue;
        if ((o.x - t.x) ** 2 + (o.y - t.y) ** 2 <= r2) c.push(o);
      }
      const strikes = [];
      for (let i = 0; i < s.stormN && c.length; i++) {
        const idx = Math.floor(this.rand() * c.length);
        const o = c.splice(idx, 1)[0];
        strikes.push([o.x, o.y]);
        this.hurt(o, s.dmg * t.bDmg * s.stormMul * (o.wetT > 0 ? s.wetMul : 1), t, s.pierce);
      }
      if (strikes.length) this.emit({ k: 'storm', pts: strikes, uid: t.uid });
    }
  }

  towerArcher(t, s, dt) {
    if (!this.ready(t, dt)) return;
    const tg = this.select(t, t.range, 1, s.ground, s.air, t.mode);
    if (!tg.length) return this.noTarget(t);
    const e = tg[0];
    this.fired(t, s, e);
    let dmg = s.dmg * t.bDmg;
    if (!e.air) dmg *= s.groundMul;
    if (s.ramp) {
      if (t.rampE === e.id) t.ramp = Math.min(t.ramp + 1, 6); else { t.rampE = e.id; t.ramp = 0; }
      dmg *= 1 + Math.min(s.ramp * t.ramp, 2);
    }
    this.emit({ k: 'shot', t: 'archer', x: t.x, y: t.y, tx: e.x, ty: e.y, uid: t.uid });
    const ex = e.x, ey = e.y, air = e.air;
    this.hurt(e, dmg, t, s.pierce);
    if (!e.dead) {
      if (s.knock) {
        // knockback is capped per enemy (no infinite pinning at the spawn gate)
        const k = Math.min(s.knock * (e.def.boss ? 0.15 : 1), (e.def.boss ? 30 : 90) - e.knockSum);
        if (k > 0) { e.d = Math.max(0, e.d - k); e.knockSum += k; }
      }
      if (s.reveal) e.revealT = Math.max(e.revealT, s.reveal);
    }
    if (s.splash) {
      this.emit({ k: 'boom', x: ex, y: ey, r: s.splash, c: '#7ff0e0' });
      const E = this.enemies, r2 = s.splash * s.splash;
      for (let i = 0; i < E.length; i++) {
        const o = E[i];
        if (o.dead || o === e || o.air !== air) continue;
        if ((o.x - ex) ** 2 + (o.y - ey) ** 2 <= r2) {
          this.hurt(o, dmg * 0.6, t, s.pierce);
          if (s.reveal && !o.dead) o.revealT = Math.max(o.revealT, s.reveal);
        }
      }
    }
  }

  towerClam(t, s, dt) {
    t.state = 'idle';
    if (!s.snapCd) { t.state = 'income'; return; }
    t.snapT -= dt * t.bRate;
    if (t.snapT > 0) return;
    const E = this.enemies, r2 = t.range * t.range;
    let any = false;
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (e.dead) continue;
      if ((e.x - t.x) ** 2 + (e.y - t.y) ** 2 <= r2) { any = true; break; }
    }
    if (!any) { t.snapT = 0; return; }
    t.snapT = s.snapCd;
    this.fired(t, s, null);
    const dmg = s.snapDmg * t.bDmg;
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (e.dead) continue;
      if ((e.x - t.x) ** 2 + (e.y - t.y) ** 2 <= r2) {
        this.hurt(e, dmg, t, 0.5);
        if (s.snapStun && !e.dead) this.stunE(e, s.snapStun);
      }
    }
    this.emit({ k: 'boom', x: t.x, y: t.y, r: t.range, c: '#ffd7ee', clam: true });
  }

  updateZones(dt) {
    const Z = this.zones;
    if (!Z.length) return;
    const E = this.enemies;
    let dirty = false;
    for (let i = 0; i < Z.length; i++) {
      const z = Z[i];
      z.age += dt;
      if (z.kind === 'mine') {
        if (z.arm > 0) { z.arm -= dt; continue; }
        let trig = false;
        for (let k = 0; k < E.length; k++) {
          const e = E[k];
          if (e.dead || e.air) continue;
          if ((e.x - z.x) ** 2 + (e.y - z.y) ** 2 < 38 * 38) { trig = true; break; }
        }
        if (trig) {
          z.dead = true; dirty = true;
          this.emit({ k: 'boom', x: z.x, y: z.y, r: z.r, c: '#c18bff' });
          for (let k = 0; k < E.length; k++) {
            const e = E[k];
            if (e.dead || e.air) continue;
            if ((e.x - z.x) ** 2 + (e.y - z.y) ** 2 <= z.r * z.r) {
              this.hurt(e, z.dmg, z.owner, 0.3);
              if (!e.dead) { this.slowE(e, 0.5, 2); if (z.stun) this.stunE(e, z.stun); }
            }
          }
        }
      } else if (z.kind === 'pool') {
        z.ttl -= dt;
        if (z.ttl <= 0) { z.dead = true; dirty = true; continue; }
        const r2 = z.r * z.r;
        for (let k = 0; k < E.length; k++) {
          const e = E[k];
          if (e.dead || e.air) continue;
          if ((e.x - z.x) ** 2 + (e.y - z.y) ** 2 <= r2) {
            this.hurt(e, z.dps * dt, z.owner, 0, true, true);
            e.wetT = Math.max(e.wetT, 1);
          }
        }
      }
    }
    if (dirty) this.zones = Z.filter((z) => !z.dead);
  }

  result() { return { wave: this.wave, lives: Math.max(0, this.lives), won: this.phase === 'won' }; }
}

// Run an entire game as fast as possible. Orders for wave w are applied right before wave w spawns
// (orders for wave <= 1 are applied before the clock starts). Unaffordable or illegal orders are ignored.
export function play(seed, orders, opts = {}) {
  const g = new Game(seed, opts);
  const list = (Array.isArray(orders) ? orders : [])
    .map((o, i) => ({ o, i, w: Math.max(1, Math.floor(+(o && o.wave) || 1)) }))
    .sort((a, b) => a.w - b.w || a.i - b.i);
  let oi = 0;
  const due = (w) => { while (oi < list.length && list[oi].w <= w) g.applyOrder(list[oi++].o); };
  due(1);
  while (g.phase === 'play') {
    if (g.wave < CFG.totalWaves && g.nextWaveT - CFG.dt <= 0) due(g.wave + 1);
    g.step();
  }
  if (opts.game) opts.game.g = g;
  return g.result();
}
