import { UNIT_SPEED } from './constants.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Resolve one simultaneous batch of arrivals at a star. Mirrors Sim.resolveStar.
export function resolveBatch(owner, units, arrivals) {
  const groups = new Map(arrivals);
  const incColor = owner >= 0 ? owner : -1;
  groups.set(incColor, (groups.get(incColor) || 0) + units);
  let total = 0;
  let max = -1;
  let maxColor = -2;
  let positive = 0;
  for (const [c, n] of groups) {
    total += n;
    if (n > max) {
      max = n;
      maxColor = c;
    }
    if (n > 0) positive++;
  }
  const rest = total - max;
  let survivor = null;
  let count = 0;
  if (positive <= 1) {
    survivor = maxColor;
    count = max;
  } else if (max > rest) {
    survivor = maxColor;
    count = max - rest;
  }
  if (survivor === null) {
    let maxOther = 0;
    const inc = groups.get(incColor) || 0;
    for (const [c, n] of groups) if (c !== incColor && n > maxOther) maxOther = n;
    if (owner >= 0 && inc >= maxOther) {
      return { owner, units: 0, neutralized: false };
    }
    return { owner: -1, units: 0, neutralized: owner >= 0 };
  }
  if (survivor === -1) {
    return { owner: -1, units: count, neutralized: owner >= 0 };
  }
  return { owner: survivor, units: count, neutralized: owner >= 0 && survivor !== owner };
}

// Project a single star forward through a list of inbound flights {eta, side, count}.
export function projectStar(star, events, opts = {}) {
  let owner = star.owner;
  let units = opts.units ?? star.units;
  const originalOwner = owner;
  let everLost = false;
  let lostAt = null;
  const horizon = opts.horizon ?? (events.length ? Math.max(...events.map((e) => e.eta)) + 0.12 : 0);
  const evs = opts.unsorted ? events.slice() : events.slice();
  evs.sort((a, b) => a.eta - b.eta);
  let i = 0;
  let t = 0;
  while (i < evs.length) {
    const eta0 = evs[i].eta;
    if (eta0 > horizon + 1e-9) break;
    if (owner >= 0 && units < star.cap) {
      units = Math.min(star.cap, units + star.prod * Math.max(0, eta0 - t));
    }
    const arrivals = new Map();
    while (i < evs.length && evs[i].eta <= eta0 + 0.06) {
      if (evs[i].count > 0) arrivals.set(evs[i].side, (arrivals.get(evs[i].side) || 0) + evs[i].count);
      i++;
    }
    if (arrivals.size === 0) {
      t = eta0;
      continue;
    }
    const r = resolveBatch(owner, units, arrivals);
    owner = r.owner;
    units = r.units;
    t = eta0;
    if (!everLost && owner !== originalOwner) {
      // For a neutral star being captured, "lost" means it is no longer neutral.
      everLost = true;
      lostAt = eta0;
    }
    if (opts.stopAtLoss && everLost) {
      return { owner, units, everLost, lostAt, everChosen: false };
    }
  }
  return { owner, units, everLost, lostAt };
}

export function inboundEvents(sim, starId) {
  const evs = [];
  for (const f of sim.flights) {
    if (f.to === starId && f.count > 0) {
      evs.push({
        eta: Math.max(0, (1 - f.u) / f.rate),
        side: f.side,
        count: f.count,
        from: f.from,
        pairKey: f.pairKey,
        f,
      });
    }
  }
  return evs;
}

