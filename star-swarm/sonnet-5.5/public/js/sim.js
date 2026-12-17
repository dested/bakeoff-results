// Stars — deterministic simulation core. No DOM. Runs identically in Node and the browser.
// Every unit is a real particle: it orbits a star, flies in a stream to another star, and cancels 1:1 with
// the first enemy unit it touches. Stars make units, stars change hands, stars level up. One order: send.
import { makeRng } from './rng.js';

export const TICK_HZ = 30;
export const DT = 1 / TICK_HZ;
export const NEUTRAL = -1;
export const UNIT_SPEED = 66;          // world units / second in flight
export const MAX_UNITS = 24000;
export const ST_ORBIT = 0, ST_FLY = 1, ST_LAUNCH = 2;
export const GS = 8;                   // garrison stride: gar[s*GS + owner + 1]
export const HIT_R = 3.4;              // units closer than this (different owners) annihilate
export const LAUNCH_RATE = 150;        // units leaving a star per second
export const TIME_LIMIT = 14 * 60;     // seconds; after this the strongest side wins

// per level (index 1..4)
export const LV = {
  radius: [0, 17, 23, 30, 38],
  maxHp: [0, 10, 20, 34, 52],
  cap: [0, 140, 250, 420, 640],       // garrison capacity: production stops when full, arrivals feed the core
  rate: [0, 2.4, 4.2, 6.5, 9.2],     // units per second
  core: [0, 90, 180, 300, 0],        // units to feed to reach next level
};
export const HOME_LEVEL = 2;
export const HOME_UNITS = 30;

const TWO_PI = Math.PI * 2;

export class Sim {
  constructor(map, opts = {}) {
    this.map = map;
    this.seed = opts.seed ?? 1;
    this.rng = makeRng('sim:' + this.seed);
    this.w = map.w; this.h = map.h;
    this.nSides = map.sides;
    this.recordEvents = opts.events !== false;
    const ns = (this.ns = map.stars.length);
    this.sx = new Float32Array(ns); this.sy = new Float32Array(ns);
    this.sLevel = new Uint8Array(ns); this.sOwner = new Int8Array(ns);
    this.sHp = new Float32Array(ns); this.sCore = new Float32Array(ns); this.sAcc = new Float32Array(ns);
    this.sr = new Float32Array(ns);
    this.gar = new Int32Array(ns * GS);
    this.con = new Uint8Array(ns); this.conPrev = new Uint8Array(ns); // star is contested (two colours in orbit)
    this.dive = new Uint8Array(ns);                                    // attackers overwhelm the defenders: they land

    const N = MAX_UNITS;
    this.n = 0;
    this.x = new Float32Array(N); this.y = new Float32Array(N);
    this.px = new Float32Array(N); this.py = new Float32Array(N);
    this.vx = new Float32Array(N); this.vy = new Float32Array(N);
    this.owner = new Int8Array(N); this.state = new Uint8Array(N);
    this.ustar = new Int16Array(N); this.utgt = new Int16Array(N);
    this.rho = new Float32Array(N); this.rhoT = new Float32Array(N);
    this.theta = new Float32Array(N); this.omega = new Float32Array(N);
    this.phase = new Float32Array(N); this.amp = new Float32Array(N); this.spd = new Float32Array(N);
    this.launchAt = new Int32Array(N);
    this.dead = new Uint8Array(N);

    // collision grid
    this.CS = HIT_R * 2;
    this.gw = Math.ceil((this.w + 400) / this.CS) + 3;
    this.gh = Math.ceil((this.h + 400) / this.CS) + 3;
    this.head = new Int32Array(this.gw * this.gh).fill(-1);
    this.next = new Int32Array(N);

    this.tick = 0; this.time = 0;
    this.winner = -2;                 // -2 running, -1 draw, >=0 side index
    this.ended = false;
    // event buffers for the presentation layer
    this.events = [];                  // star-level events {t, ...}
    this.kx = new Float32Array(4096); this.ky = new Float32Array(4096); this.ko = new Int8Array(4096); this.kn = 0;
    this.killsTotal = 0;
    // stats
    this.sideUnits = new Int32Array(8); this.sideStars = new Int32Array(8); this.sideProd = new Float32Array(8);
    this.sideAlive = new Uint8Array(8).fill(1);
    this.ordersBySide = new Int32Array(8); this.orders = 0;
    this.firstTick = true;

    for (let i = 0; i < ns; i++) {
      const s = map.stars[i];
      this.sx[i] = s.x; this.sy[i] = s.y;
      const lv = s.owner >= 0 ? HOME_LEVEL : (s.level || 1);
      this.sLevel[i] = lv; this.sr[i] = LV.radius[lv];
      this.sOwner[i] = s.owner >= 0 ? s.owner : NEUTRAL;
      this.sHp[i] = s.owner >= 0 ? LV.maxHp[lv] : LV.maxHp[lv];
    }
    for (let i = 0; i < ns; i++) {
      const s = map.stars[i];
      const cnt = s.owner >= 0 ? (s.units ?? HOME_UNITS) : (s.guard || 0);
      for (let k = 0; k < cnt; k++) this.spawnOrbit(s.owner >= 0 ? s.owner : NEUTRAL, i, true);
    }
    this.computeStats();
  }

