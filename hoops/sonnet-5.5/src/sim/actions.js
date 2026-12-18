// Player state machines: locomotion, jump shot, lay-up, dunks, alley-oops, pass, steal swipe, shove, falls.
import { COURT, PHYS } from '../shared/consts.js';
import { DUNKS, NORMAL_DUNKS, sampleDunkBall, dunkSpinAt } from '../shared/dunks.js';
import { planShot, solveArc } from './ballphys.js';

const { RIM_X, RIM_Y, BALL_R, WALL_X, WALL_Z } = COURT;
const GP = PHYS.G_PLAYER, GB = PHYS.G_BALL;
const PI = Math.PI;
const LIMX = WALL_X - 0.6, LIMZ = WALL_Z - 0.7;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const angDiff = (a, b) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; else if (d < -PI) d += 2 * PI; return d; };
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const tmpV = { x: 0, y: 0, z: 0 };

export function isThreeAt(x, z, side) {
  const dx = x - side * RIM_X;
  return Math.hypot(dx, z) > COURT.THREE_R || Math.abs(z) > COURT.THREE_CORNER_Z;
}

export function dunkRangeOf(p, turboHeld) {
  return p.a.dunkRange * (turboHeld ? 1.25 : 1) * (p.fire ? 1.15 : 1);
}

// ---------------------------------------------------------------- held ball position
export function heldBallPos(w, p, out) {
  const H = p.H, sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
  const fx = sy, fz = cy, lx = cy, lz = -sy; // forward, left
  const put = (f, l, u) => { out.x = p.x + fx * f + lx * l; out.z = p.z + fz * f + lz * l; out.y = p.y + u; };
  switch (p.st) {
    case 'jshot': {
      const e = smooth(p.stT / 0.22);
      put(H * (0.30 - 0.12 * e), -H * 0.04 * e, H * (0.82 + 0.54 * e));
      break;
    }
    case 'layup': {
      const e = smooth(p.stT / (p.sh ? p.sh.relAt : 0.3));
      put(H * (0.3 + 0.2 * e), -H * (0.08 + 0.04 * e), H * (0.85 + 0.52 * e));
      break;
    }
    case 'dunk': {
      const dk = p.dk; const def = dk.def;
      const ph = dk.phase;
      sampleDunkBall(def, ph, tmpArr);
      put(tmpArr[0] * H, tmpArr[1] * H, tmpArr[2] * H - dk.lift * smooth(ph / dk.ps));
      break;
    }
    case 'pass': {
      const e = clamp(p.stT / 0.11, 0, 1);
      put(H * (0.28 + 0.25 * e), 0, H * (0.82 + 0.1 * e));
      break;
    }
    case 'free': case 'dash': case 'swipe': case 'shove': case 'oopRun': default: {
      if (p.ballMode === 1 || p.holdT > 0) { put(H * 0.30, 0, H * 0.78); break; }
      const sc = H / 1.95;
      const sp = Math.hypot(p.vx, p.vz);
      const ph = p.dribPh;
      put((0.40 + sp * 0.022) * sc, -p.dribHand * 0.27 * sc, 0);
      out.y = BALL_R + 4 * (0.50 * H) * ph * (1 - ph);
      break;
    }
  }
  return out;
}
const tmpArr = [0, 0, 0];

// ---------------------------------------------------------------- turbo & locomotion
function burnTurbo(p, dt, want) {
  let use = false;
  if (want && !p.turboLock && (p.turbo > 0 || p.fire)) {
    use = true;
    if (!p.fire) p.turbo -= 24 * dt;
    if (p.turbo <= 0) { p.turbo = 0; p.turboLock = true; }
  }
  if (!use) {
    p.turboCd -= dt;
    if (p.turboCd <= 0) p.turbo = Math.min(100, p.turbo + 12 * dt);
    if (p.turboLock && p.turbo >= 20) p.turboLock = false;
  } else p.turboCd = 0.45;
  if (p.fire) { p.turbo = 100; p.turboLock = false; }
  return use;
}

function locomote(w, p, dt, speedScale, accelScale) {
  const inp = p.input;
  let mx = inp.mx, mz = inp.mz;
  const mag = Math.hypot(mx, mz);
  if (mag > 1) { mx /= mag; mz /= mag; }
  const mm = Math.min(1, mag);
  p.usingTurbo = false;
  let maxSp = p.a.run * (p.hasBall ? 0.97 : 1) * (p.fire ? 1.08 : 1) * speedScale;
  if (mm > 0.1) {
    const use = burnTurbo(p, dt, inp.turbo);
    p.usingTurbo = use;
    if (use) maxSp *= 1.33;
  } else burnTurbo(p, dt, false);
  const tx = mx * maxSp, tz = mz * maxSp;
  let dvx = tx - p.vx, dvz = tz - p.vz;
  const dl = Math.hypot(dvx, dvz);
  const acc = (mm > 0.05 ? p.a.accel : 36) * accelScale * dt;
  if (dl > acc) { dvx = (dvx / dl) * acc; dvz = (dvz / dl) * acc; }
  p.vx += dvx; p.vz += dvz;
  p.x += p.vx * dt; p.z += p.vz * dt;
  p.x = clamp(p.x, -LIMX, LIMX); p.z = clamp(p.z, -LIMZ, LIMZ);
  p.speed = Math.hypot(p.vx, p.vz);
  p.sqT = (p.sqT || 0) - dt;
  if (p.sqT <= 0 && p.y === 0) {
    const stopping = mm < 0.05 && p.prevSp > 6.2 && p.speed < p.prevSp - 0.6;
    const reversing = p.prevSp > 4.8 && (p.prevVx * tx + p.prevVz * tz) < -2.5;
    if (stopping || reversing) { p.sqT = 0.4; w.ev('squeak', { p: p.idx, vol: clamp(p.prevSp / 8, 0.3, 1) }); }
  }
  p.prevSp = p.speed; p.prevVx = p.vx; p.prevVz = p.vz;
  p.lean = clamp((dl / Math.max(dt, 1e-4)) / 60 * (dvx * p.vx + dvz * p.vz >= 0 ? 1 : -1), -1, 1) * 0.5 + p.lean * 0.5;
  return mm;
}

function turnToward(p, ty, rate, dt) {
  const d = angDiff(p.yaw, ty);
  const s = rate * dt;
  p.yaw += clamp(d, -s, s);
  if (p.yaw > PI) p.yaw -= 2 * PI; else if (p.yaw < -PI) p.yaw += 2 * PI;
}

