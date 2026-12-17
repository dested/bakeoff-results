// Computer opponents. They read only what is on screen (star counts, rings, swarms in flight and
// where they are heading) and act only through the same order a player has, at a human pace.
//
// The three levels differ in how they think, never in units or speed of hand beyond their pace:
//  easy   – reads the numbers on the stars right now. No forecasting, nearest-first, one star at a time.
//  medium – forecasts every star (production, swarms in flight, battles, sieges) and saves up for the
//           best-value target, but sends from one star at a time and ignores what the enemy could do next.
//  hard   – medium's forecast plus a risk model: keeps reserves against strikes it can see coming,
//           expects defenders to reinforce, avoids flying past enemy stars, combines several stars into
//           timed strikes, snipes stars an opponent has just emptied, and feints now and then.
import { CFG, prodRate, capOf, hpMax, claimCost, upgradeCost, ST_TRAVEL } from './sim.js';
import { RNG } from './rng.js';

const U = CFG.unitScale || 1; // map numbers are in half-units; every absolute unit count here scales with it
const B = 0.5;      // forecast bucket (s)
const H = 64;       // buckets in the horizon (32 s)
const NO = 7;
const V = 40;       // seconds of production a star is worth when weighing a target

export const LEVELS = {
  easy:   { interval: 1.7, jitter: 0.45, hesitate: 0.25 },
  medium: { interval: 1.0, jitter: 0.3, hesitate: 0.08 },
  hard:   { interval: 0.6, jitter: 0.25, hesitate: 0.0 },
};
export const PACE_RANDOM = 0.6;

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
export function travelTime(a, b) { return Math.max(0, dist(a, b) - b.or - a.or * 0.4) / (CFG.speed * 0.97) + 0.5; }
function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
  return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
}

// Scratch buffers shared by all thinking opponents. A think runs start to finish synchronously and keeps
// nothing afterwards, so each think simply reuses them (this avoids ~100 KB of garbage per think).
const SCR = { S: 0, G: null, arr: null, flying: new Float32Array(NO), pool: [], used: 0, g: new Float64Array(NO) };
function takeT() {
  if (SCR.used < SCR.pool.length) return SCR.pool[SCR.used++];
  const T = {
    own: new Int8Array(H + 1), g: new Float32Array((H + 1) * NO), hp: new Float32Array(H + 1),
    claim: new Float32Array(H + 1), claimBy: new Int8Array(H + 1), level: new Int8Array(H + 1),
  };
  SCR.pool.push(T); SCR.used++;
  return T;
}

// ---------- what a player can see ----------
class Obs {
  constructor(sim) {
    const stars = sim.stars, S = stars.length, u = sim.u;
    this.sim = sim; this.S = S;
    if (SCR.S < S) { SCR.S = S; SCR.G = new Float32Array(S * NO); SCR.arr = new Float32Array(S * NO * (H + 1)); }
    SCR.used = 0;
    this.G = SCR.G; this.G.fill(0);
    this.arr = SCR.arr; this.arr.fill(0);
    this.flying = SCR.flying; this.flying.fill(0);
    for (const s of stars) for (let o = 0; o < NO; o++) this.G[s.id * NO + o] = s.cnt[o] + s.divers[o];
    for (let i = 0; i < sim.hi; i++) {
      if (u.st[i] !== ST_TRAVEL) continue;
      const t = stars[u.star[i]], o = u.own[i];
      const d = Math.hypot(t.x - u.x[i], t.y - u.y[i]) - t.or;
      const b = Math.min(H, Math.ceil(Math.max(0, d) / CFG.speed / B));
      this.arr[(t.id * NO + o) * (H + 1) + b] += 1;
      this.flying[o]++;
    }
    this.tl = new Array(S);
  }
  timeline(sid) { return this.tl[sid] || (this.tl[sid] = forecast(this, sid, null)); }
}