  // ---------- helpers ----------
  garOf(s, o) { return this.gar[s * GS + o + 1]; }

  pickRho(s) {
    const so = this.sOwner[s];
    const g = this.gar[s * GS + so + 1];
    const spread = 14 + 2.4 * Math.sqrt(g);
    return this.sr[s] + 9 + Math.pow(this.rng(), 0.85) * spread;
  }

  assignBand(i, s) {
    const rt = this.pickRho(s);
    this.rhoT[i] = rt;
    const dir = (this.owner[i] & 1) ? -1 : 1;
    this.omega[i] = dir * (34 + this.rng() * 18) / rt;
  }

  spawnOrbit(owner, s, scatter) {
    if (this.n >= MAX_UNITS) return -1;
    const i = this.n++;
    const rng = this.rng;
    this.owner[i] = owner; this.state[i] = ST_ORBIT; this.ustar[i] = s; this.utgt[i] = s;
    this.dead[i] = 0;
    this.theta[i] = rng() * TWO_PI;
    this.phase[i] = rng() * TWO_PI; this.amp[i] = 7 + rng() * 20; this.spd[i] = UNIT_SPEED * (0.92 + rng() * 0.16);
    this.assignBand(i, s);
    this.rho[i] = scatter ? this.rhoT[i] : this.sr[s] * 0.75;
    const px = this.sx[s] + Math.cos(this.theta[i]) * this.rho[i];
    const py = this.sy[s] + Math.sin(this.theta[i]) * this.rho[i];
    this.x[i] = this.px[i] = px; this.y[i] = this.py[i] = py;
    this.vx[i] = this.vy[i] = 0;
    this.gar[s * GS + owner + 1]++;
    return i;
  }

  joinOrbit(i, s) {
    const o = this.owner[i];
    this.state[i] = ST_ORBIT; this.ustar[i] = s;
    const dx = this.x[i] - this.sx[s], dy = this.y[i] - this.sy[s];
    this.theta[i] = Math.atan2(dy, dx); this.rho[i] = Math.sqrt(dx * dx + dy * dy);
    this.gar[s * GS + o + 1]++;
    this.assignBand(i, s);
  }

  // mark dead and fix counters (does not remove from arrays)
  kill(i, record) {
    if (this.dead[i]) return;
    this.dead[i] = 1;
    if (this.state[i] === ST_ORBIT) this.gar[this.ustar[i] * GS + this.owner[i] + 1]--;
    if (record && this.recordEvents && this.kn < 4096) {
      const k = this.kn++;
      this.kx[k] = this.x[i]; this.ky[k] = this.y[i]; this.ko[k] = this.owner[i];
    }
  }

  emit(e) { if (this.recordEvents) this.events.push(e); }

  capture(s, newOwner) {
    const old = this.sOwner[s];
    this.sOwner[s] = newOwner;
    this.sHp[s] = LV.maxHp[this.sLevel[s]] * 0.45;
    this.sCore[s] = 0; this.sAcc[s] = 0;
    this.emit({ t: 'capture', star: s, owner: newOwner, from: old, level: this.sLevel[s] });
  }

  setLevel(s, lv) {
    this.sLevel[s] = lv; this.sr[s] = LV.radius[lv];
    this.sHp[s] = LV.maxHp[lv]; this.sCore[s] = 0;
  }