// ---------------------------------------------------------------- shots
export function contestOf(w, p, tx, tz) {
  // How hard is p being guarded on a shot toward (tx,tz)?  0 (open) .. 1 (hand in the face)
  let best = 0, nearest = 9;
  const dx = tx - p.x, dz = tz - p.z, dl = Math.hypot(dx, dz) || 1;
  for (const o of w.players) {
    if (o.team === p.team || o.st === 'fall') continue;
    const vx = o.x - p.x, vz = o.z - p.z, d = Math.hypot(vx, vz);
    if (d < nearest) nearest = d;
    const dotF = (vx * dx + vz * dz) / (d * dl + 1e-6);
    if (dotF < 0.15 && d > 0.8) continue; // behind
    let c = clamp(1 - d / 2.5, 0, 1);
    if (o.y > 0.2 && d < 2.4) c = Math.min(1, c * 1.5 + 0.25); // hands up
    if (c > best) best = c;
  }
  return { contest: best, nearest };
}

function shotChance(w, p, kind, dist, delta, three, contest, moving) {
  const s = p.pd.stats;
  let base, timing = 0;
  if (kind === 'layup') base = 0.64 + 0.032 * s.shoot;
  else if (three) base = 0.20 + 0.040 * s.three;
  else base = 0.33 + 0.044 * s.shoot - 0.016 * Math.max(0, dist - 3.5);
  if (kind === 'jump') {
    const k = clamp(Math.abs(delta) / 0.34, 0, 1);
    timing = 0.18 - 0.50 * Math.pow(k, 0.8);
  }
  let c = base + timing - 0.34 * contest * (kind === 'layup' ? 0.75 : 1);
  if (moving > 4.8) c -= 0.05;
  if (p.fire) c += 0.28;
  // difficulty: computer shooters get a little better at harder levels, worse on rookie
  if (p.human < 0) c += [-0.03, 0, 0.05][clamp(p.aiLevel, 0, 2)];
  // gentle comeback assist for whoever is losing badly
  const diff = w.score[1 - p.team] - w.score[p.team];
  if (diff > 8) c += Math.min(0.10, (diff - 8) * 0.006);          // trailing: shots fall a little more often
  else if (diff < -18) c -= Math.min(0.06, (-diff - 18) * 0.004);  // far ahead: the touch cools off a touch
  return clamp(c, 0.03, p.fire ? 0.96 : 0.9);
}

function qualityOf(delta) {
  const a = Math.abs(delta);
  if (a <= 0.07) return 'PERFECT';
  if (a <= 0.17) return 'GOOD';
  return delta < 0 ? 'EARLY' : 'LATE';
}

function launchShot(w, p, kind, relPos) {
  const sh = p.sh;
  const side = sh.side;
  const dist = Math.hypot(relPos.x - side * RIM_X, relPos.z);
  const { contest, nearest } = contestOf(w, p, side * RIM_X, 0);
  const delta = kind === 'jump' ? p.stT - sh.apexT : 0;
  const quality = kind === 'jump' ? qualityOf(delta) : 'GOOD';
  const moving = sh.moveSpeed;
  const chance = shotChance(w, p, kind, dist, delta, sh.three, contest, moving);
  const make = w.rng.next() < chance;
  const missStyle = quality === 'EARLY' ? 'short' : quality === 'LATE' ? 'long' : contest > 0.5 ? (w.rng.chance(0.5) ? 'short' : 'side') : 'any';
  let arc, bank = false;
  if (kind === 'layup') { arc = 0.5 + 0.06 * dist; bank = Math.abs(relPos.z) > 0.8 || w.rng.chance(0.35); }
  else { arc = clamp(0.85 + 0.12 * dist, 1.0, 2.3); bank = dist < 3.0 && Math.abs(relPos.z) > 2.2 && w.rng.chance(0.5); }
  const spread = quality === 'PERFECT' ? 0.2 : quality === 'GOOD' ? 0.5 : 0.9;
  const rattle = (quality === 'PERFECT' ? 0.04 : quality === 'GOOD' ? 0.14 : 0.3) + contest * 0.2;
  const plan = planShot(relPos.x, relPos.y, relPos.z, side, make, { rnd: w.rng, arc, spread, rattle, missStyle, bank });
  const b = w.ball;
  b.x = relPos.x; b.y = relPos.y; b.z = relPos.z;
  b.vx = plan.vx; b.vy = plan.vy; b.vz = plan.vz;
  const hs = Math.hypot(plan.vx, plan.vz) || 1;
  b.sx = (-plan.vz / hs) * -9; b.sz = (plan.vx / hs) * -9; b.sy = 0; // backspin
  b.mode = 'shot'; b.owner = -1; b.shotT = 0; b.scored = 0; b.rimHits = 0; b.boardHits = 0;
  b.passTo = -1;
  p.hasBall = false;
  w.afterRelease(p);
  const pts = sh.three ? 3 : 2;
  b.lastShot = {
    p: p.idx, team: p.team, kind, pts, three: sh.three, t: w.t, side, made: plan.made, style: plan.style, quality, delta, chance,
    contest, dist, swish: plan.swish, blocked: false, reason: '',
  };
  b.fire = p.fire;
  p.stats.fga++; if (sh.three) p.stats.threeAtt++;
  w.ev('shot', { p: p.idx, kind, quality, delta, chance, made: plan.made, style: plan.style, dist, three: sh.three, contest, nearest, pts });
  if (w.phase === 'periodEnd') b.lastShot.buzzer = true;
  return plan;
}

function startJShot(w, p, side) {
  const vy0 = Math.sqrt(2 * GP * (p.a.jumpH + (p.input.turbo && p.turbo > 5 ? 0.06 : 0)));
  p.st = 'jshot'; p.stT = 0;
  p.vy = vy0; p.y = 0;
  const sp = Math.hypot(p.vx, p.vz);
  const k = 0.62;
  p.vx *= k; p.vz *= k;
  p.sh = {
    side, T: (2 * vy0) / GP, apexT: vy0 / GP, released: false, relTime: -1, three: isThreeAt(p.x, p.z, side), moveSpeed: sp,
  };
  p.relT = -1;
  p.landT = 0;
  w.ev('jump', { p: p.idx, big: false });
}