// Forecast one star's future: production, arrivals, battles, sieges. extra = [[owner, count, bucket], ...]
function forecast(obs, sid, extra) {
  const s = obs.sim.stars[sid];
  const g = SCR.g;
  for (let o = 0; o < NO; o++) g[o] = obs.G[sid * NO + o];
  let owner = s.owner, level = s.level, hp = s.hp, claim = s.claim, claimBy = s.claimBy;
  const cc = claimCost(s.size);
  const T = takeT();
  const arr = obs.arr, base = sid * NO;
  for (let b = 0; b <= H; b++) {
    if (b > 0 && owner > 0) {
      const cap = capOf(level);
      if (g[owner] < cap) g[owner] = Math.min(cap, g[owner] + prodRate(level) * B);
    }
    for (let o = 0; o < NO; o++) { const a = arr[(base + o) * (H + 1) + b]; if (a) g[o] += a; }
    if (extra) for (const e of extra) if (e[2] === b) g[e[0]] += e[1];
    // battle
    let n = 0, top = -1, sum = 0;
    for (let o = 0; o < NO; o++) if (g[o] > 0.01) { n++; sum += g[o]; if (top < 0 || g[o] > g[top]) top = o; }
    if (n > 1) {
      const rest = sum - g[top];
      if (g[top] > rest) { const keep = g[top] - rest; g.fill(0); g[top] = keep; }
      else g.fill(0);
      n = g[top] > 0.01 ? 1 : 0;
    }
    // siege / claim
    if (n === 1 && top > 0 && top !== owner) {
      let x = g[top];
      if (owner > 0) {
        const d = Math.min(x, hp); hp -= d; x -= d;
        if (hp <= 0.001) { owner = 0; level = Math.max(1, level - 1); claimBy = top; claim = 0; hp = 0; }
      }
      if (owner === 0 && x > 0) {
        if (claimBy !== top && claim > 0) { const d = Math.min(x, claim); claim -= d; x -= d; if (claim <= 0.001) { claim = 0; claimBy = 0; } }
        if (x > 0) {
          claimBy = top; const d = Math.min(x, cc - claim); claim += d; x -= d;
          if (claim >= cc - 1e-6) { owner = top; hp = hpMax(level); claim = 0; claimBy = 0; }
        }
      }
      g[top] = x;
    }
    T.own[b] = owner; T.hp[b] = hp; T.claim[b] = claim; T.claimBy[b] = claimBy; T.level[b] = level;
    for (let o = 0; o < NO; o++) T.g[b * NO + o] = g[o];
  }
  return T;
}

// ---------- random: random legal orders at the hard pace ----------
export class RandomAI {
  constructor(p, seed) { this.p = p; this.rng = new RNG(`${seed}:rand:${p}`); this.next = 0.5 + this.rng.next(); this.kind = 'random'; }
  update(sim) {
    if (sim.time < this.next) return;
    this.next = sim.time + PACE_RANDOM * (0.75 + 0.5 * this.rng.next());
    const p = this.p, mine = sim.stars.filter((s) => s.cnt[p] > 0);
    if (!mine.length) return;
    const src = this.rng.pick(mine), tgt = this.rng.pick(sim.stars);
    sim.order(p, [src.id], tgt.id, 0.05 + 0.95 * this.rng.next());
  }
}

// ---------- the thinking opponents ----------
export class SwarmAI {
  constructor(p, level, seed) {
    this.p = p; this.kind = level; this.L = LEVELS[level] || LEVELS.medium;
    this.rng = new RNG(`${seed}:ai:${p}:${level}`);
    this.next = 0.6 + this.rng.next() * 0.8;
    this.queue = [];          // hard: the remaining parts of a timed strike
    this.strikeCool = {};     // hard: target -> time before which no new strike is planned on it
    this.recent = {};         // easy: target -> time until which it trusts its own last send there
    this.feintUntil = 0;
    this.lastOrderAt = 0;
    this.log = [];
  }

  update(sim) {
    if (sim.time < this.next || !sim.alive[this.p]) return;
    const L = this.L;
    this.next = sim.time + L.interval * (1 - L.jitter + 2 * L.jitter * this.rng.next());
    if (this.rng.next() < L.hesitate) return; // a moment of looking around
    if (this.kind === 'easy') this.thinkEasy(sim); else this.thinkSmart(sim, this.kind === 'hard');
  }

  send(sim, src, tgt, k, why) {
    const s = sim.stars[src], have = s.cnt[this.p];
    if (have <= 0 || k <= 0) return false;
    const frac = Math.min(1, Math.ceil((k / have) * 20 - 1e-6) / 20);
    const n = sim.order(this.p, [src], tgt, frac);
    if (n > 0) this.lastOrderAt = sim.time;
    if (n > 0 && this.debug) this.log.push(`${sim.time.toFixed(1)} ${why} ${src}->${tgt} k=${Math.round(k)} sent=${n}`);
    return n > 0;
  }

