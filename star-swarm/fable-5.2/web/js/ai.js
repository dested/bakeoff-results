// MURMUR — computer opponents.
// Every kind reads only what is on screen (star states, where units are and where they are heading)
// and gives at most one order per PACE seconds, with a HAND delay between deciding and the order landing.
// easy / medium / hard differ in how they think; nobody gets free units or faster hands.
import { SPEED, MAXS, FRACS, SIZES, UNIT, BREAK_CLAIM, starProd, starMaxHp, mulberry32 } from './sim.js';
const U = UNIT; // every absolute unit count below is in multiples of this, so the thinking is scale-free

export const PACE = 0.5;   // seconds between orders (all kinds, including random)
export const HAND = 0.28;  // seconds between deciding and the order taking effect
// tuning (found by tools/eval.mjs; see tools/trace.mjs and tools/why.mjs)
const K1 = 0.2;    // extra appetite for stars of a weaker side (3+ sides)
const K2 = 0;      // share of the whole board a leader needs before everyone leans on it
const KG = 0.1;    // grudge: hit back at whoever is hitting me
const KP = 0.75;   // a side below this share of my strength is prey
const KW = 2.5, KO = 0.5; // with prey in sight: weight on its stars / on everybody else's
const KN = 0.2;    // extra force per unit of enemy stacks near the target (can I keep it?)
const KD = 0.1;    // standing guard per unit of nearby enemy stacks (low: reinforce on sight instead)
const KD3 = 0.1;   // the same with three or more sides alive
const GI3 = 1, FI3 = 0; // three or more sides: rear stars pay for growth in instalments (front stars too if FI3)
const MS3 = 2;     // three or more sides, while growing: at most this many stars join an attack that is not on prey
const BC = 1.15;   // while growing (3+ sides): only take stars costing less than this × their siege tax
const BG = 1.6;    // while growing: extra weight on levelling up
const BM = 0, MM = 1.14, BL = 3, BR = 0, PL = 0, GI = 0, KB = 0; // experiments left switched off

function dist(a, b) { const dx = a.x - b.x, dy = a.y - b.y; return Math.sqrt(dx * dx + dy * dy); }

export class Player {
  constructor(kind, side, sim, seed) {
    this.kind = kind; this.side = side; this.sim = sim;
    this.rng = mulberry32((seed ^ (side * 0x51ed27 + 77)) >>> 0);
    this.next = 0.6 + this.rng() * PACE;
    this.pending = null;
    this.op = null;
    this.onIntent = null; // (order) => void, for the ghost cursor
    this.focusUntil = 0;
    this.grudge = new Float32Array(MAXS);
    this.lastStars = -1;
    this.dbg = { def: 0, exp: 0, att: 0, grow: 0, rear: 0, op: 0, feint: 0 };
  }

  update() {
    const sim = this.sim, t = sim.time;
    if (this.pending && t >= this.pending.at) {
      const p = this.pending; this.pending = null;
      sim.order(this.side, p.from, p.to, p.frac);
    }
    if (t < this.next) return;
    this.next = t + PACE * (0.92 + 0.16 * this.rng());
    if (sim.nstars[this.side] === 0) return;
    let ord = null;
    if (this.kind === 'random') ord = this.thinkRandom();
    else if (this.kind === 'easy') ord = this.thinkEasy();
    else ord = this.thinkPlan(this.kind === 'hard');
    if (ord) {
      ord.at = t + HAND;
      this.pending = ord;
      if (this.onIntent) this.onIntent(ord);
    }
  }

  // ---------- random: any legal order
  thinkRandom() {
    const sim = this.sim, me = this.side, rng = this.rng, ns = sim.stars.length;
    const mine = [];
    for (let s = 0; s < ns; s++) if (sim.stars[s].owner === me && sim.orb[s * MAXS + me] > 0) mine.push(s);
    if (!mine.length) return null;
    return { from: mine[(rng() * mine.length) | 0], to: (rng() * ns) | 0, frac: FRACS[(rng() * 3) | 0] };
  }