function startLayup(w, p, side) {
  const rx = side * RIM_X;
  const jumpH = 0.72 + 0.05 * p.pd.stats.jump / 2;
  const vy0 = Math.sqrt(2 * GP * jumpH);
  const T = (2 * vy0) / GP;
  const relAt = T * 0.5;
  const dx = rx - p.x, dz = -p.z, dl = Math.hypot(dx, dz) || 1;
  const stand = Math.min(0.95, dl * 0.4);
  // release point: on the line from the player to the rim, `stand` metres short of the rim centre
  const ax = rx - (dx / dl) * stand, az = -(dz / dl) * stand;
  let vx = (ax - p.x) / relAt, vz = (az - p.z) / relAt;
  const vh = Math.hypot(vx, vz);
  if (vh > 8.4) { vx *= 8.4 / vh; vz *= 8.4 / vh; }
  p.st = 'layup'; p.stT = 0; p.vy = vy0; p.y = 0; p.vx = vx; p.vz = vz;
  p.sh = { side, T, apexT: vy0 / GP, released: false, relTime: -1, three: false, moveSpeed: Math.hypot(p.vx, p.vz), relAt };
  p.relT = -1;
  w.ev('jump', { p: p.idx, big: false });
}

// ---------------------------------------------------------------- dunks
function pickDunk(w, p, side, dist, turbo) {
  const ds = p.pd.stats.dunk + (p.fire ? 2 : 0);
  const rim = side * RIM_X;
  const lat = Math.abs(p.z) / Math.max(1, dist);
  const sp = Math.hypot(p.vx, p.vz);
  let total = 0; const ws = [];
  for (const id of NORMAL_DUNKS) {
    const d = DUNKS[id];
    if (d.need > ds) { ws.push(0); continue; }
    let wgt = 1;
    if (id === 'slam2') wgt = dist < 2.2 ? 2.6 : 0.7;
    if (id === 'reverse') wgt = 0.6 + lat * 2.4;
    if (id === 'windmill' || id === 'tomahawk') wgt = dist > 3 ? 1.8 : 0.9;
    if (id === 'spin360') wgt = dist > 2.6 ? 1.4 : 0.5;
    if (id === 'btl' || id === 'backscratch') wgt = 0.9 + (p.fire ? 1 : 0);
    wgt *= 1 + 0.18 * d.show * (ds / 10);
    if (id === p.lastDunk) wgt *= 0.25;
    ws.push(wgt); total += wgt;
  }
  if (total <= 0) return 'slam2';
  let r = w.rng.next() * total;
  for (let i = 0; i < NORMAL_DUNKS.length; i++) { r -= ws[i]; if (r <= 0) return NORMAL_DUNKS[i]; }
  return 'slam2';
}

// Design the airborne path of a dunk from take-off point A for dunk definition `def`.
export function designDunk(p, def, ax, az, side) {
  const H = p.H;
  const slamKey = def.keys[def.keys.length - 1];
  const fs = slamKey[1] * H, ls = slamKey[2] * H, us = slamKey[3] * H;
  const rx = side * RIM_X;
  let dx = rx - ax, dz = -az; let dl = Math.hypot(dx, dz);
  if (dl < 0.05) { dx = -side; dz = 0; dl = 1; } else { dx /= dl; dz /= dl; }
  const sgn = def.faceAway ? -1 : 1;
  const fwx = dx * sgn, fwz = dz * sgn;                 // body forward at the slam
  const yawSlam = Math.atan2(fwx, fwz);
  const lx = Math.cos(yawSlam), lz = -Math.sin(yawSlam); // body left at the slam
  const sx = rx - fwx * fs - lx * ls, sz = 0 - fwz * fs - lz * ls;
  const yBase = Math.max(0.05, RIM_Y - us);
  // High fliers take the ball to the rim from a higher body position: the hands sit lower on the body ("lift")
  const lift = clamp(0.62 * (p.a.dunkPref - yBase - 0.12), 0, 0.62);
  const yS = yBase + lift;
  const dist = Math.hypot(sx - ax, sz - az);
  // time to the slam: long dunks need more air time (slam on the way down), short ones slam near the apex
  const apexT = Math.sqrt((2 * (yS + 0.12)) / GP);
  const tS = Math.min(0.9, Math.max(dist / 7.8, apexT * 0.9));
  const vy0 = (yS + 0.5 * GP * tS * tS) / tS;
  const Hmax = (vy0 * vy0) / (2 * GP);
  return {
    def, ax, az, sx, sz, yS, lift, Hmax, vy0, tS, T: (2 * vy0) / GP, side, dirx: dx, dirz: dz, yawSlam, ps: def.slam,
    ballSlam: 0,
  };
}

function beginDunkFlight(w, p, fl, oopRole) {
  p.st = 'dunk'; p.stT = 0;
  p.dk = fl;
  fl.phase = 0; fl.slammed = false; fl.caught = !fl.def.oop; fl.failed = false; fl.hangT = 0;
  fl.hx = 0; fl.hz = 0;
  p.y = 0; p.vy = fl.vy0;
  p.dunkId = fl.def.id;
  p.lastDunk = fl.def.id;
  p.relT = -1;
  const d = fl.def;
  if (d.show >= 3 || (p.fire && d.show >= 2)) w.ev('slowmo', { scale: 0.5, delay: Math.max(0, fl.tS - 0.17), dur: 0.5 });
  w.ev('jump', { p: p.idx, big: true });
}

function startDunk(w, p, side, turbo) {
  const rx = side * RIM_X;
  const dist = Math.hypot(rx - p.x, p.z);
  const id = pickDunk(w, p, side, dist, turbo);
  const fl = designDunk(p, DUNKS[id], p.x, p.z, side);
  beginDunkFlight(w, p, fl);
  if (p.input.turbo && !p.fire) p.turbo = Math.max(0, p.turbo - 10);
}

// Debug/test helper: put player p with the ball `dist` metres from the hoop it attacks and launch dunk `id` right away.
export function forceDunk(w, p, id, dist = 3, zoff = 0) {
  const side = w.attackSide(p.team);
  p.x = side * RIM_X - side * dist; p.z = zoff; p.yaw = Math.atan2(side, 0);
  p.vx = side * 6; p.vz = 0; p.st = 'free'; p.y = 0;
  w.phase = 'play'; w.actionsOn = true; w.deadBall = false; w.poss = p.team; w.shotClock = 24; w.shotClockOn = true;
  w.ball.mode = 'dead'; w.giveBall(p, true);
  const fl = designDunk(p, DUNKS[id], p.x, p.z, side);
  beginDunkFlight(w, p, fl);
}