  // Easy: looks at the numbers on the stars right now. No forecasting and no reading of swarms in
  // flight (it only remembers its own last sends), nearest-first from its biggest star, and defends
  // only once the enemy is already circling its star.
  thinkEasy(sim) {
    const p = this.p, stars = sim.stars, now = sim.time;
    const mine = stars.filter((s) => s.owner === p && s.cnt[p] > 0);
    if (!mine.length) {
      const any = stars.filter((s) => s.cnt[p] > 0);
      if (any.length) { const s = any[0]; const t = this.nearest(stars, s, (t) => t.owner === 0); if (t) this.send(sim, s.id, t.id, s.cnt[p], 'flee'); }
      return;
    }
    // defend a star that is being besieged
    for (const s of mine) {
      let enemy = 0; for (let o = 0; o < NO; o++) if (o !== p) enemy += s.cnt[o];
      if (enemy > s.cnt[p] && enemy > 3 * U) {
        const helper = mine.filter((h) => h !== s && h.cnt[p] > 10 * U).sort((a, b) => dist(a, s) - dist(b, s))[0];
        if (helper) { this.send(sim, helper.id, s.id, Math.ceil(helper.cnt[p] * 0.6), 'help'); return; }
      }
    }
    const src = mine.reduce((a, b) => (b.cnt[p] > a.cnt[p] ? b : a));
    const have = src.cnt[p];
    // nearest star it can beat with what is there now
    let best = null, bd = 1e9;
    for (const t of stars) {
      if (t.owner === p || (this.recent[t.id] || 0) > now) continue;
      let def = 0; for (let o = 0; o < NO; o++) if (o !== p) def += t.cnt[o];
      const need = def + (t.owner ? t.hp + claimCost(t.size) : claimCost(t.size)) + 4 * U;
      if (need > have * 0.9) continue;
      const d = dist(src, t) * (t.owner ? 1.3 : 1);
      if (d < bd) { bd = d; best = [t, need]; }
    }
    if (best && this.rng.next() < 0.85) {
      const [t, need] = best;
      if (this.send(sim, src.id, t.id, Math.ceil(need * 1.15), 'grab')) this.recent[t.id] = now + travelTime(src, t) + 3;
      return;
    }
    // grow when full
    if (have > capOf(src.level) * 0.8 && src.level < src.maxLevel) { this.send(sim, src.id, src.id, Math.ceil(have * 0.6), 'grow'); return; }
    if (have > capOf(src.level) * 0.9) {
      const t = this.nearest(stars, src, (t) => t.owner !== p);
      if (t) this.send(sim, src.id, t.id, Math.ceil(have * 0.7), 'push');
    }
  }

  nearest(stars, from, pred) {
    let best = null, bd = 1e9;
    for (const t of stars) if (t !== from && pred(t)) { const d = dist(from, t); if (d < bd) { bd = d; best = t; } }
    return best;
  }

