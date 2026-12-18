// RIM RIOT simulation core. Pure, deterministic, fixed timestep (DT). No DOM, no three.js.
import { COURT, DT, RULES, hoopX, attackDir } from './constants.js';
import { TEAMS } from './teams.js';
import { makeRng, hashSeed } from './rng.js';
import { aiInput, makeAI } from './ai.js';

export const G = 12.5; // gravity for bodies and loose balls
export const SHOT_G = 11; // gravity used for shot arcs

// Numbers that tie the simulation to the character rig (hand positions as multiples of body height).
export const RIG = {
  reach: 1.3, // standing reach of one hand above the feet
  dunkReach: 1.27, // hand height above the feet at the moment of the slam
  dunkBack: 0.2, // root sits this far (x height) short of the rim centre at the slam
  releaseUp: 1.2, // jump-shot release point above the feet
  releaseFwd: 0.18,
  chest: 0.66,
};

export const DUNKS = [
  { id: 'tomahawk', name: 'TOMAHAWK', extra: 0.0, apex: 0.3, hang: 0.16, tier: 1, power: 1.0 },
  { id: 'twohand', name: 'TWO-HAND JAM', extra: 0.0, apex: 0.25, hang: 0.5, tier: 1, power: 1.2 },
  { id: 'windmill', name: 'WINDMILL', extra: 0.12, apex: 0.5, hang: 0.22, tier: 2, power: 1.7 },
  { id: 'reverse', name: 'REVERSE', extra: 0.08, apex: 0.4, hang: 0.3, tier: 2, power: 1.6 },
  { id: 'spin', name: '360', extra: 0.16, apex: 0.65, hang: 0.2, tier: 3, power: 2.1 },
  { id: 'legs', name: 'TWEENER', extra: 0.18, apex: 0.75, hang: 0.2, tier: 3, power: 2.3 },
  { id: 'flip', name: 'FRONT FLIP', extra: 0.26, apex: 1.0, hang: 0.3, tier: 4, power: 2.8 },
  { id: 'rocket', name: 'ROCKET', extra: 0.22, apex: 1.2, hang: 0.55, tier: 4, power: 3.0 },
];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const hyp = Math.hypot;
function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }

const SHOOT_GATHER = 0.1;
const SHOOT_JUMP_H = 0.72;
const SHOOT_V = Math.sqrt(2 * G * SHOOT_JUMP_H);
export const SHOOT_APEX = SHOOT_GATHER + SHOOT_V / G; // ~0.44
export const SHOOT_LAND = SHOOT_GATHER + (2 * SHOOT_V) / G; // ~0.78

function resolveTeam(t) {
  if (typeof t === 'number') return TEAMS[((t % TEAMS.length) + TEAMS.length) % TEAMS.length];
  if (typeof t === 'string') return TEAMS.find((x) => x.id === t) || TEAMS[0];
  return t || TEAMS[0];
}

export function isThree(team, x, z) {
  const d = hyp(hoopX(team) - x, z);
  return d > COURT.threeR || Math.abs(z) > COURT.threeCornerZ;
}