function phaseOfDunk(fl, t) {
  if (t <= fl.tS) return (t / fl.tS) * fl.ps;
  return Math.min(1, fl.ps + ((t - fl.tS) / Math.max(0.05, fl.T - fl.tS)) * (1 - fl.ps));
}

function updateDunk(w, p, dt) {
  const fl = p.dk, def = fl.def, H = p.H;
  const t = p.stT;
  fl.phase = phaseOfDunk(fl, t);
  // path
  if (t <= fl.tS) {
    const u = t / fl.tS;
    p.x = fl.ax + (fl.sx - fl.ax) * u; p.z = fl.az + (fl.sz - fl.az) * u;
    p.vy = fl.vy0 - GP * t; p.y = Math.max(0, fl.vy0 * t - 0.5 * GP * t * t);
    p.vx = (fl.sx - fl.ax) / fl.tS; p.vz = (fl.sz - fl.az) / fl.tS;
  }
  const spin = dunkSpinAt(def, fl.phase) - dunkSpinAt(def, fl.ps);
  p.yaw = fl.yawSlam + spin;
  p.speed = Math.hypot(p.vx, p.vz);
  // alley-oop catch
  if (def.oop && !fl.caught && !fl.failed && fl.phase >= def.catch) {
    const b = w.ball;
    heldBallPos(w, p, tmpV);
    const d = Math.hypot(b.x - tmpV.x, b.y - tmpV.y, b.z - tmpV.z);
    if (b.mode === 'pass' && b.passTo === p.idx && d < 1.4) {
      fl.caught = true;
      w.giveBall(p, true);
      w.ev('catch', { p: p.idx, oop: true });
    } else if (fl.phase > def.catch + 0.04) { fl.failed = true; }
  }
  // slam
  if (!fl.slammed && t >= fl.tS) {
    fl.slammed = true;
    const ok = fl.caught && p.hasBall && !fl.failed;
    if (ok) {
      const power = clamp((fl.Hmax - 0.7) / 0.9, 0, 1) * 0.5 + def.show * 0.12;
      p.hasBall = false;
      w.dunkScored(p, fl, power);
    }
    // post-slam velocity
    if (def.hang && ok) {
      p.st = 'hang'; p.stT = 0;
      fl.hangFromX = p.x; fl.hangFromY = p.y; fl.hangFromZ = p.z;
      // hang pose: hands on the rim front edge, body hangs in front of it
      const gx = fl.side * RIM_X - fl.dirx * COURT.RIM_R, gz = -fl.dirz * COURT.RIM_R;
      fl.gx = gx; fl.gz = gz;
      fl.hx = gx - fl.dirx * 0.34 * H * 0.5; fl.hz = gz - fl.dirz * 0.34 * H * 0.5;
      fl.hy = RIM_Y - 1.30 * H;
      fl.hangDur = def.hangTime;
      p.dunkId = def.id;
      return;
    } else {
      p.vx = -fl.dirx * 1.4; p.vz = -fl.dirz * 1.4;
    }
  }
  if (t > fl.tS) {
    // ballistic after the slam
    p.vy -= GP * dt; p.y += p.vy * dt;
    p.x += p.vx * dt; p.z += p.vz * dt;
    p.vx *= 1 - 1.2 * dt; p.vz *= 1 - 1.2 * dt;
    if (p.y <= 0 && p.vy < 0) landFrom(w, p, 'dunk');
  }
}

function updateHang(w, p, dt) {
  const fl = p.dk, H = p.H;
  const t = p.stT, D = fl.hangDur;
  const e = smooth(t / 0.2);
  const dropPh = 0.78;
  if (t < D) {
    const sw = Math.sin(t * 5.0) * 0.06 * Math.min(1, t * 4);
    p.x = fl.hangFromX + (fl.hx - fl.hangFromX) * e + (-fl.dirz) * sw;
    p.z = fl.hangFromZ + (fl.hz - fl.hangFromZ) * e + (fl.dirx) * sw;
    p.y = fl.hangFromY + (fl.hy - fl.hangFromY) * e;
    p.vx = p.vz = 0; p.vy = 0;
    p.speed = 0;
    p.yaw = fl.yawSlam;
    p.grip = 1; p.gx = fl.gx; p.gy = RIM_Y; p.gz = fl.gz;
    if (t > D * dropPh) p.grip = 0;
    if (!fl.pushed && t > 0.05) { fl.pushed = true; w.ev('hang', { p: p.idx, side: fl.side, hoop: fl.side > 0 ? 0 : 1, dur: D }); }
  } else {
    // drop
    if (!fl.dropped) { fl.dropped = true; p.vx = -fl.dirx * 1.2; p.vz = -fl.dirz * 1.2; p.vy = 0; p.grip = 0; }
    p.vy -= GP * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.z += p.vz * dt;
    if (p.y <= 0 && p.vy < 0) landFrom(w, p, 'hang');
  }
}

function landFrom(w, p, from) {
  const power = -p.vy;
  p.y = 0; p.vy = 0;
  p.st = 'free'; p.stT = 0; p.landT = from === 'dunk' || from === 'hang' ? 0.22 : 0.1;
  p.grip = 0; p.dunkId = null; p.air = null;
  p.vx *= 0.3; p.vz *= 0.3;
  p.hit = Math.max(p.hit, from === 'hang' || from === 'dunk' ? 0.8 : 0.3);
  w.ev('land', { p: p.idx, power, big: from === 'dunk' || from === 'hang' });
}

// ---------------------------------------------------------------- alley-oop
export function eligibleOop(w, passer, mate) {
  if (mate.st !== 'free' && mate.st !== 'oopRun') return false;
  const side = w.attackSide(mate.team);
  const d = Math.hypot(mate.x - side * RIM_X, mate.z);
  if (d > 6.2) return false;
  if (mate.x * side < RIM_X - 6.2) return false;
  const dp = Math.hypot(passer.x - side * RIM_X, passer.z);
  return d < dp - 0.4 || d < 3;
}