  // ---------- the one order ----------
  // srcs: array of star ids; dst: star id; frac: 0..1. Returns number of units launched.
  order(side, srcs, dst, frac) {
    if (this.ended || dst < 0 || dst >= this.ns) return 0;
    if (!(frac > 0)) return 0;
    let total = 0;
    const sources = [];
    for (const s of srcs) if (s !== dst && s >= 0 && s < this.ns && this.sOwner[s] === side && this.gar[s * GS + side + 1] > 0) sources.push(s);
    if (!sources.length) return 0;
    const cand = new Map();
    for (const s of sources) cand.set(s, []);
    const { n, owner, state, ustar } = this;
    for (let i = 0; i < n; i++) {
      if (owner[i] !== side || state[i] !== ST_ORBIT || this.dead[i]) continue;
      const c = cand.get(ustar[i]);
      if (c) c.push(i);
    }
    for (const s of sources) {
      const list = cand.get(s);
      if (!list.length) continue;
      const cnt = Math.min(list.length, Math.max(1, Math.round(list.length * Math.min(1, frac))));
      const tx = this.sx[dst] - this.sx[s], ty = this.sy[dst] - this.sy[s];
      const tl = Math.hypot(tx, ty) || 1;
      const sc = new Float64Array(list.length);
      const idx = new Array(list.length);
      for (let k = 0; k < list.length; k++) {
        const i = list[k];
        const dx = this.x[i] - this.sx[s], dy = this.y[i] - this.sy[s];
        const l = Math.hypot(dx, dy) || 1;
        sc[k] = 1 - (dx * tx + dy * ty) / (l * tl);
        idx[k] = k;
      }
      idx.sort((a, b) => sc[a] - sc[b]);
      for (let r = 0; r < cnt; r++) {
        const i = list[idx[r]];
        this.state[i] = ST_LAUNCH; this.utgt[i] = dst;
        this.launchAt[i] = this.tick + Math.floor((r / LAUNCH_RATE) * TICK_HZ);
        this.gar[s * GS + side + 1]--;
      }
      total += cnt;
      this.emit({ t: 'launch', star: s, to: dst, owner: side, n: cnt });
    }
    if (total > 0) { this.orders++; this.ordersBySide[side]++; }
    return total;
  }