  // ---------- easy: looks at one of its stars at a time, counts only what it sees right now
  thinkEasy() {
    const sim = this.sim, me = this.side, rng = this.rng, stars = sim.stars, ns = stars.length;
    if (rng() < 0.45) return null; // hesitates
    const mine = [];
    for (let s = 0; s < ns; s++) if (stars[s].owner === me && sim.orb[s * MAXS + me] >= 8 * U) mine.push(s);
    if (!mine.length) return null;
    const d = mine[(rng() * mine.length) | 0], sd = stars[d], have = sim.orb[d * MAXS + me];
    // nearest neutral it can afford, else nearest enemy that looks weaker
    let best = -1, bd = 1e9, bf = 1;
    for (let s = 0; s < ns; s++) {
      const st = stars[s]; if (s === d || st.owner === me) continue;
      const dd = dist(sd, st);
      let need;
      if (st.owner === -1) need = st.cost - (st.claimBy === me ? st.claim : 0) + 2 * U;
      else need = sim.orb[s * MAXS + st.owner] * 1.2 + st.hp * 0.5 + 6 * U; // forgets most of what a siege costs
      if (need > have) continue;
      const w = dd * (st.owner === -1 ? 1 : 1.5);
      if (w < bd) { bd = w; best = s; bf = need <= have * 0.5 ? 0.5 : 1; }
    }
    if (best >= 0) return { from: d, to: best, frac: bf };
    if (sd.level < 3 && have >= sd.upCost - sd.up && rng() < 0.3) return { from: d, to: d, frac: 1 };
    return null;
  }

  // ---------- shared perception helpers for medium / hard
  see(n, noise) { return noise ? n * (1 + noise * (this.rng() * 2 - 1)) : n; }

  // What will star s look like T seconds from now if nobody gives another order?
  // Plays the visible arrivals forward. Returns how many of MY units would have to arrive then to own it
  // (negative = it is mine with that many spare).
  forecast(s, T, noise) {
    const sim = this.sim, me = this.side, st = sim.stars[s], b = s * MAXS;
    let o = st.owner, level = st.level, hp = st.hp, claim = st.claim, claimBy = st.claimBy;
    let g = o >= 0 ? sim.orb[b + o] : 0;
    if (o >= 0 && o !== me) g = this.see(g, noise);
    const ev = this._ev; ev.length = 0;
    for (let p = 0; p < sim.sides; p++) {
      const a = sim.att[b + p]; if (a > 0) ev.push(0, p, p === me ? a : this.see(a, noise));
      const c = sim.inb[b + p]; if (c > 0) ev.push(sim.inbD[b + p] / c / SPEED, p, p === me ? c : this.see(c, noise));
    }
    // insertion sort by eta (≤ 12 events)
    for (let i = 3; i < ev.length; i += 3) {
      for (let j = i; j > 0 && ev[j] < ev[j - 3]; j -= 3) {
        for (let k = 0; k < 3; k++) { const tmp = ev[j + k]; ev[j + k] = ev[j - 3 + k]; ev[j - 3 + k] = tmp; }
      }
    }
    let t = 0;
    for (let i = 0; i < ev.length; i += 3) {
      const eta = ev[i], p = ev[i + 1]; let n = ev[i + 2];
      if (eta > T) break;
      if (o >= 0) g += starProd(st.size, level) * (eta - t);
      t = eta;
      if (p === o) { g += n; continue; }
      if (o >= 0) {
        let k = Math.min(n, g); g -= k; n -= k;
        if (n > 0) { k = Math.min(n, hp); hp -= k; n -= k; if (hp <= 0.01) { o = -1; claim = st.cost * BREAK_CLAIM; claimBy = p; if (level > 1) level--; g = 0; } }
      }
      if (o === -1 && n > 0) {
        if (claimBy === p || claim <= 0) { claimBy = p; claim += n; }
        else { const k = Math.min(n, claim); claim -= k; n -= k; if (claim <= 0) { claim = 0; claimBy = -1; } if (n > 0) { claimBy = p; claim = n; } }
        if (claim >= st.cost) { o = p; g = claim - st.cost; hp = starMaxHp(st.size, level) * 0.5; claim = 0; claimBy = -1; }
      }
    }
    if (o >= 0) g += starProd(st.size, level) * (T - t);
    this.fo = o;
    if (o === me) return -g;
    if (o === -1) return st.cost - (claimBy === me ? claim : -claim);
    return g + hp + st.cost * (1 - BREAK_CLAIM);
  }