function throwLob(w, p, mate) {
  const side = w.attackSide(mate.team);
  const rx = side * RIM_X;
  const defId = (mate.pd.stats.dunk >= 6 && w.rng.chance(0.55)) ? 'oopWind' : 'oopSlam';
  const def = DUNKS[defId];
  // take-off spot: ~2.5 m from the rim on the line from mate to rim (or where he stands if closer)
  let dx = rx - mate.x, dz = -mate.z; const dl = Math.hypot(dx, dz) || 1;
  const jumpDist = 2.5;
  let ax = mate.x, az = mate.z, tr = 0.05;
  if (dl > jumpDist) { ax = rx - (dx / dl) * jumpDist; az = -(dz / dl) * jumpDist; tr = Math.hypot(ax - mate.x, az - mate.z) / (mate.a.run * 1.3); }
  const fl = designDunk(mate, def, ax, az, side);
  const tc = fl.tS * (def.catch / def.slam);
  // ball world position at the catch
  const fx = fl.dirx, fz = fl.dirz;
  const k0 = def.keys[0], H = mate.H;
  const lx = fz, lz = -fx; // left of forward (fx,fz) = (sinθ,cosθ) -> (cosθ,-sinθ) = (fz,-fx)
  const cx = ax + (fl.sx - ax) * (tc / fl.tS) + fx * k0[1] * H + lx * k0[2] * H;
  const cz = az + (fl.sz - az) * (tc / fl.tS) + fz * k0[1] * H + lz * k0[2] * H;
  const yRoot = fl.vy0 * tc - 0.5 * GP * tc * tc;
  const cy = yRoot + k0[3] * H - fl.lift * smooth(def.catch / def.slam);
  // release point
  heldBallPos(w, p, tmpV);
  const rx0 = tmpV.x, ry0 = Math.max(1.5, tmpV.y), rz0 = tmpV.z;
  let Tb = Math.max(0.75, tr + tc);
  const launchDelay = Tb - tc; // mate takes off at launchDelay after the throw
  const b = w.ball;
  b.x = rx0; b.y = ry0; b.z = rz0;
  b.vx = (cx - rx0) / Tb; b.vz = (cz - rz0) / Tb; b.vy = (cy - ry0 + 0.5 * GB * Tb * Tb) / Tb;
  b.mode = 'pass'; b.owner = -1; b.passTo = mate.idx; b.passT = 0; b.lob = true; b.scored = 0; b.rimHits = 0; b.boardHits = 0;
  b.passer = p.idx; b.passId = (b.passId || 0) + 1; b.lastShot = null;
  b.sx = 0; b.sy = 0; b.sz = 6;
  p.hasBall = false;
  w.afterRelease(p, true);
  mate.st = 'oopRun'; mate.stT = 0;
  mate.oop = { ax, az, launchAt: w.t + launchDelay, fl, from: p.idx, side };
  mate.protectT = 0;
  w.ev('lob', { p: p.idx, to: mate.idx, dunkId: defId });
}

function updateOopRun(w, p, dt) {
  const o = p.oop;
  const b = w.ball;
  if (b.mode !== 'pass' || b.passTo !== p.idx) { p.st = 'free'; p.stT = 0; p.oop = null; return; }
  // run to the take-off spot
  const dx = o.ax - p.x, dz = o.az - p.z, d = Math.hypot(dx, dz);
  const sp = p.a.run * 1.33;
  if (d > 0.15 && w.t < o.launchAt) {
    const tv = Math.min(sp, d / dt);
    p.vx = (dx / d) * tv; p.vz = (dz / d) * tv;
    p.x += p.vx * dt; p.z += p.vz * dt;
    turnToward(p, Math.atan2(dx, dz), 12, dt);
  } else { p.vx *= 0.8; p.vz *= 0.8; }
  p.speed = Math.hypot(p.vx, p.vz);
  p.usingTurbo = true;
  if (w.t >= o.launchAt) {
    // snap to the planned take-off spot and fly
    p.x = o.ax; p.z = o.az;
    const fl = o.fl;
    p.oop = null;
    beginDunkFlight(w, p, fl);
    p.stats.oop++;
  }
}

// ---------------------------------------------------------------- pass
function startPass(w, p) {
  const mate = w.players[p.team * 2 + (1 - p.slot)];
  const lob = p.input.turbo && eligibleOop(w, p, mate);
  p.st = 'pass'; p.stT = 0;
  p.ps = { released: false, lob, mate: mate.idx, hard: p.input.turbo };
  p.relT = -1;
}

function updatePass(w, p, dt) {
  const ps = p.ps;
  const mate = w.players[ps.mate];
  locomote(w, p, dt, 0.65, 1);
  // look at the mate
  turnToward(p, Math.atan2(mate.x - p.x, mate.z - p.z), 14, dt);
  if (!ps.released && p.stT >= 0.11) {
    ps.released = true;
    p.relT = 0;
    if (!p.hasBall) { /* ball was knocked loose in the wind-up */ }
    else if (ps.lob && eligibleOop(w, p, mate)) throwLob(w, p, mate);
    else throwPass(w, p, mate, ps.hard);
  }
  if (ps.released) p.relT = p.stT - 0.11;
  if (p.stT >= 0.28) { p.st = 'free'; p.stT = 0; p.ps = null; p.relT = -1; }
}

function throwPass(w, p, mate, hard) {
  heldBallPos(w, p, tmpV);
  const R = { x: tmpV.x, y: Math.max(1.1, tmpV.y), z: tmpV.z };
  const speed = hard ? 23 : 17;
  // lead the target
  const d0 = Math.hypot(mate.x - R.x, mate.z - R.z);
  const t0 = d0 / speed;
  const tx = mate.x + mate.vx * t0 * 0.85, tz = mate.z + mate.vz * t0 * 0.85;
  const ty = mate.y + mate.H * 0.65;
  const d = Math.hypot(tx - R.x, tz - R.z);
  const Tt = Math.max(0.12, d / speed);
  const b = w.ball;
  b.x = R.x; b.y = R.y; b.z = R.z;
  b.vx = (tx - R.x) / Tt; b.vz = (tz - R.z) / Tt; b.vy = (ty - R.y + 0.5 * GB * Tt * Tt) / Tt;
  b.mode = 'pass'; b.owner = -1; b.passTo = mate.idx; b.passT = 0; b.lob = false; b.passer = p.idx; b.passId = (b.passId || 0) + 1; b.lastShot = null;
  b.sx = 0; b.sy = 0; b.sz = -7;
  p.hasBall = false;
  w.afterRelease(p, true);
  w.ev('pass', { p: p.idx, to: mate.idx, hard });
}

