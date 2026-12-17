import { SPEED } from "./sim.js";
import { PROD_BY_SIZE } from "./maps.js";

export const LEVELS = {
  easy: { interval: 2.2, maxOrders: 1, adv: 1.5, defend: 0 },
  medium: { interval: 0.8, maxOrders: 2, adv: 1.28, defend: 1 },
  hard: { interval: 0.5, maxOrders: 3, adv: 1.3, defend: 2, campaign: true, feint: true, coordWin: 3, feintP: 0.07, hold: 12, holdFrom: 45 },
  random: { interval: 0.5, maxOrders: 2 },
};

export function createAI(level, idx, rng) {
  const cfg = LEVELS[level] || LEVELS.medium;
  return {
    level: LEVELS[level] ? level : "medium",
    idx,
    rng,
    cfg,
    cooldown: rng.range(0.3, cfg.interval + 0.6),
    campaign: -1,
    campaignT: 0,
    feint: -1,
    feintT: 0,
    starHold: null,
  };
}

function analyze(st, p) {
  const S = st.stars.length;
  const enemyIn = new Float64Array(S);
  const allyIn = new Float64Array(S);
  const enemyEta = new Float64Array(S).fill(Infinity);
  const enemyRein = new Float64Array(S);
  let enemyFleets = 0;
  for (const f of st.fleets) {
    if (f.owner === p) {
      allyIn[f.to] += f.n;
    } else {
      enemyIn[f.to] += f.n;
      const eta = ((1 - f.progress) * f.dist) / SPEED;
      if (eta < enemyEta[f.to]) enemyEta[f.to] = eta;
      if (st.stars[f.to].owner === f.owner) enemyRein[f.to] += f.n;
      enemyFleets++;
    }
  }
  const my = [];
  for (let i = 0; i < S; i++) if (st.stars[i].owner === p) my.push(i);
  return { enemyIn, allyIn, enemyEta, enemyRein, enemyFleets, my };
}

function dist(st, a, b) {
  const dx = st.stars[a].x - st.stars[b].x;
  const dy = st.stars[a].y - st.stars[b].y;
  return Math.hypot(dx, dy);
}

function reserveFor(st, an, p, sIdx) {
  if (an.enemyIn[sIdx] > 0) return 3;
  let frontier = false;
  for (let i = 0; i < st.stars.length; i++) {
    const o = st.stars[i].owner;
    if (o !== p && o !== -1 && dist(st, sIdx, i) < 260) { frontier = true; break; }
  }
  return frontier ? 2 : 1;
}

function defend(st, ai, an, budget) {
  const p = ai.idx;
  let issued = 0;
  const threats = [];
  for (const s of an.my) {
    const threat = an.enemyIn[s];
    if (threat > st.stars[s].g + 2 && isFinite(an.enemyEta[s])) {
      threats.push({ s, deficit: threat - st.stars[s].g + 3, eta: an.enemyEta[s] });
    }
  }
  threats.sort((a, b) => a.eta - b.eta);
  for (const th of threats) {
    if (issued >= budget) break;
    let best = -1;
    let bestScore = -1;
    for (const t of an.my) {
      if (t === th.s) continue;
      const gt = st.stars[t].g;
      if (gt < 5) continue;
      if (an.enemyIn[t] > gt * 0.6) continue;
      const travel = dist(st, t, th.s) / SPEED;
      if (travel > th.eta - 0.15) continue;
      const score = (gt - 3) / (1 + travel * 2.5);
      if (score > bestScore) { bestScore = score; best = t; }
    }
    if (best >= 0) {
      const gt = st.stars[best].g;
      const send = Math.min(gt - 2, th.deficit);
      if (send >= 1) {
        st.__order(p, best, th.s, Math.min(1, send / gt));
        issued++;
      }
    }
  }
  return issued;
}

