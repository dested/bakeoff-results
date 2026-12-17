// Swarmlight simulation. Deterministic, DOM-free; runs in the browser and in Node.
// Every unit is a real particle with position and velocity. Units meet and cancel one for one.
import { RNG } from './rng.js';

export const DT = 1 / 30;
export const MAXU = 24000;
export const MAXO = 7; // owner 0 = neutral, 1..6 players

const US = 3; // unit scale: every count in the game (production, costs, garrisons) is multiplied by this

export const CFG = {
  speed: 82,          // travel speed (world units / s)
  orbitSpeed: 30,     // tangential speed while orbiting
  engageR: 12,        // distance at which enemy units notice each other in flight
  killR: 5,
  chaseSpeed: 150,
  diveSpeed: 115,
  prodPerLevel: 0.9 * US,  // units per second per star level
  capBase: 30 * US, capPerLevel: 40 * US,
  upgradeCost: [0, 30 * US, 60 * US, 1e9],
  hpPerLevel: 12 * US,
  claimBase: 6 * US, claimPerSize: 4 * US,
  pairRate: 0.07,     // fraction of the smaller side engaged per tick in a star battle
  maxDivePerTick: 3 * US,
  unitScale: US,      // map garrisons are written in base units and multiplied by this
  regenPerSec: 0.5 * US,
  claimDecayPerSec: 0.5 * US,
  maxSeconds: 1200,
};

export const ST_FREE = 0, ST_ORBIT = 1, ST_TRAVEL = 2, ST_ENGAGED = 3, ST_DIVE = 4, ST_INVEST = 5;

export const coreR = (size) => 8 + 5 * size;
export const orbitR = (size) => coreR(size) * 1.5 + 9;
export const prodRate = (level) => CFG.prodPerLevel * level;
export const capOf = (level) => CFG.capBase + CFG.capPerLevel * level;
export const hpMax = (level) => CFG.hpPerLevel * level;
export const claimCost = (size) => CFG.claimBase + CFG.claimPerSize * size;
export const upgradeCost = (level) => CFG.upgradeCost[level];

export class Sim {
  constructor(map, opts = {}) {
    this.rng = new RNG((map.seed ?? 1) + ':sim');
    this.time = 0;
    this.tick = 0;
    this.players = map.players; // number of players
    this.bounds = map.bounds;   // {x0,y0,x1,y1}
    this.keepPrev = !!opts.keepPrev;
    this.recordFx = !!opts.recordFx;
    this.events = [];
    this.fxN = 0; this.fxX = new Float32Array(4096); this.fxY = new Float32Array(4096); this.fxO = new Uint8Array(4096); this.fxK = new Uint8Array(4096);
    const N = MAXU;
    this.u = {
      x: new Float32Array(N), y: new Float32Array(N), vx: new Float32Array(N), vy: new Float32Array(N),
      px: new Float32Array(N), py: new Float32Array(N),
      own: new Uint8Array(N), st: new Uint8Array(N), ps: new Uint8Array(N), star: new Int16Array(N), foe: new Int32Array(N),
      ang: new Float32Array(N), orad: new Float32Array(N), sd: new Float32Array(N), lat: new Float32Array(N), age: new Float32Array(N),
    };
    this.hi = 0; this.free = []; this.count = 0;
    this.unitsOf = new Int32Array(MAXO);
    this.starsOf = new Int32Array(MAXO);
    this.prodOf = new Float32Array(MAXO);
    this.orders = new Int32Array(MAXO);
    this.alive = new Uint8Array(MAXO);
    for (let p = 1; p <= this.players; p++) this.alive[p] = 1;
    this.winner = -1;
    this.stars = map.stars.map((m, id) => {
      const size = m.size;
      const s = {
        id, x: m.x, y: m.y, size, maxLevel: size, level: Math.min(size, m.level || 1), owner: m.owner || 0,
        hp: 0, claim: 0, claimBy: 0, upProg: 0, prodAcc: 0, regenAcc: 0, decayAcc: 0,
        cr: coreR(size), or: orbitR(size), dir: (id * 7919 + 3) % 2 ? 1 : -1,
        cnt: new Int32Array(MAXO), divers: new Int32Array(MAXO), investing: 0, pop: 0,
        presentMask: 0, lists: null, needList: false, contested: false, capturedAt: -99, lastHit: -99,
      };
      s.hp = s.owner ? hpMax(s.level) : 0;
      return s;
    });
    // initial garrisons
    for (const [id, m] of map.stars.entries()) {
      const s = this.stars[id];
      const n = Math.round((m.units ?? (m.owner ? 0 : m.garrison || 0)) * CFG.unitScale);
      for (let k = 0; k < n; k++) this.spawn(s, s.owner, true);
    }
    // grid for in-flight encounters
    const b = this.bounds;
    this.cell = 24;
    this.gx0 = b.x0 - 200; this.gy0 = b.y0 - 200;
    this.gw = Math.ceil((b.x1 - b.x0 + 400) / this.cell); this.gh = Math.ceil((b.y1 - b.y0 + 400) / this.cell);
    this.cellStart = new Int32Array(this.gw * this.gh + 1);
    this.cellItems = new Int32Array(N);
    this.unitCell = new Int32Array(N);
    // initial swarm counts, so the very first frame (before any tick) shows the real numbers
    for (let i = 0; i < this.hi; i++) if (this.u.st[i] === ST_ORBIT) { this.stars[this.u.star[i]].cnt[this.u.own[i]]++; this.unitsOf[this.u.own[i]]++; }
    for (const s of this.stars) { let m = 0; for (let o = 0; o < MAXO; o++) if (s.cnt[o] > 0) m |= 1 << o; s.presentMask = m; }
    this.recount();
  }