// ---------------------------------------------------------------- swipe (steal) & shove
function startSwipe(w, p) {
  p.st = 'swipe'; p.stT = 0; p.sw = { done: false };
  p.swipeCd = 0.55;
  // lunge forward
  const sp = Math.max(Math.hypot(p.vx, p.vz), 3.2);
  p.vx = Math.sin(p.yaw) * sp; p.vz = Math.cos(p.yaw) * sp;
  w.ev('swipe', { p: p.idx });
}

function updateSwipe(w, p, dt) {
  const s = p.sw;
  p.vx *= 1 - 3.5 * dt; p.vz *= 1 - 3.5 * dt;
  p.x += p.vx * dt; p.z += p.vz * dt;
  p.x = clamp(p.x, -LIMX, LIMX); p.z = clamp(p.z, -LIMZ, LIMZ);
  p.speed = Math.hypot(p.vx, p.vz);
  if (!s.done && p.stT >= 0.10 && p.stT <= 0.26) {
    if (w.trySteal(p)) s.done = true;
  }
  if (p.stT >= 0.36) {
    p.st = 'free'; p.stT = 0; p.sw = null;
    if (!s.done) { p.landT = 0.14; w.ev('swipeMiss', { p: p.idx }); }
  }
}

function startShove(w, p) {
  p.st = 'shove'; p.stT = 0; p.shv = { done: false };
  p.shoveCd = 0.9;
  if (!p.fire) p.turbo = Math.max(0, p.turbo - 10);
  const sp = Math.max(Math.hypot(p.vx, p.vz), 2.6);
  p.vx = Math.sin(p.yaw) * sp; p.vz = Math.cos(p.yaw) * sp;
}

function updateShove(w, p, dt) {
  const s = p.shv;
  p.vx *= 1 - 4 * dt; p.vz *= 1 - 4 * dt;
  p.x += p.vx * dt; p.z += p.vz * dt;
  p.x = clamp(p.x, -LIMX, LIMX); p.z = clamp(p.z, -LIMZ, LIMZ);
  p.speed = Math.hypot(p.vx, p.vz);
  if (!s.done && p.stT >= 0.15) {
    s.done = true;
    w.resolveShove(p);
  }
  if (p.stT >= 0.4) { p.st = 'free'; p.stT = 0; p.shv = null; }
}

// Knock a player down / back. dir is a unit vector (x,z) of the push.
export function knockDown(w, t, dx, dz, power, by) {
  if (t.immune > 0 || t.st === 'fall' || t.st === 'dash') return false;
  const airborne = t.y > 0.05 || t.st === 'dunk' || t.st === 'hang' || t.st === 'jshot' || t.st === 'layup';
  const hadBall = t.hasBall;
  if (hadBall) w.looseFrom(t, dx, dz, 3 + power * 0.35);
  const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw);
  t.fallDir = (dx * fx + dz * fz) > 0 ? 1 : -1;
  t.st = 'fall'; t.stT = 0; t.fallT = 0;
  t.fallDur = airborne ? 1.35 : (power > 8 ? 1.25 : 1.05);
  t.vx = dx * power; t.vz = dz * power;
  if (airborne) { t.vy = Math.max(t.vy, 0) * 0.3 + 1.5; }
  t.grip = 0; t.sh = null; t.dk = null; t.oop = null; t.air = null; t.dunkId = null;
  t.turbo = Math.max(0, t.turbo - 12);
  t.hit = 1;
  w.ev('fall', { p: t.idx, by: by ? by.idx : -1, hard: power > 7.5 || airborne, airborne, hadBall });
  return true;
}

function updateFall(w, p, dt) {
  const airborne = p.y > 0.02;
  p.fallT += dt * (airborne ? 0.4 : 1);
  if (airborne) p.fallT = Math.min(p.fallT, p.fallDur * 0.24);
  // slide
  const fr = airborne ? 0.2 : 4.2;
  p.vx *= Math.max(0, 1 - fr * dt); p.vz *= Math.max(0, 1 - fr * dt);
  p.x = clamp(p.x + p.vx * dt, -LIMX, LIMX); p.z = clamp(p.z + p.vz * dt, -LIMZ, LIMZ);
  if (airborne || p.vy > 0) {
    p.vy -= GP * dt; p.y += p.vy * dt;
    if (p.y <= 0) {
      p.y = 0; if (p.vy < -2) { w.ev('land', { p: p.idx, power: -p.vy, big: true, fall: true }); p.hit = 1; }
      p.vy = 0;
      if (p.fallT < p.fallDur * 0.25) p.fallT = p.fallDur * 0.25;
    }
  }
  p.speed = Math.hypot(p.vx, p.vz);
  if (p.fallT >= p.fallDur) {
    p.st = 'free'; p.stT = 0; p.immune = 0.8; p.landT = 0.05; p.vx = p.vz = 0;
  }
}

// ---------------------------------------------------------------- jump (no ball): block / rebound / tip
export function startJump(w, p, tip = false) {
  const turbo = p.input.turbo && p.turbo > 5;
  const vy0 = Math.sqrt(2 * GP * (p.a.jumpH + (turbo ? 0.05 : 0.0) + (p.fire ? 0.08 : 0)));
  p.st = 'air'; p.stT = 0; p.vy = vy0; p.y = 0;
  p.vx *= 0.85; p.vz *= 0.85;
  p.air = { T: (2 * vy0) / GP, tip };
  p.noCatch = 0;
  w.ev('jump', { p: p.idx, big: false });
}

function updateAir(w, p, dt) {
  const inp = p.input;
  // limited steering
  const ax = inp.mx * 6.5, az = inp.mz * 6.5;
  p.vx += ax * dt; p.vz += az * dt;
  const sp = Math.hypot(p.vx, p.vz), cap = p.a.run * 1.1;
  if (sp > cap) { p.vx *= cap / sp; p.vz *= cap / sp; }
  p.x = clamp(p.x + p.vx * dt, -LIMX, LIMX); p.z = clamp(p.z + p.vz * dt, -LIMZ, LIMZ);
  p.vy -= GP * dt; p.y += p.vy * dt;
  p.speed = sp;
  if (p.y <= 0 && p.vy < 0) landFrom(w, p, 'air');
}