function targetValue(st, ai, an, p, t, travel, early) {
  const ts = st.stars[t];
  let need, value;
  if (ts.owner === -1) {
    need = ts.g + 1.5;
    value = PROD_BY_SIZE[ts.size] * 20 + ts.size * 3;
    if (early) value *= 1.5;
  } else {
    need =
      ts.g +
      an.enemyRein[t] * 0.8 +
      an.allyIn[t] * -0.85 +
      PROD_BY_SIZE[ts.size] * travel * 0.6 +
      3;
    if (need < 2) need = 2;
    value = PROD_BY_SIZE[ts.size] * 26 + ts.size * 4;
    if (ai.cfg.campaign && t === ai.campaign) value *= 1.4;
    if (ai.cfg.feint && ai.feint >= 0 && t !== ai.feint) {
      const fd = dist(st, t, ai.feint);
      value *= 1 + 0.4 * Math.min(1, fd / 500);
    }
    if (ts.g < 5) value *= 1.5;
    if (ai.cfg.campaign && an.enemyFleets >= 3) {
      let weakest = Infinity;
      for (let j = 0; j < st.stars.length; j++) {
        const o = st.stars[j].owner;
        if (o !== p && o !== -1) weakest = Math.min(weakest, st.stars[j].g);
      }
      if (ts.g <= weakest + 0.5) value *= 1.2;
    }
  }
  return { need, value };
}

function evalBest(st, ai, an, budget) {
  const p = ai.idx;
  const cfg = ai.cfg;
  const early = st.time < 55 || an.my.length <= 2;
  const planned = [];

  if (cfg.campaign && ai.campaignT <= 0) {
    let bestT = -1;
    let bestV = -1e9;
    for (let i = 0; i < st.stars.length; i++) {
      const s = st.stars[i];
      if (s.owner === -1 || s.owner === p) continue;
      let nearEnemy = 900;
      for (let j = 0; j < st.stars.length; j++) {
        if (st.stars[j].owner === s.owner && j !== i) nearEnemy = Math.min(nearEnemy, dist(st, i, j));
      }
      const v = PROD_BY_SIZE[s.size] * 2 - s.g / 12 - nearEnemy * 0.004;
      if (v > bestV) { bestV = v; bestT = i; }
    }
    ai.campaign = bestT;
    ai.campaignT = 20;
  }
  if (ai.campaign >= 0 && st.stars[ai.campaign]?.owner === p) {
    ai.campaign = -1;
    ai.campaignT = 0;
  }

  if (!ai.starHold || ai.starHold.length < st.stars.length) ai.starHold = new Float64Array(st.stars.length);
  let best = null;
  for (const s of an.my) {
    const g = st.stars[s].g;
    const usable = g - reserveFor(st, an, p, s);
    if (usable < 3) continue;
    if (an.enemyIn[s] > 0 && usable < 6) continue;
    for (let t = 0; t < st.stars.length; t++) {
      if (t === s) continue;
      if (st.stars[t].owner === p) continue;
      if (st.stars[t].owner !== -1 && st.time < ai.starHold[s] && st.time > (cfg.holdFrom ?? 0)) continue;
      const travel = dist(st, s, t) / SPEED;
      const { need, value } = targetValue(st, ai, an, p, t, travel, early);
      if (usable < need * cfg.adv) continue;
      if (st.stars[t].owner !== -1 && cfg.mass) {
        const massNow = cfg.massBase + Math.min(60, st.time * cfg.mass);
        if (usable < massNow) continue;
      }
      const score = value / (need + 8 + travel * 3);
      if (!best || score > best.score) best = { score, s, t, need: need * cfg.adv, travel, g };
    }
  }
  if (!best) return 0;

  const send = Math.min(best.g - 1, Math.max(best.need, best.need * 1.12));
  if (send >= 1) {
    st.__order(ai.idx, best.s, best.t, Math.min(1, send / best.g));
    planned.push(best);
    const holdBase = st.stars[best.t].owner === -1 ? 3 : cfg.hold ?? 8;
    ai.starHold[best.s] = st.time + holdBase + Math.min(14, best.need * 0.3);
  }

  if (cfg.campaign && budget > 1) {
    let second = null;
    for (const s of an.my) {
      if (s === best.s) continue;
      const g = st.stars[s].g;
      const usable = g - reserveFor(st, an, p, s);
      if (usable < best.need * 0.7) continue;
      const travel2 = dist(st, s, best.t) / SPEED;
      if (Math.abs(travel2 - best.travel) > (cfg.coordWin ?? 3)) continue;
      const score = usable / (1 + travel2);
      if (!second || score > second.score) second = { s, score, g, usable, travel2 };
    }
    if (second) {
      const send2 = Math.min(second.g - 1, Math.max(best.need * 0.6, second.usable * 0.8));
      if (send2 >= 1) {
        st.__order(ai.idx, second.s, best.t, Math.min(1, send2 / second.g));
        planned.push(second);
        ai.starHold[second.s] = st.time + (cfg.hold ?? 8) + Math.min(14, best.need * 0.3);
      }
    }
  }
  return planned.length;
}