  // ---------- unit management ----------
  alloc() {
    if (this.free.length) return this.free.pop();
    if (this.hi >= MAXU) return -1;
    return this.hi++;
  }
  kill(i) {
    const u = this.u;
    u.st[i] = ST_FREE; this.free.push(i); this.count--;
  }
  spawn(s, owner, scatter) {
    const i = this.alloc();
    if (i < 0) return -1;
    const u = this.u, r = this.rng;
    const a = r.next() * Math.PI * 2;
    u.own[i] = owner; u.st[i] = ST_ORBIT; u.star[i] = s.id; u.foe[i] = -1;
    u.sd[i] = r.next(); u.orad[i] = r.next(); u.lat[i] = r.next() * 2 - 1; u.age[i] = 0;
    u.ang[i] = a;
    const rr = scatter ? s.or + u.orad[i] * 14 : s.cr * 0.8;
    u.x[i] = s.x + Math.cos(a) * rr; u.y[i] = s.y + Math.sin(a) * rr;
    u.vx[i] = Math.cos(a) * 25; u.vy[i] = Math.sin(a) * 25;
    u.px[i] = u.x[i]; u.py[i] = u.y[i];
    this.count++;
    return i;
  }

  fx(x, y, o, kind) {
    if (!this.recordFx || this.fxN >= 4096) return;
    const k = this.fxN++;
    this.fxX[k] = x; this.fxY[k] = y; this.fxO[k] = o; this.fxK[k] = kind;
  }
  emit(e) { if (this.recordFx) this.events.push(e); }

  investNeeded(s) {
    if (s.owner === 0 || s.level >= s.maxLevel) return 0;
    let need = -s.upProg;
    for (let L = s.level; L < s.maxLevel; L++) need += upgradeCost(L);
    return need - s.investing;
  }
  siegeNeeded(s, p) {
    let need = 0;
    if (s.owner > 0) need += s.hp + claimCost(s.size);
    else if (s.claimBy === p) need += claimCost(s.size) - s.claim;
    else need += claimCost(s.size) + s.claim;
    return need - s.divers[p];
  }