  // smallest of ¼, ½, all that sends at least `need` out of `have` without dipping below `keep`
  pickFrac(have, need, keep) {
    for (let i = 0; i < 3; i++) {
      const n = Math.round(have * FRACS[i]);
      if (n >= need) return (have - n >= keep - 0.5) ? FRACS[i] : 0;
    }
    return 0;
  }
  // largest fraction that keeps `keep`
  maxFrac(have, keep) {
    for (let i = 2; i >= 0; i--) { const n = Math.round(have * FRACS[i]); if (n >= 1 && have - n >= keep - 0.5) return FRACS[i]; }
    return 0;
  }

  thinkPlan(hard) {
    const sim = this.sim, me = this.side, rng = this.rng, stars = sim.stars, ns = stars.length;
    const t = sim.time;
    if (!this._ev) { this._ev = []; this._avail = new Float32Array(64); this._keep = new Float32Array(64); this._edist = new Float32Array(64); this._host = new Float32Array(64); this._heta = new Float32Array(64); }
    if (!hard && rng() < 0.3) return null; // medium is slower to make up its mind
    const noise = hard ? 0.04 : 0.16;
    const avail = this._avail, keep = this._keep, edist = this._edist, host = this._host, heta = this._heta;
    const mine = [], enemy = [], neutral = [];
    for (let s = 0; s < ns; s++) { const o = stars[s].owner; if (o === me) mine.push(s); else if (o === -1) neutral.push(s); else enemy.push(s); }
    if (!mine.length) return null;

    // remember who has been hitting me
    for (let p = 0; p < sim.sides; p++) this.grudge[p] *= 0.97;

    // strengths
    let myUnits = sim.tot[me], topEnemy = -1, topScore = 0, total = 0;
    for (let p = 0; p < sim.sides; p++) { const sc = sim.score(p); total += sc; if (p !== me && sc > topScore) { topScore = sc; topEnemy = p; } }
    const myScore = sim.score(me);
    // at the supply cap, units standing still are worth nothing: spend them
    const capped = sim.tot[me] > sim.supply[me] * 0.85;
    const margin = capped ? 1.06 : 1.14;
    let alive = 0, canGrow = 0;
    for (let p = 0; p < sim.sides; p++) if (sim.nstars[p] > 0) alive++;
    // with three or more sides alive, a slugging match only feeds the bystanders: grow first, strike when it is cheap
    for (const d of mine) if (stars[d].level < BL) canGrow++;
    const boom = hard && alive >= 3 && !capped && canGrow > mine.length * 0.34;
    // prey: a much weaker side within reach is worth saving up for and finishing
    let prey = -1;
    if (hard) {
      let ps = myScore * KP;
      for (let p = 0; p < sim.sides; p++) { if (p === me || sim.nstars[p] === 0) continue; const sc = sim.score(p); if (sc < ps) { ps = sc; prey = p; } }
      if (PL && prey >= 0 && alive >= 3 && myScore < topScore) prey = -1; // the spoils of a kill go to the strongest: only hunt when that is me
    }

    // per own star: what is free to use
    let minE = 1e9;
    for (const d of mine) {
      const sd = stars[d], b = d * MAXS;
      avail[d] = sim.orb[b + me];
      let ed = 1e9, threat = 0;
      for (const e of enemy) {
        const dd = dist(sd, stars[e]); if (dd < ed) ed = dd;
        if (dd < 520) threat += sim.orb[e * MAXS + stars[e].owner] * (1 - dd / 520);
      }
      edist[d] = ed; if (ed < minE) minE = ed;
      // visible hostile arrivals
      let h = 0, hd = 0;
      for (let p = 0; p < sim.sides; p++) {
        if (p === me) continue;
        const a = sim.att[b + p], c = sim.inb[b + p];
        if (a > 0) { h += a; this.grudge[p] += a * 0.02 / U; }
        if (c > 0) { const eta = sim.inbD[b + p] / c / SPEED; if (eta < (hard ? 16 : 5)) { h += c; hd += eta * c; this.grudge[p] += c * 0.004 / U; } }
      }
      host[d] = this.see(h, noise); heta[d] = h > 0 ? hd / h : 0;
      // standing guard: hard keeps a share of what nearby enemy stacks could throw at it
      const kd = alive >= 3 ? KD3 : KD;
      const guard = hard ? Math.max(0, threat * (capped ? kd * 0.4 : kd) - sd.hp * 0.6) : 0;
      keep[d] = Math.min(avail[d], Math.max(host[d] * 1.1 - sd.hp * 0.7, guard));
    }
    const isFront = d => edist[d] <= minE * 1.3 + 70;

    // ---- continue a planned operation
    if (this.op) {
      const op = this.op;
      if (t > op.expires || stars[op.target].owner === me && op.kind !== 'reinforce') this.op = null;
      else {
        const st0 = op.steps[0];
        if (!op.started && hard) {
          // abort if the picture changed
          const nd = this.forecast(op.target, op.T, noise);
          if (nd > op.force * 1.02) { this.op = null; }
        }
        if (this.op && t >= st0.at) {
          op.steps.shift(); if (!st0.decoy) op.started = true;
          if (!op.steps.length) this.op = null;
          if (stars[st0.from].owner === me && sim.orb[st0.from * MAXS + me] > 0) { this.dbg.op++; return { from: st0.from, to: st0.to, frac: st0.frac }; }
        }
        if (this.op) for (const s of this.op.steps) keep[s.from] = avail[s.from]; // committed
      }
    }

    let best = null, bestScore = 0, alarm = false;
    const consider = (score, from, to, frac, kind, op) => { if (frac > 0 && score > bestScore) { bestScore = score; best = { from, to, frac, kind, op }; } };

    // ---- defend
    for (const s of mine) {
      if (host[s] <= 0) continue;
      const st = stars[s];
      let myInb = sim.inb[s * MAXS + me];
      const hold = avail[s] + st.hp * 0.85 + myInb + st.prod * heta[s];
      const deficit = host[s] * 1.12 + 2 * U - hold;
      if (deficit <= 0) continue;
      alarm = true;
      let reach = 0, bd = -1, bscore = -1, bfrac = 0;
      for (const d of mine) {
        if (d === s) continue;
        const free = avail[d] - keep[d]; if (free < 2 * U) continue;
        const tt = dist(stars[d], st) / SPEED;
        if (tt > heta[s] + (hard ? 2.5 : 4) + st.hp * 0.05 / U) continue;
        reach += free;
        let f = this.pickFrac(avail[d], deficit, keep[d]); if (!f) f = this.maxFrac(avail[d], keep[d]);
        if (!f) continue;
        const sc = Math.min(deficit, avail[d] * f) / deficit - tt * 0.02;
        if (sc > bscore) { bscore = sc; bd = d; bfrac = f; }
      }
      if (bd >= 0 && reach >= deficit * 0.6) consider(50 + st.prod * 10 + (st.size === 2 ? 10 : 0), bd, s, bfrac, 'def');
      else if (hard) keep[s] = 0; // cannot be held: let its garrison go do something useful
    }

    // ---- expand to neutral stars
    for (const s of neutral) {
      const st = stars[s];
      let ne = 1e9; for (const e of enemy) { const dd = dist(st, stars[e]); if (dd < ne) ne = dd; }
      for (const d of mine) {
        const free = avail[d] - keep[d]; if (free < 4 * U) continue;
        const dd = dist(stars[d], st), T = dd / SPEED;
        let need = hard ? this.forecast(s, T, noise) : st.cost - (st.claimBy === me ? st.claim : -st.claim) - sim.inb[s * MAXS + me] - sim.att[s * MAXS + me];
        if (need <= 0) continue;
        need = Math.ceil(need * (hard ? 1.06 : 1.25) + 1.5 * U);
        const f = this.pickFrac(avail[d], need, keep[d]);
        if (!f) continue;
        const safe = ne > dd ? 1 : 0.55;
        const sc = st.prod * 40 / (need + (T * 3 + 6) * U) * safe;
        consider(sc * 6, d, s, f, 'exp');
      }
    }

    // ---- attack
    if (enemy.length) {
      const order = this._order || (this._order = []);
      for (const s of enemy) {
        const st = stars[s], own = st.owner;
        order.length = 0;
        for (const d of mine) { if (avail[d] - keep[d] >= 3 * U) order.push(d); }
        if (!order.length) continue;
        order.sort((a, b) => dist(stars[a], st) - dist(stars[b], st));
        // counter-stroke risk: other stacks of that owner close to the target
        let near = 0;
        for (const e of enemy) { if (e === s) continue; const dd = dist(stars[e], st); if (dd < 400) near += sim.orb[e * MAXS + stars[e].owner] * (1 - dd / 400); }
        let force = 0, T = 0, steps = [], need = 0, ok = false;
        const maxSrc = hard ? (boom && own !== prey ? MS3 : 5) : 1;
        const mg = hard ? (alive >= 3 && !capped ? MM : margin) : 1.3;
        for (let i = 0; i < order.length && i < maxSrc; i++) {
          const d = order[i], dd = dist(stars[d], st);
          if (dd > 900) break;
          const f = this.maxFrac(avail[d], keep[d]); if (!f) continue;
          T = Math.max(T, dd / SPEED);
          force += Math.round(avail[d] * f);
          steps.push({ from: d, to: s, frac: f, tt: dd / SPEED });
          need = hard ? this.forecast(s, T, noise) : this.see(sim.orb[s * MAXS + own], noise) + st.hp + st.cost * (1 - BREAK_CLAIM);
          if (hard && this.fo === me) { need = 0; break; }
          need = need * mg + 3 * U + (hard ? near * KN : 0);
          if (force >= need) { ok = true; break; }
        }
        if (!ok && need > 0) {
          // the nearest stars are not enough: is there one big stack further back that is?
          let bd = -1, bn = 0;
          for (const d of order) { const f = this.maxFrac(avail[d], keep[d]); const n = f ? Math.round(avail[d] * f) : 0; if (n > bn) { bn = n; bd = d; } }
          if (bd >= 0 && bn > force) {
            const tt = dist(stars[bd], st) / SPEED;
            let nd = hard ? this.forecast(s, tt, noise) : this.see(sim.orb[s * MAXS + own], noise) + st.hp + st.cost * (1 - BREAK_CLAIM);
            if (!(hard && this.fo === me)) {
              nd = nd * mg + 3 * U + (hard ? near * KN : 0);
              if (bn >= nd) { ok = true; need = nd; force = bn; T = tt; steps = [{ from: bd, to: s, frac: this.maxFrac(avail[bd], keep[bd]), tt }]; }
            }
          }
        }
        if (this.dbgAtt) this.dbgAtt(s, ok, force, need, steps.length);
        if (!ok || need <= 0) continue;
        // trim: the last (farthest) source may send less
        const last = steps[steps.length - 1], rest = force - Math.round(avail[last.from] * last.frac);
        const lf = this.pickFrac(avail[last.from], need - rest, keep[last.from]);
        if (lf) { force = rest + Math.round(avail[last.from] * lf); last.frac = lf; }
        const tax = st.hp + st.cost * (1 - BREAK_CLAIM);
        const gain = starProd(st.size, Math.max(1, st.level - 1)) + st.prod;
        let sc = gain * 40 / (tax + need * 0.35 + (T * 4 + 10) * U);
        if (sim.nstars[own] === 1) sc *= 1.6;                       // finish them
        if (hard) {
          sc *= 1 + Math.min(0.6, this.grudge[own] * KG);            // hit back at whoever is hitting me
          const es = sim.score(own), rel = es / (myScore + 1);
          if (sim.sides > 2) {
            if (rel < 1) sc *= 1 + K1 * (1 - rel);                    // eat the weak: fewer sides, fewer fronts
            if (own === topEnemy && rel > 1.25 && es > total * K2) sc *= 1.3; // but don't let a leader run away with it
            if (prey >= 0) sc *= own === prey ? KW : KO;              // save strength for the kill
            if (KB) {                                                 // someone else is already on them: join in where they are thin
              let busy = 0;
              for (const e of enemy) { if (stars[e].owner !== own) continue; for (let p = 0; p < sim.sides; p++) if (p !== me && p !== own) busy += sim.att[e * MAXS + p] + sim.inb[e * MAXS + p]; }
              sc *= 1 + Math.min(KB, busy / (sim.tot[own] + 20 * U));
            }
          }
          if (capped) sc *= 1.5;
          if (boom && own !== prey && rel > BR && need > tax * BC) { if (BM <= 0.001) continue; sc *= BM; }
        }
        consider(sc * 5, steps[0].from, s, steps[0].frac, 'att', { target: s, steps, T, force, need });
      }
    }

    // ---- grow own stars
    let pressure = topEnemy >= 0 && myUnits < sim.tot[topEnemy] * 0.8;
    for (const d of mine) {
      const sd = stars[d];
      if (sd.level >= 3 || host[d] > 0) continue;
      const need = sd.upCost - sd.up + Math.ceil(sd.maxHp - sd.hp);
      const free = avail[d] - keep[d];
      const front = enemy.length && isFront(d);
      let sc = (starProd(sd.size, sd.level + 1) - sd.prod) * 40 / (need + 8 * U) * (front ? 0.6 : 1);
      if (capped) sc *= 2.5;
      if (boom) sc *= BG;
      if (pressure && front) sc *= 0.5;
      if (free >= need) consider(sc * 4.2, d, d, this.pickFrac(avail[d], need, keep[d]) || 1, 'grow');
      else if (hard && alive >= 3 && GI3 && (!front || FI3) && !alarm && free >= 10 * U) consider(sc * 4.2 * GI3, d, d, this.maxFrac(avail[d], keep[d]), 'grow'); // three or more sides: economy decides, so pay for growth in instalments
    }

    // ---- bring the rear forward
    if (enemy.length && mine.length > 1) {
      for (const d of mine) {
        if (isFront(d) || avail[d] - keep[d] < 14 * U) continue;
        const sd = stars[d];
        if (sd.level < 3 && !pressure && avail[d] < (sd.upCost - sd.up) * 1.3 && neutral.length === 0) continue; // saving up to grow
        let bf = -1, bs = -1;
        for (const f of mine) {
          if (f === d || edist[f] >= edist[d] - 40) continue;
          const dd = dist(sd, stars[f]);
          const v = (isFront(f) ? 2 : 1) * (1 + host[f] * 0.05 / U) / (dd + 150);
          if (v > bs) { bs = v; bf = f; }
        }
        if (bf >= 0) consider(2 + Math.min(6, avail[d] / (25 * U)), d, bf, hard ? 1 : (rng() < 0.5 ? 1 : 0.5), 'rear');
      }
    }

    if (!best) return null;
    if (best.op && best.op.steps.length > 1) {
      // time the pieces to land together: farthest leaves first
      const op = best.op, T = op.T;
      for (const s of op.steps) s.at = t + (T - s.tt);
      op.steps.sort((a, b) => a.at - b.at);
      op.expires = t + T + 6; op.started = false; op.kind = 'attack';
      // a feint: show a little force at another of their stars first
      if (hard && op.need > 34 * U && rng() < 0.5) {
        const own = stars[op.target].owner;
        let fd = -1, fs = -1, fb = 1e9;
        for (const d of mine) {
          if (op.steps.some(x => x.from === d) || avail[d] - keep[d] < 10 * U) continue;
          for (const e of enemy) {
            if (e === op.target || stars[e].owner !== own) continue;
            const dd = dist(stars[d], stars[e]);
            if (dd < fb && dd < 520 && dist(stars[e], stars[op.target]) > 160) { fb = dd; fd = d; fs = e; }
          }
        }
        if (fd >= 0) {
          for (const s of op.steps) s.at += 1.3;
          op.expires += 1.3;
          op.steps.unshift({ from: fd, to: fs, frac: avail[fd] > 40 * U ? 0.25 : 0.5, at: t, decoy: true });
          this.dbg.feint++;
        }
      }
      this.op = op;
      const s0 = op.steps[0];
      if (t >= s0.at) { op.steps.shift(); if (!s0.decoy) op.started = true; this.dbg.op++; return { from: s0.from, to: s0.to, frac: s0.frac }; }
      return null;
    }
    this.dbg[best.kind]++;
    return { from: best.from, to: best.to, frac: best.frac };
  }
}

export const KINDS = ['easy', 'medium', 'hard', 'random'];
