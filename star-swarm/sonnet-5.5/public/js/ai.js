// Computer opponents. They see what a player sees (star owners / levels / garrison numbers / the streams of
// units in flight) and act with human limits: a reaction delay, misjudged numbers, and a cap on how fast
// they may give orders (one star, one target, one of four amounts per order). Three levels differ in how
// they think — not in free units.
import { makeRng } from './rng.js';
import { LV, GS, UNIT_SPEED, LAUNCH_RATE } from './sim.js';

export const NOTCHES = [0.25, 0.5, 0.75, 1];
const SPEED = UNIT_SPEED * 0.95;
const HORIZON = 100;

export const AI_LEVELS = {
  easy: {
    think: 1.2, interval: 2.2, noise: 0.28, react: 2.0, notice: 0.4, maxSrc: 1, project: false, defend: true,
    reserve: 0.12, mistake: 0.22, margin: 1.0, logistics: false, topK: 3, minSend: 5, far: 800, farFactor: 1, revenge: 0, feint: 0, expo: 0.6, expoCap: 0.6,
  },
  medium: {
    think: 0.8, interval: 1.7, noise: 0.14, react: 1.1, notice: 0.65, maxSrc: 2, project: true, defend: true,
    reserve: 0.2, mistake: 0.1, margin: 1.1, logistics: true, topK: 2, minSend: 4, far: 900, farFactor: 1, revenge: 0.35, feint: 0, expo: 0.6, expoCap: 0.6,
  },
  hard: {
    think: 0.35, interval: 0.85, noise: 0.05, react: 0.35, notice: 0.9, maxSrc: 4, project: true, defend: true,
    reserve: 0.2, mistake: 0.035, margin: 1.12, logistics: true, topK: 1, minSend: 3, far: 1800, farFactor: 1, revenge: 0.5, feint: 0.22, expo: 0.4, expoCap: 0.45,
  },
};

// ---------------------------------------------------------------------------------------------
class RandomAI {
  constructor(side, sim, seed) {
    this.side = side; this.rng = makeRng(`rand:${seed}:${side}`);
    this.next = 1 + this.rng() * 1.5; this.interval = 0.9;
  }
  update(sim) {
    if (sim.time < this.next) return;
    this.next = sim.time + this.interval * (0.7 + this.rng() * 0.6);
    const mine = [];
    for (let s = 0; s < sim.ns; s++) if (sim.sOwner[s] === this.side && sim.gar[s * GS + this.side + 1] > 0) mine.push(s);
    if (!mine.length) return;
    const src = this.rng.pick(mine);
    let dst = this.rng.int(0, sim.ns - 1);
    if (dst === src) dst = (dst + 1) % sim.ns;
    sim.order(this.side, [src], dst, this.rng.pick(NOTCHES));
  }
}

// ---------------------------------------------------------------------------------------------
class Brain {
  constructor(kind, side, sim, seed) {
    this.kind = kind; this.P = AI_LEVELS[kind]; this.side = side;
    this.rng = makeRng(`ai:${seed}:${side}:${kind}`);
    this.greed = 0.85 + this.rng() * 0.35;       // how much it likes neutral stars
    this.aggr = 0.8 + this.rng() * 0.5;          // how much it likes fighting
    this.nextThink = 0.4 + this.rng() * 0.8;
    this.nextOrder = 0;
    this.queue = [];
    this.seen = new Map();                       // fleet key -> first time seen
    this.S = null;
    this.lastPlanKind = '';
    this.prevOwner = null; this.lostAt = new Map();
  }

  update(sim) {
    const t = sim.time, P = this.P;
    this.now = t;
    if (t >= this.nextThink) {
      this.nextThink = t + P.think * (0.8 + this.rng() * 0.4);
      this.think(sim);
    }
    if (this.queue.length && t >= this.nextOrder) {
      let k = -1;
      for (let i = 0; i < this.queue.length; i++) if (this.queue[i].at <= t) { k = i; break; }
      if (k >= 0) {
        const q = this.queue.splice(k, 1)[0];
        this.execute(sim, q);
      }
    }
  }

  execute(sim, q) {
    const me = this.side;
    if (!q.force && sim.sOwner[q.dst] === me && q.kind === 'expand') return;   // plan went stale
    const srcs = [];
    for (const a of q.srcs) if (sim.sOwner[a.s] === me && sim.gar[a.s * GS + me + 1] > 0) srcs.push(a.s);
    if (!srcs.length) return;
    let n = q.frac;
    if (this.rng() < this.P.mistake * 0.5) n = NOTCHES[Math.max(0, NOTCHES.indexOf(n) - 1)]; // misjudged amount
    sim.order(me, srcs, q.dst, n);
    // a drag through several stars costs a little extra time
    this.nextOrder = sim.time + this.P.interval * (0.85 + this.rng() * 0.35) + 0.2 * (srcs.length - 1);
  }