  // Medium and hard: forecast every star's future (production, every swarm already in flight,
  // battles and sieges), then choose the order with the best return, saving up when the best
  // target is not affordable yet. Hard adds the risk model, strikes, sniping and feints.
  thinkSmart(sim, hard) {
    const p = this.p, stars = sim.stars, S = stars.length, now = sim.time;
    const obs = new Obs(sim);
    const minSend = 6 * U;
    const enemiesAlive = [];
    for (let o = 1; o <= sim.players; o++) if (o !== p && sim.alive[o]) enemiesAlive.push(o);

    // queued parts of a timed strike go out first
    while (this.queue.length) {
      const q = this.queue[0];
      if (now < q.at) break;
      this.queue.shift();
      if (now - q.at > 3 || stars[q.tgt].owner === p) continue;
      const k = Math.min(q.k, stars[q.src].cnt[p]);
      if (k >= minSend * 0.5 && this.send(sim, q.src, q.tgt, k, q.why || 'strike')) return;
    }

    // a player whose stars sit full and who has not acted for a while gets restless:
    // reserves shrink and thinner chances look worth taking (this is what breaks stand-offs)
    let nMine = 0, nFull = 0;
    for (const s of stars) if (s.owner === p) { nMine++; if (s.cnt[p] >= capOf(s.level) - prodRate(s.level) * 2) nFull++; }
    const idle = now - this.lastOrderAt;
    const pressure = Math.min(1, Math.max(0, idle - 6) / 25 * 0.6 + (nMine ? nFull / nMine : 0) * 0.5);

    // what each of my stars can spare
    const surplus = new Float32Array(S), threat = new Float32Array(S), atCap = new Uint8Array(S);
    const threatened = [];
    for (const s of stars) {
      const here = s.cnt[p];
      if (s.owner !== p) {
        if (here <= 0) continue;
        // my units around a star I don't own: free to leave if the siege is hopeless or done
        surplus[s.id] = obs.timeline(s.id).own[H] === p ? 0 : here;
        continue;
      }
      const T = obs.timeline(s.id);
      let minG = here, lostAt = -1;
      for (let b = 0; b <= 40; b++) {
        if (T.own[b] !== p) { lostAt = b; break; }
        minG = Math.min(minG, T.g[b * NO + p]);
      }
      if (lostAt >= 0) { threatened.push([s, lostAt]); continue; }
      atCap[s.id] = here >= capOf(s.level) - prodRate(s.level) * 2 ? 1 : 0;
      let reserve = 0;
      if (hard) {
        // what could land here faster than I could answer?
        let worst = 0, rest = 0, help = 0;
        for (const e of stars) {
          if (e === s || e.owner === 0) continue;
          const tt = travelTime(e, s);
          if (tt > 10) continue;
          if (e.owner === p) { if (tt < 6) help += e.cnt[p] * 0.25; continue; }
          const w = e.cnt[e.owner] * (tt < 4 ? 0.6 : tt < 7 ? 0.4 : 0.25);
          if (w > worst) { rest += worst; worst = w; } else rest += w;
        }
        threat[s.id] = worst + rest * 0.25;
        reserve = Math.max(0, threat[s.id] - (s.hp + claimCost(s.size)) * 0.8 - prodRate(s.level) * 2 - help);
        reserve = Math.min(reserve * (1 - 0.6 * pressure), here * 0.6);
      }
      surplus[s.id] = Math.max(0, Math.floor(Math.min(here, minG) - reserve));
    }

    const beta = 1.3 * U;
    const cands = [];

    // defend
    for (const [s, lostAt] of threatened) {
      const worth = prodRate(s.level) * V * 1.6 + s.cnt[p] + 10 * U;
      let held = false;
      const helpers = [];
      for (const src of stars) {
        if (src === s || surplus[src.id] < 3 * U) continue;
        const tt = travelTime(src, s), b = Math.ceil(tt / B);
        if (b > lostAt) continue;
        helpers.push([src, b, tt]);
        const k = this.minToHold(obs, s.id, b, surplus[src.id]);
        if (k < 0) continue;
        held = true;
        cands.push({ score: worth / (k + tt * beta) * 1.3, src: src.id, tgt: s.id, k, why: 'defend' });
      }
      // hard: no single star can save it, but several together can — send the biggest share now,
      // the rest follows on the next looks (the forecast will count this swarm in flight)
      if (hard && !held && helpers.length > 1) {
        const extra = helpers.map(([h, b]) => [p, surplus[h.id], b]);
        const T = forecast(obs, s.id, extra);
        let ok = true; for (let i = lostAt; i <= Math.min(H, lostAt + 20); i++) if (T.own[i] !== p) { ok = false; break; }
        if (ok) {
          helpers.sort((a, b) => surplus[b[0].id] - surplus[a[0].id]);
          const [h, , tt] = helpers[0];
          cands.push({ score: worth / (surplus[h.id] + tt * beta), src: h.id, tgt: s.id, k: surplus[h.id], why: 'defend+' });
        }
      }
    }

    // upgrades, expansion, attacks
    for (const t of stars) {
      if (t.owner === p) {
        if (t.level >= t.maxLevel || t.cnt[p] <= 0) continue;
        const remain = upgradeCost(t.level) - t.upProg - t.investing;
        if (remain <= 0) continue;
        const gain = prodRate(1) * V * (1 + 0.15 * (t.maxLevel - t.level - 1));
        let sc = gain / (remain + 4 * U);
        if (atCap[t.id]) sc *= 1.5;
        if (hard && threat[t.id] > t.cnt[p] * 0.8) sc *= 0.4; // not while a strike could land
        // a full star loses nothing by growing: the new level also brings more hp and a higher cap
        const sp = atCap[t.id] ? Math.max(surplus[t.id], Math.floor(t.cnt[p] * 0.5)) : surplus[t.id];
        if (sp >= remain) cands.push({ score: sc, src: t.id, tgt: t.id, k: remain, why: 'grow' });
        else if (atCap[t.id] && sp >= minSend) cands.push({ score: sc, src: t.id, tgt: t.id, k: sp, why: 'grow' });
        else {
          const wait = (remain - sp) / prodRate(t.level);
          if (wait < 25) cands.push({ score: gain / (remain + 4 * U + beta * wait), src: t.id, wait: true, why: 'save-grow' });
        }
        continue;
      }
      const base = obs.timeline(t.id);
      if (base.own[H] === p) continue; // already taken by swarms in flight
      const isEnemy = t.owner > 0;
      const lastStar = isEnemy && sim.starsOf[t.owner] === 1;
      let value = prodRate(isEnemy ? Math.max(1, t.level - 1) : t.level) * V + t.maxLevel * 6 * U;
      if (isEnemy) value += prodRate(t.level) * V * (enemiesAlive.length > 1 ? 0.6 : 0.9);
      if (lastStar) value += 80 * U;
      // in free-for-all, lean on whoever is weakest
      if (isEnemy && enemiesAlive.length > 1) {
        const str = sim.strength(t.owner);
        let avg = 0; for (const o of enemiesAlive) avg += sim.strength(o); avg /= enemiesAlive.length;
        value *= str < avg ? 1.15 : 0.9;
      }
      // hard: a star its owner has just emptied with a big send is a gift
      if (hard && isEnemy && t.cnt[t.owner] < capOf(t.level) * 0.2 && obs.flying[t.owner] > 20 * U) value *= 1.25;
      // hard: expect the owner to pour in help from nearby stars before my swarm lands
      let react = 0;
      if (hard && isEnemy) for (const e of stars) if (e !== t && e.owner === t.owner) react += e.cnt[e.owner] * Math.max(0, 0.4 - travelTime(e, t) * 0.04);
      react *= 1 - 0.5 * pressure;

      let struck = false;
      for (const src of stars) {
        const sp = surplus[src.id];
        if (sp < minSend) continue;
        const tt = travelTime(src, t);
        if (tt > (hard ? 22 : 16)) continue;
        const b = Math.min(H - 12, Math.ceil(tt / B));
        let need = this.needAt(obs, base, t, b, p);
        if (need < 0) continue;
        let path = 0;
        if (hard) path = this.pathLoss(stars, src, t, p);
        need = Math.ceil(need * (hard ? 1.08 : 1.15) + 3 * U + react * Math.min(1, tt / 6) + path);
        if (need > sp) {
          if (src.owner === p && !isEnemy || (src.owner === p && !hard)) {
            const wait = (need - sp) / prodRate(src.level);
            if (wait < (isEnemy ? 10 : 18)) cands.push({ score: value / (need + beta * (tt + wait)) * (isEnemy ? 0.8 : 1), src: src.id, wait: true, why: 'save' });
          }
          if (hard && !struck) { struck = true; this.considerStrike(sim, obs, cands, t, value, beta, surplus, p, react); }
          continue;
        }
        let risk = 0, back = 0;
        if (hard) {
          // can they take it straight back?
          for (const e of stars) {
            if (e.owner === p || e.owner === 0 || e === t) continue;
            const te = travelTime(e, t);
            if (te < 8) back += e.cnt[e.owner] * (te < 4 ? 0.7 : 0.4);
          }
          const left = sp - need;
          if (back > left + 15 * U) risk = Math.min(0.6, (back - left) / (back + 30 * U));
        }
        let score = value * (1 - risk) / (need + tt * beta);
        if (src.owner !== p) score *= 1.2; // units idling at a star I don't own: use them
        if (atCap[src.id]) score *= 1.15;
        // send a little more than needed when there is plenty and an enemy could answer, so the capture holds
        let k = Math.min(sp, Math.ceil(need + (hard && (isEnemy || back > 0) ? Math.min(sp - need, need * 0.35, back) : 0)));
        if (k < minSend) k = Math.min(sp, minSend);
        cands.push({ score, src: src.id, tgt: t.id, k, why: isEnemy ? 'attack' : 'expand', b });
      }
    }

    // full stars waste production: move the spare units toward the front (hard also stages idle rear armies)
    let frontD = null;
    for (const s of stars) {
      if (s.owner !== p) continue;
      const full = atCap[s.id] && surplus[s.id] >= 10 * U;
      const idle = hard && surplus[s.id] >= 40 * U;
      if (!full && !idle) continue;
      if (!frontD) { frontD = new Float32Array(S); for (const f of stars) if (f.owner === p) frontD[f.id] = this.enemyDist(stars, f, p); }
      let front = null, fd = frontD[s.id] - 150;
      for (const f of stars) if (f.owner === p && f !== s && frontD[f.id] < fd && !atCap[f.id]) { fd = frontD[f.id]; front = f; }
      if (front) cands.push({ score: full ? 0.4 : 0.25, src: s.id, tgt: front.id, k: Math.floor(surplus[s.id] * 0.7), why: full ? 'shift' : 'stage' });
    }

    cands.sort((a, b) => b.score - a.score);
    if (this.debug) { this.lastCands = cands; this.lastSurplus = surplus; }
    if (!cands.length) return;
    const minScore = 0.25 * (1 - 0.5 * pressure);
    const blocked = new Set();
    for (let i = 0, tries = 0; i < cands.length && tries < 5; i++) {
      const c = cands[i];
      const defend = c.why === 'defend' || c.why === 'defend+';
      if (c.score < minScore && !defend) break;
      if (c.wait) { blocked.add(c.src); continue; } // saving up for something better
      if (c.why === 'strike') {
        if (c.parts.some((x) => blocked.has(x.src))) continue;
        this.launchStrike(sim, c, surplus); return;
      }
      if (blocked.has(c.src) && !defend && !atCap[c.src]) continue;
      tries++;
      // verify with a full forecast that the order does what we want
      if (c.why === 'attack' || c.why === 'expand') {
        const T = forecast(obs, c.tgt, [[p, c.k, c.b]]);
        if (T.own[Math.min(H, c.b + 10)] !== p) continue;
        if (hard && c.why === 'attack' && now > this.feintUntil && this.rng.next() < 0.1) {
          if (this.feint(sim, c, surplus)) return;
        }
      }
      if (this.send(sim, c.src, c.tgt, c.k, c.why)) return;
    }
  }