  // ---------- orders ----------
  // Send `frac` of player p's orbiting units at each source star toward target.
  // Source == target means: pour units into your own star to make it stronger.
  order(p, sources, target, frac) {
    if (this.winner >= 0 || !this.alive[p]) return 0;
    const T = this.stars[target];
    if (!T || !(frac > 0)) return 0;
    frac = Math.min(1, frac);
    const u = this.u;
    let total = 0;
    const seen = new Set();
    for (const sid of sources) {
      if (seen.has(sid)) continue; seen.add(sid);
      const S = this.stars[sid];
      if (!S) continue;
      const list = [];
      for (let i = 0; i < this.hi; i++) if (u.st[i] === ST_ORBIT && u.own[i] === p && u.star[i] === sid) list.push(i);
      if (!list.length) continue;
      let k = Math.round(list.length * frac);
      if (k === 0) k = 1;
      if (sid === target) {
        if (T.owner !== p) continue;
        k = Math.min(k, this.investNeeded(T));
        if (k <= 0) continue;
        for (let j = 0; j < k; j++) { const i = list[j]; u.st[i] = ST_INVEST; u.age[i] = 0; T.investing++; }
        total += k;
        continue;
      }
      // the front of the swarm leaves first
      const dx = T.x - S.x, dy = T.y - S.y;
      if (k < list.length) {
        list.sort((a, b) => ((u.x[b] - S.x) * dx + (u.y[b] - S.y) * dy) - ((u.x[a] - S.x) * dx + (u.y[a] - S.y) * dy));
      }
      for (let j = 0; j < k; j++) {
        const i = list[j];
        u.st[i] = ST_TRAVEL; u.star[i] = target; u.lat[i] = this.rng.next() * 2 - 1;
      }
      total += k;
      this.emit({ type: 'send', p, from: sid, to: target, n: k });
    }
    if (total > 0) this.orders[p]++;
    return total;
  }

  // ---------- simulation step ----------
  step() {
    const u = this.u, stars = this.stars, dt = DT, rng = this.rng;
    const hi = this.hi;
    this.time += dt; this.tick++;
    if (this.keepPrev) { u.px.set(u.x.subarray(0, hi)); u.py.set(u.y.subarray(0, hi)); }
    this.fxN = 0;

    // (the very first tick spreads orbits as if empty; kept so recorded matches replay identically)
    for (const s of stars) { s.pop = 0; if (this.tick > 1) for (let o = 0; o < MAXO; o++) s.pop += s.cnt[o]; s.cnt.fill(0); }
    const unitsOf = this.unitsOf; unitsOf.fill(0);
    const sp = CFG.speed, killR2 = CFG.killR * CFG.killR;

    for (let i = 0; i < hi; i++) {
      const st = u.st[i];
      if (st === ST_FREE) continue;
      const own = u.own[i];
      unitsOf[own]++;
      u.age[i] += dt;
      let x = u.x[i], y = u.y[i], vx = u.vx[i], vy = u.vy[i];
      if (st === ST_ORBIT) {
        const s = stars[u.star[i]];
        const sd = u.sd[i];
        const R = s.or + u.orad[i] * (5 + Math.sqrt(s.pop) * 1.5);
        const w = s.dir * CFG.orbitSpeed * (0.75 + 0.5 * sd) / R;
        const a = (u.ang[i] += w * dt);
        const ca = Math.cos(a), sa = Math.sin(a);
        const tx = s.x + ca * R, ty = s.y + sa * R;
        const dvx = (tx - x) * 3.2 - sa * w * R, dvy = (ty - y) * 3.2 + ca * w * R;
        const k = 0.22;
        vx += (dvx - vx) * k; vy += (dvy - vy) * k;
        const m2 = vx * vx + vy * vy;
        if (m2 > 140 * 140) { const m = 140 / Math.sqrt(m2); vx *= m; vy *= m; }
        s.cnt[own]++;
      } else if (st === ST_TRAVEL) {
        const t = stars[u.star[i]];
        const dx = t.x - x, dy = t.y - y;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d < t.or + 3) {
          this.arrive(i, t);
          u.x[i] = x; u.y[i] = y;
          continue;
        }
        const nx = dx / d, ny = dy / d;
        const lw = u.lat[i] * Math.min(t.or * 0.9, d * 0.3);
        let ax = dx - ny * lw, ay = dy + nx * lw;
        const al = Math.sqrt(ax * ax + ay * ay) || 1;
        const spd = sp * (0.94 + 0.12 * u.sd[i]);
        ax = ax / al * spd; ay = ay / al * spd;
        const k = 0.09;
        vx += (ax - vx) * k; vy += (ay - vy) * k;
      } else if (st === ST_ENGAGED) {
        const f = u.foe[i];
        if (u.st[f] !== ST_ENGAGED || u.foe[f] !== i) {
          u.st[i] = u.ps[i]; u.foe[i] = -1;
          if (u.st[i] !== ST_TRAVEL) u.st[i] = ST_ORBIT;
        } else {
          const dx = u.x[f] - x, dy = u.y[f] - y;
          const d2 = dx * dx + dy * dy;
          if (d2 < killR2 || u.age[i] > 3) {
            const mx = (x + u.x[f]) * 0.5, my = (y + u.y[f]) * 0.5;
            this.fx(mx, my, own, 0); this.fx(mx, my, u.own[f], 0);
            this.kill(i); this.kill(f);
            unitsOf[own]--;
            if (f < i) unitsOf[u.own[f]]--; // f was already counted this tick
            continue;
          }
          const d = Math.sqrt(d2);
          const cs = CFG.chaseSpeed;
          const k = 0.25;
          vx += (dx / d * cs - vx) * k; vy += (dy / d * cs - vy) * k;
        }
      } else { // DIVE or INVEST
        const s = stars[u.star[i]];
        const dx = s.x - x, dy = s.y - y;
        const d2 = dx * dx + dy * dy;
        if (d2 < s.cr * s.cr * 0.45 || u.age[i] > 3) {
          if (st === ST_DIVE) this.impactSiege(i, s); else this.impactInvest(i, s);
          if (u.st[i] === ST_FREE) { unitsOf[own]--; continue; }
        } else {
          const d = Math.sqrt(d2);
          const ds = CFG.diveSpeed;
          // spiral in: mostly radial with a swirl
          const tx = dx / d, ty = dy / d;
          const sw = 0.6 * s.dir * Math.min(1, (d - s.cr * 0.5) / s.or);
          const k = 0.2;
          vx += ((tx - ty * sw) * ds - vx) * k; vy += ((ty + tx * sw) * ds - vy) * k;
        }
      }
      u.vx[i] = vx; u.vy[i] = vy;
      u.x[i] = x + vx * dt; u.y[i] = y + vy * dt;
    }