  // ---- perception ----
  observe(sim) {
    const me = this.side, P = this.P, rng = this.rng, ns = sim.ns;
    const S = [];
    for (let s = 0; s < ns; s++) {
      const o = sim.sOwner[s];
      const def = sim.gar[s * GS + o + 1];
      const pdef = (o === me) ? def : Math.max(0, Math.round(def * (1 + P.noise * rng.normal())));
      let mineOrbit = 0;
      if (o !== me) mineOrbit = sim.gar[s * GS + me + 1];
      S.push({
        id: s, x: sim.sx[s], y: sim.sy[s], r: sim.sr[s], level: sim.sLevel[s], owner: o,
        def: pdef, realDef: def, hp: sim.sHp[s], maxHp: LV.maxHp[sim.sLevel[s]], cap: LV.cap[sim.sLevel[s]],
        mineOrbit, avail: 0, inMine: 0, inHostile: [], exposure: 0,
      });
    }
    this.S = S;
    if (this.prevOwner) for (const a of S) if (this.prevOwner[a.id] === me && a.owner !== me) this.lostAt.set(a.id, sim.time);
    this.prevOwner = S.map((a) => a.owner);
    // fleets (with reaction delay / chance of noticing)
    const raw = sim.fleets();
    const fleets = [];
    const keep = new Set();
    for (const f of raw) {
      const key = f.owner * 100 + f.tgt;
      keep.add(key);
      if (!this.seen.has(key)) this.seen.set(key, sim.time);
      if (f.owner !== me) {
        if (sim.time - this.seen.get(key) < P.react) continue;
        if (rng() > P.notice) continue;
      }
      const nn = f.owner === me ? f.n : Math.max(1, Math.round(f.n * (1 + P.noise * 0.7 * rng.normal())));
      fleets.push({ owner: f.owner, tgt: f.tgt, n: nn, eta: f.etaAvg, etaMin: f.etaMin, etaMax: f.etaMax, x: f.x, y: f.y });
    }
    for (const k of this.seen.keys()) if (!keep.has(k)) this.seen.delete(k);
    for (const f of fleets) {
      if (f.owner === me) S[f.tgt].inMine += f.n; else S[f.tgt].inHostile.push(f);
    }
    this.fleets = fleets;
    // queued takes reduce what's available
    const queued = new Float32Array(ns);
    for (const q of this.queue) for (const a of q.srcs) queued[a.s] += a.take;
    // exposure: how much enemy force is near each star
    for (const a of S) {
      if (a.owner !== me) continue;
      let e = 0;
      for (const b of S) {
        if (b.owner < 0 || b.owner === me) continue;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < 560) e += b.def * (1 - d / 560) * P.expo;
      }
      a.exposure = e;
      const reserve = P.reserve * a.def + (P.defend ? Math.min(e, a.def * P.expoCap) : 0) + 2;
      a.avail = Math.max(0, a.def - reserve - queued[a.id]);
    }
    return S;
  }

  trav(a, b, n = 10) {
    const d = Math.hypot(a.x - b.x, a.y - b.y) - b.r - 17 - a.r - 6;
    return Math.max(0.4, d / SPEED) + 0.35 + Math.min(2, n / LAUNCH_RATE) * 0.5;
  }

  // units needed at star t, when arriving T seconds from now
  need(t, T) {
    const P = this.P, me = this.side;
    let D = t.def;
    if (t.owner >= 0 && P.project) D = Math.min(t.cap, D + LV.rate[t.level] * T * (t.owner === me ? 1 : 1));
    let allyIn = 0, thirdIn = 0;
    if (P.project) {
      for (const f of t.inHostile) {
        if (f.eta > T + 0.8) continue;
        if (f.owner === t.owner) allyIn += f.n; else thirdIn += f.n;
      }
    }
    D = Math.max(0, D + allyIn - thirdIn * 0.85);
    const hp = t.hp + (P.project ? t.maxHp / 45 * T : 0);
    const mine = 0.9 * (t.inMine + t.mineOrbit);
    // a fight is not instant: defenders keep being produced while the stream arrives
    const slack = P.project && t.owner >= 0 ? LV.rate[t.level] * 3 + 3 : 1;
    return Math.max(0, D + hp + 1.5 + slack - mine);
  }

  // ---- decision ----
  think(sim) {
    const P = this.P, me = this.side, rng = this.rng;
    const S = this.observe(sim);
    const mineStars = S.filter((s) => s.owner === me);
    if (!mineStars.length) return;
    if (this.queue.length >= (P.maxSrc > 2 ? 3 : 2)) return;

    let plan = null;
    if (P.defend && rng() < 0.97) plan = this.planDefense(S, mineStars);
    const att = this.planAttack(S, mineStars);
    if (!plan || (att && att.score > 1.6 * plan.score + 20 && plan.kind !== 'defend-urgent')) plan = att || plan;
    if (!plan && P.logistics) plan = this.planLogistics(S, mineStars);
    if (!plan) return;
    this.enqueue(sim, plan);
  }

  enqueue(sim, plan) {
    let tmax = 0;
    if (plan.decoy) {
      // a feint: a small stream at a neighbouring enemy star first, the real blow a moment later
      const d = plan.decoy;
      this.queue.push({ srcs: [{ s: d.s, take: d.take }], frac: 0.25, dst: d.t, at: sim.time, kind: 'feint', force: true });
      for (const a of plan.takes) a.T += 0;
      plan.lead = d.lead;
    }
    for (const a of plan.takes) if (a.T > tmax) tmax = a.T;
    plan.takes.sort((a, b) => b.T - a.T);
    const groups = [];
    for (const a of plan.takes) {
      const st = this.S[a.s];
      let frac = NOTCHES.find((x) => x * st.def >= a.take - 1e-6) || 1;
      if (st.def >= 0.7 * st.cap && frac < 0.5) frac = 0.5;      // full stars waste production: send more
      const delay = (plan.sync ? Math.min(8, tmax - a.T) : 0) + (plan.lead || 0);
      let g = groups.find((g) => g.frac === frac && Math.abs(g.delay - delay) < 1.4);
      if (!g) { g = { frac, delay, srcs: [] }; groups.push(g); }
      g.srcs.push({ s: a.s, take: a.take });
    }
    for (const g of groups) {
      this.queue.push({ srcs: g.srcs, frac: g.frac, dst: plan.t, at: sim.time + g.delay, kind: plan.kind, force: plan.kind !== 'expand' });
    }
  }

  planAttack(S, mine) {
    const P = this.P, me = this.side, rng = this.rng;
    const cands = [];
    // who is the strongest rival (to pick on the leader a bit)
    const power = new Float32Array(8);
    for (const s of S) if (s.owner >= 0) power[s.owner] += s.level * 20 + s.def;
    let top = 0; for (let i = 0; i < 8; i++) if (i !== me && power[i] > top) top = power[i];
    for (const t of S) {
      if (t.owner === me) continue;
      // sources by travel time
      const srcs = [];
      for (const s of mine) {
        if (s.avail < P.minSend) continue;
        const d = Math.hypot(s.x - t.x, s.y - t.y);
        if (d > P.far) continue;
        srcs.push({ s, T: this.trav(s, t, s.avail), a: s.avail });
      }
      if (!srcs.length) continue;
      srcs.sort((a, b) => a.T - b.T);
      let F = 0, used = [], req = 0, ok = false;
      for (const c of srcs) {
        if (used.length >= P.maxSrc) break;
        used.push(c); F += c.a;
        req = this.need(t, c.T) * P.margin;
        if (F >= req + 1) { ok = true; break; }
      }
      if (!ok) continue;
      if (req <= 2) continue;   // already covered by units on their way
      // assign takes: nearest first, minimal
      let left = req + 1;
      const takes = [];
      for (const c of used) {
        const take = Math.min(c.a, left);
        if (take < 1) continue;
        takes.push({ s: c.s.id, take: Math.ceil(take), T: c.T });
        left -= take;
        if (left <= 0) break;
      }
      if (!takes.length) continue;
      const Tmax = Math.max(...takes.map((x) => x.T));
      const cost = Math.max(4, req);
      const rate = LV.rate[t.level];
      let gain;
      if (t.owner < 0) gain = (rate * Math.max(0, HORIZON - Tmax) + 22 * t.level) * this.greed;
      else gain = (1.7 * rate * Math.max(0, HORIZON - Tmax) + 30 * t.level + 0.6 * t.def) * this.aggr * (1 + 0.25 * (power[t.owner] / (top + 1)));
      const lost = this.lostAt.get(t.id);
      if (lost !== undefined && sim_time_ok(this, lost)) gain *= 1 + P.revenge;
      let score = (gain - cost * 0.8) / (1 + Tmax / 10);
      if (score <= 0) continue;
      // a fortress full of fresh units is a bad idea unless clearly overpowered
      if (t.owner >= 0 && P.project && req > 0.8 * F) score *= 0.7;
      cands.push({ kind: t.owner < 0 ? 'expand' : 'attack', t: t.id, takes, score, sync: takes.length > 1 });
    }
    if (!cands.length) return null;
    cands.sort((a, b) => b.score - a.score);
    let k = 0;
    if (P.topK > 1) k = Math.min(cands.length - 1, rng.int(0, P.topK - 1));
    if (rng() < P.mistake && cands.length > 1) k = Math.min(cands.length - 1, 1 + rng.int(0, 2));
    const pick = cands[k];
    if (P.feint && pick.kind === 'attack' && pick.takes.length >= 2 && rng() < P.feint) {
      const tgt = S[pick.t];
      let X = null, bd = 1e9;
      for (const o of S) {
        if (o.owner !== tgt.owner || o.id === tgt.id || o.def < 12) continue;
        const d = Math.hypot(o.x - tgt.x, o.y - tgt.y);
        if (d < 420 && d < bd) { bd = d; X = o; }
      }
      const src = pick.takes.map((t) => S[t.s]).sort((a, b) => b.avail - a.avail)[0];
      if (X && src && src.avail > 40) pick.decoy = { t: X.id, s: src.id, take: Math.max(8, Math.round(src.avail * 0.12)), lead: 2.2 + rng() * 1.2 };
    }
    return pick;
  }

  planDefense(S, mine) {
    const P = this.P, me = this.side;
    let best = null;
    for (const s of mine) {
      if (!s.inHostile.length) continue;
      // simulate the fight at s
      const fl = s.inHostile.filter((f) => f.owner !== me).sort((a, b) => a.etaMin - b.etaMin);
      if (!fl.length) continue;
      let bal = s.def + s.hp * 0.7, prevT = 0, minBal = bal, dead = fl[0].etaMin;
      let lastT = 0;
      for (const f of fl) {
        const t = f.etaMin;
        bal += LV.rate[s.level] * Math.max(0, t - prevT);
        prevT = Math.max(prevT, t);
        bal -= f.n;
        if (bal < minBal) { minBal = bal; dead = t; }
        lastT = t;
      }
      bal = minBal + s.inMine;
      if (bal > 2) continue;
      const deficit = -bal + 4;
      // gather reinforcements that arrive before the enemy
      const srcs = [];
      for (const o of mine) {
        if (o.id === s.id || o.avail < P.minSend) continue;
        const T = this.trav(o, s, o.avail);
        if (T > dead + 0.2) continue;
        srcs.push({ s: o, T, a: o.avail });
      }
      srcs.sort((a, b) => a.T - b.T);
      let left = deficit; const takes = [];
      for (const c of srcs) {
        if (takes.length >= P.maxSrc) break;
        const take = Math.min(c.a, left);
        if (take < 1) continue;
        takes.push({ s: c.s.id, take: Math.ceil(take), T: c.T });
        left -= take;
        if (left <= 0) break;
      }
      if (!takes.length) continue;
      // only worth it if we actually save the star (or most of it)
      if (left > deficit * 0.5) continue;
      const value = (s.level * 30 + s.def * 0.6 + 20) / (1 + dead / 20);
      if (!best || value > best.score) best = { kind: 'defend', t: s.id, takes, score: value, sync: false };
    }
    return best;
  }

  planLogistics(S, mine) {
    const P = this.P, me = this.side;
    // 1. capped stars: feed a full star or reinforce the frontier
    let best = null;
    for (const s of mine) {
      if (s.def < s.cap * 0.82 || s.avail < 20) continue;
      let tgt = null, tv = -1;
      for (const o of mine) {
        if (o.id === s.id) continue;
        let v = 0;
        if (o.def >= o.cap * 0.85 && o.level < 4) v = 100 + o.level * 10 - this.trav(s, o) * 2;   // feed the core
        else if (o.def < o.cap * 0.6) v = o.exposure * 0.5 + 10 - this.trav(s, o) * 2;           // reinforce front
        if (v > tv) { tv = v; tgt = o; }
      }
      if (tgt && tv > 5) {
        const sc = tv;
        if (!best || sc > best.score) best = { kind: 'logistics', t: tgt.id, takes: [{ s: s.id, take: Math.ceil(s.avail * 0.6), T: this.trav(s, tgt) }], score: sc, sync: false };
      }
    }
    if (best) return best;
    // 2. move idle units from safe stars to exposed ones
    if (this.rng() < 0.4) {
      let src = null;
      for (const s of mine) if (s.exposure < 8 && s.avail > 30 && (!src || s.avail > src.avail)) src = s;
      let dst = null;
      for (const o of mine) if (src && o.id !== src.id && o.exposure > 25 && o.def < o.cap * 0.5 && (!dst || o.exposure > dst.exposure)) dst = o;
      if (src && dst) return { kind: 'logistics', t: dst.id, takes: [{ s: src.id, take: Math.ceil(src.avail * 0.5), T: this.trav(src, dst) }], score: 1, sync: false };
    }
    return null;
  }
}

function sim_time_ok(ai, lostAt) { return ai.now - lostAt < 30; }

export function makeAI(kind, side, sim, seed) {
  kind = String(kind).toLowerCase().trim();
  if (kind === 'random') return new RandomAI(side, sim, seed);
  return new Brain(kind in AI_LEVELS ? kind : 'medium', side, sim, seed);
}