  enemyDist(stars, s, p) { let d = 1e9; for (const e of stars) if (e.owner && e.owner !== p) d = Math.min(d, dist(e, s)); return d; }

  // units lost on the way: enemy swarms circling stars close to the straight line will intercept
  pathLoss(stars, a, b, p) {
    let loss = 0;
    for (const e of stars) {
      if (e === a || e === b) continue;
      let n = 0; for (let o = 1; o < NO; o++) if (o !== p) n += e.cnt[o];
      if (!n) continue;
      const d = segDist(e, a, b);
      if (d < e.or + 18) loss += n * (d < e.or ? 0.6 : 0.3);
    }
    return loss;
  }

  // units needed arriving at bucket b to take star t (from the baseline forecast)
  needAt(obs, T, t, b, p) {
    const own = T.own[b];
    if (own === p) return -1;
    let hostile = 0; for (let o = 0; o < NO; o++) if (o !== p) hostile += T.g[b * NO + o];
    const cc = claimCost(t.size);
    let struct = 0;
    if (own > 0) struct = T.hp[b] + cc + prodRate(T.level[b]) * 1.5;
    else struct = T.claimBy[b] === p ? cc - T.claim[b] : cc + T.claim[b];
    let later = 0;
    for (let bb = b + 1; bb <= Math.min(H, b + 10); bb++) for (let o = 1; o < NO; o++) if (o !== p) later += obs.arr[(t.id * NO + o) * (H + 1) + bb];
    return hostile + struct + later - T.g[b * NO + p];
  }