    this.encounters();
    this.starLogic();
    if (this.tick % 10 === 0) this.recount(true);
  }

  arrive(i, t) {
    const u = this.u;
    const own = u.own[i];
    u.st[i] = ST_ORBIT; u.star[i] = t.id;
    u.ang[i] = Math.atan2(u.y[i] - t.y, u.x[i] - t.x);
    // arrivals always join the swarm around the star (reinforce, besiege or claim);
    // pouring units INTO your own star to grow it is an explicit order (send a star to itself).
    t.cnt[own]++;
  }

  impactSiege(i, s) {
    const u = this.u, p = u.own[i];
    s.divers[p]--;
    if (s.owner === p) { u.st[i] = ST_ORBIT; return; }
    this.fx(s.x, s.y, p, 1);
    s.lastHit = this.time;
    if (s.owner > 0) {
      s.hp -= 1;
      if (s.hp <= 0) {
        const prev = s.owner;
        s.owner = 0; s.level = Math.max(1, s.level - 1); s.upProg = 0; s.hp = 0;
        s.claimBy = p; s.claim = 0; s.prodAcc = 0;
        this.emit({ type: 'neutral', star: s.id, prev, by: p });
      }
    } else {
      if (s.claimBy === p || s.claim <= 0) {
        s.claimBy = p; s.claim++;
        if (s.claim >= claimCost(s.size)) {
          s.owner = p; s.claim = 0; s.claimBy = 0; s.hp = hpMax(s.level); s.prodAcc = 0; s.capturedAt = this.time;
          this.emit({ type: 'capture', star: s.id, owner: p });
        }
      } else s.claim--;
    }
    this.kill(i);
  }

  impactInvest(i, s) {
    const u = this.u, p = u.own[i];
    s.investing--;
    if (s.owner === p && s.level < s.maxLevel) {
      s.upProg++;
      this.fx(s.x, s.y, p, 2);
      if (s.upProg >= upgradeCost(s.level)) {
        s.level++; s.upProg = 0; s.hp = hpMax(s.level);
        this.emit({ type: 'upgrade', star: s.id, level: s.level, owner: p });
      }
      this.kill(i);
    } else {
      u.st[i] = ST_ORBIT;
    }
  }

  engage(i, j) {
    const u = this.u;
    u.ps[i] = u.st[i]; u.ps[j] = u.st[j];
    u.st[i] = ST_ENGAGED; u.st[j] = ST_ENGAGED;
    u.foe[i] = j; u.foe[j] = i;
    u.age[i] = 0; u.age[j] = 0;
  }

  // Units in flight that pass close to enemy units (in flight or orbiting) meet them.
  encounters() {
    const u = this.u, hi = this.hi, cell = this.cell, gw = this.gw, gh = this.gh;
    const cs = this.cellStart, items = this.cellItems, uc = this.unitCell;
    cs.fill(0);
    let anyTravel = false;
    for (let i = 0; i < hi; i++) {
      const st = u.st[i];
      if ((st !== ST_ORBIT && st !== ST_TRAVEL) || u.own[i] === 0) { uc[i] = -1; continue; }
      if (st === ST_TRAVEL) anyTravel = true;
      let cx = ((u.x[i] - this.gx0) / cell) | 0, cy = ((u.y[i] - this.gy0) / cell) | 0;
      if (cx < 0) cx = 0; else if (cx >= gw) cx = gw - 1;
      if (cy < 0) cy = 0; else if (cy >= gh) cy = gh - 1;
      const c = cy * gw + cx;
      uc[i] = c; cs[c + 1]++;
    }
    if (!anyTravel) return;
    const nc = gw * gh;
    for (let c = 0; c < nc; c++) cs[c + 1] += cs[c];
    const fill = this._fill || (this._fill = new Int32Array(nc + 1));
    fill.set(cs);
    for (let i = 0; i < hi; i++) { const c = uc[i]; if (c >= 0) items[fill[c]++] = i; }
    const r2 = CFG.engageR * CFG.engageR;
    for (let i = 0; i < hi; i++) {
      if (u.st[i] !== ST_TRAVEL || uc[i] < 0) continue;
      const own = u.own[i], x = u.x[i], y = u.y[i];
      const c = uc[i], cx = c % gw, cy = (c / gw) | 0;
      let found = -1, best = r2;
      for (let yy = cy - 1; yy <= cy + 1; yy++) {
        if (yy < 0 || yy >= gh) continue;
        for (let xx = cx - 1; xx <= cx + 1; xx++) {
          if (xx < 0 || xx >= gw) continue;
          const cc = yy * gw + xx;
          for (let k = cs[cc], e = cs[cc + 1]; k < e; k++) {
            const j = items[k];
            const sj = u.st[j];
            if ((sj !== ST_ORBIT && sj !== ST_TRAVEL) || u.own[j] === own) continue;
            const dx = u.x[j] - x, dy = u.y[j] - y, d2 = dx * dx + dy * dy;
            if (d2 < best) { best = d2; found = j; }
          }
        }
      }
      if (found >= 0) {
        if (u.st[found] === ST_ORBIT) { const s = this.stars[u.star[found]]; s.cnt[u.own[found]]--; }
        this.engage(i, found);
      }
    }
  }

  starLogic() {
    const stars = this.stars, u = this.u, dt = DT, rng = this.rng;
    let needLists = false;
    for (const s of stars) {
      let mask = 0, nOwners = 0;
      for (let o = 0; o < MAXO; o++) if (s.cnt[o] > 0) { mask |= 1 << o; nOwners++; }
      s.presentMask = mask;
      s.contested = nOwners > 1;
      s.needList = false;
      if (nOwners > 1) { s.needList = true; needLists = true; }
      else if (nOwners === 1) {
        let p = 0; while (!(mask & (1 << p))) p++;
        if (p !== s.owner && p !== 0 && this.siegeNeeded(s, p) > 0) { s.needList = true; needLists = true; }
      }
    }
    if (needLists) {
      for (const s of stars) if (s.needList) {
        if (!s.lists) s.lists = Array.from({ length: MAXO }, () => []);
        for (let o = 0; o < MAXO; o++) s.lists[o].length = 0;
      }
      for (let i = 0; i < this.hi; i++) {
        if (u.st[i] !== ST_ORBIT) continue;
        const s = stars[u.star[i]];
        if (s.needList) s.lists[u.own[i]].push(i);
      }
      for (const s of stars) {
        if (!s.needList) continue;
        const L = s.lists;
        if (s.contested) {
          // star battle: pair up units of different colours
          let a = -1, b = -1;
          const pickTop = () => {
            a = -1; b = -1;
            for (let o = 0; o < MAXO; o++) {
              const n = L[o].length; if (!n) continue;
              if (a < 0 || n > L[a].length) { b = a; a = o; } else if (b < 0 || n > L[b].length) b = o;
            }
          };
          pickTop();
          if (b < 0) continue;
          let pairs = Math.ceil(L[b].length * CFG.pairRate);
          while (pairs-- > 0) {
            pickTop();
            if (b < 0) break;
            const la = L[a], lb = L[b];
            const ia = rng.int(la.length), ib = rng.int(lb.length);
            const i = la[ia], j = lb[ib];
            la[ia] = la[la.length - 1]; la.pop();
            lb[ib] = lb[lb.length - 1]; lb.pop();
            this.engage(i, j);
            s.cnt[u.own[i]]--; s.cnt[u.own[j]]--;
          }
        } else {
          // siege: the only colour here dives into the star
          let p = 0; while (!(s.presentMask & (1 << p))) p++;
          let need = this.siegeNeeded(s, p);
          const lst = L[p];
          let k = Math.min(need, CFG.maxDivePerTick, lst.length);
          while (k-- > 0) {
            const idx = rng.int(lst.length), i = lst[idx];
            lst[idx] = lst[lst.length - 1]; lst.pop();
            u.st[i] = ST_DIVE; u.age[i] = 0; s.divers[p]++; s.cnt[p]--;
          }
        }
      }
    }
    // production, regeneration, decay
    for (const s of stars) {
      const o = s.owner;
      if (o > 0) {
        s.prodAcc += prodRate(s.level) * dt;
        const cap = capOf(s.level);
        while (s.prodAcc >= 1) {
          s.prodAcc -= 1;
          if (s.cnt[o] < cap && this.spawn(s, o, false) >= 0) s.cnt[o]++;
        }
        const enemies = s.presentMask & ~(1 << o);
        if (!enemies && s.hp < hpMax(s.level)) {
          s.regenAcc += CFG.regenPerSec * dt;
          if (s.regenAcc >= 1) { s.regenAcc -= 1; s.hp++; }
        }
      } else if (s.claim > 0 && !s.cnt[s.claimBy] && !s.divers[s.claimBy]) {
        s.decayAcc += CFG.claimDecayPerSec * dt;
        if (s.decayAcc >= 1) { s.decayAcc -= 1; s.claim--; if (s.claim <= 0) { s.claim = 0; s.claimBy = 0; } }
      }
    }
  }

  recount(checkWin) {
    this.starsOf.fill(0); this.prodOf.fill(0);
    for (const s of this.stars) if (s.owner) { this.starsOf[s.owner]++; this.prodOf[s.owner] += prodRate(s.level); }
    if (!checkWin || this.winner >= 0) return;
    let aliveN = 0, last = -1;
    for (let p = 1; p <= this.players; p++) {
      if (!this.alive[p]) continue;
      if (this.starsOf[p] === 0 && this.unitsOf[p] === 0) {
        this.alive[p] = 0;
        this.emit({ type: 'eliminated', p });
      } else { aliveN++; last = p; }
    }
    if (aliveN <= 1) { this.winner = Math.max(0, last); this.emit({ type: 'win', p: this.winner }); }
    else if (this.tick >= Math.round(CFG.maxSeconds / DT) && !this.noTimeLimit) {
      // time limit: strongest remaining colour wins
      let best = -1, bs = -1;
      for (let p = 1; p <= this.players; p++) if (this.alive[p]) {
        const sc = this.unitsOf[p] + 40 * this.prodOf[p];
        if (sc > bs) { bs = sc; best = p; }
      }
      this.winner = best; this.emit({ type: 'win', p: best, timeout: true });
    }
  }

  // Strength summary used by UI and film camera.
  strength(p) { return this.unitsOf[p] + 30 * this.prodOf[p]; }
}
