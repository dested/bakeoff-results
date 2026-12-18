// MURMUR — simulation core. Deterministic, fixed step, no rendering.
// One verb: order(side, fromStar, toStar, fraction).

export const DT = 1 / 30;
export const MAXU = 16384;
export const BREAK_CLAIM = 0.5;    // share of a star's claim credited to the side that breaks it
export const UNIT = 4;             // economy scale: every count in the game (production, costs, hit points) is a multiple of this
export const SPEED = 72;          // travel speed, world units / s
export const FRACS = [0.25, 0.5, 1];
export const MAXS = 6;            // max sides

const ORBIT = 0, TRAVEL = 1, FEED = 2;
const CELL = 26, SENSE2 = 26 * 26, KILL2 = 5.5 * 5.5;

// size classes: small, medium, large
export const SIZES = [
  { r: 12, prod: 1.0 * UNIT, cost: 12 * UNIT, hp: 16 * UNIT, supply: 60 * UNIT, upf: 0.75 },
  { r: 16, prod: 1.5 * UNIT, cost: 20 * UNIT, hp: 22 * UNIT, supply: 84 * UNIT, upf: 1.0 },
  { r: 21, prod: 2.2 * UNIT, cost: 30 * UNIT, hp: 30 * UNIT, supply: 114 * UNIT, upf: 1.35 },
];
const LEVEL_PROD = [0, 1, 1.6, 2.2];