  minToHold(obs, sid, b, max) {
    let lo = 1, hi = Math.floor(max), ok = -1;
    if (hi < 1) return -1;
    const p = this.p;
    const holds = (k) => { const T = forecast(obs, sid, [[p, k, b]]); for (let i = b; i <= Math.min(H, b + 30); i++) if (T.own[i] !== p) return false; return true; };
    if (!holds(hi)) return -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (holds(m)) { ok = m; hi = m - 1; } else lo = m + 1; }
    return ok < 0 ? -1 : Math.min(Math.floor(max), Math.ceil(ok * 1.1 + 2 * U));
  }

  // Hard: several stars send together, timed to land at once. Every part is a real swarm.
  considerStrike(sim, obs, cands, t, value, beta, surplus, p, react) {
    if ((this.strikeCool[t.id] || 0) > sim.time || this.queue.length) return;
    const minPart = 10 * U;
    const srcs = sim.stars.filter((s) => s.owner === p && surplus[s.id] >= minPart).map((s) => [s, travelTime(s, t)]).filter((x) => x[1] < 16).sort((a, b) => a[1] - b[1]);
    if (srcs.length < 2) return;
    const base = obs.timeline(t.id);
    let sum = 0; const use = [];
    for (const [s, tt] of srcs) {
      use.push([s, tt]); sum += surplus[s.id];
      const b = Math.min(H - 12, Math.ceil(tt / B));
      let need = this.needAt(obs, base, t, b, p);
      if (need < 0) return;
      need = Math.ceil(need * 1.12 + 4 * U + react * Math.min(1, tt / 6));
      if (sum >= need && use.length >= 2) {
        const cost = need + tt * beta * 1.2 + use.length * 2 * U;
        const parts = [];
        const want = Math.min(sum, Math.ceil(need * 1.15));
        for (const [u2, t2] of use) parts.push({ src: u2.id, k: Math.min(surplus[u2.id], Math.ceil(want * surplus[u2.id] / sum) + U), tt: t2 });
        cands.push({ score: value / cost * 0.95, why: 'strike', tgt: t.id, parts, arrive: tt, src: use[0][0].id, k: need });
        return;
      }
    }
  }

  launchStrike(sim, c, surplus) {
    const maxT = Math.max(...c.parts.map((x) => x.tt));
    const parts = c.parts.slice().sort((a, b) => b.tt - a.tt);
    this.strikeCool[c.tgt] = sim.time + maxT + 6;
    // now and then, open with a feint at a neighbouring star so the defender looks the wrong way
    let delay = 0;
    if (sim.time > this.feintUntil && this.rng.next() < 0.3) {
      const t = sim.stars[c.tgt], p = this.p;
      const decoy = sim.stars.filter((s) => s.owner > 0 && s.owner !== p && s.id !== t.id && dist(s, t) < 450).sort((a, b) => dist(a, t) - dist(b, t))[0];
      let from = null, spare = 0;
      if (decoy) {
        const inStrike = new Map(parts.map((x) => [x.src, x.k]));
        for (const s of sim.stars) {
          if (s.owner !== p) continue;
          const sp = surplus[s.id] - (inStrike.get(s.id) || 0);
          if (sp >= 8 * U && travelTime(s, decoy) < 14 && (!from || sp > spare)) { from = s; spare = sp; }
        }
      }
      if (from) {
        this.feintUntil = sim.time + 45;
        if (this.send(sim, from.id, decoy.id, Math.min(spare, Math.max(8 * U, Math.ceil(c.k * 0.2))), 'feint')) delay = 1.5;
      }
    }
    let first = !delay;
    for (const part of parts) {
      const at = sim.time + delay + (maxT - part.tt) * 0.9;
      if (first) { first = false; this.send(sim, part.src, c.tgt, part.k, 'strike'); continue; }
      this.queue.push({ src: part.src, tgt: c.tgt, k: part.k, at });
    }
    this.queue.sort((a, b) => a.at - b.at);
  }

  // Hard: show a modest swarm at a decoy first; the real blow follows a moment later.
  feint(sim, c, surplus) {
    const p = this.p, t = sim.stars[c.tgt];
    const decoy = sim.stars.filter((s) => s.owner > 0 && s.owner !== p && s.id !== t.id && dist(s, t) < 450)
      .sort((a, b) => dist(a, t) - dist(b, t))[0];
    if (!decoy) return false;
    const src = sim.stars[c.src];
    const spare = surplus[src.id] - c.k;
    if (spare < 8 * U) return false;
    this.feintUntil = sim.time + 40;
    const ok = this.send(sim, src.id, decoy.id, Math.min(spare, Math.max(8 * U, Math.ceil(c.k * 0.3))), 'feint');
    if (ok) this.queue.unshift({ src: c.src, tgt: c.tgt, k: c.k, at: sim.time + 1.8, why: 'attack' });
    return ok;
  }
}

export function makeController(kind, p, seed) {
  if (kind === 'random') return new RandomAI(p, seed);
  if (kind === 'easy' || kind === 'medium' || kind === 'hard') return new SwarmAI(p, kind, seed);
  return null; // human
}
