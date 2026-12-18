// Zellige — deterministic simulation, generated world, and fair-play bot.
// Pure JS: shared by the browser game and the fast offline solver.

export const BEAT = 0.5;
export const DT = 1 / 120;
export const ACT_LEN = 36;
export const LANE_COUNT = 5;
export const LANE_W = 0.8;
export const Z_STEP = 1.8;
export const VMAX = 4.0;
export const ACCEL = 30.0;
export const MAX_X = 2.15;
export const H_BOUNCE = 1.45;
export const R_MARBLE = 0.34;
export const TILE_HALF = 0.46;
export const HAZ_R = 0.45;
export const PEARL_R = 0.55;
export const NEAR_R = 1.12;
export const HAZ_PERIOD = 2.0;

export const laneX = (lane) => (lane - 2) * LANE_W;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

export function normalizeSeed(seed) {
  if (typeof seed === 'string') {
    const n = Number(seed);
    if (Number.isFinite(n)) seed = n;
    else {
      let h = 2166136261;
      for (let i = 0; i < seed.length; i++) {
        h ^= seed.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      seed = h >>> 0;
    }
  }
  seed = Number(seed);
  if (!Number.isFinite(seed)) seed = 1;
  return (Math.floor(seed) >>> 0) || 1;
}

export function mulberry32(a) {
  a >>>= 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash3(a, b, c) {
  let h = (a | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (b | 0), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h ^ (c | 0), 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length) % arr.length];
const ri = (rng, n) => Math.floor(rng() * n) % n;

function applySteps(start, steps) {
  let cur = start;
  const out = [];
  for (let i = 0; i < steps.length; i++) {
    cur = clamp(cur + steps[i], 0, LANE_COUNT - 1);
    out.push(cur);
  }
  return out;
}

function routeForPattern(pattern, start, rng) {
  const d = start <= 1 ? 1 : start >= 3 ? -1 : rng() < 0.5 ? -1 : 1;
  let steps;
  switch (pattern) {
    case 'hold':
      steps = [0, 0, 0, 0];
      break;
    case 'single': {
      steps = [0, 0, 0, 0];
      steps[ri(rng, 4)] = d;
      break;
    }
    case 'drift':
      steps = rng() < 0.5 ? [0, d, 0, 0] : [0, 0, d, 0];
      break;
    case 'weave':
      steps = rng() < 0.5 ? [d, 0, d, 0] : [0, d, 0, d];
      break;
    case 'zig':
      steps = [d, -d, d, -d];
      break;
    case 'stair':
      steps = [d, d, d, d];
      break;
    case 'swing':
      steps = rng() < 0.5 ? [d, d, -d, 0] : [d, 0, -d, 0];
      break;
    case 'pulse':
      steps = [0, d, 0, -d];
      break;
    case 'snake': {
      steps = [];
      let dir = d;
      let cur = start;
      for (let i = 0; i < 4; i++) {
        if (cur <= 0) dir = 1;
        else if (cur >= LANE_COUNT - 1) dir = -1;
        else if (rng() < 0.3) dir = -dir;
        const move = rng() < 0.82 ? dir : 0;
        steps.push(move);
        cur = clamp(cur + move, 0, LANE_COUNT - 1);
      }
      break;
    }
    default:
      steps = [0, 0, 0, 0];
  }
  return applySteps(start, steps);
}

function pickLanePattern(role, tier, rng) {
  if (role === 'rest') return pick(rng, ['hold', 'hold', 'drift', 'single', 'drift']);
  if (role === 'breathe') return pick(rng, ['drift', 'drift', 'weave', 'single', 'hold']);
  if (role === 'build') {
    return pick(rng, ['zig', 'stair', 'weave', 'swing', 'snake', 'stair', 'snake', 'pulse', 'weave']);
  }
  return pick(rng, ['zig', 'stair', 'snake', 'swing', 'stair', 'snake', 'weave']);
}

function chooseLayout(role, tier, allowHazards, rng) {
  if (role === 'rest') return 'open';
  if (!allowHazards) return 'gaps';
  if (role === 'breathe') return rng() < 0.55 ? 'gaps' : 'mixed';
  if (role === 'build') {
    const r = rng();
    if (r < 0.28) return 'gaps';
    if (r < 0.58) return 'hazards';
    if (r < 0.93) return 'mixed';
    return 'islands';
  }
  const r = rng();
  if (r < 0.2) return 'gaps';
  if (r < 0.45) return 'hazards';
  if (r < 0.8) return 'mixed';
  return 'islands';
}

function buildCounts(role, tier, rng) {
  if (role === 'rest') {
    const counts = [0, 0, 0, 0];
    if (rng() < 0.62) counts[ri(rng, 4)] = 1;
    return counts;
  }
  if (role === 'breathe') {
    const counts = [1, 1, 1, 1];
    for (let i = 0; i < 4; i++) if (rng() < 0.3) counts[i] = 0;
    if (rng() < 0.35) counts[ri(rng, 4)] = 2;
    if (tier >= 0.8 && rng() < 0.35) counts[ri(rng, 4)] = Math.max(counts[ri(rng, 4)], 2);
    return counts.map((c) => clamp(c, 0, 2));
  }
  const allowFour = tier >= 0.86;
  if (role === 'build') {
    let base = Math.round(0.95 + 1.35 * tier + (rng() - 0.5) * 0.7);
    base = clamp(base, 1, 2);
    const c0 = clamp(base - 1 + (rng() < 0.45 ? 1 : 0), 1, 2);
    const c1 = base;
    const c2 = clamp(base + (rng() < 0.4 ? 1 : 0), 1, allowFour && rng() < 0.32 ? 4 : 3);
    const c3 = clamp(base - (rng() < 0.55 ? 1 : 0), 1, 2);
    const counts = [c0, c1, c2, c3];
    if (tier < 0.7) return counts.map((c) => Math.min(c, 2));
    return counts.map((c) => Math.min(c, 3));
  }
  // peak: a four-row swell with a little release at the bottom
  let base;
  if (tier < 0.66) base = 2;
  else if (tier < 0.84) base = rng() < 0.5 ? 2 : 3;
  else base = 3;
  let counts = [
    base,
    Math.min(4, base + 1),
    Math.min(4, base + (rng() < 0.55 ? 1 : 0)),
    Math.max(2, base - (rng() < 0.35 ? 1 : 0)),
  ];
  if (tier < 0.7) counts = counts.map((c) => Math.min(c, 3));
  else if (tier < 0.84) {
    counts = counts.map((c) => Math.min(c, 4));
    if (counts.filter((c) => c === 4).length > 1) counts[3] = Math.min(counts[3], 3);
  }
  return counts.map((c) => clamp(c, 1, 4));
}

function pickBlocked(routeLane, count, nearBias, rng) {
  const cands = [];
  for (let l = 0; l < LANE_COUNT; l++) {
    if (l === routeLane) continue;
    const dist = Math.abs(l - routeLane);
    const key = (nearBias ? dist : -dist) + (rng() - 0.5) * 1.7;
    cands.push([key, l]);
  }
  cands.sort((a, b) => a[0] - b[0]);
  return cands.slice(0, clamp(count, 0, 4)).map((x) => x[1]);
}

function tierForAct(act, seed) {
  if (act < 5) return [0.55, 0.68, 0.8, 0.9, 1.0][act];
  // Later seasons breathe: most are rich, some are a touch lighter.
  const h = hash3(seed, act, 77) % 100;
  if (h < 18) return 0.74;
  if (h < 55) return 0.88;
  return 0.98;
}

const ROLE_PLANS = {
  zero: ['breathe', 'build', 'build', 'peak', 'rest', 'build', 'peak', 'breathe'],
  full: ['rest', 'build', 'build', 'peak', 'rest', 'build', 'build', 'peak', 'breathe'],
};

export class WorldGen {
  constructor(seed) {
    this.seed = normalizeSeed(seed);
    this.rng = mulberry32((this.seed ^ 0xa53c9e17) >>> 0);
    this.rows = [];
    this.lastRoute = 2;
    this.actPlans = new Map();
  }

  ensureRows(n) {
    while (this.rows.length <= n) {
      const act = Math.floor(this.rows.length / ACT_LEN);
      this.generateAct(act);
    }
  }

  getRow(i) {
    this.ensureRows(i);
    return this.rows[i];
  }

  makeOnboarding() {
    const mk = (r, tiles, route, pearlLane, hazards = [], special = '') => ({
      index: r,
      tiles,
      hazards,
      pearl: pearlLane == null ? null : { lane: pearlLane, x: laneX(pearlLane) },
      route,
      special,
    });
    return [
      mk(0, 0b11111, 2, null, [], 'start'),
      mk(1, 0b11111, 2, 2, [], 'gate'),
      mk(2, 0b11011, 1, 1, [], 'gap'),
      mk(3, 0b10111, 2, 2, [], 'gap'),
    ];
  }

  generateAct(act) {
    const tier = tierForAct(act, this.seed);
    if (act === 0) {
      const first = this.makeOnboarding();
      for (const row of first) this.rows.push(row);
      this.lastRoute = 2;
      const roles = ROLE_PLANS.zero;
      const start = ACT_LEN;
      const firstRow = 4;
      for (let p = 0; p < roles.length; p++) {
        this.generatePhrase(act, tier, firstRow + p * 4, p, roles[p], 12);
      }
      void start;
    } else {
      const roles = ROLE_PLANS.full;
      for (let p = 0; p < roles.length; p++) {
        this.generatePhrase(act, tier, act * ACT_LEN + p * 4, p, roles[p], 0);
      }
    }
  }

  generatePhrase(act, tier, startRow, phraseIdx, role, hazardUnlockRow) {
    const rng = this.rng;
    const pattern = pickLanePattern(role, tier, rng);
    const lanes = routeForPattern(pattern, this.lastRoute, rng);
    const layout = chooseLayout(role, tier, startRow >= hazardUnlockRow, rng);
    const counts = buildCounts(role, tier, rng);
    const nearBias = layout === 'islands' ? true : rng() < 0.5;
    const phrasePearlBias = rng();

    for (let i = 0; i < 4; i++) {
      const r = startRow + i;
      const routeLane = lanes[i];
      const allowHazards = r >= hazardUnlockRow;
      let rowLayout = allowHazards ? layout : 'gaps';
      let count = counts[i];
      if (!allowHazards) count = Math.min(count, 2);
      if (role === 'rest') {
        rowLayout = 'gaps';
        count = Math.min(count, 1);
      }
      const blocked = pickBlocked(routeLane, count, nearBias, rng);
      let tiles = 0b11111;
      const hazards = [];
      let special = '';

      // Decide how many of the blocked lanes hold hazards.
      let hazardBudget = 0;
      if (rowLayout === 'hazards') hazardBudget = blocked.length;
      else if (rowLayout === 'mixed') {
        for (const _ of blocked) if (rng() < 0.55) hazardBudget++;
      } else if (rowLayout === 'islands') {
        for (const _ of blocked) if (rng() < 0.3) hazardBudget++;
      }
      // A rest row's occasional single gap must stay a gap.
      const movingChance = rowLayout === 'hazards' ? 0.32 : rowLayout === 'mixed' ? 0.2 : 0;
      let usedMover = false;
      // Shuffle blocked lanes for which ones become hazards so it varies across the row.
      const order = blocked.slice().sort(() => rng() - 0.5);
      const hazardSet = new Set(order.slice(0, hazardBudget));

      for (const lane of blocked) {
        if (!hazardSet.has(lane)) {
          tiles &= ~(1 << lane);
          continue;
        }
        let kind = 'urchin';
        if (!usedMover && allowHazards && rng() < movingChance) {
          kind = act >= 2 && rng() < 0.5 ? 'lantern' : 'sweeper';
          usedMover = true;
        }
        const h = {
          kind,
          lane,
          x: laneX(lane),
          amp: kind === 'urchin' ? 0 : 0.8,
          period: HAZ_PERIOD,
          tLand: r * BEAT,
        };
        hazards.push(h);
      }

      // Mark route-only rows (not during onboarding phrases).
      if (count >= 4) special = 'island';

      this.rows.push({
        index: r,
        tiles,
        hazards,
        pearl: null,
        route: routeLane,
        special,
      });

      // Pearls: a trail through rests, tempting alternatives in the thick of it.
      let pearlChance = 0;
      let pearlAltBias = 0;
      if (role === 'rest') {
        pearlChance = 0.88;
        pearlAltBias = 0.12;
      } else if (role === 'breathe') {
        pearlChance = 0.62 + 0.12 * phrasePearlBias;
        pearlAltBias = 0.3;
      } else if (role === 'build') {
        pearlChance = 0.58;
        pearlAltBias = 0.42;
      } else {
        pearlChance = 0.47;
        pearlAltBias = 0.5;
      }
      if (r > 0 && rng() < pearlChance) {
        const safeAlt = [];
        for (const dl of [-1, 1]) {
          const l = routeLane + dl;
          if (l < 0 || l >= LANE_COUNT) continue;
          if (!(tiles & (1 << l))) continue;
          if (hazards.some((h) => h.lane === l)) continue;
          safeAlt.push(l);
        }
        let lane = routeLane;
        if (safeAlt.length && rng() < pearlAltBias) lane = pick(rng, safeAlt);
        this.rows[r].pearl = { lane, x: laneX(lane) };
      }
    }
    this.lastRoute = lanes[3];
  }
}

// Endless runner goes here.
export class Simulation {
  constructor(seed, opts = {}) {
    this.seed = normalizeSeed(seed);
    this.gen = new WorldGen(this.seed);
    this.gen.ensureRows(16);
    this.row = 0;
    this.flight = 0;
    this.u = 0;
    this.time = 0;
    this.x = 0;
    this.vx = 0;
    this.alive = true;
    this.reason = '';
    this.pearls = 0;
    this.glimmers = 0;
    this.nearMisses = 0;
    this.deathX = 0;
    this.deathRow = 0;
    this.events = [];
    this.collectEvents = opts.events !== false;
    this.targetBounces = opts.targetBounces ?? Infinity;
  }

  get rowFloat() {
    return this.row + this.u;
  }

  get height() {
    const u = this.u;
    return H_BOUNCE * 4 * u * (1 - u);
  }

  get z() {
    return (this.row + this.u) * Z_STEP;
  }

  _emit(ev) {
    if (this.collectEvents) this.events.push(ev);
  }

  drainEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }

  clearEvents() {
    this.events.length = 0;
  }

  step(dt, steer) {
    if (!this.alive) return;
    steer = clamp(steer, -1, 1);
    const dv = clamp(steer * VMAX - this.vx, -ACCEL * dt, ACCEL * dt);
    this.vx += dv;
    this.x += this.vx * dt;
    if (this.x > 2.6) {
      this.x = 2.6;
      if (this.vx > 0) this.vx = 0;
    } else if (this.x < -2.6) {
      this.x = -2.6;
      if (this.vx < 0) this.vx = 0;
    }

    const prevU = this.u;
    this.flight += dt;
    this.time += dt;
    let u = this.flight / BEAT;
    this.u = u;

    for (let k = 1; k <= 3; k++) {
      const mark = k / 4;
      if (prevU < mark && u >= mark) this._emit({ type: 'offbeat', part: k, row: this.row, time: this.time });
    }

    if (u >= 1 - 1e-9) {
      this.flight = Math.max(0, this.flight - BEAT);
      this.u = this.flight / BEAT;
      this._land();
    }
  }

  _land() {
    const r = this.row + 1;
    const row = this.gen.getRow(r);
    const x = this.x;
    let supportLane = -1;
    let best = 99;
    for (let j = 0; j < LANE_COUNT; j++) {
      if (!(row.tiles & (1 << j))) continue;
      const d = Math.abs(x - laneX(j));
      if (d < best) {
        best = d;
        supportLane = j;
      }
    }
    if (supportLane < 0 || best > TILE_HALF) {
      this._die(r, x, 'gap');
      return;
    }
    for (const h of row.hazards) {
      if (Math.abs(x - h.x) < HAZ_R) {
        this._die(r, x, 'hazard');
        return;
      }
    }

    let near = false;
    for (const h of row.hazards) {
      if (Math.abs(x - h.x) <= NEAR_R) {
        near = true;
        break;
      }
    }
    if (!near) {
      for (let j = 0; j < LANE_COUNT; j++) {
        if (row.tiles & (1 << j)) continue;
        if (Math.abs(x - laneX(j)) <= 1.04) {
          near = true;
          break;
        }
      }
    }

    let pearl = null;
    if (row.pearl && Math.abs(x - row.pearl.x) <= PEARL_R) {
      pearl = row.pearl;
      this.pearls++;
      this._emit({ type: 'pearl', row: r, x: row.pearl.x, lane: row.pearl.lane });
    }
    if (near) {
      this.nearMisses++;
      this.glimmers++;
    }

    this.row = r;
    this._emit({
      type: 'land',
      row: r,
      x,
      lane: supportLane,
      near,
      nearMiss: near,
      pearl: pearl ? pearl.lane : -1,
      height: H_BOUNCE,
    });
    if (near) this._emit({ type: 'nearMiss', row: r, x, glimmers: this.glimmers });
  }

  _die(r, x, reason) {
    this.alive = false;
    this.reason = reason;
    this.deathX = x;
    this.deathRow = r;
    this.vxAtDeath = this.vx;
    this.u = 1;
    this._emit({ type: 'death', reason, row: r, x, time: this.time, vx: this.vx });
  }
}

// ---------------------------------------------------------------------------
// Bot: looks ahead over the visible rows, plans a reachable lane path, and
// steers with the same analog input, speed cap and acceleration cap as a player.

export const BOT_KP = 250;
export const BOT_KD = 32;
export const HUMAN_KP = 150;
export const HUMAN_KD = 24;

export function controlSteer(targetX, x, vx, dt, kp, kd) {
  const a = kp * (targetX - x) - kd * vx;
  const vDes = clamp(vx + clamp(a, -ACCEL, ACCEL) * dt, -VMAX, VMAX);
  return clamp(vDes / VMAX, -1, 1);
}

export function steerToward(targetX, x, vx, dt) {
  return controlSteer(targetX, x, vx, dt, HUMAN_KP, HUMAN_KD);
}

function laneSafeForBot(row, lane) {
  if (!(row.tiles & (1 << lane))) return false;
  const x = laneX(lane);
  for (const h of row.hazards) {
    if (Math.abs(x - h.x) < HAZ_R + 0.16) return false;
  }
  return true;
}

export class Bot {
  constructor(sim, opts = {}) {
    this.sim = sim;
    this.horizon = opts.horizon ?? 14;
    this.planRow = -1;
    this.targetLane = 2;
    this.targetX = laneX(2);
    this.fallbacks = 0;
    this._plan();
  }

  steer(dt) {
    const sim = this.sim;
    if (!sim.alive) return 0;
    if (this.planRow !== sim.row) this._plan();
    const steer = controlSteer(this.targetX, sim.x, sim.vx, dt, BOT_KP, BOT_KD);
    return steer;
  }

  _plan() {
    const sim = this.sim;
    const r0 = sim.row + 1;
    const H = this.horizon;
    const rows = [];
    for (let i = 0; i < H; i++) rows.push(sim.gen.getRow(r0 + i));
    const curLane = clamp(Math.round(sim.x / LANE_W + 2), 0, LANE_COUNT - 1);
    const NEG = -1e9;
    const val = Array.from({ length: H }, () => new Float64Array(LANE_COUNT).fill(NEG));
    const move = Array.from({ length: H }, () => new Int8Array(LANE_COUNT).fill(-1));
    const safe = rows.map((row) => {
      const a = [false, false, false, false, false];
      for (let l = 0; l < LANE_COUNT; l++) a[l] = laneSafeForBot(row, l);
      return a;
    });

    const reward = (i, lane) => {
      const row = rows[i];
      let v = -0.006 * Math.abs(lane - 2);
      if (row.pearl && row.pearl.lane === lane) v += 1.0;
      return v;
    };

    for (let l = 0; l < LANE_COUNT; l++) {
      if (safe[H - 1][l]) val[H - 1][l] = reward(H - 1, l);
    }
    for (let i = H - 2; i >= 0; i--) {
      for (let l = 0; l < LANE_COUNT; l++) {
        if (!safe[i][l]) continue;
        let best = NEG;
        let bestK = -1;
        for (let k = Math.max(0, l - 1); k <= Math.min(LANE_COUNT - 1, l + 1); k++) {
          if (val[i + 1][k] > best) {
            best = val[i + 1][k];
            bestK = k;
          }
        }
        if (best > NEG / 2) {
          // Tiny inertia bonus keeps straight paths tidy when all else is equal.
          const cont = bestK === l ? 0.002 : 0;
          val[i][l] = reward(i, l) + best + cont;
          move[i][l] = bestK;
        }
      }
    }

    let bestLane = -1;
    let bestScore = NEG;
    for (let l = 0; l < LANE_COUNT; l++) {
      if (!safe[0][l]) continue;
      if (Math.abs(l - curLane) > 1) continue;
      const score = val[0][l] - 0.004 * Math.abs(laneX(l) - sim.x);
      if (score > bestScore) {
        bestScore = score;
        bestLane = l;
      }
    }

    // Robustness: if the immediate ±1 neighbourhood is boxed in, use the
    // generator's guaranteed stepping-stone lane (still steered within limits).
    if (bestLane < 0) {
      this.fallbacks++;
      const row = rows[0];
      const firstSafe = [];
      for (let l = 0; l < LANE_COUNT; l++) if (safe[0][l]) firstSafe.push(l);
      let pickL = row.route;
      if (!safe[0][pickL] && firstSafe.length) {
        firstSafe.sort((a, b) => Math.abs(laneX(a) - sim.x) - Math.abs(laneX(b) - sim.x));
        pickL = firstSafe[0];
      }
      bestLane = pickL;
    }

    this.planRow = sim.row;
    this.targetLane = bestLane;
    this.targetX = laneX(bestLane);
  }
}

export function solve(seed, bounces = 300) {
  const target = Math.max(0, Math.floor(Number(bounces) || 0));
  const sim = new Simulation(seed, { events: false });
  const bot = new Bot(sim);
  if (target === 0) return { survived: true, bounces: 0, reason: '' };
  const beatTicks = Math.round(BEAT / DT);
  const stepLimit = target * beatTicks + beatTicks * 2;
  let steps = 0;
  while (sim.alive && sim.row < target && steps < stepLimit) {
    const steer = bot.steer(DT);
    sim.step(DT, steer);
    steps++;
  }
  const survived = sim.alive && sim.row >= target;
  return {
    survived,
    bounces: sim.row,
    reason: survived ? '' : sim.reason || 'timeout',
  };
}