function easyDecide(st, ai, an, budget) {
  const p = ai.idx;
  let bestStar = -1;
  for (const s of an.my) {
    if (bestStar < 0 || st.stars[s].g > st.stars[bestStar].g) bestStar = s;
  }
  if (bestStar < 0) return 0;
  const g = st.stars[bestStar].g;
  if (g < 5) return 0;
  let best = null;
  for (let t = 0; t < st.stars.length; t++) {
    if (t === bestStar) continue;
    const ts = st.stars[t];
    if (ts.owner === p) continue;
    const cap = ts.owner === -1 ? g * 0.8 : g * 0.6;
    if (ts.g >= cap) continue;
    const d = dist(st, bestStar, t);
    if (!best || d < best.d) best = { t, d };
  }
  if (best) {
    st.__order(p, bestStar, best.t, 0.7);
    return 1;
  }
  let nearestOwn = -1;
  let bd = Infinity;
  for (const t of an.my) {
    if (t === bestStar) continue;
    const d = dist(st, bestStar, t);
    if (d < bd) { bd = d; nearestOwn = t; }
  }
  if (nearestOwn >= 0 && g > 12) {
    st.__order(p, bestStar, nearestOwn, 0.5);
    return 1;
  }
  return 0;
}

function randomDecide(st, ai) {
  const p = ai.idx;
  const my = [];
  for (let i = 0; i < st.stars.length; i++) {
    if (st.stars[i].owner === p && st.stars[i].g >= 3) my.push(i);
  }
  if (!my.length || st.stars.length < 2) return;
  const s = ai.rng.pick(my);
  let t = ai.rng.int(0, st.stars.length - 1);
  if (t === s) t = (t + 1) % st.stars.length;
  st.__order(p, s, t, 0.2 + ai.rng() * 0.8);
}

export function think(st, ai, dt) {
  if (!ai || st.over) return;
  if (ai.level === "random") {
    ai.cooldown -= dt;
    if (ai.cooldown <= 0) {
      ai.cooldown = ai.cfg.interval * ai.rng.range(0.7, 1.4);
      randomDecide(st, ai);
    }
    return;
  }
  ai.campaignT -= dt;
  ai.feintT -= dt;
  if (ai.feintT <= 0) ai.feint = -1;
  ai.cooldown -= dt;
  if (ai.cooldown > 0) return;
  ai.cooldown = ai.cfg.interval * ai.rng.range(0.75, 1.3);

  const an = analyze(st, ai.idx);
  if (!an.my.length) return;
  const cfg = ai.cfg;

  if (ai.level === "easy") {
    easyDecide(st, ai, an, cfg.maxOrders);
    return;
  }

  let issued = 0;
  if (cfg.defend) issued += defend(st, ai, an, cfg.defend);
  if (issued < cfg.maxOrders) issued += evalBest(st, ai, an, cfg.maxOrders - issued);
  if (issued === 0) issued += easyDecide(st, ai, an, 1);

  if (cfg.feint && issued > 0 && ai.feint < 0 && ai.rng() < (cfg.feintP ?? 0.07)) {
    const p = ai.idx;
    let target = -1;
    for (let i = 0; i < st.stars.length; i++) {
      const s = st.stars[i];
      if (s.owner !== -1 && s.owner !== p) {
        if (target < 0 || PROD_BY_SIZE[s.size] > PROD_BY_SIZE[st.stars[target].size]) target = i;
      }
    }
    if (target >= 0) {
      let src = -1;
      let bd = Infinity;
      for (const s of an.my) {
        const d = dist(st, s, target);
        if (st.stars[s].g > 10 && d < bd) { bd = d; src = s; }
      }
      if (src >= 0) {
        st.__order(p, src, target, 0.1 + ai.rng() * 0.08);
        ai.feint = target;
        ai.feintT = 9;
      }
    }
  }
}