  // ---------- one tick ----------
  step() {
    if (this.ended) return;
    this.tick++; this.time = this.tick * DT;
    const { sx, sy, sr, sOwner, sLevel, sHp, gar } = this;
    const { x, y, px, py, vx, vy, owner, state, ustar, utgt, rho, rhoT, theta, omega, phase, amp, spd, launchAt, dead } = this;
    const ns = this.ns;
    const time = this.time, tick = this.tick;

    // stars: production, regen, contested flag
    const con = this.con, conPrev = this.conPrev, dive = this.dive;
    for (let s = 0; s < ns; s++) {
      conPrev[s] = con[s];
      let cnt = 0;
      for (let k = 0; k < GS; k++) if (gar[s * GS + k] > 0) cnt++;
      con[s] = cnt > 1 ? 1 : 0;
      const o = sOwner[s];
      {
        let H = 0;
        for (let k = 0; k < GS; k++) if (k !== o + 1) H += gar[s * GS + k];
        const D = gar[s * GS + o + 1];
        dive[s] = H > 0 && (D === 0 || H >= 5 * D + 8) ? 1 : 0;
      }
      const lv = sLevel[s];
      const mh = LV.maxHp[lv];
      if (sHp[s] < mh) sHp[s] = Math.min(mh, sHp[s] + mh * DT / 45);
      if (o >= 0 && gar[s * GS + o + 1] < LV.cap[lv]) {
        this.sAcc[s] += LV.rate[lv] * DT;
        while (this.sAcc[s] >= 1) {
          this.sAcc[s] -= 1;
          this.spawnOrbit(o, s, false);
        }
      }
    }

    // units
    const n0 = this.n;
    const lerpK = Math.min(1, 2.6 * DT);
    const steerK = Math.min(1, 3.2 * DT);
    for (let i = 0; i < n0; i++) {
      if (dead[i]) continue;
      px[i] = x[i]; py[i] = y[i];
      const st = state[i];
      if (st !== ST_FLY) {
        const s = ustar[i];
        const o = owner[i];
        const so = sOwner[s];
        if (st === ST_ORBIT) {
          if (o !== so) {
            // hostile in orbit: if nobody defends, dive in and land
            if (dive[s]) {
              rhoT[i] = sr[s] * 0.45;
              if (rho[i] < sr[s] + 3) {
                // land: one point of damage
                this.kill(i, false);
                if (this.recordEvents && this.kn < 4096) { const k = this.kn++; this.kx[k] = x[i]; this.ky[k] = y[i]; this.ko[k] = -2 - o; }
                sHp[s] -= 1;
                if (sHp[s] <= 0) this.capture(s, o);
                continue;
              }
            } else if (rhoT[i] < sr[s] + 5) this.assignBand(i, s);
          } else if (rhoT[i] < sr[s] + 5) this.assignBand(i, s);
          // a fight in orbit: everyone squeezes into one thin band so the colours actually meet
          if (con[s] && !(o !== so && dive[s])) { const f = phase[i] * 5.17; rhoT[i] = sr[s] + 9 + (f - Math.floor(f)) * 14; }
          else if (conPrev[s] && !con[s]) this.assignBand(i, s);
        }
        theta[i] += omega[i] * DT;
        rho[i] += (rhoT[i] - rho[i]) * lerpK;
        const rr = rho[i] + 2.2 * Math.sin(phase[i] + time * 1.1);
        const nx = sx[s] + Math.cos(theta[i]) * rr;
        const ny = sy[s] + Math.sin(theta[i]) * rr;
        vx[i] = (nx - x[i]) / DT; vy[i] = (ny - y[i]) / DT;
        x[i] = nx; y[i] = ny;
        if (st === ST_LAUNCH && tick >= launchAt[i]) {
          state[i] = ST_FLY;
          // keep tangential velocity, flight steering takes over
        }
      } else {
        const t = utgt[i];
        const dx = sx[t] - x[i], dy = sy[t] - y[i];
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < sr[t] + 17) {
          // arrive
          const o = owner[i];
          if (sOwner[t] === o && gar[t * GS + o + 1] >= LV.cap[sLevel[t]]) {
            // star is full: units feed the core
            this.kill(i, false);
            if (this.recordEvents && this.kn < 4096) { const k = this.kn++; this.kx[k] = x[i]; this.ky[k] = y[i]; this.ko[k] = -2 - o; }
            const lv = sLevel[t];
            if (lv < 4) {
              this.sCore[t] += 1;
              if (this.sCore[t] >= LV.core[lv]) {
                this.setLevel(t, lv + 1);
                this.emit({ t: 'levelup', star: t, owner: o, level: lv + 1 });
              }
            }
          } else {
            this.joinOrbit(i, t);
          }
          continue;
        }
        const ix = dx / d, iy = dy / d;
        let taper = (d - (sr[t] + 40)) / 140; taper = taper < 0 ? 0 : taper > 1 ? 1 : taper;
        const lat = amp[i] * Math.sin(phase[i] + time * 0.9 + d * 0.011) * taper;
        const tvx = ix * spd[i] - iy * lat, tvy = iy * spd[i] + ix * lat;
        vx[i] += (tvx - vx[i]) * steerK; vy[i] += (tvy - vy[i]) * steerK;
        x[i] += vx[i] * DT; y[i] += vy[i] * DT;
      }
    }

    // collisions: enemy units that touch cancel 1:1
    this.collide();

    // compaction
    this.compact();