export function createGame(opts = {}) {
  const seed = hashSeed(opts.seed ?? 1);
  const rng = makeRng(seed);
  const teams = [resolveTeam(opts.teams ? opts.teams[0] : 0), resolveTeam(opts.teams ? opts.teams[1] : 1)];
  const quarterLen = opts.quarterLen ?? RULES.quarterLen;
  const otLen = opts.otLen ?? RULES.otLen;
  const shotClockLen = opts.shotClock ?? RULES.shotClock;
  const controllers = opts.controllers || ['cpu', 'cpu', 'cpu', 'cpu'];
  const levels = opts.levels || ['pro', 'pro', 'pro', 'pro'];

  const g = {
    seed, rng, teams, opts,
    tick: 0, time: 0,
    phase: 'pregame', phaseT: 0,
    quarter: 1, clock: quarterLen, shotClock: shotClockLen,
    score: [0, 0], quarterScores: [[0], [0]],
    possession: -1, lastScorer: -1, tipWinner: 0,
    players: [], ball: null, events: [],
    done: false, winner: -1, sudden: false,
    breakT: 0, breakLen: opts.breakLen ?? 0, scoredLen: opts.scoredLen ?? 1.15,
    buzzerPending: false, looseT: 0, noScoreT: 0,
    dunks: 0, playedSeconds: 0, leadTeam: -1,
    inbound: null, tip: null,
    quarterLen, otLen, shotClockLen,
    lastMake: null,
  };

  // ------------------------------------------------------------------ players
  for (let i = 0; i < 4; i++) {
    const team = i < 2 ? 0 : 1;
    const def = teams[team].players[i % 2];
    const s = def.stats;
    const p = {
      idx: i, team, def, ctrl: controllers[i] === 'human' ? 'human' : 'cpu', level: levels[i] || 'pro',
      h: def.height,
      topSpeed: 5.25 + s.spd * 0.215,
      jumpH: 0.74 + s.blk * 0.04 + s.dunk * 0.012,
      mass: 0.75 + s.pwr * 0.07 + (def.build - 1) * 0.5,
      hand: (def.number % 5 === 0) ? -1 : 1,
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, facing: team === 0 ? 0 : Math.PI,
      state: 'free', st: 0, dur: 0, variant: 0,
      relT: -1, slamT: 0, hangT: 0, released: false, hit: false,
      x0: 0, z0: 0, x1: 0, z1: 0, y1: 0, apex: 0, tx: 0, ty: 0, tz: 0, hasTarget: false,
      turbo: 1, turboOn: false, turboRest: 0,
      fire: false, streak: 0, fireMakes: 0,
      hasBall: false, defending: false,
      pShoot: false, pPass: false, pShove: false,
      mx: 0, mz: 0, wantTurbo: false, shootHeld: false,
      cdSteal: 0, cdShove: 0, cdJump: 0, invuln: 0, slow: 0, noPick: 0,
      wantRelease: false, shotInfo: null, oopFrom: -1, callPass: 0, callShoot: 0,
      isJumper: false, auto: null,
      stats: { pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, dunks: 0, reb: 0, ast: 0, stl: 0, blk: 0, shoves: 0 },
      ai: null, seq: 0, lastDunk: -1,
    };
    p.ai = makeAI(g, p);
    g.players.push(p);
  }

  g.ball = {
    x: 0, y: 1.2, z: 0, vx: 0, vy: 0, vz: 0, state: 'dead', holder: -1,
    t: 0, T: 0, sx: 0, sy: 0, sz: 0, ex: 0, ey: 0, ez: 0, vy0: 0,
    shooter: -1, make: false, points: 2, kind: 'jump', missType: 0, pct: 0, hoop: 0, peaked: false,
    to: -1, from: -1, lob: 0, safe: false, oop: false, tried: [false, false, false, false],
    lastTouch: -1, lastShooter: -1, fromShot: false, rimTouched: false, fire: false,
    passFrom: -1, passTime: -99, spin: 0, netT: 0, live: false, seq: 0,
  };
  const ball = g.ball;
  g.C = { SHOOT_APEX, SHOOT_LAND, SHOOT_GATHER, G, RIG };

  function emit(type, data) { const e = data || {}; e.type = type; e.time = g.time; g.events.push(e); return e; }
  const mateOf = (p) => g.players[p.idx ^ 1];
  const holder = () => (ball.state === 'held' && ball.holder >= 0 ? g.players[ball.holder] : null);
  g.holder = holder; g.mateOf = mateOf; g.emit = emit;

  // ------------------------------------------------------------------ helpers
  function setState(p, state, dur = 0, variant = 0) {
    p.seq = (p.seq | 0) + 1; p.state = state; p.st = 0; p.dur = dur; p.variant = variant; p.hit = false; p.relT = -1; p.released = false; p.hasTarget = false;
  }
  function setTarget(p, x, y, z) { p.tx = x; p.ty = y; p.tz = z; p.hasTarget = true; }

  function holdPos(p, out) {
    const c = Math.cos(p.facing), s = Math.sin(p.facing);
    let up = 0.55, fwd = 0.38;
    if (p.state === 'shoot') { up = RIG.releaseUp; fwd = RIG.releaseFwd; }
    else if (p.state === 'dunk' || p.state === 'oop' || p.state === 'layup') { up = RIG.dunkReach; fwd = 0.2; }
    else if (p.state === 'hold') { up = 1.15; fwd = 0.1; }
    out.x = p.x + c * fwd * p.h; out.y = p.y + up * p.h; out.z = p.z + s * fwd * p.h;
    return out;
  }
  const tmpV = { x: 0, y: 0, z: 0 };

  function giveBall(p, how) {
    const prevTeam = g.possession;
    ball.state = 'held'; ball.holder = p.idx; p.hasBall = true; ball.lastTouch = p.idx;
    ball.vx = ball.vy = ball.vz = 0; ball.fire = p.fire;
    for (const q of g.players) if (q !== p) q.hasBall = false;
    g.looseT = 0;
    if (prevTeam !== p.team || ball.rimTouched) { g.shotClock = shotClockLen; g.scWarn = 6; }
    ball.rimTouched = false; ball.fromShot = false;
    g.possession = p.team;
    if (how) emit('catch', { p: p.idx, how });
  }

  function dropBall(vx, vy, vz, x, y, z) {
    const h = holder();
    if (h) h.hasBall = false;
    if (x !== undefined) { ball.x = x; ball.y = y; ball.z = z; }
    ball.state = 'loose'; ball.holder = -1; ball.vx = vx; ball.vy = vy; ball.vz = vz; ball.live = true; g.looseT = 0;
    for (const q of g.players) q.hasBall = false;
  }

  function nearestOpp(p) {
    let best = null, bd = 1e9;
    for (const q of g.players) if (q.team !== p.team) { const d = hyp(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = q; } }
    return { q: best, d: bd };
  }
  g.nearestOpp = nearestOpp;

  // How smothered is a shot from p right now (0 open .. 1 a hand in the face).
  function contestOn(p) {
    const hx = hoopX(p.team);
    const toHx = hx - p.x, toHz = -p.z; const hl = hyp(toHx, toHz) || 1;
    let c = 0;
    for (const q of g.players) {
      if (q.team === p.team) continue;
      if (q.state === 'fall' || q.state === 'stumble') continue;
      const dx = q.x - p.x, dz = q.z - p.z; const d = hyp(dx, dz);
      if (d > 2.2) continue;
      const front = (dx * toHx + dz * toHz) / (hl * (d || 1)); // 1 = directly between shooter and hoop
      let v = (1 - d / 2.2) * (0.55 + 0.45 * clamp(front + 0.3, 0, 1));
      if (q.state === 'jump' && q.y > 0.15) v *= 1.5 + q.h * 0.1;
      else if (q.state === 'free') v *= 0.8 + (q.h - 1.7) * 0.25;
      else v *= 0.6;
      if (v > c) c = v;
    }
    return clamp(c, 0, 1);
  }
  g.contestOn = contestOn;

  function basePct(p, d, three) {
    const s = p.def.stats;
    if (three) {
      const over = Math.max(0, d - (COURT.threeR + 0.6));
      return Math.max(0.03, 0.285 + s.three * 0.021 - over * 0.075);
    }
    if (d <= 2.6) return 0.66 + s.dunk * 0.004;
    const k = clamp((d - 2.6) / (COURT.threeR - 2.6), 0, 1);
    return lerp(0.53, 0.42, k) + s.three * 0.009;
  }
  g.estimatePct = (p, x, z, contest) => {
    const d = hyp(hoopX(p.team) - x, z);
    let pct = basePct(p, d, isThree(p.team, x, z)) * (1 - 0.6 * contest);
    if (p.fire) pct = Math.min(0.93, pct * 1.45 + 0.08);
    return pct;
  };

  // ------------------------------------------------------------------ actions
  function dunkRange(p) { return 2.5 + p.def.stats.dunk * 0.17; }
  g.dunkRange = dunkRange;

  function pickDunk(p, d) {
    const s = p.def.stats.dunk;
    let maxTier = s >= 9 ? 4 : s >= 7 ? 3 : s >= 4 ? 2 : 1;
    if (p.fire) maxTier = Math.min(4, maxTier + 1);
    const pool = [];
    for (let i = 0; i < DUNKS.length; i++) {
      const t = DUNKS[i].tier;
      if (t > maxTier) continue;
      // big dunks need room to fly
      if (t >= 3 && d < 1.9) continue;
      if (t === 4 && d < 2.6) continue;
      const w = t === maxTier ? 3 : t === maxTier - 1 ? 2 : 1;
      for (let k = 0; k < w; k++) pool.push(i);
    }
    if (!pool.length) return d < 1.2 ? 1 : 0;
    let v = pool[rng.int(pool.length)];
    if (v === p.lastDunk) v = pool[rng.int(pool.length)];
    p.lastDunk = v;
    return v;
  }

  function trafficOn(p) {
    const hx = hoopX(p.team);
    const ax = hx - p.x, az = -p.z; const al = hyp(ax, az) || 1;
    let c = 0;
    for (const q of g.players) {
      if (q.team === p.team || q.state === 'fall' || q.state === 'stumble') continue;
      const bx = q.x - p.x, bz = q.z - p.z;
      const along = (bx * ax + bz * az) / al;
      if (along < 0.1 || along > al + 0.4) continue;
      const perp = Math.abs(bx * az - bz * ax) / al;
      const v = clamp(1 - perp / 1.1, 0, 1) * (q.state === 'jump' ? 1.15 : 0.85);
      if (v > c) c = v;
    }
    return clamp(c, 0, 1);
  }
  g.trafficOn = trafficOn;

  function startFlight(p, kind, d) {
    const hx = hoopX(p.team);
    let ax = hx - p.x, az = -p.z; const l = hyp(ax, az);
    if (l < 0.05) { ax = attackDir(p.team); az = 0; } else { ax /= l; az /= l; }
    p.x0 = p.x; p.z0 = p.z;
    p.x1 = hx - ax * RIG.dunkBack * p.h; p.z1 = -az * RIG.dunkBack * p.h;
    p.y1 = Math.max(0.5, COURT.rimY - RIG.dunkReach * p.h + 0.02);
    p.facing = Math.atan2(az, ax);
    p.vx = p.vz = 0; p.vy = 0;
    setTarget(p, hx, COURT.rimY, 0);
  }

  function startDunk(p) {
    const hx = hoopX(p.team);
    const d = hyp(hx - p.x, p.z);
    const v = pickDunk(p, d);
    const D = DUNKS[v];
    setState(p, 'dunk', 0, v);
    startFlight(p, 'dunk', d);
    p.slamT = clamp(0.46 + d * 0.105, 0.52, 1.0) + D.extra;
    p.hangT = D.hang;
    p.apex = D.apex + (p.fire ? 0.25 : 0);
    p.dunkDist = d;
    const comfy = 2.3 + p.def.stats.dunk * 0.2;
    // bodies between the take-off spot and the rim make it a much harder finish
    const traffic = trafficOn(p);
    let pct = 0.985 - Math.max(0, d - comfy) * 0.14 - (10 - p.def.stats.dunk) * 0.004 - traffic * 0.55;
    if (p.fire) pct = Math.max(pct, 0.9);
    pct = clamp(pct, 0.3, 0.995);
    p.shotInfo = { kind: 'dunk', pct, make: rng() < pct, dist: d, pts: 2, quality: 'dunk', contest: traffic };
    p.stats.fga++;
    emit('dunk_start', { p: p.idx, variant: v, slamT: p.slamT, dist: d });
  }

  function startLayup(p) {
    const hx = hoopX(p.team);
    const d = hyp(hx - p.x, p.z);
    setState(p, 'layup', 0.76, 0);
    let ax = hx - p.x, az = -p.z; const l = hyp(ax, az) || 1; ax /= l; az /= l;
    p.x0 = p.x; p.z0 = p.z;
    const stop = Math.min(0.75, d * 0.6);
    p.x1 = hx - ax * stop; p.z1 = -az * stop;
    p.facing = Math.atan2(az, ax);
    p.vx = p.vz = 0;
    setTarget(p, hx, COURT.rimY, 0);
    emit('jump', { p: p.idx, kind: 'layup' });
  }

  function startShoot(p) {
    setState(p, 'shoot', SHOOT_LAND + 0.1, 0);
    const hx = hoopX(p.team);
    p.facing = Math.atan2(-p.z, hx - p.x);
    p.wantRelease = false;
    // keep a little drift (leaners / fadeaways) but mostly go straight up
    p.vx *= 0.35; p.vz *= 0.35;
    p.shotX = p.x; p.shotZ = p.z;
    setTarget(p, hx, COURT.rimY, 0);
  }

  // offensive shoot button: dunk, lay-up or jumper depending on where you are and whether turbo is held
  function shootAction(p, turbo) {
    const hx = hoopX(p.team);
    const d = hyp(hx - p.x, p.z);
    const behind = (hx - p.x) * attackDir(p.team) < -0.3; // behind the backboard plane
    if (!behind && d < dunkRange(p) && turbo && (p.turbo > 0.05 || p.fire)) {
      if (!p.fire) p.turbo = Math.max(0, p.turbo - 0.12);
      startDunk(p); return;
    }
    if (!behind && d < 2.7) { startLayup(p); return; }
    startShoot(p);
  }

  function releaseShot(p, kind) {
    const hx = hoopX(p.team);
    const sx = kind === 'jump' ? p.shotX : p.x, sz = kind === 'jump' ? p.shotZ : p.z;
    const d = hyp(hx - p.x, p.z);
    const three = kind === 'jump' && isThree(p.team, sx, sz);
    const contest = contestOn(p);
    let pct, quality = 'good', timing = 1;
    if (kind === 'layup') {
      pct = 0.8 + p.def.stats.dunk * 0.006 - contest * 0.36;
      quality = 'layup';
    } else {
      const e = p.st - SHOOT_APEX; const ae = Math.abs(e);
      if (ae <= 0.04) { quality = 'perfect'; timing = 1.16; }
      else if (ae <= 0.1) { quality = 'good'; timing = 1.0; }
      else { quality = e < 0 ? 'early' : 'late'; timing = clamp(1.0 - (ae - 0.1) * 2.6, 0.5, 1); }
      pct = basePct(p, d, three) * timing * (1 - 0.6 * contest);
      if (!three && p.streak === 2) pct *= 1.05;
    }
    if (p.fire) pct = Math.min(0.93, pct * 1.45 + 0.08);
    if (opts.pctScale) pct *= opts.pctScale[p.idx] ?? 1;
    pct = clamp(pct, 0.02, 0.96);
    const make = rng() < pct;
    holdPos(p, tmpV);
    p.hasBall = false; p.released = true; p.relT = 0;
    ball.state = 'shot'; ball.holder = -1; ball.shooter = p.idx; ball.lastShooter = p.idx; ball.lastTouch = p.idx;
    ball.kind = kind; ball.points = three ? 3 : 2; ball.make = make; ball.pct = pct; ball.fire = p.fire;
    ball.hoop = p.team; ball.peaked = false; ball.live = true; ball.fromShot = true; ball.rimTouched = false;
    ball.sx = tmpV.x; ball.sy = tmpV.y; ball.sz = tmpV.z; ball.t = 0;
    const R = COURT.rimR;
    let ex = hx, ey = COURT.rimY, ez = 0, missType = 0;
    let ux = hx - ball.sx, uz = -ball.sz; const ul = hyp(ux, uz) || 1; ux /= ul; uz /= ul;
    if (make) {
      const j = quality === 'perfect' ? 0.02 : 0.07;
      ex += (rng() - 0.5) * j; ez += (rng() - 0.5) * j;
    } else {
      const r = rng();
      if (pct < 0.16 && r < 0.3) { missType = 3; ex -= ux * (R + 0.35 + rng() * 0.4); ez -= uz * (R + 0.35) + (rng() - 0.5) * 0.5; ey -= 0.1; } // airball short
      else if (r < 0.45) { missType = 0; ex -= ux * R; ez -= uz * R; } // front rim
      else if (r < 0.8) { missType = 1; ex += ux * R * 0.95; ez += uz * R * 0.95; } // back rim
      else { missType = 2; const sgn = rng() < 0.5 ? -1 : 1; ex += -uz * R * sgn; ez += ux * R * sgn; } // side
      ey += 0.02;
    }
    ball.missType = missType;
    ball.ex = ex; ball.ey = ey; ball.ez = ez;
    const T = kind === 'layup' ? 0.36 + d * 0.05 : clamp(0.72 + d * 0.068, 0.75, 1.55);
    ball.T = T; ball.vy0 = (ey - ball.sy + 0.5 * SHOT_G * T * T) / T;
    ball.x = ball.sx; ball.y = ball.sy; ball.z = ball.sz;
    p.stats.fga++; if (three) p.stats.tpa++;
    p.shotInfo = { kind, pct, make, dist: d, pts: ball.points, quality, contest, timing };
    emit('shot', { p: p.idx, kind, pct, quality, contest, dist: d, pts: ball.points, make, three, fire: p.fire, clutch: g.clock < 2.5 });
  }

  function passTarget(p) { return mateOf(p); }

  function startPass(p, variant, lob) {
    const to = passTarget(p);
    setState(p, 'pass', 0.3, variant);
    p.passTo = to.idx; p.passLob = lob || 0;
    p.facing = Math.atan2(to.z - p.z, to.x - p.x);
    setTarget(p, to.x, to.y + to.h * RIG.chest, to.z);
  }

  function throwPass(p) {
    const to = g.players[p.passTo];
    holdPos(p, tmpV);
    p.hasBall = false; p.relT = 0;
    ball.state = 'pass'; ball.holder = -1; ball.from = p.idx; ball.to = to.idx; ball.t = 0; ball.lastTouch = p.idx;
    ball.sx = p.x + Math.cos(p.facing) * 0.4; ball.sy = p.y + p.h * (p.state === 'shoot' ? 1.15 : 0.68); ball.sz = p.z + Math.sin(p.facing) * 0.4;
    ball.x = ball.sx; ball.y = ball.sy; ball.z = ball.sz;
    const d = hyp(to.x - p.x, to.z - p.z);
    ball.oop = to.state === 'oop';
    ball.safe = g.phase !== 'live';
    if (ball.oop) {
      const remain = to.slamT - 0.2 - to.st;
      ball.T = Math.max(0.16, remain); ball.lob = clamp(d * 0.12, 0.4, 1.3);
    } else {
      const speed = 15.5 + (p.fire ? 3 : 0);
      ball.T = clamp(d / speed, 0.14, 1.1); ball.lob = p.passLob ? clamp(d * 0.16, 0.5, 2.2) : d * 0.03;
      if (p.passLob) ball.T *= 1.35;
    }
    ball.tried[0] = ball.tried[1] = ball.tried[2] = ball.tried[3] = false;
    ball.live = true; ball.fromShot = false; ball.fire = false;
    ball.passFrom = p.idx; ball.passTime = g.time;
    emit('pass', { from: p.idx, to: to.idx, lob: !!p.passLob || ball.oop, oop: ball.oop });
  }

  function oopZone(q) {
    const d = hyp(hoopX(q.team) - q.x, q.z);
    const behind = (hoopX(q.team) - q.x) * attackDir(q.team) < 0.2;
    return !behind && d < 5.2 && d > 0.9;
  }
  g.oopZone = oopZone;

  function startOop(q, minT) {
    const hx = hoopX(q.team);
    const d = hyp(hx - q.x, q.z);
    setState(q, 'oop', 0, 0);
    startFlight(q, 'oop', d);
    q.slamT = Math.max(clamp(0.6 + d * 0.09, 0.66, 1.05), minT || 0);
    q.hangT = 0.4; q.apex = 0.55; q.dunkDist = d;
    q.shotInfo = null;
    emit('oop_start', { p: q.idx, slamT: q.slamT });
  }

  function startJump(p, variant) {
    setState(p, 'jump', 0, variant);
    p.vy = Math.sqrt(2 * G * (variant === 2 ? p.jumpH * 1.1 : p.jumpH));
    p.jumpDur = (2 * p.vy) / G;
    p.cdJump = p.jumpDur + 0.18;
    p.vx *= 0.5; p.vz *= 0.5;
    emit('jump', { p: p.idx, kind: variant === 2 ? 'tip' : 'jump' });
  }

  function startSteal(p) { setState(p, 'steal', 0.3, 0); p.cdSteal = 0.42; }
  function startShove(p) {
    setState(p, 'shove', 0.38, 0); p.cdShove = 0.75;
    if (!p.fire) p.turbo = Math.max(0, p.turbo - 0.1);
    const c = Math.cos(p.facing), s = Math.sin(p.facing);
    p.vx = c * 5.2; p.vz = s * 5.2;
  }

  function knockDown(v, fromX, fromZ, power, by) {
    if (v.state === 'fall') return;
    let dx = v.x - fromX, dz = v.z - fromZ; const l = hyp(dx, dz) || 1; dx /= l; dz /= l;
    // fell forward or backward relative to own facing
    const dot = dx * Math.cos(v.facing) + dz * Math.sin(v.facing);
    const hadBall = v.hasBall;
    setState(v, 'fall', 1.25, dot > 0.2 ? 1 : 0);
    v.vx = dx * 4.2 * power; v.vz = dz * 4.2 * power; v.vy = 0;
    if (v.y > 0) v.vy = -1;
    v.invuln = 1.25 + 0.7;
    if (hadBall) {
      dropBall(dx * 2.5 + (rng() - 0.5) * 3, 2.2 + rng() * 1.5, dz * 2.5 + (rng() - 0.5) * 3, v.x, v.y + v.h * 0.6, v.z);
      v.noPick = 1.0; ball.lastTouch = by ? by.idx : v.idx;
    }
    emit('fall', { p: v.idx, by: by ? by.idx : -1, x: v.x, z: v.z });
  }

  // ------------------------------------------------------------------ scoring
  function awardScore(team, pts, scorerIdx, info) {
    const before0 = g.score[0], before1 = g.score[1];
    g.score[team] += pts;
    g.quarterScores[team][g.quarterScores[team].length - 1] += pts;
    g.noScoreT = 0;
    const scorer = scorerIdx >= 0 ? g.players[scorerIdx] : null;
    let fireOn = false, spark = false;
    if (scorer && scorer.team === team) {
      scorer.stats.pts += pts; scorer.stats.fgm++; if (pts === 3) scorer.stats.tpm++;
      if (ball.passFrom === (scorer.idx ^ 1) && g.time - ball.passTime < 4.5) g.players[scorer.idx ^ 1].stats.ast++;
      scorer.streak++;
      if (scorer.fire) {
        scorer.fireMakes++;
        if (scorer.fireMakes >= 4) { scorer.fire = false; scorer.streak = 0; emit('fire_off', { p: scorer.idx, reason: 'burnout' }); }
      } else if (scorer.streak >= 3) { scorer.fire = true; scorer.fireMakes = 0; fireOn = true; }
      else if (scorer.streak === 2) spark = true;
    }
    // the other team's streaks are doused
    for (const q of g.players) {
      if (q.team !== team) {
        if (q.fire) { q.fire = false; emit('fire_off', { p: q.idx, reason: 'doused' }); }
        q.streak = 0; q.fireMakes = 0;
      }
    }
    const lead = g.score[0] === g.score[1] ? -1 : g.score[0] > g.score[1] ? 0 : 1;
    const wasLead = before0 === before1 ? -1 : before0 > before1 ? 0 : 1;
    const e = emit('score', Object.assign({
      team, pts, p: scorerIdx, score: [g.score[0], g.score[1]], tie: lead === -1,
      leadChange: lead !== -1 && wasLead !== -1 && lead !== wasLead, tookLead: lead !== -1 && wasLead === -1 && (before0 + before1) > 0,
      buzzer: g.clock <= 0, clutch: g.quarter >= 4 && g.clock < 20, hoop: team,
    }, info || {}));
    if (spark) emit('spark', { p: scorerIdx });
    if (fireOn) emit('fire_on', { p: scorerIdx });
    g.lastScorer = scorerIdx; g.lastMake = e;
    for (const q of g.players) {
      if (q.state !== 'free' || q.auto) continue;
      const idle = q.ctrl !== 'human' || (Math.abs(q.mx) + Math.abs(q.mz) < 0.2);
      if (!idle) continue;
      if (q.idx === scorerIdx) setState(q, 'celebrate', 0.95, rng.int(4));
      else if (q.team === team && rng() < 0.3) setState(q, 'celebrate', 0.8, rng.int(4));
      else if (q.team !== team && q.ctrl !== 'human' && rng() < 0.22) setState(q, 'celebrate', 0.7, 4);
    }
    g.phase = 'scored'; g.phaseT = 0; g.scoredTeam = team;
    g.scoredHold = (info && (info.kind === 'dunk' || info.kind === 'oop')) ? g.scoredLen + 0.5 : g.scoredLen;
    if (g.sudden) { g.suddenWon = true; }
  }

  // ------------------------------------------------------------------ phases
  function place(p, x, z, facing) {
    p.x = x; p.z = z; p.y = 0; p.vx = p.vy = p.vz = 0; p.facing = facing;
    setState(p, 'free'); p.auto = null; p.slow = 0; p.invuln = 0;
  }

  function setupTip() {
    g.phase = 'tipoff'; g.phaseT = 0;
    for (let t = 0; t < 2; t++) {
      const a = g.players[t * 2], b = g.players[t * 2 + 1];
      const jumper = (a.h + a.def.stats.blk * 0.01) >= (b.h + b.def.stats.blk * 0.01) ? a : b;
      const other = jumper === a ? b : a;
      const dir = attackDir(t);
      jumper.isJumper = true; other.isJumper = false;
      place(jumper, -dir * 0.62, 0, dir > 0 ? 0 : Math.PI);
      place(other, -dir * 4.2, t === 0 ? 2.4 : -2.4, dir > 0 ? 0 : Math.PI);
    }
    for (const q of g.players) q.hasBall = false;
    ball.state = 'dead'; ball.holder = -1; ball.x = 0; ball.y = 1.25; ball.z = 0.35; ball.vx = ball.vy = ball.vz = 0; ball.live = false;
    g.tip = { tossed: false, done: false };
    g.possession = -1; g.shotClock = shotClockLen;
    emit('tip_setup', {});
  }

  function setupInbound(team, teleport) {
    g.phase = 'inbound'; g.phaseT = 0;
    const dir = attackDir(team);
    const a = g.players[team * 2], b = g.players[team * 2 + 1];
    // the computer takes the ball out when it has a human partner; otherwise whoever is nearer the baseline
    let inb;
    if (a.ctrl === 'human' && b.ctrl !== 'human') inb = b;
    else if (b.ctrl === 'human' && a.ctrl !== 'human') inb = a;
    else inb = (a.x * dir <= b.x * dir) ? a : b;
    if (inb.state === 'fall' || inb.state === 'dunk' || inb.state === 'oop') { const o = inb === a ? b : a; if (o.ctrl !== 'human' || inb.ctrl === 'human') inb = o; }
    const rec = inb === a ? b : a;
    const side = (inb.z >= 0 ? 1 : -1);
    const spot = { x: -dir * (COURT.halfL + 0.75), z: side * 1.7 };
    const recSpot = { x: -dir * (COURT.halfL - 5.2), z: -side * 1.6 };
    g.inbound = { team, inb: inb.idx, rec: rec.idx, spot, recSpot, stage: 0, t: 0 };
    g.possession = team; g.shotClock = shotClockLen; g.scWarn = 6;
    if (teleport) {
      place(inb, spot.x, spot.z, dir > 0 ? 0 : Math.PI);
      place(rec, recSpot.x, recSpot.z, dir > 0 ? Math.PI : 0);
      const d0 = g.players[(1 - team) * 2], d1 = g.players[(1 - team) * 2 + 1];
      place(d0, -dir * 1.0, -side * 1.4, dir > 0 ? Math.PI : 0);
      place(d1, dir * 3.5, side * 1.8, dir > 0 ? Math.PI : 0);
      for (const q of g.players) q.hasBall = false;
      giveBall(inb); setState(inb, 'hold'); g.inbound.stage = 1;
    } else {
      // toss the dead ball to the inbounder
      for (const q of g.players) q.hasBall = false;
      ball.state = 'pass'; ball.holder = -1; ball.from = -1; ball.to = inb.idx; ball.t = 0; ball.safe = true; ball.oop = false;
      ball.sx = ball.x; ball.sy = ball.y; ball.sz = ball.z;
      ball.T = clamp(hyp(inb.x - ball.x, inb.z - ball.z) / 11, 0.3, 0.8); ball.lob = 0.5; ball.live = false; ball.fire = false; ball.fromShot = false;
    }
    inb.auto = 'inbound';
    emit('inbound', { team });
  }

  function endPeriod() {
    emit('buzzer', { quarter: g.quarter });
    g.buzzerPending = false;
    for (const q of g.players) { if (q.fire) { /* fire survives the break */ } }
    const tied = g.score[0] === g.score[1];
    if (g.quarter >= RULES.quarters && !tied) { finish(); return; }
    g.phase = 'break'; g.phaseT = 0; g.breakT = g.breakLen;
    emit('period_end', { quarter: g.quarter, tied, overtimeNext: g.quarter >= RULES.quarters });
  }

  function finish() {
    g.phase = 'final'; g.phaseT = 0; g.done = true;
    g.winner = g.score[0] > g.score[1] ? 0 : 1;
    emit('final', { winner: g.winner, score: [g.score[0], g.score[1]] });
  }

  function nextPeriod() {
    g.quarter++;
    const ot = g.quarter > RULES.quarters;
    g.clock = ot ? otLen : quarterLen;
    g.quarterScores[0].push(0); g.quarterScores[1].push(0);
    g.buzzerPending = false;
    for (const q of g.players) { q.turbo = 1; q.cdSteal = q.cdShove = q.cdJump = 0; }
    if (ot && g.quarter >= RULES.quarters + 4) g.sudden = true; // 4th overtime: next basket wins
    emit('period_start', { quarter: g.quarter, overtime: ot ? g.quarter - RULES.quarters : 0, sudden: g.sudden });
    if (ot) setupTip();
    else setupInbound((g.quarter === 2 || g.quarter === 3) ? 1 - g.tipWinner : g.tipWinner, true);
  }

  g.start = () => { if (g.phase === 'pregame') { emit('period_start', { quarter: 1, overtime: 0 }); setupTip(); } };
  g.skipBreak = () => { if (g.phase === 'break') g.breakT = 0; };

  // ------------------------------------------------------------------ player control
  function control(p, inp) {
    const sd = inp.shootDown !== undefined ? inp.shootDown : (inp.shoot && !p.pShoot);
    const pd = inp.passDown !== undefined ? inp.passDown : (inp.pass && !p.pPass);
    const vd = inp.shoveDown !== undefined ? inp.shoveDown : (inp.shove && !p.pShove);
    p.pShoot = !!inp.shoot; p.pPass = !!inp.pass; p.pShove = !!inp.shove;
    p.mx = inp.mx || 0; p.mz = inp.mz || 0; p.wantTurbo = !!inp.turbo; p.shootHeld = !!inp.shoot;
    const ph = g.phase;
    if (ph === 'pregame' || ph === 'break' || ph === 'final') { p.mx = p.mz = 0; return; }
    if (ph === 'tipoff') {
      p.mx = p.mz = 0;
      if (sd && p.isJumper && g.tip.tossed && p.state === 'free') startJump(p, 2);
      return;
    }
    if (p.auto) return; // scripted (inbounder)
    const live = ph === 'live';
    const mate = mateOf(p);
    if (p.state === 'free') {
      if (p.hasBall && live) {
        if (sd) shootAction(p, inp.turbo);
        else if (pd) {
          if (mate.state === 'oop') startPass(p, 3, 1);
          else if (inp.turbo && oopZone(mate) && mate.state === 'free' && mate.ctrl !== 'human' && hyp(mate.x - p.x, mate.z - p.z) > 2.2) {
            // lob it up: the team-mate takes off and we throw at once
            const d = hyp(mate.x - p.x, mate.z - p.z);
            startOop(mate, 0.1 + clamp(d / 13, 0.3, 0.7) + 0.2);
            startPass(p, 3, 1);
          } else if (mate.state !== 'fall') startPass(p, inp.turbo ? 2 : (hyp(mate.x - p.x, mate.z - p.z) > 9 ? 1 : 0), hyp(mate.x - p.x, mate.z - p.z) > 9 ? 1 : 0);
        }
      } else if (!p.hasBall) {
        const h = holder();
        const teamHasBall = (h && h.team === p.team) || (ball.state === 'pass' && ball.to >= 0 && g.players[ball.to].team === p.team);
        if (sd && p.cdJump <= 0) {
          if (live && h && h === mate && oopZone(p) && inp.turbo && h.state === 'free') {
            startOop(p, 0);
            if (h.ctrl !== 'human') h.ai.lobNow = true;
          } else if (live && h && h === mate && mate.ctrl !== 'human' && !oopZone(p)) {
            mate.callShoot = 0.4; // tell the computer team-mate to let it fly
          } else startJump(p, live && ball.state === 'loose' ? 1 : 0);
        } else if (pd && live) {
          if (h && h === mate) { mate.callPass = 0.5; }
          else if (!teamHasBall || ball.state === 'loose') {
            if (inp.turbo && p.cdShove <= 0 && (p.turbo > 0.08 || p.fire)) startShove(p);
            else if (p.cdSteal <= 0) startSteal(p);
          }
        } else if (vd && p.cdShove <= 0 && ph !== 'scored') startShove(p);
      }
    } else if (p.state === 'shoot' && !p.released && live) {
      if (pd && mate.state !== 'fall' && p.st > SHOOT_GATHER) { p.passTo = mate.idx; p.passLob = 0; throwPass(p); p.released = true; p.relT = 0; p.jumpPass = true; }
    }
  }

  // ------------------------------------------------------------------ per-player update
  function updatePlayer(p) {
    const dt = DT;
    p.st += dt;
    if (p.relT >= 0) p.relT += dt;
    if (p.cdSteal > 0) p.cdSteal -= dt;
    if (p.cdShove > 0) p.cdShove -= dt;
    if (p.cdJump > 0) p.cdJump -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.slow > 0) p.slow -= dt;
    if (p.noPick > 0) p.noPick -= dt;
    if (p.callPass > 0) p.callPass -= dt;
    if (p.callShoot > 0) p.callShoot -= dt;
    const h = holder();
    p.defending = !!(h && h.team !== p.team) || (g.possession >= 0 && g.possession !== p.team && ball.state !== 'loose');

    switch (p.state) {
      case 'free': moveFree(p, p.mx, p.mz, p.wantTurbo, 1); break;
      case 'hold': moveFree(p, 0, 0, false, 1); break;
      case 'celebrate': moveFree(p, 0, 0, false, 1); if (p.st > p.dur || (p.ctrl === 'human' && Math.abs(p.mx) + Math.abs(p.mz) > 0.3)) setState(p, 'free'); break;
      case 'shoot': {
        if (p.st < SHOOT_GATHER) { p.vx *= 0.9; p.vz *= 0.9; if (!p.shootHeld) p.wantRelease = true; }
        else {
          const ta = p.st - SHOOT_GATHER;
          p.y = Math.max(0, SHOOT_V * ta - 0.5 * G * ta * ta);
          if (!p.released) {
            if (!p.shootHeld) p.wantRelease = true;
            const minRel = SHOOT_GATHER + 0.13;
            if ((p.wantRelease && p.st >= minRel) || p.st >= SHOOT_LAND - 0.07) { if (p.hasBall) releaseShot(p, 'jump'); else p.released = true; }
          }
          if (p.st >= SHOOT_LAND) { p.y = 0; if (p.st >= SHOOT_LAND + 0.07) { if (p.st - dt < SHOOT_LAND + 0.07) emit('land', { p: p.idx }); setState(p, 'free'); } }
        }
        p.x += p.vx * dt; p.z += p.vz * dt;
        if (p.state === 'shoot') { const hx = hoopX(p.team); p.facing = Math.atan2(-p.z, hx - p.x); }
        regenTurbo(p);
        break;
      }
      case 'layup': {
        const t0 = 0.08, tRel = 0.4;
        const u = clamp(p.st / 0.6, 0, 1);
        const e = u * (2 - u);
        p.x = lerp(p.x0, p.x1, e); p.z = lerp(p.z0, p.z1, e);
        if (p.st > t0) { const ta = p.st - t0; const v = Math.sqrt(2 * G * 0.78); p.y = Math.max(0, v * ta - 0.5 * G * ta * ta); }
        if (!p.released && p.st >= tRel) { if (p.hasBall) releaseShot(p, 'layup'); else p.released = true; }
        if (p.st >= p.dur) { p.y = 0; emit('land', { p: p.idx }); setState(p, 'free'); }
        break;
      }
      case 'dunk':
      case 'oop': updateFlight(p); break;
      case 'pass': {
        p.vx *= 0.92; p.vz *= 0.92; p.x += p.vx * dt; p.z += p.vz * dt;
        if (p.relT < 0 && p.st >= 0.1) { if (p.hasBall) throwPass(p); else p.relT = 0; }
        if (p.st >= p.dur) setState(p, 'free');
        regenTurbo(p);
        break;
      }
      case 'steal': {
        moveFree(p, p.mx, p.mz, false, 0.55);
        if (!p.hit && p.st >= 0.07 && p.st <= 0.2) trySteal(p);
        if (p.st >= p.dur) { setState(p, 'free'); if (!p.hit) p.slow = 0.12; }
        break;
      }
      case 'shove': {
        const k = Math.exp(-7 * dt); p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.z += p.vz * dt;
        if (p.st >= 0.07 && p.st <= 0.24) tryShove(p);
        if (p.st >= p.dur) { setState(p, 'free'); p.slow = p.hit ? 0.05 : 0.22; }
        break;
      }
      case 'jump': {
        p.vy -= G * dt; p.y += p.vy * dt;
        // a little air control
        p.vx += (p.mx * 2.2 - p.vx) * Math.min(1, 3 * dt); p.vz += (p.mz * 2.2 - p.vz) * Math.min(1, 3 * dt);
        p.x += p.vx * dt; p.z += p.vz * dt;
        if (p.y <= 0 && p.vy < 0) { p.y = 0; p.vy = 0; emit('land', { p: p.idx }); setState(p, 'free'); p.slow = 0.06; }
        regenTurbo(p);
        break;
      }
      case 'fall': {
        const k = Math.exp(-4.5 * dt); p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.z += p.vz * dt;
        if (p.y > 0) { p.vy -= G * dt; p.y = Math.max(0, p.y + p.vy * dt); }
        if (p.st >= p.dur) { setState(p, 'free'); p.slow = 0.1; }
        break;
      }
      case 'stumble': {
        const k = Math.exp(-5 * dt); p.vx *= k; p.vz *= k; p.x += p.vx * dt; p.z += p.vz * dt;
        if (p.y > 0) { p.vy -= G * dt; p.y = Math.max(0, p.y + p.vy * dt); }
        if (p.st >= p.dur) setState(p, 'free');
        break;
      }
    }
    // court limits
    const mxX = COURT.halfL + 0.9, mxZ = COURT.halfW + 0.7;
    if (p.x > mxX) { p.x = mxX; if (p.vx > 0) p.vx = 0; } else if (p.x < -mxX) { p.x = -mxX; if (p.vx < 0) p.vx = 0; }
    if (p.z > mxZ) { p.z = mxZ; if (p.vz > 0) p.vz = 0; } else if (p.z < -mxZ) { p.z = -mxZ; if (p.vz < 0) p.vz = 0; }
  }

  function regenTurbo(p) {
    p.turboOn = false;
    p.turboRest -= DT;
    if (p.turboRest <= 0) p.turbo = Math.min(1, p.turbo + DT * 0.26);
  }

  function moveFree(p, mx, mz, turbo, scale) {
    const dt = DT;
    let top = p.topSpeed * scale;
    let len = hyp(mx, mz);
    if (len > 1) { mx /= len; mz /= len; len = 1; }
    const moving = len > 0.08;
    const useTurbo = turbo && moving && (p.turbo > 0.01 || p.fire);
    if (useTurbo) {
      top *= 1.36;
      if (!p.fire) p.turbo = Math.max(0, p.turbo - dt * 0.27);
      p.turboRest = 0.45; p.turboOn = true;
    } else {
      p.turboOn = false; p.turboRest -= dt;
      if (p.turboRest <= 0) p.turbo = Math.min(1, p.turbo + dt * 0.26);
    }
    if (p.fire) p.turbo = 1;
    if (p.hasBall) top *= 0.95;
    if (p.slow > 0) top *= 0.5;
    const tx = moving ? mx * top : 0, tz = moving ? mz * top : 0;
    const rate = moving ? 11 : 14;
    const k = 1 - Math.exp(-rate * dt);
    p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k;
    p.x += p.vx * dt; p.z += p.vz * dt;
    // facing
    const sp = hyp(p.vx, p.vz);
    let tf = p.facing, turn = 13;
    const h = holder();
    const guardMode = p.defending && h && !p.turboOn && hyp(h.x - p.x, h.z - p.z) < 5;
    if (guardMode) tf = Math.atan2(h.z - p.z, h.x - p.x);
    else if (sp > 1.0) tf = Math.atan2(p.vz, p.vx);
    else if (p.hasBall) { tf = Math.atan2(-p.z, hoopX(p.team) - p.x); turn = 7; }
    else if (ball.live || ball.state === 'held') { tf = Math.atan2(ball.z - p.z, ball.x - p.x); turn = 7; }
    const dA = angDiff(tf, p.facing);
    p.facing += clamp(dA, -turn * dt, turn * dt);
  }

  function updateFlight(p) {
    const dt = DT;
    if (p.st < p.slamT) {
      const u = p.st / p.slamT;
      const e = u < 0.5 ? 2 * u * u * 0.9 + u * 0.1 : 1 - Math.pow(1 - u, 2) * 1.1 + (1 - u) * 0.1; // gentle ease
      const s = clamp(lerp(u, e, 0.5), 0, 1);
      p.x = lerp(p.x0, p.x1, s); p.z = lerp(p.z0, p.z1, s);
      p.y = p.y1 * (1 - (1 - u) * (1 - u)) + p.apex * Math.sin(Math.PI * u);
      if (p.state === 'oop' && !p.hasBall && p.st > p.slamT - 0.05) {
        // lob never arrived: bail out and come down
        p.st = p.slamT + p.hangT; p.vy = 0; p.bailed = true;
      }
      return;
    }
    if (!p.hit) {
      p.hit = true; p.bailed = false;
      p.x = p.x1; p.z = p.z1; p.y = p.y1;
      if (p.hasBall) resolveSlam(p);
      else p.bailed = true;
      if (p.bailed) p.st = p.slamT + p.hangT;
    }
    if (p.st < p.slamT + p.hangT) { p.x = p.x1; p.z = p.z1; p.y = p.y1; p.vy = 0; return; }
    // let go, drop, land a step in front of the rim
    p.vy -= G * dt; p.y += p.vy * dt;
    p.x -= attackDir(p.team) * 1.1 * dt;
    if (p.y <= 0) {
      p.y = 0; p.vy = 0;
      emit('land', { p: p.idx, hard: true });
      setState(p, 'free'); p.slow = 0.12;
    }
  }

  function resolveSlam(p) {
    const hx = hoopX(p.team);
    let info = p.shotInfo;
    if (!info) { const pc = clamp(0.95 - trafficOn(p) * 0.3, 0.4, 0.97); info = { kind: 'oop', pct: pc, make: rng() < pc, dist: p.dunkDist, pts: 2, quality: 'dunk', contest: 0 }; }
    const isOop = p.state === 'oop';
    if (isOop && !p.shotInfo) p.stats.fga++;
    // can a leaping defender get a hand on it?
    let blocker = null;
    if (!p.fire || rng() < 0.3) {
      for (const q of g.players) {
        if (q.team === p.team || q.state !== 'jump') continue;
        const d = hyp(q.x - hx, q.z);
        if (d > 1.5) continue;
        if (q.y + q.h * RIG.reach < COURT.rimY - 0.1) continue;
        const ch = clamp(0.4 + (q.def.stats.blk - p.def.stats.dunk) * 0.04 + (q.h - p.h) * 0.35, 0.12, 0.75) * (g.opts.blockScale ?? 1);
        if (rng() < ch) { blocker = q; break; }
      }
    }
    p.hasBall = false;
    ball.lastShooter = p.idx; ball.lastTouch = p.idx; ball.shooter = p.idx; ball.hoop = p.team; ball.fromShot = true;
    if (blocker) {
      const dir = attackDir(p.team);
      dropBall(-dir * (3 + rng() * 3), 2.5 + rng() * 2, (rng() - 0.5) * 7, hx - dir * 0.3, COURT.rimY + 0.15, 0);
      ball.lastTouch = blocker.idx; ball.rimTouched = false; ball.fromShot = false;
      blocker.stats.blk++;
      p.bailed = true; p.noPick = 0.6;
      emit('block', { p: blocker.idx, victim: p.idx, kind: 'dunk', x: hx, y: COURT.rimY, z: 0 });
      return;
    }
    if (!info.make) {
      // bricked it off the back iron
      const dir = attackDir(p.team);
      dropBall(-dir * (2.5 + rng() * 2.5), 5 + rng() * 2, (rng() - 0.5) * 5, hx, COURT.rimY + 0.2, 0);
      ball.rimTouched = true; p.bailed = true; p.streak = 0;
      emit('rim', { x: hx, y: COURT.rimY, z: 0, strength: 1, hoop: p.team });
      emit('miss', { p: p.idx, kind: isOop ? 'oop' : 'dunk', reason: info.contest > 0.3 ? 'traffic' : 'far', pct: info.pct });
      return;
    }
    // it's good
    g.dunks++; p.stats.dunks++;
    ball.state = 'net'; ball.holder = -1; ball.netT = 0; ball.x = hx; ball.y = COURT.rimY - 0.05; ball.z = 0;
    ball.vx = 0; ball.vz = 0; ball.vy = -7.5; ball.live = false; ball.fire = p.fire;
    // anyone standing under it gets put on a poster
    let poster = -1;
    for (const q of g.players) {
      if (q.team === p.team) continue;
      const d = hyp(q.x - hx, q.z);
      if (d < 1.1 && q.state === 'jump' && q.invuln <= 0 && poster < 0) { poster = q.idx; knockDown(q, p.x0, p.z0, 0.7, p); }
    }
    const D = DUNKS[p.variant] || DUNKS[0];
    const power = isOop ? 2.4 : D.power + (p.fire ? 0.6 : 0) + (poster >= 0 ? 0.6 : 0);
    emit('dunk', { p: p.idx, variant: isOop ? 8 : p.variant, name: isOop ? 'ALLEY-OOP' : D.name, power, poster, oop: isOop, hoop: p.team, fire: p.fire, x: hx, dist: p.dunkDist });
    awardScore(p.team, 2, p.idx, { kind: isOop ? 'oop' : 'dunk', variant: p.variant, power, poster, dist: p.dunkDist, fire: p.fire, pct: info.pct });
  }

  function trySteal(p) {
    const h = holder();
    if (!h || h.team === p.team || g.phase !== 'live') return;
    if (h.auto || h.invuln > 0.9) return;
    const dx = h.x - p.x, dz = h.z - p.z; const d = hyp(dx, dz);
    if (d > 1.35) return;
    const front = (dx * Math.cos(p.facing) + dz * Math.sin(p.facing)) / (d || 1);
    if (front < 0.15) return;
    if (h.y > 0.45) return; // too high to reach
    p.hit = true;
    let ch = 0.13 + p.def.stats.stl * 0.022 - h.def.stats.spd * 0.004;
    if (h.state === 'shoot' || h.state === 'pass') ch *= 0.7;
    if (h.turboOn) ch *= 1.15; // loose handle at full speed
    if (h.fire) ch *= 0.5;
    ch *= (g.opts.stealScale ?? 1) * (p.stealMul ?? 1);
    if (rng() < ch) {
      p.stats.stl++;
      const strip = rng() < 0.55;
      h.hasBall = false;
      setState(h, 'stumble', 0.42); h.vx *= 0.3; h.vz *= 0.3; h.noPick = 0.5;
      if (strip) { giveBall(p); emit('steal', { p: p.idx, victim: h.idx, kind: 'strip', x: p.x, z: p.z }); }
      else {
        dropBall((dx / (d || 1)) * -2 + (rng() - 0.5) * 4, 2 + rng(), (dz / (d || 1)) * -2 + (rng() - 0.5) * 4, h.x, 0.9, h.z);
        ball.lastTouch = p.idx;
        emit('steal', { p: p.idx, victim: h.idx, kind: 'poke', x: p.x, z: p.z });
      }
    } else emit('swipe', { p: p.idx });
  }

  function tryShove(p) {
    const c = Math.cos(p.facing), s = Math.sin(p.facing);
    for (const v of g.players) {
      if (v === p || v.team === p.team) continue;
      if (v.state === 'fall' || v.invuln > 0 || v.auto) continue;
      const dx = v.x - p.x, dz = v.z - p.z; const d = hyp(dx, dz);
      if (d > 1.25) continue;
      if ((dx * c + dz * s) / (d || 1) < 0.25) continue;
      if (v.y > 0.6) continue; // already up in the air
      if (p.hit) return;
      p.hit = true; p.stats.shoves++;
      const edge = (p.def.stats.pwr - v.def.stats.pwr) * 0.05 + (p.fire ? 0.2 : 0);
      const down = rng() < clamp(0.68 + edge, 0.3, 0.97) || v.state === 'shoot' || v.state === 'steal' || v.state === 'shove';
      const hadBall = v.hasBall;
      if (down) knockDown(v, p.x, p.z, clamp(1 + edge, 0.6, 1.5), p);
      else {
        // absorbed it: stagger but stay up
        setState(v, 'stumble', 0.4); v.vx = c * 3; v.vz = s * 3; v.invuln = 0.4;
        if (hadBall && rng() < 0.4) { dropBall(c * 3 + (rng() - 0.5) * 2, 2.4, s * 3 + (rng() - 0.5) * 2, v.x, 1.0, v.z); v.noPick = 0.6; ball.lastTouch = p.idx; }
      }
      emit('shove', { p: p.idx, victim: v.idx, down, strip: hadBall && !v.hasBall, x: v.x, z: v.z });
      return;
    }
  }

  // ------------------------------------------------------------------ collisions
  function collide() {
    const ps = g.players;
    for (let i = 0; i < 4; i++) {
      const a = ps[i];
      if (a.state === 'dunk' || a.state === 'oop' || a.state === 'fall' || a.y > 0.9) continue;
      for (let j = i + 1; j < 4; j++) {
        const b = ps[j];
        if (b.state === 'dunk' || b.state === 'oop' || b.state === 'fall' || b.y > 0.9) continue;
        const dx = b.x - a.x, dz = b.z - a.z; const d = hyp(dx, dz);
        const R = 0.36 * (a.def.build * 0.5 + 0.5) + 0.36 * (b.def.build * 0.5 + 0.5);
        if (d < R && d > 1e-4) {
          const push = (R - d);
          const wa = b.mass / (a.mass + b.mass), wb = 1 - wa;
          const nx = dx / d, nz = dz / d;
          const fa = a.auto ? 0 : wa, fb = b.auto ? 0 : wb;
          a.x -= nx * push * fa; a.z -= nz * push * fa;
          b.x += nx * push * fb; b.z += nz * push * fb;
        }
      }
    }
  }

  // ------------------------------------------------------------------ ball
  function handPoint(p) { return p.y + p.h * RIG.reach; }

  function updateBall() {
    const dt = DT;
    const b = ball;
    switch (b.state) {
      case 'held': {
        const h = g.players[b.holder];
        holdPos(h, tmpV); b.x = tmpV.x; b.y = tmpV.y; b.z = tmpV.z; b.fire = h.fire;
        break;
      }
      case 'shot': {
        b.t += dt;
        const u = Math.min(1, b.t / b.T);
        const py = b.y;
        b.x = lerp(b.sx, b.ex, u); b.z = lerp(b.sz, b.ez, u);
        b.y = b.sy + b.vy0 * b.t - 0.5 * SHOT_G * b.t * b.t;
        b.vy = b.vy0 - SHOT_G * b.t; b.vx = (b.ex - b.sx) / b.T; b.vz = (b.ez - b.sz) / b.T;
        const descending = b.y < py;
        // defenders in the air can get a piece of it
        for (const q of g.players) {
          if (q.idx === b.shooter || q.team === g.players[b.shooter].team) continue;
          if (q.state !== 'jump' || q.y < 0.12) continue;
          const hy = handPoint(q);
          const dx = b.x - q.x, dz = b.z - q.z; const dh = hyp(dx, dz);
          if (dh > 0.62 || b.y > hy + 0.22 || b.y < q.y + q.h * 0.8) continue;
          if (b.tried[q.idx]) continue;
          b.tried[q.idx] = true;
          const sh = g.players[b.shooter];
          const hxr = hoopX(sh.team);
          const nearRim = hyp(b.x - hxr, b.z) < 1.7;
          if (descending && b.y > COURT.rimY - 0.05 && nearRim) {
            // touched on the way down over the cylinder: goaltending, the basket counts
            emit('goaltend', { p: q.idx, shooter: b.shooter, pts: b.points });
            const pts = b.points; const three = pts === 3;
            b.state = 'loose'; b.vx = (rng() - 0.5) * 4; b.vy = 2; b.vz = (rng() - 0.5) * 4; b.live = false;
            awardScore(sh.team, pts, sh.idx, { kind: 'goaltend', three, dist: 0 });
            return;
          }
          const ch = clamp(0.34 + q.def.stats.blk * 0.04 - (b.t / b.T) * 0.5, 0.1, 0.85) * (g.opts.blockScale ?? 1);
          if (rng() < ch) {
            q.stats.blk++;
            const away = attackDir(q.team);
            b.state = 'loose'; b.holder = -1; b.fromShot = false; b.rimTouched = false;
            b.vx = away * (4 + rng() * 4); b.vy = 1.5 + rng() * 2.5; b.vz = (rng() - 0.5) * 8; b.lastTouch = q.idx; g.looseT = 0;
            sh.streak = sh.fire ? sh.streak : 0;
            emit('block', { p: q.idx, victim: b.shooter, kind: b.kind === 'layup' ? 'layup' : 'shot', x: b.x, y: b.y, z: b.z });
            return;
          }
        }
        if (u >= 1) arriveShot();
        break;
      }
      case 'pass': {
        b.t += dt;
        const to = g.players[b.to];
        const u = Math.min(1, b.t / b.T);
        let ex = to.x, ey = to.y + to.h * RIG.chest, ez = to.z;
        if (b.oop) { ey = to.y + to.h * RIG.dunkReach; }
        const px = b.x, py = b.y, pz = b.z;
        b.x = lerp(b.sx, ex, u); b.z = lerp(b.sz, ez, u);
        b.y = lerp(b.sy, ey, u) + b.lob * 4 * u * (1 - u);
        b.vx = (b.x - px) / dt; b.vy = (b.y - py) / dt; b.vz = (b.z - pz) / dt;
        if (!b.safe) {
          for (const q of g.players) {
            if (b.from >= 0 && q.team === g.players[b.from].team) continue;
            if (b.tried[q.idx] || q.state === 'fall' || q.state === 'stumble' || q.state === 'dunk' || q.state === 'shove') continue;
            const dh = hyp(b.x - q.x, b.z - q.z);
            if (dh > 0.62) continue;
            if (b.y > handPoint(q) + 0.1 || b.y < q.y + 0.25) continue;
            if (u < 0.12) continue;
            b.tried[q.idx] = true;
            let ch = 0.1 + q.def.stats.stl * 0.03;
            if (q.state === 'steal' || q.state === 'jump') ch += 0.3;
            if (q.ctrl === 'human') ch += 0.15;
            ch *= (g.opts.stealScale ?? 1);
            if (rng() < ch) {
              q.stats.stl++;
              const fromP = b.from;
              giveBall(q);
              emit('steal', { p: q.idx, victim: fromP, kind: 'intercept', x: q.x, z: q.z });
              return;
            }
          }
        }
        if (u >= 1) {
          if (to.state === 'fall' || to.state === 'stumble') { b.state = 'loose'; b.vx *= 0.3; b.vz *= 0.3; b.vy = 1.5; g.looseT = 0; b.live = true; }
          else {
            giveBall(to, b.oop ? 'oop' : 'pass');
            if (b.oop && to.state === 'oop') { to.shotInfo = null; emit('oop_catch', { p: to.idx }); }
          }
        }
        break;
      }
      case 'net': {
        b.netT += dt;
        b.vy += (-3.2 - b.vy) * Math.min(1, 9 * dt);
        b.y += b.vy * dt;
        if (b.netT > 0.3) { b.state = 'loose'; b.vx = (rng() - 0.5) * 1.2; b.vz = (rng() - 0.5) * 1.2; b.live = false; }
        break;
      }
      case 'loose': loosePhysics(); break;
      default: break;
    }
    b.spin += (hyp(b.vx, b.vz) * 2 + 1) * dt;
  }

  function arriveShot() {
    const b = ball;
    const sh = g.players[b.shooter];
    const hx = hoopX(b.hoop);
    if (b.make) {
      b.state = 'net'; b.netT = 0; b.vy = Math.min(b.vy, -3); b.x = lerp(b.x, hx, 0.5); b.z *= 0.5; b.live = false;
      const info = sh.shotInfo || {};
      emit('swish', { hoop: b.hoop, clean: info.quality === 'perfect' || rng() < 0.4, fire: b.fire, x: hx });
      awardScore(sh.team, b.points, sh.idx, { kind: b.kind, three: b.points === 3, dist: info.dist || 0, quality: info.quality, pct: b.pct, fire: sh.fire });
      return;
    }
    // miss: come off the iron (or nothing at all)
    let ux = b.ex - b.sx, uz = b.ez - b.sz; const l = hyp(ux, uz) || 1; ux /= l; uz /= l;
    const info = sh.shotInfo || {};
    let reason = 'rim';
    if (info.quality === 'early' || info.quality === 'late') reason = info.quality;
    else if (info.contest > 0.45) reason = 'contested';
    else if (info.pts === 3 && info.dist > COURT.threeR + 1.5) reason = 'deep';
    b.state = 'loose'; g.looseT = 0; b.fromShot = true;
    const away = -attackDir(b.hoop);
    if (b.missType === 3) { b.vx = ux * 2; b.vz = uz * 2; b.vy = -2; reason = reason === 'rim' ? 'short' : reason; emit('airball', { p: b.shooter }); }
    else {
      b.rimTouched = true;
      const sp = 1.6 + rng() * 2.6;
      if (b.missType === 0) { b.vx = -ux * sp + away * 0.4; b.vz = -uz * sp + (rng() - 0.5) * 2; b.vy = 2.2 + rng() * 2.2; }
      else if (b.missType === 1) { b.vx = -ux * sp * 0.6 + away * (1 + rng() * 1.5); b.vz = -uz * sp * 0.6 + (rng() - 0.5) * 3; b.vy = 3.6 + rng() * 2.6; }
      else { b.vx = away * (0.8 + rng() * 1.6); b.vz = (b.ez > 0 ? 1 : -1) * (1.5 + rng() * 2); b.vy = 2.4 + rng() * 2; }
      // make sure it leaves the cylinder instead of dribbling in
      b.y = COURT.rimY + COURT.ballR + 0.03;
      emit('rim', { x: b.x, y: b.y, z: b.z, strength: 0.6 + rng() * 0.4, hoop: b.hoop });
    }
    if (!sh.fire) sh.streak = 0;
    emit('miss', { p: b.shooter, kind: b.kind, reason, pct: b.pct, quality: info.quality, contest: info.contest });
    if (g.clock <= 0) b.live = false;
  }

  function loosePhysics() {
    const b = ball, dt = DT, R = COURT.ballR;
    const py = b.y;
    b.vy -= G * dt;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    // floor
    if (b.y < R) {
      b.y = R;
      if (b.vy < -1.2) { emit('bounce', { x: b.x, z: b.z, v: -b.vy }); b.vy = -b.vy * 0.68; b.vx *= 0.9; b.vz *= 0.9; }
      else { b.vy = 0; const k = Math.exp(-1.6 * dt); b.vx *= k; b.vz *= k; }
    }
    // invisible walls keep it in play: no out of bounds in this league
    const wx = COURT.halfL + 1.3, wz = COURT.halfW + 1.2;
    if (b.x > wx) { b.x = wx; b.vx = -Math.abs(b.vx) * 0.6; } else if (b.x < -wx) { b.x = -wx; b.vx = Math.abs(b.vx) * 0.6; }
    if (b.z > wz) { b.z = wz; b.vz = -Math.abs(b.vz) * 0.6; } else if (b.z < -wz) { b.z = -wz; b.vz = Math.abs(b.vz) * 0.6; }
    // backboards and rims
    for (let side = -1; side <= 1; side += 2) {
      const bx = side * COURT.boardX;
      if (Math.abs(b.z) < COURT.boardW / 2 + R && b.y > COURT.boardBottom - R && b.y < COURT.boardBottom + COURT.boardH + R) {
        if (side > 0 ? (b.x + R > bx && b.x < bx + 0.3) : (b.x - R < bx && b.x > bx - 0.3)) {
          b.x = bx - side * R; if (b.vx * side > 0) { b.vx = -b.vx * 0.55; emit('board', { x: b.x, y: b.y, z: b.z, hoop: side > 0 ? 0 : 1, v: Math.abs(b.vx) }); }
        }
      }
      const rx = side * COURT.rimX;
      const dx = b.x - rx, dz = b.z; const dh = hyp(dx, dz);
      const dy = b.y - COURT.rimY;
      if (Math.abs(dy) < R + 0.03 && dh < COURT.rimR + R + 0.03 && dh > 0.001) {
        // closest point on the ring
        const cx = rx + (dx / dh) * COURT.rimR, cz = (dz / dh) * COURT.rimR;
        let nx = b.x - cx, ny = b.y - COURT.rimY, nz = b.z - cz; const nl = hyp(nx, ny, nz);
        if (nl < R + COURT.rimTube && nl > 1e-4) {
          nx /= nl; ny /= nl; nz /= nl;
          const pen = R + COURT.rimTube - nl;
          b.x += nx * pen; b.y += ny * pen; b.z += nz * pen;
          const vn = b.vx * nx + b.vy * ny + b.vz * nz;
          if (vn < 0) {
            b.vx -= 1.55 * vn * nx; b.vy -= 1.55 * vn * ny; b.vz -= 1.55 * vn * nz;
            if (vn < -1) emit('rim', { x: b.x, y: b.y, z: b.z, strength: clamp(-vn / 6, 0.2, 1), hoop: side > 0 ? 0 : 1 });
            b.rimTouched = true;
          }
        }
      }
      // dropped through the ring from above: that's a bucket, however it got there
      if (b.live && g.phase === 'live' && py > COURT.rimY && b.y <= COURT.rimY && dh < COURT.rimR - 0.02) {
        const team = side > 0 ? 0 : 1;
        let scorer = -1;
        if (b.lastShooter >= 0 && g.players[b.lastShooter].team === team) scorer = b.lastShooter;
        else if (b.lastTouch >= 0 && g.players[b.lastTouch].team === team) scorer = b.lastTouch;
        else scorer = team * 2 + (hyp(g.players[team * 2].x - rx, g.players[team * 2].z) < hyp(g.players[team * 2 + 1].x - rx, g.players[team * 2 + 1].z) ? 0 : 1);
        b.state = 'net'; b.netT = 0; b.x = rx; b.z = 0; b.live = false;
        emit('swish', { hoop: team, clean: false, fire: false, x: rx, lucky: true });
        awardScore(team, 2, scorer, { kind: 'tip', lucky: true, dist: 0 });
        return;
      }
    }
    // pick-ups
    if (g.phase !== 'live' && g.phase !== 'tipoff') return;
    let best = null, bd = 1e9;
    for (const q of g.players) {
      if (q.noPick > 0 || q.auto) continue;
      if (q.state === 'fall' || q.state === 'stumble' || q.state === 'shove' || q.state === 'dunk' || q.state === 'oop' || q.state === 'layup' || q.state === 'shoot' || q.state === 'pass') continue;
      const dh = hyp(b.x - q.x, b.z - q.z);
      let ok = false;
      if (q.state === 'jump') ok = dh < 0.7 && b.y < handPoint(q) + 0.2 && b.y > q.y + q.h * 0.5;
      else ok = dh < 0.78 && b.y < q.y + q.h * 1.08;
      if (ok && dh < bd) { bd = dh; best = q; }
    }
    if (best) {
      const wasShot = b.fromShot && b.rimTouched;
      const shooterTeam = b.lastShooter >= 0 ? g.players[b.lastShooter].team : -1;
      const prevPoss = g.possession;
      giveBall(best);
      if (wasShot) { best.stats.reb++; emit('rebound', { p: best.idx, off: shooterTeam === best.team }); }
      else emit('pickup', { p: best.idx, turnover: prevPoss >= 0 && prevPoss !== best.team });
    }
  }

  // ------------------------------------------------------------------ tip-off, inbound
  function updateTip() {
    const t = g.tip;
    if (!t.tossed && g.phaseT >= 1.0) {
      t.tossed = true;
      ball.state = 'loose'; ball.x = 0; ball.y = 1.5; ball.z = 0; ball.vx = 0; ball.vz = 0; ball.vy = 9.4; ball.live = false;
      emit('tip_toss', {});
    }
    if (t.tossed && !t.done) {
      // straight up and down; the first hand to meet it on the way down wins
      ball.vy -= G * DT; ball.y += ball.vy * DT; ball.x = 0; ball.z = 0;
      if (ball.vy < 0) {
        let win = null, wb = -1;
        for (const q of g.players) {
          if (!q.isJumper || q.state !== 'jump') continue;
          const hy = handPoint(q) + 0.1;
          if (ball.y <= hy && ball.y > hy - 0.5) { const sc = hy + rng() * 0.08; if (sc > wb) { wb = sc; win = q; } }
        }
        if (!win && ball.y < 2.35) {
          // nobody timed it: whoever is taller slaps it away
          const a = g.players.filter((q) => q.isJumper);
          win = (a[0].h + rng() * 0.3 > a[1].h + rng() * 0.3) ? a[0] : a[1];
        }
        if (win) {
          t.done = true; g.tipWinner = win.team;
          const m = mateOf(win);
          ball.state = 'pass'; ball.from = win.idx; ball.to = m.idx; ball.t = 0; ball.safe = true; ball.oop = false;
          ball.sx = ball.x; ball.sy = ball.y; ball.sz = ball.z; ball.T = 0.55; ball.lob = 0.3; ball.live = true; ball.fromShot = false;
          ball.tried[0] = ball.tried[1] = ball.tried[2] = ball.tried[3] = false;
          g.possession = win.team; g.phase = 'live'; g.phaseT = 0;
          emit('tip', { p: win.idx, team: win.team });
        }
      }
    }
  }

  function autoRun(p, tx, tz, speedMul) {
    const dx = tx - p.x, dz = tz - p.z; const d = hyp(dx, dz);
    if (d < 0.12) { p.vx = p.vz = 0; return true; }
    const sp = Math.min(p.topSpeed * speedMul, d / DT);
    p.vx = (dx / d) * sp; p.vz = (dz / d) * sp;
    p.x += p.vx * DT; p.z += p.vz * DT;
    p.facing += clamp(angDiff(Math.atan2(dz, dx), p.facing), -14 * DT, 14 * DT);
    return false;
  }

  function updateInbound() {
    const ib = g.inbound; if (!ib) return;
    ib.t += DT;
    const inb = g.players[ib.inb], rec = g.players[ib.rec];
    const dir = attackDir(ib.team);
    if (inb.state === 'fall' || inb.state === 'stumble' || inb.state === 'dunk' || inb.state === 'oop' || inb.state === 'shoot' || inb.state === 'layup' || inb.state === 'jump') {
      if (ib.t > 2.2) { inb.y = 0; setState(inb, 'free'); }
      return;
    }
    if (ib.stage === 0) {
      // run to the spot behind the baseline while the ball comes to us
      if (inb.state !== 'free' && inb.state !== 'hold') setState(inb, 'free');
      const there = autoRun(inb, ib.spot.x, ib.spot.z, 1.55);
      if (ib.t > 2.4 && !there) { inb.x = ib.spot.x; inb.z = ib.spot.z; }
      if ((there || ib.t > 2.4) && inb.hasBall) { ib.stage = 1; ib.t = 0; setState(inb, 'hold'); inb.vx = inb.vz = 0; }
      else if (ib.t > 2.6 && !inb.hasBall) { giveBall(inb); }
    } else if (ib.stage === 1) {
      inb.facing += clamp(angDiff(Math.atan2(rec.z - inb.z, rec.x - inb.x), inb.facing), -10 * DT, 10 * DT);
      const recReady = rec.state === 'free' || rec.state === 'jump' || ib.t > 2.5;
      if (ib.t > 0.32 && recReady && inb.hasBall) {
        ib.stage = 2; ib.t = 0;
        setState(inb, 'pass', 0.3, 1); inb.passTo = rec.idx; inb.passLob = 0;
        setTarget(inb, rec.x, rec.h * RIG.chest, rec.z);
      }
    } else if (ib.stage === 2) {
      if (inb.state === 'free') inb.auto = null;
      if (rec.hasBall || ball.state === 'loose' || ib.t > 2.5) {
        if (!rec.hasBall && ball.state !== 'held') giveBall(rec);
        inb.auto = null; g.inbound = null; g.phase = 'live'; g.phaseT = 0; ball.live = true;
        g.shotClock = shotClockLen; g.scWarn = 6;
        emit('live', {});
      }
    }
  }

  // ------------------------------------------------------------------ main step
  const cpuIn = { mx: 0, mz: 0, turbo: false, shoot: false, pass: false, shove: false, shootDown: false, passDown: false, shoveDown: false };
  const idleIn = { mx: 0, mz: 0, turbo: false, shoot: false, pass: false, shove: false };

  g.step = (inputs) => {
    g.events.length = 0;
    if (g.done) return;
    g.tick++; g.time += DT; g.phaseT += DT;

    // --- clocks
    if (g.phase === 'live') {
      if (!g.buzzerPending) {
        g.clock -= DT; g.playedSeconds += DT;
        if (g.clock <= 0) {
          g.clock = 0;
          if (ball.state === 'shot') { g.buzzerPending = true; emit('horn', { quarter: g.quarter, pending: true }); }
          else { endPeriod(); }
        } else {
          const cw = Math.ceil(g.clock);
          if (g.clock < 10 && cw !== g.clkWarn) { g.clkWarn = cw; emit('clock_tick', { n: cw }); }
        }
      } else if (ball.state !== 'shot') { endPeriod(); }
      if (g.phase === 'live' && g.possession >= 0 && (ball.state === 'held' || ball.state === 'pass') && !g.buzzerPending) {
        g.shotClock -= DT;
        const sw = Math.ceil(g.shotClock);
        if (g.shotClock < 5 && sw !== g.scWarn && sw >= 1) { g.scWarn = sw; emit('shotclock_tick', { n: sw }); }
        if (g.shotClock <= 0) {
          const h = holder();
          if (!h || (h.state !== 'dunk' && h.state !== 'oop')) {
            const team = g.possession;
            emit('shotclock', { team });
            if (h) { h.hasBall = false; if (h.state === 'shoot' || h.state === 'pass') h.released = true; }
            ball.state = 'loose'; ball.holder = -1; ball.live = false; ball.vx = ball.vz = 0; ball.vy = 0;
            for (const q of g.players) { q.hasBall = false; if (!q.fire) q.streak = q.team === team ? 0 : q.streak; }
            g.phase = 'scored'; g.phaseT = 0; g.scoredTeam = team; g.scoredHold = 0.9;
          }
        }
      }
    }
    if (g.phase === 'break') {
      g.breakT -= DT;
      if (g.breakT <= 0) nextPeriod();
      return;
    }
    if (g.phase === 'final' || g.phase === 'pregame') return;

    // --- inputs
    for (let i = 0; i < 4; i++) {
      const p = g.players[i];
      let inp;
      if (p.ctrl === 'human') inp = (inputs && inputs[i]) || idleIn;
      else { aiInput(g, p, cpuIn); inp = cpuIn; }
      control(p, inp);
    }
    // --- bodies
    for (let i = 0; i < 4; i++) updatePlayer(g.players[i]);
    collide();
    // --- phase scripts
    if (g.phase === 'tipoff') {
      updateTip();
      if (g.phase === 'tipoff' && g.phaseT > 7) { // safety net
        const p = g.players[rng.int(4)]; giveBall(p); g.phase = 'live'; g.tipWinner = p.team; emit('tip', { p: p.idx, team: p.team });
      }
    } else if (g.phase === 'inbound') updateInbound();
    else if (g.phase === 'scored') {
      if (g.phaseT >= g.scoredHold && ball.state !== 'net') {
        if (g.suddenWon) { finish(); return; }
        if (g.clock <= 0 || g.buzzerPending) endPeriod();
        else setupInbound(1 - g.scoredTeam, false);
      }
    }
    // --- ball
    if (!(g.phase === 'tipoff' && g.tip && g.tip.tossed && !g.tip.done)) updateBall();
    if (g.phase === 'final' || g.phase === 'break') return;

    // --- watchdogs: nothing may ever hang a match
    if (g.phase === 'live') {
      if (ball.state === 'loose') {
        g.looseT += DT;
        if (g.looseT > 6 || (g.looseT > 2.5 && ball.y > 2.6 && Math.abs(ball.vy) < 0.3)) {
          let best = null, bd = 1e9;
          for (const q of g.players) { if (q.state === 'fall') continue; const d = hyp(q.x - ball.x, q.z - ball.z); if (d < bd) { bd = d; best = q; } }
          giveBall(best || g.players[0]);
        }
      }
      g.noScoreT += DT;
      if (ball.state === 'held') {
        const h = g.players[ball.holder];
        if (!h.hasBall) h.hasBall = true;
      }
    } else if (g.phase === 'inbound' && g.phaseT > 7) {
      const ib = g.inbound; const rec = ib ? g.players[ib.rec] : g.players[0];
      for (const q of g.players) { q.auto = null; if (q.state === 'hold') setState(q, 'free'); }
      giveBall(rec); g.inbound = null; g.phase = 'live'; g.phaseT = 0; ball.live = true;
    }
    if (g.time > 5400 && !g.done) { if (g.score[0] === g.score[1]) g.score[rng.int(2)] += 2; finish(); }
  };

  // ------------------------------------------------------------------ views
  const ANIM = { free: 'move', hold: 'hold', celebrate: 'celebrate', shoot: 'shoot', layup: 'layup', dunk: 'dunk', oop: 'oop', pass: 'pass', steal: 'steal', shove: 'shove', jump: 'jump', fall: 'fall', stumble: 'stumble' };
  function blankSnap() {
    const ps = [];
    for (let i = 0; i < 4; i++) ps.push({ x: 0, y: 0, z: 0, facing: 0, vx: 0, vz: 0, anim: 'move', t: 0, dur: 0, variant: 0, hasBall: false, hand: 1, turbo: false, relT: -1, slamT: 0, hangT: 0, target: null, _tgt: { x: 0, y: 0, z: 0 }, fire: false, defending: false, speed01: 0, meter: 1, streak: 0, state: 'free', seq: 0 });
    return { time: 0, phase: 'pregame', quarter: 1, clock: 0, shotClock: 0, score: [0, 0], possession: -1, ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, state: 'dead', holder: -1, fire: false, spin: 0, hoop: 0, seq: 0 }, players: ps };
  }
  g.blankSnap = blankSnap;
  // Fills (or creates) a plain view of the world for the renderer. Never read by the simulation itself.
  g.snapshot = (into) => {
    const S = into || blankSnap();
    for (let i = 0; i < 4; i++) {
      const p = g.players[i], v = S.players[i];
      v.x = p.x; v.y = p.y; v.z = p.z; v.facing = p.facing; v.vx = p.vx; v.vz = p.vz;
      v.anim = ANIM[p.state] || 'move'; v.t = p.st; v.dur = p.dur; v.variant = p.variant;
      v.hasBall = p.hasBall; v.hand = p.hand; v.turbo = p.turboOn; v.relT = p.relT; v.slamT = p.slamT; v.hangT = p.hangT;
      if (p.hasTarget) { v._tgt.x = p.tx; v._tgt.y = p.ty; v._tgt.z = p.tz; v.target = v._tgt; }
      else if (p.state === 'jump' || p.state === 'steal') { v._tgt.x = ball.x; v._tgt.y = ball.y; v._tgt.z = ball.z; v.target = v._tgt; }
      else v.target = null;
      v.fire = p.fire; v.defending = p.defending && p.state === 'free';
      v.speed01 = clamp(hyp(p.vx, p.vz) / (p.topSpeed * 1.36), 0, 1);
      v.meter = p.turbo; v.streak = p.streak; v.state = p.state; v.seq = p.seq;
    }
    S.time = g.time; S.phase = g.phase; S.quarter = g.quarter; S.clock = g.clock; S.shotClock = g.shotClock;
    S.score[0] = g.score[0]; S.score[1] = g.score[1]; S.possession = g.possession;
    const b = S.ball;
    b.x = ball.x; b.y = ball.y; b.z = ball.z; b.vx = ball.vx; b.vy = ball.vy; b.vz = ball.vz; b.state = ball.state; b.holder = ball.holder; b.fire = ball.fire; b.spin = ball.spin; b.hoop = ball.hoop; b.seq = ball.seq;
    return S;
  };

  g.boxScore = () => g.players.map((p) => Object.assign({ name: p.def.short, fullName: p.def.name, team: p.team, number: p.def.number }, p.stats));
  g.setCelebrate = (idx, variant, dur) => { const p = g.players[idx]; if (p.state === 'free' && !p.auto) { setState(p, 'celebrate', dur || 1.1, variant || 0); } };
  return g;
}