export function mulberry32(a) {
  a = a >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function starProd(size, level) { return SIZES[size].prod * LEVEL_PROD[level]; }
export function starMaxHp(size, level) { return SIZES[size].hp * level; }
export function starUpCost(size, level) { return level === 1 ? Math.round(30 * UNIT * SIZES[size].upf) : level === 2 ? Math.round(55 * UNIT * SIZES[size].upf) : 0; }
export function starSupply(size, level) { return SIZES[size].supply * (0.7 + 0.3 * level); }

export class Sim {
  constructor(map, seed, opts = {}) {
    this.map = map;
    this.W = map.W; this.H = map.H;
    this.sides = map.sides;
    this.seed = seed >>> 0;
    this.rng = mulberry32((seed ^ 0x9e3779b9) >>> 0);
    this.record = opts.record !== false;
    this.DT = DT;
    this.tick = 0; this.time = 0;
    this.n = 0;
    this.ux = new Float32Array(MAXU); this.uy = new Float32Array(MAXU);
    this.uvx = new Float32Array(MAXU); this.uvy = new Float32Array(MAXU);
    this.uo = new Uint8Array(MAXU); this.ut = new Int16Array(MAXU);
    this.us = new Uint8Array(MAXU); this.useed = new Float32Array(MAXU);
    this.ul = new Float32Array(MAXU);
    this.dead = new Uint8Array(MAXU);
    this.en = new Uint8Array(MAXU);
    this.ex = new Float32Array(MAXU); this.ey = new Float32Array(MAXU);
    // grid
    this.gw = Math.ceil(this.W / CELL) + 1; this.gh = Math.ceil(this.H / CELL) + 1;
    const nc = this.gw * this.gh;
    this.cellOf = new Int32Array(MAXU);
    this.cellCnt = new Int32Array(nc + 1); this.cellPos = new Int32Array(nc + 1);
    this.cellMask = new Uint8Array(nc); this.hot = new Uint8Array(nc);
    this.sorted = new Int32Array(MAXU);
    // stars
    const ns = map.stars.length;
    this.stars = map.stars.map((m, i) => {
      const size = m.size, level = m.level || 1;
      return {
        i, x: m.x, y: m.y, size, r: SIZES[size].r, owner: m.owner == null ? -1 : m.owner, level,
        hp: starMaxHp(size, level), maxHp: starMaxHp(size, level),
        claim: 0, claimBy: -1, cost: SIZES[size].cost,
        up: 0, upCost: starUpCost(size, level), prod: starProd(size, level),
        acc: 0, lastHit: -99, spread: 10, zone: 60, host: 0, alarm: 0, c2: 1, s2: 0, dir: m.dir || 1, feeding: 0,
      };
    });
    this.orb = new Int32Array(ns * MAXS);   // own units orbiting (available to order)
    this.att = new Int32Array(ns * MAXS);   // hostile units inside the zone, diving
    this.inb = new Int32Array(ns * MAXS);   // units in transit toward the star
    this.inbD = new Float32Array(ns * MAXS); // sum of their distances
    this.tot = new Int32Array(MAXS);        // total units per side
    this.supply = new Float32Array(MAXS);
    this.nstars = new Int32Array(MAXS);
    this.orders = new Int32Array(MAXS);
    this.killsBy = new Int32Array(MAXS);    // units lost per side (stat)
    this.made = new Int32Array(MAXS);
    this.alive = new Uint8Array(MAXS);
    this.over = false; this.winner = -1;
    this.kills = { n: 0, x: new Float32Array(1024), y: new Float32Array(1024), a: new Uint8Array(1024), b: new Uint8Array(1024) };
    this.events = [];
    this.killTotal = 0;
    for (const st of this.stars) {
      if (st.owner >= 0) {
        const m = map.stars[st.i];
        const k = (m.units == null ? 30 : m.units) * UNIT;
        for (let j = 0; j < k; j++) this.spawn(st.i, st.owner);
      }
    }
    this.recalc();
    this.count();
    for (let o = 0; o < MAXS; o++) this.alive[o] = this.nstars[o] > 0 ? 1 : 0;
  }

  recalc() {
    this.supply.fill(0); this.nstars.fill(0);
    for (const st of this.stars) {
      st.maxHp = starMaxHp(st.size, st.level);
      st.upCost = starUpCost(st.size, st.level);
      st.prod = starProd(st.size, st.level);
      if (st.owner >= 0) { this.supply[st.owner] += starSupply(st.size, st.level); this.nstars[st.owner]++; }
    }
  }

  spawn(s, o) {
    if (this.n >= MAXU) return;
    const st = this.stars[s], i = this.n++, rng = this.rng;
    const a = rng() * 6.283185307, rr = st.r + 3 + rng() * 4;
    const ca = Math.cos(a), sa = Math.sin(a);
    this.ux[i] = st.x + ca * rr; this.uy[i] = st.y + sa * rr;
    this.uvx[i] = -sa * 25 * st.dir + ca * 12; this.uvy[i] = ca * 25 * st.dir + sa * 12;
    this.uo[i] = o; this.ut[i] = s; this.us[i] = ORBIT; this.useed[i] = rng(); this.ul[i] = 0;
    this.dead[i] = 0; this.en[i] = 0;
    this.made[o]++;
  }

  // recount (used at construction; step() maintains these itself)
  count() {
    const ns = this.stars.length;
    this.orb.fill(0); this.tot.fill(0);
    for (let i = 0; i < this.n; i++) {
      this.tot[this.uo[i]]++;
      if (this.us[i] === ORBIT && this.stars[this.ut[i]].owner === this.uo[i]) this.orb[this.ut[i] * MAXS + this.uo[i]]++;
    }
  }

  // THE verb. Returns the number of units that obeyed.
  order(o, from, to, frac) {
    const stars = this.stars;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= stars.length || to >= stars.length) return 0;
    const sf = stars[from];
    if (sf.owner !== o) return 0;
    if (!(frac > 0)) return 0;
    if (frac > 1) frac = 1;
    const n = this.n, uo = this.uo, ut = this.ut, us = this.us;
    let avail = 0;
    for (let i = 0; i < n; i++) if (ut[i] === from && uo[i] === o && us[i] === ORBIT && !this.dead[i]) avail++;
    if (avail === 0) return 0;
    let k = Math.max(1, Math.round(avail * frac));
    const feed = to === from;
    if (feed) {
      let feeding = 0;
      for (let i = 0; i < n; i++) if (ut[i] === from && uo[i] === o && us[i] === FEED) feeding++;
      const need = Math.ceil(sf.maxHp - sf.hp) + (sf.level < 3 ? sf.upCost - sf.up : 0) - feeding;
      if (need <= 0) return 0;
      if (k > need) k = need;
    }
    const laneW = Math.min(56, 5 + 1.15 * Math.sqrt(k));
    const rng = this.rng;
    let left = k;
    // take the units nearest the target side first (cheap heuristic: by projection sign), then the rest
    const st = stars[to];
    const dx = st.x - sf.x, dy = st.y - sf.y;
    for (let pass = 0; pass < 2 && left > 0; pass++) {
      for (let i = 0; i < n && left > 0; i++) {
        if (ut[i] !== from || uo[i] !== o || us[i] !== ORBIT || this.dead[i]) continue;
        if (pass === 0 && !feed && k < avail) {
          const p = (this.ux[i] - sf.x) * dx + (this.uy[i] - sf.y) * dy;
          if (p < 0) continue;
        }
        if (feed) us[i] = FEED;
        else { us[i] = TRAVEL; ut[i] = to; this.ul[i] = (rng() - 0.5) * 2 * laneW; }
        left--;
      }
    }
    const sent = k - left;
    if (sent > 0) {
      this.orders[o]++;
      this.orb[from * MAXS + o] -= sent;
      if (this.record) this.events.push({ type: 'launch', from, to, owner: o, n: sent });
    }
    return sent;
  }

  capture(st, o) {
    st.owner = o; st.hp = st.maxHp * 0.5; st.claim = 0; st.claimBy = -1; st.acc = 0; st.lastHit = this.time;
    this.recalc();
    if (this.record) this.events.push({ type: 'capture', star: st.i, owner: o });
  }

  absorb(i, st, o) {
    // unit i of side o sinks into star st. Returns true if it was consumed.
    if (st.owner === o) {
      if (st.hp < st.maxHp - 0.01) { st.hp = Math.min(st.maxHp, st.hp + 1); }
      else if (st.level < 3) {
        st.up += 1;
        if (st.up >= st.upCost) {
          const old = st.maxHp;
          st.level++; st.up = 0; this.recalc(); st.hp += st.maxHp - old;
          if (this.record) this.events.push({ type: 'level', star: st.i });
        }
      } else { this.us[i] = ORBIT; return false; }
    } else if (st.owner === -1) {
      if (st.claimBy === o || st.claim <= 0) {
        st.claimBy = o; st.claim += 1;
        if (st.claim >= st.cost) this.capture(st, o);
      } else {
        st.claim -= 1;
        if (st.claim <= 0) { st.claim = 0; st.claimBy = -1; }
      }
    } else {
      st.hp -= 1; st.lastHit = this.time;
      if (st.hp <= 0) {
        const prev = st.owner;
        // whoever breaks a star has a foot in the door: its claim starts half full
        st.owner = -1; st.claim = Math.floor(st.cost * BREAK_CLAIM); st.claimBy = o; st.up = 0; st.hp = 0;
        if (st.level > 1) st.level--;
        this.recalc();
        if (this.record) this.events.push({ type: 'fall', star: st.i, prev });
      }
    }
    if (this.record && this.events.length < 60) this.events.push({ type: 'absorb', star: st.i, owner: o, x: this.ux[i], y: this.uy[i] });
    return true;
  }

  step() {
    const S = this, stars = S.stars, ns = stars.length;
    const ux = S.ux, uy = S.uy, uvx = S.uvx, uvy = S.uvy, uo = S.uo, ut = S.ut, us = S.us, useed = S.useed, ul = S.ul;
    const dead = S.dead, en = S.en, ex = S.ex, ey = S.ey;
    const time = S.time, tot = S.tot;

    // ---- production, regen, per-star shape
    for (let s = 0; s < ns; s++) {
      const st = stars[s], o = st.owner;
      let host = 0;
      for (let p = 0; p < MAXS; p++) if (p !== o) host += S.att[s * MAXS + p];
      st.host = host;
      st.alarm += ((host > 0 ? 1 : 0) - st.alarm) * 0.12;
      const c = o >= 0 ? S.orb[s * MAXS + o] : 0;
      st.spread = 9 + 1.55 * Math.sqrt(c);
      // the cloud is a slowly turning ellipse, so a big garrison reads as a small galaxy and not a disc
      const ph = time * 0.22 * st.dir + s * 1.7;
      st.c2 = Math.cos(2 * ph); st.s2 = Math.sin(2 * ph);
      st.zone = st.r + 9 + st.spread * 1.2 + 14;
      if (o < 0) continue;
      if (st.hp < st.maxHp && time - st.lastHit > 3) st.hp = Math.min(st.maxHp, st.hp + 0.5 * UNIT * DT);
      if (tot[o] >= S.supply[o]) continue;
      st.acc += st.prod * DT;
      while (st.acc >= 1) { st.acc -= 1; S.spawn(s, o); tot[o]++; }
    }

    // ---- grid + combat
    const n = S.n, gw = S.gw, gh = S.gh, inv = 1 / CELL;
    const cellOf = S.cellOf, cnt = S.cellCnt, mask = S.cellMask, hot = S.hot, sorted = S.sorted, cellPos = S.cellPos;
    cnt.fill(0); mask.fill(0);
    let allMask = 0;
    for (let i = 0; i < n; i++) {
      let cx = (ux[i] * inv) | 0, cy = (uy[i] * inv) | 0;
      if (cx < 0) cx = 0; else if (cx >= gw) cx = gw - 1;
      if (cy < 0) cy = 0; else if (cy >= gh) cy = gh - 1;
      const c = cy * gw + cx;
      cellOf[i] = c; cnt[c + 1]++; const b = 1 << uo[i]; mask[c] |= b; allMask |= b;
    }
    let anyHot = false;
    if ((allMask & (allMask - 1)) !== 0) {
      for (let cy = 0; cy < gh; cy++) {
        const y0 = cy > 0 ? cy - 1 : 0, y1 = cy < gh - 1 ? cy + 1 : cy;
        for (let cx = 0; cx < gw; cx++) {
          const c = cy * gw + cx;
          if (mask[c] === 0) { hot[c] = 0; continue; }
          const x0 = cx > 0 ? cx - 1 : 0, x1 = cx < gw - 1 ? cx + 1 : cx;
          let m = 0;
          for (let yy = y0; yy <= y1; yy++) { const b = yy * gw; for (let xx = x0; xx <= x1; xx++) m |= mask[b + xx]; }
          if ((m & (m - 1)) !== 0) { hot[c] = 1; anyHot = true; } else hot[c] = 0;
        }
      }
    }
    const K = S.kills, rec = S.record;
    if (anyHot) {
      const nc = gw * gh;
      for (let c = 0; c < nc; c++) cnt[c + 1] += cnt[c];
      cellPos.set(cnt);
      for (let i = 0; i < n; i++) sorted[cellPos[cellOf[i]]++] = i;
      for (let i = 0; i < n; i++) {
        if (dead[i]) continue;
        const c = cellOf[i];
        if (!hot[c]) { en[i] = 0; continue; }
        const o = uo[i], x = ux[i], y = uy[i], nb = ~(1 << o);
        const cx = c % gw, cy = (c / gw) | 0;
        const y0 = cy > 0 ? cy - 1 : 0, y1 = cy < gh - 1 ? cy + 1 : cy;
        const x0 = cx > 0 ? cx - 1 : 0, x1 = cx < gw - 1 ? cx + 1 : cx;
        let best = SENSE2, bj = -1;
        for (let yy = y0; yy <= y1; yy++) {
          for (let xx = x0; xx <= x1; xx++) {
            const cc = yy * gw + xx;
            if ((mask[cc] & nb) === 0) continue;
            for (let k = cnt[cc], ke = cnt[cc + 1]; k < ke; k++) {
              const j = sorted[k];
              if (uo[j] === o || dead[j]) continue;
              const dx = ux[j] - x, dy = uy[j] - y, d2 = dx * dx + dy * dy;
              if (d2 < best) { best = d2; bj = j; }
            }
          }
        }
        if (bj >= 0) {
          if (best < KILL2) {
            dead[i] = 1; dead[bj] = 1; en[i] = 0;
            S.killsBy[o]++; S.killsBy[uo[bj]]++; S.killTotal++;
            if (rec && K.n < 1024) { const q = K.n++; K.x[q] = (x + ux[bj]) * 0.5; K.y[q] = (y + uy[bj]) * 0.5; K.a[q] = o; K.b[q] = uo[bj]; }
          } else { en[i] = 1; ex[i] = ux[bj] - x; ey[i] = uy[bj] - y; }
        } else en[i] = 0;
      }
    } else {
      for (let i = 0; i < n; i++) en[i] = 0;
    }

    // ---- move
    const orb = S.orb, att = S.att, inb = S.inb, inbD = S.inbD;
    orb.fill(0); att.fill(0); inb.fill(0); inbD.fill(0); tot.fill(0);
    const wob = time * 2.2;
    for (let i = 0; i < n; i++) {
      if (dead[i]) continue;
      const s = ut[i], st = stars[s], o = uo[i];
      tot[o]++;
      const x = ux[i], y = uy[i];
      const dx = st.x - x, dy = st.y - y;
      const d = Math.sqrt(dx * dx + dy * dy) + 1e-4;
      const nx = dx / d, ny = dy / d;
      const seed = useed[i];
      let state = us[i];
      let dvx, dvy, k = 0.1;
      const friendly = st.owner === o;
      if (friendly && state !== FEED) {
        if (state === TRAVEL && d < st.zone) { state = ORBIT; us[i] = ORBIT; }
        if (state === ORBIT) {
          orb[s * MAXS + o]++;
          const q = Math.sqrt(seed);
          const ell = 1 + 0.2 * ((nx * nx - ny * ny) * st.c2 + 2 * nx * ny * st.s2);
          const rr = st.r + 7 + q * st.spread * (1 - 0.45 * st.alarm) * ell + 3 * Math.sin(time * 0.7 + seed * 50);
          let vr = (d - rr) * 1.5; if (vr > 62) vr = 62; else if (vr < -35) vr = -35;
          const vt = (20 + 22 * (1 - q)) * st.dir;
          dvx = -ny * vt + nx * vr; dvy = nx * vt + ny * vr;
          k = 0.12;
        } else {
          inb[s * MAXS + o]++; inbD[s * MAXS + o] += d;
          let L = (d - 40) * 0.005; if (L > 1) L = 1; else if (L < 0) L = 0;
          L *= ul[i];
          let ax = dx - ny * L, ay = dy + nx * L;
          const al = 1 / Math.sqrt(ax * ax + ay * ay); ax *= al; ay *= al;
          const sp = SPEED * (0.9 + 0.2 * ((seed * 7.13) % 1));
          const w = Math.sin(wob + seed * 40) * 9;
          dvx = ax * sp - ay * w; dvy = ay * sp + ax * w;
        }
      } else {
        // dive: hostile, neutral, or feeding own star
        if (state !== FEED || !friendly) {
          if (state === FEED) { us[i] = TRAVEL; state = TRAVEL; }
          if (d < st.zone) att[s * MAXS + o]++; else { inb[s * MAXS + o]++; inbD[s * MAXS + o] += d; }
        }
        if (d < st.r + 1.5) {
          if (S.absorb(i, st, o)) { dead[i] = 1; tot[o]--; continue; }
        }
        let L = (d - 40) * 0.005; if (L > 1) L = 1; else if (L < 0) L = 0;
        L *= ul[i];
        let ax = dx - ny * L, ay = dy + nx * L;
        const al = 1 / Math.sqrt(ax * ax + ay * ay); ax *= al; ay *= al;
        const sp = (state === FEED ? 40 : SPEED) * (0.9 + 0.2 * ((seed * 7.13) % 1));
        const w = d > 50 ? Math.sin(wob + seed * 40) * 9 : 0;
        dvx = ax * sp - ay * w; dvy = ay * sp + ax * w;
      }
      if (en[i]) {
        const el = 62 / (Math.sqrt(ex[i] * ex[i] + ey[i] * ey[i]) + 1e-4);
        dvx = dvx * 0.3 + ex[i] * el; dvy = dvy * 0.3 + ey[i] * el;
        k = 0.2;
      }
      const vx = uvx[i] + (dvx - uvx[i]) * k, vy = uvy[i] + (dvy - uvy[i]) * k;
      uvx[i] = vx; uvy[i] = vy;
      ux[i] = x + vx * DT; uy[i] = y + vy * DT;
    }

    // ---- compact
    let m = S.n;
    for (let i = m - 1; i >= 0; i--) {
      if (!dead[i]) continue;
      m--;
      if (i !== m) {
        ux[i] = ux[m]; uy[i] = uy[m]; uvx[i] = uvx[m]; uvy[i] = uvy[m];
        uo[i] = uo[m]; ut[i] = ut[m]; us[i] = us[m]; useed[i] = useed[m]; ul[i] = ul[m];
      }
      dead[i] = 0; dead[m] = 0;
    }
    S.n = m;

    S.tick++; S.time = S.tick * DT;

    // ---- who is left
    if (!S.over && S.tick % 10 === 0) {
      let left = 0, last = -1;
      for (let o = 0; o < S.sides; o++) {
        const a = S.nstars[o] > 0 || tot[o] > 0;
        S.alive[o] = a ? 1 : 0;
        if (a) { left++; last = o; }
      }
      if (left <= 1) { S.over = true; S.winner = last; }
    }
  }

  // who is ahead (for timeouts and the HUD)
  score(o) { return this.nstars[o] * 60 + this.tot[o]; }
  leader() {
    let b = -1, bs = -1;
    for (let o = 0; o < this.sides; o++) { const s = this.score(o); if (s > bs) { bs = s; b = o; } }
    return b;
  }
}