    if ((tick % 6) === 0) this.computeStats();
    if ((tick % 15) === 0) this.checkEnd();
  }

  collide() {
    const { head, next, x, y, owner, dead, CS, gw, gh } = this;
    const n = this.n;
    head.fill(-1);
    const hit2 = HIT_R * HIT_R;
    const ox = 200, oy = 200; // grid margin (world coords may be slightly negative)
    for (let i = 0; i < n; i++) {
      if (dead[i]) continue;
      let cx = ((x[i] + ox) / CS) | 0, cy = ((y[i] + oy) / CS) | 0;
      if (cx < 1) cx = 1; else if (cx > gw - 2) cx = gw - 2;
      if (cy < 1) cy = 1; else if (cy > gh - 2) cy = gh - 2;
      const o = owner[i], xi = x[i], yi = y[i];
      let hitj = -1;
      for (let dy = -1; dy <= 1 && hitj < 0; dy++) {
        const row = (cy + dy) * gw + cx;
        for (let dx = -1; dx <= 1; dx++) {
          let j = head[row + dx];
          while (j >= 0) {
            if (owner[j] !== o && !dead[j]) {
              const ddx = x[j] - xi, ddy = y[j] - yi;
              if (ddx * ddx + ddy * ddy < hit2) { hitj = j; break; }
            }
            j = next[j];
          }
          if (hitj >= 0) break;
        }
      }
      if (hitj >= 0) {
        this.kill(i, true); this.kill(hitj, true); this.killsTotal += 2;
        continue;
      }
      const c = cy * gw + cx;
      next[i] = head[c]; head[c] = i;
    }
  }

  compact() {
    const dead = this.dead;
    let n = this.n;
    let i = 0;
    while (i < n) {
      if (dead[i]) {
        n--;
        if (i !== n) this.moveUnit(n, i);
        dead[n] = 0;
      } else i++;
    }
    this.n = n;
  }

  moveUnit(f, t) {
    this.x[t] = this.x[f]; this.y[t] = this.y[f]; this.px[t] = this.px[f]; this.py[t] = this.py[f];
    this.vx[t] = this.vx[f]; this.vy[t] = this.vy[f];
    this.owner[t] = this.owner[f]; this.state[t] = this.state[f];
    this.ustar[t] = this.ustar[f]; this.utgt[t] = this.utgt[f];
    this.rho[t] = this.rho[f]; this.rhoT[t] = this.rhoT[f]; this.theta[t] = this.theta[f]; this.omega[t] = this.omega[f];
    this.phase[t] = this.phase[f]; this.amp[t] = this.amp[f]; this.spd[t] = this.spd[f];
    this.launchAt[t] = this.launchAt[f]; this.dead[t] = this.dead[f];
  }

  computeStats() {
    const su = this.sideUnits, ss = this.sideStars, sp = this.sideProd;
    su.fill(0); ss.fill(0); sp.fill(0);
    const { n, owner } = this;
    for (let i = 0; i < n; i++) { const o = owner[i]; if (o >= 0) su[o]++; }
    for (let s = 0; s < this.ns; s++) {
      const o = this.sOwner[s];
      if (o >= 0) { ss[o]++; sp[o] += LV.rate[this.sLevel[s]]; }
    }
  }

  score(side) {
    this.computeStats();
    let sc = this.sideUnits[side];
    for (let s = 0; s < this.ns; s++) if (this.sOwner[s] === side) sc += 40 * this.sLevel[s] + 40;
    return sc;
  }

  checkEnd() {
    this.computeStats();
    let alive = 0, last = -1;
    for (let side = 0; side < this.nSides; side++) {
      const a = this.sideStars[side] > 0 || this.sideUnits[side] > 0;
      if (!a && this.sideAlive[side]) {
        this.sideAlive[side] = 0;
        this.emit({ t: 'eliminated', owner: side });
      }
      if (a) { alive++; last = side; }
    }
    if (alive <= 1) { this.winner = alive === 1 ? last : -1; this.ended = true; return; }
    if (this.time >= TIME_LIMIT) {
      let best = -1, bs = -1;
      for (let side = 0; side < this.nSides; side++) {
        if (!this.sideAlive[side]) continue;
        const sc = this.score(side);
        if (sc > bs) { bs = sc; best = side; }
      }
      this.winner = best; this.ended = true; this.timedOut = true;
    }
  }

  // What a player can see of units in flight: streams grouped by (owner, destination).
  fleets() {
    const { n, owner, state, utgt, ustar, x, y, launchAt } = this;
    const ns = this.ns;
    const map = new Map();
    for (let i = 0; i < n; i++) {
      const st = state[i];
      if (st === ST_ORBIT || this.dead[i]) continue;
      const o = owner[i], t = utgt[i];
      const key = (o + 1) * 64 + t;
      let f = map.get(key);
      if (!f) { f = { owner: o, tgt: t, n: 0, etaMin: 1e9, etaMax: 0, etaSum: 0, x: 0, y: 0 }; map.set(key, f); }
      const d = Math.hypot(this.sx[t] - x[i], this.sy[t] - y[i]) - this.sr[t];
      let eta = Math.max(0, d) / UNIT_SPEED;
      if (st === ST_LAUNCH) eta += Math.max(0, launchAt[i] - this.tick) * DT;
      f.n++; f.etaSum += eta; if (eta < f.etaMin) f.etaMin = eta; if (eta > f.etaMax) f.etaMax = eta;
      f.x += x[i]; f.y += y[i];
    }
    const out = [];
    for (const f of map.values()) { f.x /= f.n; f.y /= f.n; f.etaAvg = f.etaSum / f.n; out.push(f); }
    return out;
  }

  drainEvents() { const e = this.events; this.events = []; return e; }
}