function updateJShot(w, p, dt) {
  const sh = p.sh, inp = p.input;
  // face the hoop
  turnToward(p, Math.atan2(sh.side * RIM_X - p.x, -p.z), 16, dt);
  p.vx += inp.mx * 4 * dt; p.vz += inp.mz * 4 * dt;
  p.vx *= 1 - 0.6 * dt; p.vz *= 1 - 0.6 * dt;
  p.x = clamp(p.x + p.vx * dt, -LIMX, LIMX); p.z = clamp(p.z + p.vz * dt, -LIMZ, LIMZ);
  p.vy -= GP * dt; p.y += p.vy * dt;
  p.speed = Math.hypot(p.vx, p.vz);
  if (!sh.released && p.hasBall) {
    const wantRelease = (!inp.shoot && p.stT >= 0.06) || p.stT >= sh.T * 0.84;
    if (wantRelease) {
      sh.released = true; sh.relTime = p.stT;
      heldBallPos(w, p, tmpV);
      launchShot(w, p, 'jump', tmpV);
    }
  } else if (!sh.released && !p.hasBall) {
    sh.released = true; sh.relTime = p.stT; // ball was knocked away
  }
  p.relT = sh.released ? p.stT - sh.relTime : -1;
  if (p.y <= 0 && p.vy < 0) { landFrom(w, p, 'jshot'); p.sh = null; p.relT = -1; }
}

function updateLayup(w, p, dt) {
  const sh = p.sh;
  turnToward(p, Math.atan2(sh.side * RIM_X - p.x, -p.z), 12, dt);
  p.x = clamp(p.x + p.vx * dt, -LIMX, LIMX); p.z = clamp(p.z + p.vz * dt, -LIMZ, LIMZ);
  if (p.stT > sh.relAt) { p.vx *= 1 - 2.2 * dt; p.vz *= 1 - 2.2 * dt; }
  p.vy -= GP * dt; p.y += p.vy * dt;
  p.speed = Math.hypot(p.vx, p.vz);
  if (!sh.released && p.stT >= sh.relAt) {
    sh.released = true; sh.relTime = p.stT;
    if (p.hasBall) {
      heldBallPos(w, p, tmpV);
      launchShot(w, p, 'layup', tmpV);
    }
  }
  p.relT = sh.released ? p.stT - sh.relTime : -1;
  if (p.y <= 0 && p.vy < 0) { landFrom(w, p, 'layup'); p.sh = null; p.relT = -1; }
}

// ---------------------------------------------------------------- inbound dash
export function startDash(w, p, tx, tz) {
  p.st = 'dash'; p.stT = 0;
  p.dash = { tx, tz };
  p.vx = p.vz = 0; p.vy = 0; p.y = 0; p.sh = null; p.dk = null; p.air = null;
}

function updateDash(w, p, dt) {
  const d = p.dash;
  const dx = d.tx - p.x, dz = d.tz - p.z, dl = Math.hypot(dx, dz);
  const sp = 13;
  if (dl <= sp * dt + 0.05) {
    p.x = d.tx; p.z = d.tz; p.vx = p.vz = 0; p.st = 'free'; p.stT = 0; p.dash = null;
    w.dashArrived(p);
    return;
  }
  p.vx = (dx / dl) * sp; p.vz = (dz / dl) * sp;
  p.x += p.vx * dt; p.z += p.vz * dt;
  p.speed = sp;
  turnToward(p, Math.atan2(dx, dz), 16, dt);
  p.usingTurbo = true;
}

// ---------------------------------------------------------------- free
function chooseAction(w, p) {
  const now = w.t;
  const b = p.buf;
  if (now - b.shove < 0.14 && p.shoveCd <= 0 && p.landT < 0.12) { b.shove = -9; startShove(w, p); return true; }
  if (now - b.pass < 0.14) {
    if (p.hasBall) { if (p.protectT > 0.0 && w.phase !== 'play') return false; b.pass = -9; startPass(w, p); return true; }
    if (p.swipeCd <= 0 && p.landT < 0.12) { b.pass = -9; startSwipe(w, p); return true; }
  }
  if (now - b.shoot < 0.14) {
    if (w.phase === 'tipoff') {
      if (p.tipper && !p.tipJumped) { b.shoot = -9; p.tipJumped = true; startJump(w, p, true); return true; }
      return false;
    }
    if (p.landT > 0.1) return false;
    const side = w.attackSide(p.team);
    const dist = Math.hypot(side * RIM_X - p.x, p.z);
    b.shoot = -9;
    if (p.hasBall) {
      const front = p.x * side < RIM_X + 0.2;
      const turboHeld = p.input.turbo && (p.turbo > 8 || p.fire);
      if (front && turboHeld && dist <= dunkRangeOf(p, true)) startDunk(w, p, side, true);
      else if (front && !p.input.turbo && dist < 2.2 && p.a.dunkRange > 3.0 && dist < 1.3) startDunk(w, p, side, false);
      else if (front && dist < 3.3 && Math.abs(p.z) < 4.5 && (towardRim(p, side) || dist < 2.2)) startLayup(w, p, side);
      else startJShot(w, p, side);
    } else startJump(w, p);
    return true;
  }
  return false;
}

function towardRim(p, side) {
  const dx = side * RIM_X - p.x, dz = -p.z, dl = Math.hypot(dx, dz) || 1;
  const sp = Math.hypot(p.vx, p.vz);
  if (sp < 1.2) return true;
  return (p.vx * dx + p.vz * dz) / (sp * dl) > 0.35;
}

function updateFree(w, p, dt) {
  const inp = p.input;
  if (w.actionsOn) chooseAction(w, p);
  if (p.st !== 'free') return; // action started
  // stance & facing
  const opp = w.ball.mode === 'held' ? w.players[w.ball.owner] : null;
  let stance = 'neutral';
  if (p.hasBall) stance = 'offense';
  else if (opp && opp.team === p.team) stance = 'offense';
  else if (opp && opp.team !== p.team) stance = 'defend';
  p.stance = stance;
  const slow = p.landT > 0 ? 0.55 : 1;
  const mm = locomote(w, p, dt, slow, slow);
  const sp = p.speed;
  if (stance === 'defend' && opp && Math.hypot(opp.x - p.x, opp.z - p.z) < 6.5 && !(p.usingTurbo && sp > 7)) {
    turnToward(p, Math.atan2(opp.x - p.x, opp.z - p.z), 9, dt);
  } else if (mm > 0.1 && sp > 0.7) {
    turnToward(p, Math.atan2(p.vx, p.vz), 13, dt);
  } else if (stance === 'offense' && p.hasBall && w.phase !== 'pregame') {
    // ball handler squares up to the rim when standing still
    const side = w.attackSide(p.team);
    turnToward(p, Math.atan2(side * RIM_X - p.x, -p.z), 6, dt);
  }
  // dribble
  if (p.hasBall) {
    const rate = 1.65 + sp * 0.13;
    p.dribPh += dt * rate;
    if (p.dribPh >= 1) {
      p.dribPh -= 1;
      w.ev('dribble', { p: p.idx, vol: clamp(0.4 + sp / 12, 0.3, 1) });
      // switch hand when changing lateral direction
      const lat = p.vx * Math.cos(p.yaw) + p.vz * -Math.sin(p.yaw); // velocity to the left
      if (lat > 1.5 && p.dribHand > 0 && w.rng.chance(0.5)) p.dribHand = -1;
      else if (lat < -1.5 && p.dribHand < 0 && w.rng.chance(0.5)) p.dribHand = 1;
    }
  }
}

