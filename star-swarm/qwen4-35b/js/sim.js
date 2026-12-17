import { PROD_BY_SIZE, START_GARRISON } from "./maps.js";
import { makeRng } from "./rng.js";

export const DT = 1 / 60;
export const SPEED = 72;
export const ENGAGE_R = 22;
export const CANCEL_RATE = 48;
export const MAX_TIME = 300;

export function createMatch(opts) {
  const { map, ais, seed } = opts;
  const rng = makeRng("match:" + seed);
  const state = {
    time: 0,
    map,
    rng,
    stars: map.stars.map((s) => ({ x: s.x, y: s.y, size: s.size, owner: s.owner, g: s.g })),
    fleets: [],
    nextId: 1,
    players: ais.map((ai, i) => ({ idx: i, ai, alive: true, orders: 0 })),
    over: false,
    winner: -1,
    ordersTotal: 0,
    lastCapture: -1,
    captureFlash: [],
    battleAmt: 0,
    battleX: 0,
    battleY: 0,
    capturesTotal: 0,
  };
  state.__order = (p, from, to, frac) => issueOrder(state, p, from, to, frac);
  return state;
}

export function issueOrder(state, p, fromIdx, toIdx, frac) {
  if (state.over) return false;
  const from = state.stars[fromIdx];
  const to = state.stars[toIdx];
  if (!from || !to || fromIdx === toIdx) return false;
  if (from.owner !== p) return false;
  if (from.g < 1) return false;
  let n = Math.floor(from.g * frac);
  if (n < 1) n = 1;
  if (n > from.g) n = from.g;
  if (n < 1) return false;
  from.g -= n;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  state.fleets.push({
    id: state.nextId++,
    owner: p,
    n,
    from: fromIdx,
    to: toIdx,
    dist: Math.max(1, Math.hypot(dx, dy)),
    progress: 0,
    x: from.x,
    y: from.y,
  });
  state.players[p].orders++;
  state.ordersTotal++;
  return true;
}

function resolveArrival(state, f) {
  const s = state.stars[f.to];
  if (s.owner === f.owner) {
    s.g += f.n;
  } else {
    s.g -= f.n;
    if (s.g < 0) {
      s.owner = f.owner;
      s.g = -s.g;
      state.lastCapture = state.time;
      state.capturesTotal++;
      state.captureFlash.push({ x: s.x, y: s.y, owner: f.owner, t: 0, size: s.size });
    } else if (s.g === 0) {
      s.g = 0;
    }
  }
}

export function step(state) {
  if (state.over) return;
  state.time += DT;
  state.battleAmt = 0;
  state.battleX = 0;
  state.battleY = 0;

  for (const s of state.stars) {
    if (s.owner >= 0) s.g += PROD_BY_SIZE[s.size] * DT;
  }

  const fleets = state.fleets;
  for (const f of fleets) {
    f.progress += (SPEED * DT) / f.dist;
    const from = state.stars[f.from];
    const to = state.stars[f.to];
    f.x = from.x + (to.x - from.x) * Math.min(1, f.progress);
    f.y = from.y + (to.y - from.y) * Math.min(1, f.progress);
  }

  for (let i = 0; i < fleets.length; i++) {
    const a = fleets[i];
    if (a.n <= 0) continue;
    for (let j = i + 1; j < fleets.length; j++) {
      const b = fleets[j];
      if (b.n <= 0 || a.owner === b.owner) continue;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      if (dx * dx + dy * dy > ENGAGE_R * ENGAGE_R) continue;
      const cancel = Math.min(a.n, b.n, CANCEL_RATE * DT);
      a.n -= cancel;
      b.n -= cancel;
      state.battleAmt += cancel;
      state.battleX = (a.x + b.x) / 2;
      state.battleY = (a.y + b.y) / 2;
      if (a.n < 0.001) a.n = 0;
      if (b.n < 0.001) b.n = 0;
    }
  }

  const keep = [];
  for (const f of fleets) {
    if (f.n <= 0) continue;
    if (f.progress >= 1) {
      resolveArrival(state, f);
    } else {
      keep.push(f);
    }
  }
  state.fleets = keep;

  for (const cf of state.captureFlash) cf.t += DT;
  state.captureFlash = state.captureFlash.filter((cf) => cf.t < 1.2);

  for (const p of state.players) {
    if (!p.alive) continue;
    let has = false;
    for (const s of state.stars) if (s.owner === p.idx) { has = true; break; }
    if (!has) for (const f of state.fleets) if (f.owner === p.idx) { has = true; break; }
    p.alive = has;
  }

  let aliveCount = 0;
  let lastAlive = -1;
  for (const p of state.players) {
    if (p.alive) { aliveCount++; lastAlive = p.idx; }
  }
  if (aliveCount <= 1) {
    state.over = true;
    state.winner = lastAlive;
    return;
  }

  if (state.time >= MAX_TIME) {
    state.over = true;
    let best = -1;
    let bestScore = -1;
    for (const p of state.players) {
      if (!p.alive) continue;
      let score = 0;
      for (const s of state.stars) if (s.owner === p.idx) score += 400 + s.g;
      for (const f of state.fleets) if (f.owner === p.idx) score += f.n;
      if (score > bestScore) { bestScore = score; best = p.idx; }
    }
    state.winner = best;
  }
}

export function totalUnits(state, p) {
  let n = 0;
  for (const s of state.stars) if (s.owner === p) n += s.g;
  for (const f of state.fleets) if (f.owner === p) n += f.n;
  return n;
}

export function starCount(state, p) {
  let n = 0;
  for (const s of state.stars) if (s.owner === p) n++;
  return n;
}