// The largest number of units a star can release right now while still never
// losing ownership to flights that are already in the air.
export function freeUnits(sim, star, reserve = 0) {
  if (star.owner < 0) return 0;
  const events = inboundEvents(sim, star.id);
  const maxSend = Math.floor(star.units - reserve);
  if (maxSend <= 0) return 0;
  const survives = (x) => {
    const p = projectStar(star, events, { units: star.units - x });
    return !p.everLost && p.owner === star.owner;
  };
  if (!survives(0)) return Math.max(0, Math.floor(star.units));
  if (survives(maxSend)) return maxSend;
  let lo = 0;
  let hi = maxSend;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (survives(mid)) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function eta(sim, fromId, toId) {
  return sim.paths[fromId][toId].path.length / UNIT_SPEED;
}

// Count opposing flights on the same lane coming the other way.
// A new flight sent along S -> T will trade one-for-one with these before arriving.
export function opposingOnLane(sim, S, T, side) {
  const link = sim.paths[S.id][T.id];
  let sum = 0;
  for (const f of sim.flights) {
    if (f.pairKey === link.path.key && f.from === T.id && f.to === S.id && f.side !== side) sum += f.count;
  }
  return sum;
}

export function targetValue(sim, T, ctx) {
  let v = 1.5 + (T.prod - 1.0) * 3.2 + (T.cap - 90) * 0.012;
  if (T.owner >= 0) v += 0.85;
  if (T.owner === ctx.leader && ctx.leader >= 0) v += 0.45;
  if (T.owner < 0 && T.units <= 12) v += 0.35;
  if (T.owner >= 0 && ctx.enemyCount <= 1) v += 0.25;
  return v;
}

export function buildContext(sim, ai) {
  const side = ai.side;
  const mine = [];
  const others = [];
  let myScore = 0;
  const scores = new Array(sim.nSides).fill(0);
  for (const s of sim.stars) {
    if (s.owner === side) mine.push(s);
    else others.push(s);
  }
  const sc = new Array(sim.nSides).fill(0);
  for (const sd of sim.sides) sc[sd.index] = sim.score(sd.index);
  let leader = -1;
  let leaderScore = -1;
  let enemyCount = 0;
  for (let i = 0; i < sim.nSides; i++) {
    if (i === side) continue;
    if (!sim.sides[i].alive) continue;
    enemyCount++;
    if (sc[i] > leaderScore) {
      leaderScore = sc[i];
      leader = i;
    }
  }
  myScore = sc[side];
  const nearestEnemy = new Map();
  for (const s of mine) {
    let best = Infinity;
    for (const t of others) {
      if (t.owner < 0) continue;
      const d = dist(s, t);
      if (d < best) best = d;
    }
    nearestEnemy.set(s.id, best);
  }
  const ctx = {
    sim,
    ai,
    side,
    mine,
    others,
    enemyCount,
    leader,
    leaderScore,
    myScore,
    scores,
    nearestEnemy,
    incoming: new Map(),
    free: new Map(),
    incomingHostile: new Map(),
  };
  for (const s of mine) {
    const evs = inboundEvents(sim, s.id);
    ctx.incoming.set(s.id, evs);
    const hostileCount = evs.filter((e) => e.side !== side).reduce((a, b) => a + b.count, 0);
    ctx.incomingHostile.set(s.id, hostileCount);
    const frontier = (nearestEnemy.get(s.id) || Infinity) < ai.frontierRadius;
    let reserve = ai.reserveFor(s, frontier, hostileCount, ctx);
    if (ai.params.rushGuard) {
      // Deterrence: keep enough at home that one enemy pile cannot simply
      // walk in. In crowded maps each neighbour is less likely to sell its
      // own home, so the guard shrinks; late in a long game it decays so
      // somebody has to force a result.
      let guard = 0;
      const decay = clamp(1 - (sim.time - 95) / 100, 0.12, 1);
      const factor = ai.params.rushGuard * Math.sqrt(2 / Math.max(2, enemyCount)) * decay;
      for (const E of sim.stars) {
        if (E.owner < 0 || E.owner === side) continue;
        const e = sim.paths[E.id][s.id].path.length / UNIT_SPEED;
        const growth = s.units < s.cap ? Math.min(s.cap - s.units, s.prod * e) : 0;
        // If even the whole garrison could not stop a full rush, holding back
        // part of it changes nothing; leave the guard off and keep playing.
        if (E.units + 1 > s.units + growth + 0.5) continue;
        const need = Math.max(0, E.units + 1 - growth) * factor;
        if (need > guard) guard = need;
      }
      guard = Math.min(guard, Math.floor(s.units * 0.62));
      reserve = Math.max(reserve, Math.round(guard));
    }
    ctx.free.set(s.id, ai.freeFn(sim, s, reserve));
  }
  return ctx;
}

// ---------------------------------------------------------------------------
// Planner shared by Medium and Hard (with different parameters and restraint).
// ---------------------------------------------------------------------------
export class PlannerAI {
  constructor(side, type, seed, params) {
    this.side = side;
    this.type = type;
    this.params = params;
    this.reserveFront = params.reserveFront;
    this.reserveRear = params.reserveRear;
    this.frontierRadius = params.frontierRadius ?? 470;
    this.freeFn = freeUnits;
    this.rng = null;
    this.pace = null;
    this.lastLogistics = -99;
    this.lastFeint = -99;
    this.lastPlan = null;
    this.noise = params.noise ?? 0;
    this.attackThreshold = params.attackThreshold ?? 0.2;
    this.campaign = null;
    this.executedPlans = 0;
    this.feints = 0;
  }

  reserveFor(star, frontier, hostile, ctx) {
    if (frontier) return this.reserveFront + (hostile > 0 ? 2 : 0);
    return this.reserveRear;
  }

  // 1. Save a star that current flights are about to take.
  tryDefend(ctx) {
    if (this.params.noDefense) return false;
    const sim = ctx.sim;
    const side = this.side;
    const threats = [];
    for (const s of ctx.mine) {
      const evs = ctx.incoming.get(s.id);
      if (!evs.length) continue;
      // Only consider stars with hostile inbound.
      if (!evs.some((e) => e.side !== side)) continue;
      const p = projectStar(s, evs);
      if (!p.everLost) continue;
      threats.push({ star: s, fallAt: p.lostAt, events: evs });
    }
    if (!threats.length) return false;
    threats.sort((a, b) => a.fallAt - b.fallAt);
    for (const threat of threats) {
      const T = threat.star;
      let best = null;
      for (const H of ctx.mine) {
        if (H.id === T.id) continue;
        const free = ctx.free.get(H.id) || 0;
        if (free < 1) continue;
        const e = eta(sim, H.id, T.id);
        if (e > threat.fallAt + 0.02) continue;
        // If the relieved star has hostiles flying toward the helper, our
        // flight meets them head-on.
        const opp = opposingOnLane(sim, H, T, side);
        if (free <= opp) continue;
        const test = (del) => {
          const evs = threat.events.concat([{ eta: e, side, count: del }]);
          const p = projectStar(T, evs, { unsorted: true });
          return !p.everLost && p.owner === side;
        };
        const maxDel = free - opp;
        if (!test(maxDel)) continue;
        let lo = 1;
        let hi = maxDel;
        while (lo < hi) {
          const mid = Math.floor((lo + hi) / 2);
          if (test(mid)) hi = mid;
          else lo = mid + 1;
        }
        const need = lo;
        const amount = Math.min(free, need + (this.params.defenseBuffer ?? 2) + opp);
        const score = amount + e * 2.2;
        if (!best || score < best.score) best = { H, amount, score, T, eta: e, need };
      }
      if (best) {
        const f = this.issue(sim, best.H.id, T.id, best.amount);
        if (f) {
          this.lastPlan = { kind: 'defend', target: T.id, from: best.H.id, at: sim.time };
          return true;
        }
      }
    }
    return false;
  }

  // 2. Evaluate all single-source captures, allowing a flight to join attacks
  //    that are already in the air.
  findBestAttack(ctx, opts = {}) {
    const sim = ctx.sim;
    const side = this.side;
    const now = sim.time;
    const allowEnemy = opts.allowEnemy !== false;
    const allowNeutral = opts.allowNeutral !== false;
    let best = null;
    const baseCache = new Map();
    const getBase = (T) => {
      let evs = baseCache.get(T.id);
      if (!evs) {
        evs = inboundEvents(sim, T.id);
        baseCache.set(T.id, evs);
      }
      return evs;
    };
    for (const T of ctx.others) {
      if (T.owner >= 0 && !allowEnemy) continue;
      if (T.owner < 0 && !allowNeutral) continue;
      const baseEvents = getBase(T);
      // Never spend an order on a star that our flights already take; marginal
      // value of more units in that case is zero, and chasing it causes spam.
      const baseP = projectStar(T, baseEvents);
      if (baseP.owner === side) continue;
      const value = targetValue(sim, T, ctx);
      let bestForTarget = null;
      for (const S of ctx.mine) {
        if (S.id === T.id) continue;
        const free = ctx.free.get(S.id) || 0;
        if (free < 1) continue;
        // Do not drain a star that is itself under imminent threat unless the
        // free-unit calculation already proved it survives.
        const link = sim.paths[S.id][T.id];
        const e = link.path.length / UNIT_SPEED;
        const opp = opposingOnLane(sim, S, T, side);
        const maxDel = free - opp;
        if (maxDel < 1) continue;
        const test = (del) => {
          const evs = baseEvents.concat([{ eta: e, side, count: del }]);
          return projectStar(T, evs, { unsorted: true }).owner === side;
        };
        if (!test(maxDel)) continue;
        let lo = 1;
        let hi = maxDel;
        while (lo < hi) {
          const mid = Math.floor((lo + hi) / 2);
          if (test(mid)) hi = mid;
          else lo = mid + 1;
        }
        const cushion = 1 + Math.floor(lo * (this.params.overkill ?? 0.04));
        const del = Math.min(maxDel, lo + cushion);
        const amount = Math.min(free, del + opp);
        if (amount < 1) continue;
        // Keep the plan's source reserve honest: free is already the safe cap.
        const score =
          value * (this.params.valueWeight ?? 2.6) -
          amount * (this.params.costWeight ?? 0.055) -
          e * (this.params.etaWeight ?? 0.45) +
          this.rng.range(-this.noise, this.noise);
        const cand = { S, T, amount, eta: e, opp, need: lo, value, score };
        if (!best || cand.score > best.score) best = cand;
        if (!bestForTarget || cand.score > bestForTarget.score) bestForTarget = cand;
      }
    }
    if (!best || best.score < this.attackThreshold) return null;
    return best;
  }

  // 3. Coordinated multi-source campaign. A campaign schedules launches from
  //    far stars first so that the flights land together. Steps survive across
  //    orders and are re-validated before each launch.
  planCampaign(ctx) {
    if (this.params.noCampaign) return null;
    const sim = ctx.sim;
    const side = this.side;
    const now = sim.time;
    if (ctx.enemyCount <= 0 && !ctx.others.some((t) => t.owner < 0)) return null;
    let bestPlan = null;
    for (const T of ctx.others) {
      const sources = [];
      for (const S of ctx.mine) {
        const free = ctx.free.get(S.id) || 0;
        if (free < 4) continue;
        const link = sim.paths[S.id][T.id];
        const e = link.path.length / UNIT_SPEED;
        const opp = opposingOnLane(sim, S, T, side);
        if (free - opp < 4) continue;
        sources.push({ S, free, e, opp });
      }
      if (sources.length < 2) continue;
      // Sort far-to-near; each later launch waits `step` seconds.
      sources.sort((a, b) => b.e - a.e);
      const stepGap = this.pace ? Math.max(0.38, this.pace.min) : 0.4;
      const baseEvents = inboundEvents(sim, T.id);
      if (projectStar(T, baseEvents).owner === side) continue;
      for (let start = 0; start < sources.length - 1; start++) {
        for (let count = 2; count <= Math.min(3, sources.length - start); count++) {
          const group = sources.slice(start, start + count);
          // Build arrival offsets: first launches now, rest at k * stepGap.
          const slots = group.map((g, k) => ({ ...g, slot: k, etaAbs: k * stepGap + g.e }));
          // Find minimal commitment per source using binary search on a shared
          // scaling parameter is hard; instead allocate greedily: each source
          // contributes its full free minus a keep-back, then trim the last one.
          const deliveries = [];
          let total = 0;
          for (const g of slots) {
            const d = g.free - g.opp - (this.params.campaignKeep ?? 2);
            if (d < 2) continue;
            deliveries.push({ ...g, del: d });
            total += d;
          }
          if (deliveries.length < 2) continue;
          const arrivals = deliveries.map((d) => ({ eta: d.etaAbs, side, count: d.del }));
          const evs = baseEvents.concat(arrivals);
          if (projectStar(T, evs, { unsorted: true }).owner !== side) continue;
          // Spread arrivals too far apart makes the first wave a gift.
          const etas = deliveries.map((d) => d.etaAbs);
          const spread = Math.max(...etas) - Math.min(...etas);
          if (spread > 1.15) continue;
          // Trim to minimal-ish total by binary searching a uniform cap on the
          // last (nearest, latest-launched) source first.
          const value = targetValue(sim, T, ctx);
          const totalAmount = deliveries.reduce((a, d) => a + d.del + d.opp, 0);
          const avgEta = etas.reduce((a, b) => a + b, 0) / etas.length;
          const score =
            value * (this.params.valueWeight ?? 2.6) * 1.12 -
            totalAmount * (this.params.costWeight ?? 0.055) -
            (avgEta + spread) * (this.params.etaWeight ?? 0.45);
          if (score < 0.35) continue;
          if (!bestPlan || score > bestPlan.score) {
            const steps = deliveries.map((d) => ({
              at: now + d.slot * stepGap,
              from: d.S.id,
              to: T.id,
              amount: Math.min(d.free, Math.ceil(d.del) + d.opp + 2),
              eta: d.e,
            }));
            bestPlan = { target: T.id, steps, score, etaAbs: etas, spread, value };
          }
        }
      }
    }
    return bestPlan;
  }

  // Execute the first step of a campaign that has already started.
  advanceCampaign(ctx) {
    const c = this.campaign;
    if (!c) return false;
    const sim = ctx.sim;
    const now = sim.time;
    const T = sim.stars[c.target];
    const step = c.steps[0];
    if (!T || T.owner === this.side) {
      this.campaign = null;
      return false;
    }
    // Validate that the source still has the units and campaign still works.
    const S = sim.stars[step.from];
    const freeNow = ctx.free.get(S.id) || 0;
    if (!S || S.owner !== this.side || freeNow < Math.min(step.amount, 4)) {
      this.campaign = null;
      return false;
    }
    // If the moment is still in the future, let other urgent actions happen.
    if (now < step.at - 0.08) return false;
    // Re-check the remaining campaign with current information.
    const baseEvents = inboundEvents(sim, T.id);
    const arrivals = [];
    for (let i = 0; i < c.steps.length; i++) {
      const st = c.steps[i];
      const from = sim.stars[st.from];
      const link = sim.paths[st.from][st.to];
      const eAbs = Math.max(0, st.at - now) + link.path.length / UNIT_SPEED;
      const opp = opposingOnLane(ctx.sim, from, T, this.side);
      let amount = st.amount;
      if (i === 0) amount = Math.min(amount, freeNow);
      const del = Math.max(0, amount - opp);
      arrivals.push({ eta: eAbs, side: this.side, count: del });
    }
    const p = projectStar(T, baseEvents.concat(arrivals), { unsorted: true });
    if (p.owner !== this.side) {
      this.campaign = null;
      return false;
    }
    const amount = Math.min(step.amount, freeNow);
    const f = this.issue(sim, step.from, c.target, amount);
    if (!f) {
      this.campaign = null;
      return false;
    }
    c.steps.shift();
    this.executedPlans++;
    if (c.steps.length === 0) this.campaign = null;
    return true;
  }

  // 4. Shift full rear garrisons toward the front so production keeps flowing.
  tryLogistics(ctx) {
    if (this.params.noLogistics) return false;
    const sim = ctx.sim;
    const now = sim.time;
    const cooldown = this.params.logisticsCooldown ?? 1.1;
    if (now - this.lastLogistics < cooldown) return false;
    let best = null;
    for (const S of ctx.mine) {
      const free = ctx.free.get(S.id) || 0;
      if (free < 10) continue;
      const fill = S.units / S.cap;
      const threat = ctx.incomingHostile.get(S.id) || 0;
      const sFront = this.nearestEnemyDist(ctx, S);
      if (fill < (this.params.logisticsFill ?? 0.72) && sFront > 520) continue;
      if (fill < 0.55) continue;
      for (const D of ctx.mine) {
        if (D.id === S.id) continue;
        const dThreat = ctx.incomingHostile.get(D.id) || 0;
        if (dThreat > 0 && !this.safeForNow(ctx, D)) continue;
        const room = D.cap * 1.04 - D.units;
        if (room < 8) continue;
        const dFront = this.nearestEnemyDist(ctx, D);
        let gain = 0;
        if (dFront < sFront - 40) gain += (sFront - dFront) * 0.015;
        else if (S.units >= S.cap && D.units < S.units && D.units < D.cap * 0.82) gain += 1.2;
        else continue;
        if (fill >= 0.95) gain += 0.8;
        if (dThreat === 0) gain += 0.35;
        gain -= room * 0.004;
        if (gain <= 0.4) continue;
        const amount = Math.min(free, Math.max(8, Math.floor(room * 0.92)));
        if (amount < 8) continue;
        const cand = { S, D, amount, gain };
        if (!best || cand.gain > best.gain) best = cand;
      }
    }
    if (!best) return false;
    const f = this.issue(sim, best.S.id, best.D.id, best.amount);
    if (f) {
      this.lastLogistics = now;
      this.lastPlan = { kind: 'logistics', from: best.S.id, target: best.D.id, at: now };
      return true;
    }
    return false;
  }

  nearestEnemyDist(ctx, star) {
    let best = Infinity;
    for (const t of ctx.others) {
      if (t.owner < 0) continue;
      const d = dist(star, t);
      if (d < best) best = d;
    }
    return best;
  }

  safeForNow(ctx, star) {
    const evs = ctx.incoming.get(star.id) || [];
    const p = projectStar(star, evs);
    return !p.everLost;
  }

  // 5. A cheap probe toward a secondary enemy. It costs little, applies
  //    pressure, and often baits a response away from the real target.
  tryFeint(ctx) {
    if (!this.params.feints) return false;
    const sim = ctx.sim;
    const now = sim.time;
    if (now > 150) return false;
    if (now - this.lastFeint < (this.params.feintCooldown ?? 14)) return false;
    // Only when comfortably ahead, so a probe never gambles the game.
    if (ctx.enemyCount < 2) return false;
    const myStars = ctx.mine.length;
    let richer = 0;
    for (let i = 0; i < sim.nSides; i++) {
      if (i === this.side || !sim.sides[i].alive) continue;
      if (ctx.scores[i] < ctx.myScore * 0.95) richer++;
    }
    if (richer < ctx.enemyCount - 1 && ctx.myScore < ctx.leaderScore * 1.05) return false;
    // Pick an enemy target that is NOT the current best real target, from a
    // strong source with spare units, and send just enough to look serious.
    let best = null;
    for (const T of ctx.others) {
      if (T.owner < 0) continue;
      for (const S of ctx.mine) {
        const free = ctx.free.get(S.id) || 0;
        if (free < 24) continue;
        const e = eta(sim, S.id, T.id);
        if (e > 4.5) continue;
        const look = Math.min(free, Math.floor(T.units + 6 + T.prod * e + free * 0.15));
        if (look < 8) continue;
        const front = this.nearestEnemyDist(ctx, S);
        const score = front * 0.002 - e * 0.2 + this.rng.range(0, 3);
        if (!best || score > best.score) best = { S, T, look, score };
      }
    }
    if (!best) return false;
    const f = this.issue(sim, best.S.id, best.T.id, best.look);
    if (f) {
      this.lastFeint = now;
      this.feints++;
      this.lastPlan = { kind: 'feint', target: best.T.id, from: best.S.id, at: now };
      return true;
    }
    return false;
  }

  act(sim) {
    const ctx = buildContext(sim, this);
    if (this.advanceCampaign(ctx)) return;
    if (this.tryDefend(ctx)) return;
    const attack = this.findBestAttack(ctx);
    if (attack) {
      // If a single-source capture exists, take it; otherwise try to set up a
      // coordinated campaign against a juicy target.
      const f = this.issue(sim, attack.S.id, attack.T.id, attack.amount);
      if (f) {
        this.lastPlan = { kind: 'attack', from: attack.S.id, target: attack.T.id, amount: attack.amount, eta: attack.eta, at: sim.time };
        this.executedPlans++;
        return;
      }
    }
    if (!this.params.noCampaign && !this.campaign) {
      const plan = this.planCampaign(ctx);
      if (plan) {
        // Give the campaign first launch a tiny offset so the first step is
        // issued right away, and later steps respect the human-like cadence.
        this.campaign = { target: plan.target, steps: plan.steps, created: sim.time };
        if (this.advanceCampaign(buildContext(sim, this))) return;
        this.campaign = null;
      }
    }
    if (this.tryLogistics(ctx)) return;
    if (this.tryFeint(ctx)) return;
    this.idle(0.14 + this.rng.range(0, 0.1));
  }

  issue(sim, from, to, amount) {
    const f = sim.order(this.side, from, to, amount);
    if (f) {
      this.lastOrder = sim.time;
      this.nextAt = sim.time + this.scheduleGap();
    }
    return f;
  }
}

export function planParams(kind) {
  if (kind === 'hard') {
    return {
      reserveFront: 3,
      reserveRear: 0,
      overkill: 0.05,
      valueWeight: 2.6,
      costWeight: 0.055,
      etaWeight: 0.42,
      noise: 0.12,
      attackThreshold: 0.15,
      logisticsCooldown: 1.05,
      logisticsFill: 0.74,
      campaignKeep: 2,
      rushGuard: 0.76,
      feints: true,
      feintCooldown: 13,
    };
  }
  // medium
  return {
    reserveFront: 12,
    reserveRear: 5,
    overkill: 0.16,
    valueWeight: 2.2,
    costWeight: 0.085,
    etaWeight: 0.55,
    noise: 1.6,
    attackThreshold: 0.9,
    defenseBuffer: 4,
    logisticsCooldown: 2.6,
    logisticsFill: 0.82,
    noCampaign: true,
    counterPunish: false,
  };
}