// ---------------------------------------------------------------- main per-player update
export function updatePlayer(w, p, dt) {
  p.stT += dt;
  p.hit = Math.max(0, p.hit - dt * 3);
  p.swipeCd = Math.max(0, p.swipeCd - dt);
  p.shoveCd = Math.max(0, p.shoveCd - dt);
  p.noCatch = Math.max(0, p.noCatch - dt);
  p.immune = Math.max(0, p.immune - dt);
  p.landT = Math.max(0, p.landT - dt);
  p.protectT = Math.max(0, p.protectT - dt);
  p.holdT = Math.max(0, p.holdT - dt);
  p.celebT = Math.max(0, p.celebT - dt);
  const inp = p.input;
  if (inp.shootP) p.buf.shoot = w.t;
  if (inp.pass) p.buf.pass = w.t;
  if (inp.shove) p.buf.shove = w.t;
  inp.shootP = inp.pass = inp.shove = false;
  p.grip = 0; p.relT = p.relT; p.ballMode = 0;

  switch (p.st) {
    case 'free': updateFree(w, p, dt); break;
    case 'jshot': updateJShot(w, p, dt); break;
    case 'layup': updateLayup(w, p, dt); break;
    case 'dunk': updateDunk(w, p, dt); break;
    case 'hang': updateHang(w, p, dt); break;
    case 'oopRun': updateOopRun(w, p, dt); break;
    case 'air': updateAir(w, p, dt); break;
    case 'pass': updatePass(w, p, dt); break;
    case 'swipe': updateSwipe(w, p, dt); break;
    case 'shove': updateShove(w, p, dt); break;
    case 'fall': updateFall(w, p, dt); break;
    case 'dash': updateDash(w, p, dt); break;
    case 'idle': p.vx = p.vz = 0; p.speed = 0; burnTurbo(p, dt, false); break;
  }
  if (p.st === 'free' || p.st === 'air' || p.st === 'idle') p.relT = -1;
  // anim presentation
  presentPlayer(w, p);
}

function presentPlayer(w, p) {
  const b = w.ball;
  p.animT = p.stT;
  p.dunkId = p.st === 'dunk' || p.st === 'hang' ? p.dunkId : null;
  let bm = 0;
  switch (p.st) {
    case 'free': case 'dash': case 'oopRun': case 'idle':
      p.anim = (p.celebT > 0 && p.speed < 1 && !p.hasBall) ? 'celebrate' : (w.phase === 'tipoff' && p.tipper && !p.tipJumped ? 'tipoff' : 'loco');
      p.animDur = 1; p.phase = 0;
      if (p.hasBall) bm = (p.holdT > 0 || p.speed < 0.25) ? 1 : (p.dribHand > 0 ? 2 : 3);
      break;
    case 'jshot':
      p.anim = 'shootJump'; p.animDur = p.sh.T; p.phase = clamp(p.stT / p.sh.T, 0, 1);
      bm = p.sh.released ? 0 : 1; break;
    case 'layup':
      p.anim = 'layup'; p.animDur = p.sh.T; p.phase = clamp(p.stT / p.sh.T, 0, 1);
      bm = p.sh.released ? 0 : 2; break;
    case 'dunk': {
      const fl = p.dk;
      p.anim = 'dunk'; p.animDur = fl.T; p.phase = fl.phase;
      if (!p.hasBall) bm = fl.def.oop && !fl.caught && !fl.failed ? 4 : 0;
      else bm = fl.def.twoHand ? 1 : 2;
      break;
    }
    case 'hang': p.anim = 'hang'; p.animDur = p.dk.hangDur; p.phase = clamp(p.stT / p.dk.hangDur, 0, 1); break;
    case 'air': {
      p.anim = 'airUp'; p.animDur = p.air ? p.air.T : 0.7; p.phase = clamp(p.stT / p.animDur, 0, 1);
      if (!p.hasBall && b.mode !== 'held' && b.mode !== 'dead') {
        const d = Math.hypot(b.x - p.x, b.z - p.z);
        if (d < 1.6 && b.y > p.y + 0.6 && b.y < p.y + p.a.reach + 1.0) bm = d < 0.6 ? 4 : 5;
      } else if (p.hasBall) bm = 1;
      break;
    }
    case 'pass': p.anim = 'pass'; p.animDur = 0.28; p.phase = clamp(p.stT / 0.28, 0, 1); bm = p.ps && !p.ps.released && p.hasBall ? 1 : 0; break;
    case 'swipe': {
      p.anim = 'swipe'; p.animDur = 0.36; p.phase = clamp(p.stT / 0.36, 0, 1);
      bm = 5;
      const o = b.mode === 'held' && b.owner >= 0 ? b : null;
      if (!o) { bm = 0; }
      break;
    }
    case 'shove': p.anim = 'shove'; p.animDur = 0.4; p.phase = clamp(p.stT / 0.4, 0, 1); bm = p.hasBall ? 1 : 0; break;
    case 'fall': p.anim = 'fall'; p.animDur = p.fallDur; p.phase = clamp(p.fallT / p.fallDur, 0, 1); break;
  }
  p.ballMode = bm;
  if (bm) {
    if (p.hasBall) { heldBallPos(w, p, tmpV); p.bx = tmpV.x; p.by = tmpV.y; p.bz = tmpV.z; }
    else { p.bx = b.x; p.by = b.y; p.bz = b.z; }
  }
  if (p.st !== 'free' && p.st !== 'dash') p.stance = p.stance;
}