// Which two teams meet for a given seed (shared by ?demo=<seed> and sim(seed)).
export function matchSetup(seed) {
  const s = hashSeed(seed ?? 1);
  const r = makeRng(s ^ 0x5bd1e995);
  const a = r.int(TEAMS.length);
  let b = r.int(TEAMS.length - 1);
  if (b >= a) b++;
  return { seed: s, teams: [a, b] };
}

// Plays a whole match computer-vs-computer with no rendering. Returns a summary.
export function simulateMatch(seed, opts = {}) {
  const ms = matchSetup(seed);
  const s = ms.seed;
  const a = opts.teams ? opts.teams[0] : ms.teams[0];
  const b = opts.teams ? opts.teams[1] : ms.teams[1];
  const g = createGame(Object.assign({ seed: s, teams: [a, b], controllers: ['cpu', 'cpu', 'cpu', 'cpu'], levels: ['pro', 'pro', 'pro', 'pro'], breakLen: 0 }, opts));
  g.start();
  let guard = 0; const maxTicks = 120 * 60 * 120; // two hours of game time: can never be reached
  const tally = {};
  while (!g.done && guard++ < maxTicks) {
    g.step(null);
    if (opts.tally) for (const e of g.events) tally[e.type] = (tally[e.type] || 0) + 1;
  }
  return {
    score: [g.score[0], g.score[1]],
    quarters: g.quarter,
    dunks: g.dunks,
    seconds: Math.round(g.playedSeconds),
    winner: g.winner,
    teams: [g.teams[0].abbr, g.teams[1].abbr],
    quarterScores: g.quarterScores,
    simSeconds: Math.round(g.time),
    box: g.boxScore(),
    tally: opts.tally ? tally : undefined,
    finished: g.done,
  };
}
