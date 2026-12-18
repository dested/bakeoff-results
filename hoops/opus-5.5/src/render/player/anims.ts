// Procedural pose functions. Each writes a full Pose for the current frame.
import type { PlayerRenderState, DunkType } from '../../sim/types';
import { JS_GATHER, JS_AIR, RIM_Y, BALL_R, HANG_DUR, KNOCKDOWN_DUR } from '../../sim/constants';
import type { Dims } from './build';
import {
  P, A, Lg, armI, legI, type Pose, seg, smooth, easeOut, easeIn, easeInOut, bump, lerp, wrapPi, clamp01, easeOutBack,
} from './pose';

const TAU = Math.PI * 2;

/** Persistent per-player animation state + derived per-frame values. */
export class AnimCtx {
  H = 2;
  D!: Dims;
  ballR = 0.06;
  celebrate = 0;
  // locomotion
  time = 0;
  runPhase = 0;
  dribPhase = 0;
  speed = 0;          // smoothed horizontal speed (m/s)
  moveAng = 0;        // velocity direction relative to facing (rad)
  wMove = 0; wDef = 0; wDrib = 0; wHold = 0; wTurbo = 0;
  dribLead = 0;       // metres
  runFreq = 1.2;      // gait cycles per second
  // vertical
  air = 0;            // 0 grounded .. 1 airborne (from s.y)
  landT = 9;          // time since last landing
  landAmp = 0;        // landing dip amplitude (normalised)
  catchT = -1;        // time since hasBall became true during an act (oop)
  // world
  facing = 0;
  rootX = 0; rootZ = 0; rootY = 0;
  // slam geometry (world), computed per frame for dunk/hang
  slamX = 0; slamY = 0; slamZ = 0; // ball centre at the slam
  nX = 1; nZ = 0;                  // horizontal unit from rim centre toward the player
  hoopX = 0;
  // fall dir in body space
  fallLX = 0; fallLZ = -1;
}

// ----------------------------------------------------------------- helpers
export function arm(p: Pose, side: number, tx: number, ty: number, tz: number, px = 0.35, py = -0.15, pz = -1) {
  const i = armI(side);
  p[i + A.TX] = tx; p[i + A.TY] = ty; p[i + A.TZ] = tz;
  p[i + A.PX] = px; p[i + A.PY] = py; p[i + A.PZ] = pz;
}
export function handDir(p: Pose, side: number, fx: number, fy: number, fz: number, nx: number, ny: number, nz: number, w = 1) {
  const i = armI(side);
  p[i + A.FX] = fx; p[i + A.FY] = fy; p[i + A.FZ] = fz;
  p[i + A.NX] = nx; p[i + A.NY] = ny; p[i + A.NZ] = nz;
  p[i + A.HOW] = w;
}
export function handDef(p: Pose, side: number, twist: number, flex: number) {
  const i = armI(side);
  p[i + A.TWIST] = twist; p[i + A.FLEX] = flex;
}
export function armWorld(p: Pose, side: number, x: number, y: number, z: number, w: number) {
  const i = armI(side);
  p[i + A.WX] = x; p[i + A.WY] = y; p[i + A.WZ] = z; p[i + A.WW] = w;
}
export function leg(p: Pose, side: number, tx: number, ty: number, tz: number, pitch = 0, yaw = 0.2, px = 0.15, py = 0, pz = 1) {
  const i = legI(side);
  p[i + Lg.TX] = tx; p[i + Lg.TY] = ty; p[i + Lg.TZ] = tz;
  p[i + Lg.PX] = px; p[i + Lg.PY] = py; p[i + Lg.PZ] = pz;
  p[i + Lg.PITCH] = pitch; p[i + Lg.YAW] = yaw;
}
/** Both palms on the sides of a ball centred at (bx,by,bz) in chest space (real x). */
export function hold2(p: Pose, c: AnimCtx, bx: number, by: number, bz: number, w = 1, poleY = -0.5) {
  const r = c.ballR + 0.004;
  armMix(p, 0, bx + r, by, bz - 0.012, 1, poleY, -0.25, w);
  armMix(p, 1, r - bx, by, bz - 0.012, 1, poleY, -0.25, w);
  dirMix(p, 0, 0, 0.45, 1, -1, 0, 0.05, w);
  dirMix(p, 1, 0, 0.45, 1, -1, 0, 0.05, w);
  p[P.BALL_2] += (1 - p[P.BALL_2]) * w;
  p[P.BALL_R] *= 1 - w; p[P.BALL_L] *= 1 - w; p[P.BALL_D] *= 1 - w;
}
function armMix(p: Pose, side: number, tx: number, ty: number, tz: number, px: number, py: number, pz: number, w: number) {
  const i = armI(side);
  p[i + A.TX] += (tx - p[i + A.TX]) * w; p[i + A.TY] += (ty - p[i + A.TY]) * w; p[i + A.TZ] += (tz - p[i + A.TZ]) * w;
  p[i + A.PX] += (px - p[i + A.PX]) * w; p[i + A.PY] += (py - p[i + A.PY]) * w; p[i + A.PZ] += (pz - p[i + A.PZ]) * w;
}
function dirMix(p: Pose, side: number, fx: number, fy: number, fz: number, nx: number, ny: number, nz: number, w: number) {
  const i = armI(side);
  const h = p[i + A.HOW];
  if (h < 1e-4) { // no previous override: take the new dirs, weight only
    p[i + A.FX] = fx; p[i + A.FY] = fy; p[i + A.FZ] = fz; p[i + A.NX] = nx; p[i + A.NY] = ny; p[i + A.NZ] = nz;
  } else {
    p[i + A.FX] += (fx - p[i + A.FX]) * w; p[i + A.FY] += (fy - p[i + A.FY]) * w; p[i + A.FZ] += (fz - p[i + A.FZ]) * w;
    p[i + A.NX] += (nx - p[i + A.NX]) * w; p[i + A.NY] += (ny - p[i + A.NY]) * w; p[i + A.NZ] += (nz - p[i + A.NZ]) * w;
  }
  p[i + A.HOW] += (1 - h) * w;
}
function setBall(p: Pose, r: number, l: number, two: number, d: number) {
  p[P.BALL_R] = r; p[P.BALL_L] = l; p[P.BALL_2] = two; p[P.BALL_D] = d;
}

/** Reset to a relaxed standing pose. */
export function neutral(p: Pose, c: AnimCtx) {
  p.fill(0);
  const D = c.D;
  leg(p, 0, D.hipX + 0.03, D.ankleY, 0.02, 0, 0.22);
  leg(p, 1, D.hipX + 0.03, D.ankleY, -0.012, 0, 0.22);
  for (let s = 0; s < 2; s++) {
    arm(p, s, D.shoulderX + 0.05, -0.265, 0.045, 0.35, 0, -1);
    handDef(p, s, 0.1, 0.25);
  }
  p[P.LOOKW] = 1;
}

/** Feet planted (ground) vs in the air: in-air legs come from `airLegs`. */
function stance(p: Pose, c: AnimCtx, crouch: number, width: number, stagger = 0.02, toeOut = 0.22) {
  const D = c.D;
  p[P.PEL_Y] = -crouch;
  leg(p, 0, D.hipX + width, D.ankleY, stagger, 0, toeOut, 0.25, 0, 1);
  leg(p, 1, D.hipX + width, D.ankleY, -stagger, 0, toeOut, 0.25, 0, 1);
  p[P.SPI_RX] = crouch * 1.4;
  p[P.CHE_RX] = crouch * 0.5;
  p[P.HEAD_RX] = -crouch * 1.2;
}

/** Legs in flight. tuck 0 = straight/pointed, 1 = knees high. split moves left forward/right back. */
function airLegs(p: Pose, c: AnimCtx, tuck: number, split = 0, back = 0, spread = 0.02) {
  const D = c.D;
  for (let s = 0; s < 2; s++) {
    const sp = s === 0 ? split : -split;
    const tk = Math.max(0, Math.min(1.2, tuck + sp * 0.6));
    const ty = D.ankleY + 0.035 + tk * 0.22;
    const tz = -0.02 + tk * 0.08 + sp * 0.12 - back * (1 - tk) * 0.12 - back * 0.06;
    legAir(p, c, s, D.hipX + spread, ty, tz, -0.75 + tk * 0.35, 0.12, 0.2, 0.1, 1);
  }
}

/** Like leg(), but blended in by how airborne the player is (no pop at takeoff/landing). */
function legAir(p: Pose, c: AnimCtx, side: number, tx: number, ty: number, tz: number, pitch: number, yaw: number, px: number, py: number, pz: number) {
  const w = c.air;
  if (w <= 0) return;
  const i = legI(side);
  p[i + Lg.TX] += (tx - p[i + Lg.TX]) * w; p[i + Lg.TY] += (ty - p[i + Lg.TY]) * w; p[i + Lg.TZ] += (tz - p[i + Lg.TZ]) * w;
  p[i + Lg.PX] += (px - p[i + Lg.PX]) * w; p[i + Lg.PY] += (py - p[i + Lg.PY]) * w; p[i + Lg.PZ] += (pz - p[i + Lg.PZ]) * w;
  p[i + Lg.PITCH] += (pitch - p[i + Lg.PITCH]) * w; p[i + Lg.YAW] += (yaw - p[i + Lg.YAW]) * w;
}

/** blend a leg towards another target */
function legMix(p: Pose, side: number, tx: number, ty: number, tz: number, pitch: number, w: number) {
  const i = legI(side);
  p[i + Lg.TX] += (tx - p[i + Lg.TX]) * w; p[i + Lg.TY] += (ty - p[i + Lg.TY]) * w; p[i + Lg.TZ] += (tz - p[i + Lg.TZ]) * w;
  p[i + Lg.PITCH] += (pitch - p[i + Lg.PITCH]) * w;
}

/** Jump helper: crouch on the floor before takeoff, legs per `airFn` when airborne. */
function jumpBase(p: Pose, c: AnimCtx, t: number, takeoff: number, crouchDepth: number, width = 0.035) {
  const pre = easeOut(seg(t, 0, Math.max(0.05, takeoff * 0.8)));
  const post = 1 - seg(t, takeoff, takeoff + 0.1);
  stance(p, c, crouchDepth * pre * post * (1 - c.air), width, 0.03);
  // arms swing back during the load
  return pre * post;
}

// ------------------------------------------------------------- locomotion
const tmpFoot = new Float32Array(8);
function gaitFoot(out: Float32Array, o: number, q: number, st: number, Af: number, Ab: number, lift: number, mx: number, mz: number, ankleY: number) {
  // q in [0,1): stance [0, st), swing [st, 1)
  q = q - Math.floor(q);
  let d: number, y: number, pitch: number;
  if (q < st) {
    const t = q / st;
    d = Af + (-Ab - Af) * t;
    y = ankleY;
    pitch = lerp(0.12, -0.35, t * t);
  } else {
    const t = (q - st) / (1 - st);
    d = -Ab + (Af + Ab) * smooth(seg(t, 0.12, 0.92));
    const s = Math.sin(Math.PI * t);
    y = ankleY + lift * Math.pow(s, 0.8) * (1.15 - 0.3 * t);
    pitch = t < 0.6 ? lerp(-0.6, -0.3, t / 0.6) : lerp(-0.3, 0.2, (t - 0.6) / 0.4);
  }
  out[o] = mx * d; out[o + 1] = y; out[o + 2] = mz * d; out[o + 3] = pitch;
}

export function poseNone(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  neutral(p, c);
  const D = c.D;
  const spd = c.speed;
  const k = c.wMove;
  const def = c.wDef;
  const tb = c.wTurbo;
  const kr = Math.min(1.4, spd / 6.5);
  // ---- idle stance ----
  const idleB = (1 - Math.cos(c.time * TAU * 1.55)) * 0.5;
  const crouchIdle = lerp(0.022 + 0.014 * idleB, 0.105 + 0.012 * idleB, def);
  const widthIdle = lerp(0.03, 0.12, def);
  const holdCrouch = c.wHold * 0.03 + c.wDrib * 0.03 * (1 - k);
  // ---- gait ----
  const ma = c.moveAng;
  // pelvis yaw toward travel direction for forward-ish running (offence)
  let travel = ma;
  const backward = Math.abs(ma) > Math.PI * 0.6;
  if (backward) travel = wrapPi(ma - Math.PI);
  const hipYaw = (1 - def) * Math.max(-0.7, Math.min(0.7, travel)) * 0.75 * k;
  const mx = Math.sin(ma), mz = Math.cos(ma);
  const st = lerp(lerp(0.5, 0.26, smooth(spd / 6)), 0.45, def);
  const lift = lerp(lerp(0.035, 0.15, smooth(spd / 7)) + 0.03 * tb, 0.055, def) * (backward ? 0.6 : 1);
  const width = lerp(0.02, 0.14, def);
  const crouchRun = lerp(0.012 + 0.014 * kr + 0.01 * tb, 0.1, def);
  // phase advance is done by the model; here derive amplitude from phase rate (no-slide)
  const f = c.runFreq;
  const sweep = Math.min(lerp(0.62, 0.16, def), (st * spd) / Math.max(0.3, f * c.H));
  const Af = sweep * 0.4, Ab = sweep * 0.6;
  const ph = c.runPhase;
  gaitFoot(tmpFoot, 0, ph, st, Af, Ab, lift, mx, mz, D.ankleY);
  gaitFoot(tmpFoot, 4, ph + 0.5, st, Af, Ab, lift, mx, mz, D.ankleY);
  // bob
  const bob = lerp(0.012 + 0.008 * kr, 0.01, def) * Math.cos(TAU * 2 * (ph - st * 0.5));
  // feet: blend idle -> gait by k
  for (let side = 0; side < 2; side++) {
    const o = side * 4;
    const sgn = side === 0 ? 1 : -1; // mirror x for the right foot
    const baseW = D.hipX + lerp(widthIdle, width, k);
    // gait offsets are in body space (real x); convert to mirrored x
    // rotate base by hip yaw so feet follow the pelvis
    const bx = baseW, bz = (side === 0 ? 0.02 : -0.012) * (1 - k);
    const cy = Math.cos(hipYaw), sy = Math.sin(hipYaw);
    const realBx = sgn * bx;
    const rx = realBx * cy + bz * sy, rz = -realBx * sy + bz * cy;
    const gx = tmpFoot[o], gy = tmpFoot[o + 1], gz = tmpFoot[o + 2], gp = tmpFoot[o + 3];
    const fx = rx + gx * k, fz = rz + gz * k;
    const fy = D.ankleY + (gy - D.ankleY) * k;
    leg(p, side, sgn * fx, fy, fz, gp * k, lerp(0.22, 0.1, k) + def * 0.2, 0.25 + def * 0.4, 0, 1);
  }
  const crouch = lerp(crouchIdle + holdCrouch, crouchRun + bob, k) + (c.wDrib * 0.012 * k);
  p[P.PEL_Y] = -crouch;
  p[P.PEL_RY] = hipYaw * 0.8 + k * (1 - def) * 0.16 * Math.sin(TAU * ph) * (backward ? -1 : 1);
  p[P.PEL_RZ] = k * 0.04 * Math.sin(TAU * ph) * (1 - def);
  // lean: forward for running (more with turbo), back a little when backpedalling
  const lean = k * (backward ? -0.06 : (0.1 + 0.1 * kr + 0.1 * tb) * Math.max(0, Math.cos(ma))) + def * 0.3;
  p[P.SPI_RX] = lean * 0.7 + crouch * 0.8;
  p[P.CHE_RX] = lean * 0.4 + def * 0.05;
  p[P.SPI_RY] = -p[P.PEL_RY] * 0.55;
  p[P.CHE_RY] = -p[P.PEL_RY] * 0.35;
  p[P.HEAD_RX] = -lean * 0.9 - crouch * 0.8;
  // side lean into lateral slides
  p[P.SPI_RZ] = -mx * k * def * 0.06;

  // ---- arms ----
  const sx = D.shoulderX;
  const amp = lerp(0.85, 1.2, tb) * Math.min(1, kr * 1.3);
  for (let side = 0; side < 2; side++) {
    // idle
    const ib = idleB * 0.015;
    let tx = sx + 0.05, ty = -0.265 + ib, tz = 0.045;
    let px = 0.35, py = 0, pz = -1;
    // run swing (left arm forward when right leg forward)
    const sw = (side === 0 ? -1 : 1) * Math.cos(TAU * ph);
    const rtx = sx - 0.01 + 0.02 * Math.abs(sw), rty = -0.19 + 0.3 * amp * Math.max(0, sw) - 0.03 * amp * Math.max(0, -sw) + 0.02 * tb;
    const rtz = 0.04 + 0.19 * amp * sw - 0.03 * amp * Math.max(0, sw) * Math.max(0, sw);
    const kk = smooth(k * 1.4);
    tx = lerp(tx, rtx, kk); ty = lerp(ty, rty, kk); tz = lerp(tz, rtz, kk);
    px = lerp(px, 0.35, kk); py = lerp(py, -0.25, kk); pz = lerp(pz, -1, kk);
    // defensive: arms out wide, hands active
    const wig = Math.sin(c.time * 7 + side * 2.1) * 0.02;
    const dtx = sx + 0.24, dty = (side === 0 ? 0.06 : -0.06) + wig, dtz = 0.2;
    tx = lerp(tx, dtx, def); ty = lerp(ty, dty, def); tz = lerp(tz, dtz, def);
    px = lerp(px, 0.5, def); py = lerp(py, -1, def); pz = lerp(pz, -0.4, def);
    arm(p, side, tx, ty, tz, px, py, pz);
    handDef(p, side, lerp(0.1, 0.2, kk) + def * 0.6, lerp(0.25, 0.5, kk) - def * 0.2);
  }
  // ---- ball: dribble ----
  if (c.wDrib > 0.001) {
    const w = c.wDrib;
    const ps = c.dribPhase;
    const handOsc = -Math.cos(TAU * (ps - 0.08));
    const kd = Math.min(1, k * 1.2);
    // right hand
    const tx = sx + lerp(0.1, 0.07, kd);
    const ty = lerp(-0.33, -0.31, kd) + 0.035 * handOsc + 0.03 * def;
    const tz = lerp(0.15, 0.26 + 0.05 * tb, kd);
    armMix(p, 1, tx, ty, tz, 0.6, 0.1, -1, w);
    // palm down, fingers forward; push flex
    const push = Math.max(0, Math.sin(TAU * (ps + 0.05))) * 0.35;
    dirMix(p, 1, 0.05, -0.35 - push, 1, 0, -1, 0.15 + push, w);
    // left arm protects
    if (kd < 1) { armMix(p, 0, sx + 0.1, -0.06, 0.27, 1, -0.4, -0.15, w * (1 - kd) * 0.85); dirMix(p, 0, -0.3, 0.6, 1, -0.2, 0, 1, w * (1 - kd) * 0.85); }
    p[P.BALL_D] = w;
    p[P.CHE_RY] -= 0.1 * w * (1 - kd);
    p[P.SPI_RZ] += 0.05 * w;
  }
  // ---- ball: triple threat ----
  if (c.wHold > 0.001) {
    const w = c.wHold;
    const by = lerp(-0.07, -0.02, k), bz = lerp(0.19, 0.17, k);
    hold2(p, c, -0.035 + Math.sin(c.time * 2.1) * 0.01, by, bz, w);
    p[P.CHE_RY] -= 0.08 * w;
  }
  if (s.hasBall === false && c.wDrib < 0.01 && c.wHold < 0.01) setBall(p, 0, 0, 0, 0);
}

// ------------------------------------------------------------------ acts
export function poseJumpshot(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  neutral(p, c);
  const t = s.actT;
  const D = c.D;
  const G = JS_GATHER;
  const land = G + JS_AIR;
  // gather crouch
  const crouch = 0.085 * easeOut(seg(t, 0, G * 0.85)) * (1 - seg(t, G - 0.01, G + 0.08));
  stance(p, c, crouch * (1 - c.air), 0.03, 0.035);
  // airborne legs: slight knee bend, toes pointed, small kick forward
  const inAir = c.air;
  if (inAir > 0) {
    const tk = 0.12 + 0.12 * bump(t, G, land);
    for (let s2 = 0; s2 < 2; s2++) {
      const ty = D.ankleY + 0.03 + tk * 0.2;
      const tz = 0.02 + (s2 === 0 ? 0.04 : -0.01);
      legMix(p, s2, D.hipX + 0.02, ty, tz, -0.75, inAir);
    }
  }
  // ball path: from chest to set point above the forehead
  const rise = easeInOut(seg(t, 0.0, G + 0.16));
  const bx = lerp(-0.03, -0.045, rise), by = lerp(-0.02, 0.36, rise), bz = lerp(0.2, 0.09, rise);
  const R = c.ballR;
  const released = s.released;
  const rt = released ? t - s.releaseT : -1;
  // shooting (right) hand under the ball, wrist cocked back
  if (!released) {
    const pr = 0.02;
    arm(p, 1, -(bx) + 0.0, by - R - pr * 0.5, bz - 0.035, 0.2, -1, 0.5);
    const cock = rise;
    handDir(p, 1, 0, lerp(0.6, 0.15, cock), lerp(0.8, -1, cock), 0.15, lerp(0.2, 1, cock), lerp(0.9, 0.25, cock), 1);
    // guide hand on the side
    arm(p, 0, bx + R + 0.006, by + 0.005, bz - 0.005, 1, -0.4, -0.1);
    handDir(p, 0, 0, 1, 0.3, -1, 0, 0.05, 1);
    setBall(p, lerp(0, 1, rise), 0, lerp(1, 0, rise), 0);
    if (rise < 1) {
      // early in the gather both hands on the ball (from chest hold)
      hold2(p, c, bx, by, bz, 1 - smooth(seg(rise, 0.35, 0.8)));
    }
  } else {
    // release: snap + gooseneck follow-through held until landing
    const ext = easeOut(seg(rt, 0, 0.1));
    const down = smooth(seg(t, land - 0.02, land + 0.35));
    arm(p, 1, lerp(0.06, 0.03, ext), lerp(by - R, 0.5, ext), lerp(bz, 0.25, ext), 0.2, -1, 0.3);
    const snap = easeOut(seg(rt, 0.02, 0.12));
    handDir(p, 1, 0, lerp(0.15, -0.75, snap), lerp(-1, 0.65, snap), 0.15, lerp(1, -0.2, snap), lerp(0.25, 0.9, snap), 1 - down);
    // guide hand stays up and opens out
    arm(p, 0, lerp(bx + R + 0.01, 0.2, ext), lerp(by, 0.38, ext), lerp(bz, 0.12, ext), 1, -0.4, -0.1);
    handDir(p, 0, 0.2, 1, 0.3, -0.6, 0, 0.8, 1 - down);
    if (down > 0) {
      // arms come down after landing
      for (let side = 0; side < 2; side++) {
        const i = armI(side);
        p[i + A.TX] = lerp(p[i + A.TX], D.shoulderX + 0.06, down);
        p[i + A.TY] = lerp(p[i + A.TY], -0.24, down);
        p[i + A.TZ] = lerp(p[i + A.TZ], 0.08, down);
        p[i + A.PY] = lerp(p[i + A.PY], 0, down); p[i + A.PZ] = lerp(p[i + A.PZ], -1, down); p[i + A.PX] = lerp(p[i + A.PX], 0.35, down);
      }
    }
    setBall(p, 0, 0, 0, 0);
  }
  p[P.SPI_RX] += -0.05 * bump(t, G, land);
  p[P.HEAD_RX] += -0.12 * rise;
  p[P.LOOKW] = 0.6;
}

export function poseLayup(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  neutral(p, c);
  const t = s.actT, dur = Math.max(0.5, s.actDur);
  const D = c.D;
  const take = 0.26 * dur / 0.95;
  const relT = s.released ? s.releaseT : take + 0.3 * dur / 0.95;
  const landT = 0.86 * dur;
  // gather step: crouch + left foot plants forward
  const gather = easeOut(seg(t, 0, take));
  stance(p, c, 0.08 * gather * (1 - seg(t, take, take + 0.08)) * (1 - c.air), 0.03, 0.06 * gather);
  // takeoff: left leg drives down, right knee drives up
  const up = easeOut(seg(t, take - 0.04, take + 0.14)) * (1 - smooth(seg(t, landT - 0.1, landT)));
  if (c.air > 0) {
    legMix(p, 1, D.hipX + 0.01, D.ankleY + 0.29 * up, 0.13 * up, -0.4, c.air);   // right knee up
    legMix(p, 0, D.hipX + 0.02, D.ankleY + 0.03, -0.06, -0.8, c.air);          // left leg trails
  }
  // ball: two hands at right shoulder during gather, then right arm extends to the rim
  const R = c.ballR;
  const ext = easeInOut(seg(t, take - 0.05, relT));
  if (!s.released) {
    const bx = lerp(-0.06, -0.08, gather), by = lerp(-0.02, 0.12, gather), bz = lerp(0.19, 0.15, gather);
    hold2(p, c, bx, by, bz, 1);
    // right hand under & behind the ball, reaching for the rim (world target)
    if (ext > 0) {
      arm(p, 1, 0.09, lerp(by - R, 0.55, ext), lerp(bz - 0.03, 0.22, ext), 0.4, -1, 0.1);
      aimAtRim(p, c, s, 1, ext * 0.8);
      handDir(p, 1, 0, lerp(0.4, 1, ext), lerp(0.8, 0.15, ext), 0, lerp(0.3, 0.25, ext), lerp(0.95, 1, ext), 1);
      const guide = 1 - seg(ext, 0.5, 0.95);
      arm(p, 0, lerp(bx + R + 0.004, 0.25, 1 - guide), lerp(by, 0.2, ext), lerp(bz, 0.15, ext), 1, -0.5, -0.2);
      setBall(p, smooth(ext * 1.5), 0, 1 - smooth(ext * 1.5), 0);
    }
  } else {
    const rt = t - s.releaseT;
    const flick = easeOut(seg(rt, 0, 0.1));
    const down = smooth(seg(t, landT - 0.05, dur));
    arm(p, 1, 0.08, lerp(0.55, -0.2, down), lerp(0.22, 0.1, down), 0.4, -1, 0.1);
    aimAtRim(p, c, s, 1, 0.8 * (1 - down));
    handDir(p, 1, 0, lerp(1, 0.2, flick), lerp(0.15, 1, flick), 0, lerp(0.25, -0.4, flick), 1, 1 - down);
    arm(p, 0, lerp(0.25, D.shoulderX + 0.06, down), lerp(0.1, -0.24, down), 0.15, 0.6, -0.6, -0.4);
    setBall(p, 0, 0, 0, 0);
  }
  p[P.SPI_RX] += 0.1 * gather - 0.12 * up;
  p[P.CHE_RY] += -0.15 * up;
  p[P.LOOKW] = 0.5;
}

/** Point an arm at the rim (world target beyond reach => straight arm), if the rim is in front. */
function aimAtRim(p: Pose, c: AnimCtx, s: PlayerRenderState, side: number, w: number) {
  if (w <= 0) return;
  const dx = s.hoopX - s.x, dz = -s.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.05) return;
  const fwd = (dx * Math.cos(s.facing) + dz * Math.sin(s.facing)) / d;
  const k = smooth((fwd + 0.2) / 0.6);
  if (k <= 0) return;
  armWorld(p, side, s.hoopX, RIM_Y, 0, w * k);
}

export function posePass(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  neutral(p, c);
  const t = s.actT;
  const rel = s.released ? s.releaseT : 0.1;
  const load = easeOut(seg(t, 0, rel * 0.8));
  const push = easeOut(seg(t, rel - 0.05, rel + 0.06));
  const back = smooth(seg(t, rel + 0.08, 0.28));
  stance(p, c, 0.04 + 0.03 * push - 0.03 * back, 0.035, 0.05 + 0.06 * push);
  p[P.SPI_RX] += 0.15 * push - 0.05 * load * (1 - push);
  const bz = lerp(0.14, 0.42, push), by = lerp(0.0, 0.03, push);
  if (!s.released) {
    hold2(p, c, 0, by, bz, 1, -0.6);
  } else {
    // arms extended, thumbs down, palms out
    const r = c.ballR + 0.02;
    for (let side = 0; side < 2; side++) {
      arm(p, side, lerp(r + 0.02, c.D.shoulderX + 0.04, back), lerp(by, -0.2, back), lerp(0.44, 0.1, back), 1, -0.5, -0.2);
      handDir(p, side, 0.35, 0.2, 1, 0.5, -0.2, 0.85, 1 - back);
    }
    setBall(p, 0, 0, 0, 0);
  }
  p[P.LOOKW] = 0.7;
}

export function poseSteal(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  neutral(p, c);
  const t = s.actT, dur = Math.max(0.2, s.actDur);
  const u = t / dur;
  const load = easeOut(seg(u, 0, 0.22));
  const lunge = easeOut(seg(u, 0.18, 0.55));
  const rec = smooth(seg(u, 0.65, 1));
  const D = c.D;
  const L = lunge * (1 - rec);
  stance(p, c, 0.05 + 0.08 * L, 0.06, 0.0);
  leg(p, 1, D.hipX + 0.06, D.ankleY, lerp(-0.02, 0.2, L), 0, 0.2, 0.25, 0, 1);
  leg(p, 0, D.hipX + 0.08, D.ankleY, lerp(0.02, -0.12, L), 0.1 * L, 0.3, 0.25, 0, 1);
  p[P.PEL_Z] = 0.05 * L;
  p[P.SPI_RX] = 0.1 * load + 0.42 * L;
  p[P.CHE_RX] = 0.15 * L;
  p[P.HEAD_RX] = -0.45 * L;
  p[P.CHE_RY] = 0.25 * load * (1 - lunge) - 0.3 * L;
  // right arm swipes from high-right to low-forward-across
  const sw = easeInOut(seg(u, 0.2, 0.6));
  arm(p, 1, lerp(D.shoulderX + 0.25, -0.05, sw), lerp(0.05, -0.32, sw), lerp(0.2, 0.42, sw) * (1 - rec) + 0.08 * rec, 0.4, -0.3, -0.6);
  handDir(p, 1, lerp(0.4, -0.4, sw), lerp(0.4, -0.5, sw), 1, lerp(-0.2, 0.3, sw), -0.8, 0.2, 1 - rec);
  arm(p, 0, D.shoulderX + 0.2, -0.15, 0.05, 0.5, -0.4, -0.6);
  p[P.LOOKW] = 0.5;
}

export function poseShove(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  neutral(p, c);
  const t = s.actT, dur = Math.max(0.2, s.actDur);
  const load = easeOut(seg(t, 0, 0.1));
  const push = easeOut(seg(t, 0.09, 0.19));
  const rec = smooth(seg(t, 0.26, dur));
  const D = c.D;
  const P_ = push * (1 - rec);
  stance(p, c, 0.06 + 0.04 * P_, 0.05, 0);
  leg(p, 0, D.hipX + 0.05, D.ankleY, lerp(0.02, 0.22, P_), 0, 0.15, 0.2, 0, 1);
  leg(p, 1, D.hipX + 0.07, D.ankleY, lerp(-0.02, -0.14, P_), 0.15 * P_, 0.3, 0.2, 0, 1);
  p[P.PEL_Z] = 0.07 * P_;
  p[P.SPI_RX] = -0.12 * load * (1 - push) + 0.38 * P_;
  p[P.CHE_RX] = 0.1 * P_;
  p[P.HEAD_RX] = -0.3 * P_;
  for (let side = 0; side < 2; side++) {
    const tz = lerp(lerp(0.06, 0.12, load), 0.46, P_);
    arm(p, side, lerp(0.15, 0.13, P_), lerp(0.0, 0.03, P_), tz, 1, -0.6, -0.3);
    handDir(p, side, 0.15, 1, 0.15, -0.1, 0.05, 1, 1 - rec);
  }
  p[P.LOOKW] = 0.4;
}

export function poseStumble(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  neutral(p, c);
  const t = s.actT, dur = Math.max(0.2, s.actDur);
  const u = t / dur;
  const D = c.D;
  const dx = c.fallLX, dz = c.fallLZ;
  const hit = easeOut(seg(u, 0, 0.18)) * (1 - smooth(seg(u, 0.45, 1)));
  // torso whips along the push, feet scramble along it
  p[P.PIV_RX] = dz * 0.32 * hit;
  p[P.PIV_RZ] = -dx * 0.32 * hit;
  p[P.SPI_RX] = -dz * 0.25 * hit + 0.08;
  p[P.SPI_RZ] = dx * 0.2 * hit;
  p[P.PEL_Y] = -0.06 * hit;
  // 3 quick steps along the push
  for (let side = 0; side < 2; side++) {
    const q = u * 3 + (side ? 0.5 : 0);
    const ph = q - Math.floor(q);
    const st = Math.min(1, q) > 0 ? 1 : 0;
    const d = (ph < 0.5 ? lerp(0.08, -0.08, ph / 0.5) : lerp(-0.08, 0.08, (ph - 0.5) / 0.5)) * st * (1 - smooth(seg(u, 0.7, 1)));
    const y = D.ankleY + (ph >= 0.5 ? 0.06 * Math.sin(Math.PI * (ph - 0.5) / 0.5) : 0) * (1 - seg(u, 0.75, 1));
    const sgn = side === 0 ? 1 : -1;
    leg(p, side, D.hipX + 0.05 + sgn * dx * d, y, (side ? -0.02 : 0.02) + dz * d, 0, 0.25, 0.25, 0, 1);
  }
  // flailing arms: circles, out of phase
  for (let side = 0; side < 2; side++) {
    const a = TAU * (u * 2.2 + side * 0.4);
    arm(p, side, D.shoulderX + 0.22 + 0.08 * Math.cos(a), 0.12 + 0.22 * Math.sin(a), 0.05 + 0.15 * Math.cos(a + 1), 0.4, -0.5, -0.6);
    handDef(p, side, 0.4, 0.1);
  }
  p[P.HEAD_RX] = -dz * 0.25 * hit;
  p[P.LOOKW] = 0.2;
}

export function poseKnockdown(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  neutral(p, c);
  const t = s.actT;
  const total = Math.max(0.8, s.actDur || KNOCKDOWN_DUR);
  const sc = total / KNOCKDOWN_DUR;
  const tFall = 0.35 * sc, tLie = 0.95 * sc;
  const D = c.D;
  // rotate so the back faces the push direction
  const yaw = Math.atan2(-c.fallLX, -c.fallLZ);
  const getUp = seg(t, tLie, total);
  const yawW = 1 - smooth(seg(getUp, 0.35, 1));
  p[P.PIV_RY] = wrapPi(yaw) * yawW;
  // fall: buckle (sit) then roll onto the back
  const buckle = easeOut(seg(t, 0, tFall * 0.45));
  const fall = easeIn(seg(t, tFall * 0.25, tFall));
  const lie = seg(t, tFall, tLie);
  const impact = bump(t, tFall, tFall + 0.16 * sc);
  // get up phases: sit up (0-.4), pop to a crouch (.35-.75), stand (.7-1)
  const sitUp = easeInOut(seg(getUp, 0, 0.4));
  const crouchUp = easeInOut(seg(getUp, 0.35, 0.75));
  const stand = easeInOut(seg(getUp, 0.7, 1));
  // body pitch: 0 -> -PI/2 (lying) -> -0.5 (sitting) -> +0.3 (crouch) -> 0
  let pitch = -Math.PI / 2 * fall;
  pitch = lerp(pitch, -0.55, sitUp);
  pitch = lerp(pitch, 0.3, crouchUp);
  pitch = lerp(pitch, 0, stand);
  p[P.PIV_RX] = pitch - impact * 0.06;
  // pivot height: comY 0.56; lying on the back needs the centre ~0.075 above the floor
  const lieY = -(0.56 - 0.075);
  let py = lerp(-0.08 * buckle, lieY, fall);
  py = lerp(py, -0.33, sitUp);
  py = lerp(py, 0, crouchUp);
  p[P.PIV_Y] = py + impact * 0.012;
  p[P.PIV_Z] = lerp(-0.12 * fall, -0.22, sitUp) * (1 - crouchUp);
  // legs: knees buckle, legs fly up on impact; sitting: knees bent, feet planted; crouch: feet under hips
  const flyUp = bump(t, tFall * 0.8, tFall + 0.25 * sc);
  for (let side = 0; side < 2; side++) {
    const sgn = side === 0 ? 1 : -1;
    let tx = D.hipX + 0.04, ty = D.ankleY + 0.1 * buckle * (1 - fall) + 0.14 * flyUp, tz = 0.06 * buckle + 0.1 * fall;
    tx = lerp(tx, D.hipX + 0.06, sitUp); ty = lerp(ty, 0.2, sitUp); tz = lerp(tz, 0.27 + 0.03 * sgn, sitUp);
    tx = lerp(tx, D.hipX + 0.06, crouchUp); ty = lerp(ty, D.ankleY, crouchUp); tz = lerp(tz, 0.05 + 0.04 * sgn, crouchUp);
    tx = lerp(tx, D.hipX + 0.03, stand); tz = lerp(tz, 0.02 * sgn, stand);
    leg(p, side, tx, ty, tz, (-0.3 * (1 - sitUp) + 0.35 * sitUp) * (1 - crouchUp), 0.3, 0.3, 0.2, 1);
  }
  p[P.PEL_Y] = -0.12 * buckle * (1 - fall) - 0.24 * crouchUp * (1 - stand);
  p[P.PEL_Z] = -0.05 * crouchUp * (1 - stand);
  p[P.SPI_RX] = 0.35 * buckle * (1 - fall) + 0.1 * lie * (1 - sitUp) + 0.35 * sitUp * (1 - crouchUp) + 0.25 * crouchUp * (1 - stand);
  // arms: flail up during the fall, splayed while lying, push the floor, hands on knees, then relax
  for (let side = 0; side < 2; side++) {
    let tx = D.shoulderX + 0.15, ty = 0.15 + 0.2 * fall, tz = 0.18 * (1 - fall);
    tx = lerp(tx, D.shoulderX + 0.28, lie); ty = lerp(ty, 0.15, lie); tz = lerp(tz, -0.03, lie);
    tx = lerp(tx, D.shoulderX + 0.1, sitUp); ty = lerp(ty, -0.3, sitUp); tz = lerp(tz, -0.15, sitUp);
    tx = lerp(tx, D.shoulderX - 0.02, crouchUp); ty = lerp(ty, -0.36, crouchUp); tz = lerp(tz, 0.2, crouchUp);
    tx = lerp(tx, D.shoulderX + 0.05, stand); ty = lerp(ty, -0.265, stand); tz = lerp(tz, 0.045, stand);
    arm(p, side, tx, ty, tz, 0.5, -0.2, -0.6);
    handDef(p, side, 0.3, 0.35 * sitUp);
  }
  p[P.HEAD_RX] = 0.3 * fall * (1 - lie) - 0.25 * impact + 0.2 * lie * (1 - sitUp) - 0.2 * sitUp * (1 - stand);
  p[P.HEAD_RZ] = 0.15 * Math.sin(t * 9) * lie * (1 - sitUp);
  p[P.LOOKW] = 0.25 * stand;
  setBall(p, 0, 0, 0, 0);
}

export function poseBlock(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  neutral(p, c);
  const t = s.actT, dur = Math.max(0.3, s.actDur);
  const D = c.D;
  const take = 0.12;
  jumpBase(p, c, t, take, 0.11, 0.05);
  const up = easeOut(seg(t, take - 0.06, take + 0.16));
  const down = smooth(seg(t, dur * 0.82, dur));
  if (c.air > 0) airLegs(p, c, 0.15 + 0.15 * bump(t, take, dur * 0.8), 0.0, 0, 0.04);
  // arms: load low/back then straight up, swat at the top
  const swat = bump(t, dur * 0.4, dur * 0.58);
  for (let side = 0; side < 2; side++) {
    const lx = D.shoulderX + 0.1, ly = -0.28, lz = -0.05;
    const ux = D.shoulderX + 0.02, uy = 0.62, uz = 0.08 + (side === 1 ? 0.25 * swat : 0.05);
    const a = up * (1 - down);
    arm(p, side, lerp(lx, ux, a), lerp(ly, uy - (side === 1 ? 0.12 * swat : 0), a), lerp(lz, uz, a), 0.6, 0.1, -0.5);
    handDir(p, side, 0, 1, 0.1 + (side === 1 ? swat : 0), 0, -0.1, 1, a);
  }
  p[P.SPI_RX] += -0.08 * up * (1 - down) + 0.15 * swat;
  p[P.HEAD_RX] += -0.2 * up * (1 - down);
  p[P.LOOKW] = 0.5;
}

export function poseRebound(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  neutral(p, c);
  const t = s.actT, dur = Math.max(0.3, s.actDur);
  const D = c.D;
  const take = 0.12;
  jumpBase(p, c, t, take, 0.1, 0.06);
  const up = easeOut(seg(t, take - 0.06, take + 0.18));
  const down = smooth(seg(t, dur * 0.8, dur + 0.1));
  if (c.air > 0) airLegs(p, c, 0.25 * bump(t, take, dur * 0.8), 0, 0, 0.09);
  const a = up * (1 - down * 0.7);
  for (let side = 0; side < 2; side++) {
    arm(p, side, lerp(D.shoulderX + 0.1, D.shoulderX + 0.0, a), lerp(-0.25, 0.55, a), lerp(0.0, 0.12, a), 1, 0.2, -0.3);
    handDir(p, side, 0, 1, 0.2, -0.2, 0, 1, a);
  }
  if (s.hasBall) {
    // ball overhead in both hands, then pulled down to the chin
    const pull = smooth(seg(t, dur * 0.72, dur + 0.05));
    hold2(p, c, 0, lerp(0.5, 0.15, pull), lerp(0.12, 0.2, pull), 1, 0.2);
  }
  p[P.SPI_RX] += -0.05 * a;
  p[P.HEAD_RX] += -0.25 * a;
  p[P.LOOKW] = 0.5;
}

export function poseTipoff(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  neutral(p, c);
  const t = s.actT, dur = Math.max(0.4, s.actDur);
  const D = c.D;
  const take = Math.max(0.12, dur * 0.25);
  jumpBase(p, c, t, take, 0.13, 0.05);
  const up = easeOut(seg(t, take - 0.06, take + 0.15));
  const down = smooth(seg(t, dur * 0.85, dur));
  if (c.air > 0) airLegs(p, c, 0.2, 0.35, 0, 0.03);
  const a = up * (1 - down);
  arm(p, 1, lerp(D.shoulderX + 0.12, D.shoulderX - 0.03, a), lerp(-0.22, 0.66, a), lerp(-0.05, 0.12, a), 0.6, 0.1, -0.5);
  handDir(p, 1, 0, 1, 0.1, 0.4, 0, 1, a);
  arm(p, 0, D.shoulderX + 0.14, lerp(-0.22, -0.15, a), lerp(-0.05, 0.0, a), 0.5, -0.3, -0.6);
  p[P.SPI_RX] += 0.05 * (1 - a);
  p[P.SPI_RZ] = 0.1 * a;
  p[P.HEAD_RX] += -0.3 * a;
  p[P.LOOKW] = 0.3;
}

export function poseCelebrate(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  neutral(p, c);
  const t = s.actT, dur = Math.max(0.4, s.actDur);
  const D = c.D;
  const inn = easeOutBack(seg(t, 0, 0.18));
  const out = smooth(seg(t, dur - 0.2, dur));
  const w = inn * (1 - out);
  const v = c.celebrate;
  if (v === 0) {
    // fist pump: right arm pumps up 3 times, little hops
    const pump = Math.abs(Math.sin(TAU * 1.4 * t));
    stance(p, c, 0.05 + 0.04 * pump, 0.05, 0.04);
    arm(p, 1, D.shoulderX + 0.02, lerp(-0.25, lerp(0.3, 0.58, pump), w), lerp(0.05, 0.1, w), 0.6, -0.5, -0.4);
    handDir(p, 1, 0, 1, 0.2, 0.6, 0, 0.8, w);
    handDef(p, 1, 0.3, 1.2);
    arm(p, 0, D.shoulderX + 0.08, lerp(-0.26, -0.1, w), lerp(0.05, 0.15, w), 0.4, -0.3, -0.8);
    handDef(p, 0, 0.3, 1.2);
    p[P.SPI_RX] += 0.12 * pump * w;
    p[P.HEAD_RX] += -0.1 * w;
  } else if (v === 1) {
    // chest thump twice, then arms out
    const th = Math.max(0, Math.sin(TAU * 2.2 * Math.min(t, 0.75)));
    const late = smooth(seg(t, 0.75, 0.95));
    stance(p, c, 0.05, 0.05, 0.02);
    const ty = lerp(0.02, -0.02, th), tz = lerp(0.2, 0.14, th);
    for (let side = 0; side < 2; side++) {
      const x = side === 1 ? 0.03 : -0.02;
      arm(p, side, lerp(D.shoulderX + 0.05, lerp(0.06 + x, D.shoulderX + 0.35, late), w), lerp(-0.26, lerp(ty, 0.15, late), w), lerp(0.05, lerp(tz, 0.1, late), w), 1, -0.6, -0.2);
      handDef(p, side, 0.5, 1.1);
    }
    p[P.SPI_RX] += (-0.1 - 0.06 * th) * w;
    p[P.HEAD_RX] += -0.25 * w;
  } else {
    // arms-wide roar
    const shake = Math.sin(t * 28) * 0.015;
    stance(p, c, 0.1 * w, 0.1, 0.02);
    for (let side = 0; side < 2; side++) {
      arm(p, side, lerp(D.shoulderX + 0.05, D.shoulderX + 0.36, w), lerp(-0.26, 0.28 + shake, w), lerp(0.05, 0.08, w), 0.3, -1, -0.2);
      handDef(p, side, 0.2, 1.2);
    }
    p[P.SPI_RX] += -0.18 * w;
    p[P.CHE_RX] += -0.1 * w;
    p[P.HEAD_RX] += -0.4 * w;
  }
  p[P.LOOKW] = 0.3;
  if (s.hasBall) hold2(p, c, 0, 0.0, 0.2, 0.0);
}

export function poseInbound(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  neutral(p, c);
  const t = s.actT;
  stance(p, c, 0.03, 0.05, 0.05);
  const sway = Math.sin(t * 2.4) * 0.02;
  if (s.hasBall) hold2(p, c, sway, 0.42, 0.04, 1, 0.3);
  else {
    for (let side = 0; side < 2; side++) arm(p, side, c.D.shoulderX + 0.05, 0.4, 0.05, 1, 0.3, -0.3);
  }
  p[P.SPI_RX] += -0.05;
  p[P.LOOKW] = 0.8;
}

// ------------------------------------------------------------------ dunks
/** World slam point (ball centre at the slam) + approach normal. */
export function computeSlam(c: AnimCtx, s: PlayerRenderState) {
  let nx = s.x - s.hoopX, nz = s.z;
  const l = Math.hypot(nx, nz);
  if (l < 0.05) { nx = -Math.cos(s.facing); nz = -Math.sin(s.facing); }
  else { nx /= l; nz /= l; }
  c.nX = nx; c.nZ = nz;
  c.slamX = s.hoopX + nx * 0.05;
  c.slamY = RIM_Y + 0.11;
  c.slamZ = nz * 0.05;
}

let slamLift = 0;
function slamTwoHands(p: Pose, c: AnimCtx, w: number, drop = 0) {
  drop -= slamLift;
  const r = BALL_R + 0.012;
  const lx = -c.nZ, lz = c.nX; // character's left when facing the rim (-n)
  const y = c.slamY + 0.025 - drop;
  const bx = c.slamX + c.nX * 0.02, bz = c.slamZ + c.nZ * 0.02;
  armWorld(p, 0, bx + lx * r, y, bz + lz * r, w);
  armWorld(p, 1, bx - lx * r, y, bz - lz * r, w);
  dirMix(p, 0, 0, 0.5, 0.9, -1, 0, 0, w);
  dirMix(p, 1, 0, 0.5, 0.9, -1, 0, 0, w);
}
function slamOneHand(p: Pose, c: AnimCtx, side: number, w: number, drop = 0) {
  drop -= slamLift;
  const x = c.slamX + c.nX * 0.07, y = c.slamY + 0.085 - drop, z = c.slamZ + c.nZ * 0.07;
  armWorld(p, side, x, y, z, w);
  dirMix(p, side, 0, 0.35, 1, 0, -0.75, 0.65, w);
}

/** Keyframe helper: piecewise smooth interpolation of [t, v...] rows; writes into out. */
function keys(out: number[], rows: number[][], t: number) {
  let i = 0;
  if (t <= rows[0][0]) { for (let k = 1; k < rows[0].length; k++) out[k - 1] = rows[0][k]; return out; }
  while (i < rows.length - 1 && t > rows[i + 1][0]) i++;
  if (i >= rows.length - 1) { const r = rows[rows.length - 1]; for (let k = 1; k < r.length; k++) out[k - 1] = r[k]; return out; }
  const a = rows[i], b = rows[i + 1];
  const u = smooth((t - a[0]) / (b[0] - a[0]));
  for (let k = 1; k < a.length; k++) out[k - 1] = a[k] + (b[k] - a[k]) * u;
  return out;
}
const kv: number[] = [0, 0, 0, 0, 0, 0];
// keyframe tables (module level: no per-frame allocation)
const KEYS_DPUMP = [[0.0, 0.0, 0.19], [0.2, 0.42, 0.08], [0.36, -0.26, 0.2], [0.54, 0.42, 0.08], [0.7, -0.26, 0.2], [0.9, 0.45, 0.1], [1, 0.45, 0.1]];
// u, bx, by, bz (chest space, real x): ball goes from the right hand under the raised thighs to the left hand
const KEYS_BTW = [[0.0, -0.06, -0.02, 0.19], [0.12, -0.18, -0.2, 0.18], [0.3, -0.05, -0.43, 0.15], [0.4, 0.06, -0.43, 0.15], [0.55, 0.18, -0.22, 0.18], [0.8, 0.1, 0.32, 0.12], [1, 0.1, 0.4, 0.12]];

export function poseDunk(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  neutral(p, c);
  const t = s.actT;
  const T = Math.max(0.25, s.dunkSlamT || s.actDur || 0.7);
  const type: DunkType = s.dunk ?? 'twohand';
  const D = c.D;
  const take = Math.min(0.12, T * 0.3);
  computeSlam(c, s);
  // takeoff crouch
  jumpBase(p, c, t, take, 0.13, 0.05);
  const u = seg(t, take, T);             // flight progress to the slam
  const fin = smooth(seg(t, T - 0.15, T - 0.005)); // final reach onto the rim
  slamLift = 0.17 * (1 - smooth(seg(t, T - 0.1, T)));  // ...arriving from above (hammer down)
  const R = c.ballR;
  const sx = D.shoulderX;
  // default: ball at chest during the crouch
  hold2(p, c, 0, -0.04 + 0.06 * seg(t, 0, take), 0.19, 1);
  // load arms down during crouch
  p[P.LOOKW] = 0.35;
  const air = c.air;
  let assist = fin;
  switch (type) {
    case 'twohand': {
      const cock = easeOut(seg(u, 0.0, 0.55));
      const flush = easeIn(seg(u, 0.65, 1));
      hold2(p, c, 0, lerp(0.0, 0.43, cock), lerp(0.19, -0.1, cock) + 0.2 * flush, 1, 0.4);
      for (let sd = 0; sd < 2; sd++) { const i = armI(sd); p[i + A.PX] = 0.6; p[i + A.PY] = 0.3; p[i + A.PZ] = 0.7; }
      p[P.SPI_RX] += -0.25 * cock * (1 - flush) + 0.25 * flush;
      p[P.HEAD_RX] += -0.2 * cock;
      if (air > 0) airLegs(p, c, 0.3 + 0.25 * cock - 0.3 * flush, 0, 0.6 * cock * (1 - flush), 0.04);
      slamTwoHands(p, c, fin);
      break;
    }
    case 'tomahawk': {
      const cock = easeOut(seg(u, 0.0, 0.5));
      const whip = easeIn(seg(u, 0.62, 1));
      // ball moves to the right hand, cocked far behind the head
      const g = smooth(seg(u, 0.0, 0.3));
      hold2(p, c, 0, 0.1, 0.17, 1 - g);
      arm(p, 1, lerp(0.1, 0.06, cock), lerp(0.05, 0.36, cock), lerp(0.15, -0.3, cock) + 0.45 * whip, 0.6, 0.5, 0.6);
      handDir(p, 1, 0, lerp(0.5, 1, cock), lerp(1, -0.4, cock), -0.25, lerp(0.2, 0.55, cock), lerp(-0.6, 0.8, cock), 1);
      p[P.BALL_R] = g; p[P.BALL_2] = 1 - g;
      // left arm reaches forward/up as a guide
      arm(p, 0, lerp(0.15, 0.16, cock), lerp(0.1, 0.32, cock), lerp(0.2, 0.3, cock), 1, -0.2, -0.3);
      handDir(p, 0, 0, 1, 0.4, -0.3, 0, 1, cock);
      p[P.SPI_RX] += -0.35 * cock * (1 - whip) + 0.3 * whip;
      p[P.CHE_RY] += 0.25 * cock * (1 - whip);
      p[P.HEAD_RX] += -0.15 * cock;
      if (air > 0) {
        airLegs(p, c, 0.35, 0.55 * (1 - whip * 0.5), 0.3, 0.03);
      }
      slamOneHand(p, c, 1, fin);
      break;
    }
    case 'windmill': {
      const g = smooth(seg(u, 0.0, 0.15));
      hold2(p, c, -0.06, -0.05, 0.19, 1 - g);
      const al = lerp(-0.7, Math.PI + 0.5, easeInOut(seg(u, 0.1, 0.88)));
      const dy = -Math.cos(al), dz = -Math.sin(al);
      const reach = 0.5;
      arm(p, 1, sx + 0.06, D.shoulderY + dy * reach, dz * reach, 0.7, 0.2, -0.2);
      // palm pushes the ball along the circle
      const ny = Math.sin(al), nz = -Math.cos(al);
      handDir(p, 1, 0.05, dy, dz, -0.1, ny, nz, 1);
      p[P.BALL_R] = g; p[P.BALL_2] = 1 - g;
      arm(p, 0, sx + 0.3, 0.12, 0.0, 0.5, -0.5, -0.5);
      handDef(p, 0, 0.6, 0.3);
      p[P.CHE_RY] += 0.2 * Math.sin(al) ;
      p[P.SPI_RZ] += 0.12 * bump(u, 0.1, 0.9);
      p[P.SPI_RX] += 0.1 * Math.cos(al);
      if (air > 0) airLegs(p, c, 0.3, 0.5, 0.2, 0.03);
      slamOneHand(p, c, 1, fin);
      break;
    }
    case 'spin360': {
      const sp = easeInOut(seg(u, 0.02, 0.8));
      p[P.PIV_RY] = wrapPi(TAU * sp);
      const raise = smooth(seg(u, 0.72, 0.95));
      hold2(p, c, 0, lerp(-0.02, 0.4, raise), lerp(0.17, 0.12, raise), 1, -0.3);
      if (air > 0) airLegs(p, c, 0.55 * (1 - raise * 0.6), 0.1, 0.1, 0.0);
      p[P.SPI_RX] += 0.15 * (1 - raise) - 0.1 * raise;
      p[P.LOOKW] = 0;
      slamTwoHands(p, c, fin);
      break;
    }
    case 'reverse': {
      const turn = easeInOut(seg(u, 0.0, 0.5));
      p[P.PIV_RY] = Math.PI * turn;
      const up = easeOut(seg(u, 0.1, 0.6));
      const back = easeIn(seg(u, 0.6, 1));
      hold2(p, c, 0, lerp(0.0, 0.46, up), lerp(0.19, 0.06, up) - 0.2 * back, 1, 0.4);
      for (let sd = 0; sd < 2; sd++) { const i = armI(sd); p[i + A.PX] = 1; p[i + A.PY] = 0.5; p[i + A.PZ] = 0.2; }
      p[P.SPI_RX] += -0.12 * up - 0.3 * back;
      p[P.CHE_RX] += -0.15 * back;
      p[P.HEAD_RX] += -0.35 * back;
      if (air > 0) airLegs(p, c, 0.35, 0, 0.2 + 0.4 * back, 0.05);
      slamTwoHands(p, c, fin);
      p[P.LOOKW] = 0;
      break;
    }
    case 'doublepump': {
      keys(kv, KEYS_DPUMP, u);
      hold2(p, c, 0, kv[0], kv[1], 1, -0.2);
      const lowK = clamp01((0.2 - kv[0]) / 0.45);
      p[P.SPI_RX] += 0.32 * lowK - 0.12 * (1 - lowK);
      p[P.HEAD_RX] += -0.2 * (1 - lowK);
      if (air > 0) airLegs(p, c, 0.25 + 0.5 * lowK, 0, 0.1, 0.05);
      slamTwoHands(p, c, fin);
      break;
    }
    case 'betweenlegs': {
      // legs come up and spread, ball goes from right hand under the thighs to the left hand
      const legsUp = easeOut(seg(u, 0.05, 0.3)) * (1 - smooth(seg(u, 0.62, 0.85)));
      if (air > 0) {
        for (let sd = 0; sd < 2; sd++) legAir(p, c, sd, D.hipX + lerp(0.03, 0.11, legsUp), D.ankleY + 0.04 + 0.27 * legsUp, lerp(-0.03, 0.2, legsUp), -0.6, 0.3, 0.7, 0.2, 0.7);
      }
      keys(kv, KEYS_BTW, u);
      const bx = kv[0], by = kv[1], bz = kv[2];
      const toR = smooth(seg(u, 0.04, 0.12)) * (1 - smooth(seg(u, 0.3, 0.36)));
      const toL = smooth(seg(u, 0.38, 0.46));
      const two = 1 - toR - toL;
      // right palm under/outside the ball while it holds, left after the hand-off
      hold2(p, c, bx, by, bz, 1, -0.3);
      // one hand carries the ball (palm under/outside it); blend so hand-offs never pop
      if (toR > 0) { armMix(p, 1, -bx + R * 0.9, by - R * 0.35, bz - 0.02, 0.5, -0.4, -0.5, toR); dirMix(p, 1, 0, -0.4, 1, -0.9, 0.35, 0, toR); }
      if (toL > 0) { armMix(p, 0, bx + R * 0.9, by - R * 0.35, bz - 0.02, 0.5, -0.4, -0.5, toL); dirMix(p, 0, 0, -0.4, 1, -0.9, 0.35, 0, toL); }
      const free = smooth(seg(u, 0.44, 0.6));
      if (free > 0) armMix(p, 1, sx + 0.25, 0.1, 0.05, 0.5, -0.5, -0.5, free); // free right hand swings out
      setBall(p, toR, toL, Math.max(0, two), 0);
      p[P.SPI_RX] += 0.4 * bump(u, 0.08, 0.6);
      p[P.HEAD_RX] += 0.25 * bump(u, 0.1, 0.55);
      slamOneHand(p, c, 0, fin);
      break;
    }
    case 'flip': {
      const rot = easeInOut(seg(u, 0.04, 0.9));
      p[P.PIV_RX] = wrapPi(TAU * rot);
      const tuck = smooth(seg(u, 0.0, 0.2)) * (1 - smooth(seg(u, 0.72, 0.92)));
      p[P.PIV_Y] = 0.05 * tuck;
      hold2(p, c, 0, lerp(0.0, -0.08, tuck), 0.17, 1, -0.4);
      const raise = smooth(seg(u, 0.8, 0.98));
      if (raise > 0) hold2(p, c, 0, lerp(-0.08, 0.42, raise), lerp(0.17, 0.1, raise), raise, 0);
      if (air > 0) {
        for (let sd = 0; sd < 2; sd++) {
          legMix(p, sd, D.hipX + 0.03, D.ankleY + 0.33, 0.03, -0.5, tuck * air);
          const i = legI(sd); p[i + Lg.PY] += (0.5 * tuck - p[i + Lg.PY]) * air; p[i + Lg.PZ] += (1 - p[i + Lg.PZ]) * air;
        }
      }
      p[P.SPI_RX] += 0.45 * tuck;
      p[P.HEAD_RX] += 0.35 * tuck;
      p[P.LOOKW] = 0;
      assist = smooth(seg(t, T - 0.12, T - 0.01));
      slamTwoHands(p, c, assist);
      break;
    }
    case 'rocket': {
      const lean = easeOut(seg(u, 0.0, 0.3));
      const finish = smooth(seg(u, 0.78, 1));
      p[P.PIV_RX] = lerp(0, 1.38, lean) - 0.55 * finish;
      hold2(p, c, 0, lerp(0.0, 0.62, lean), lerp(0.19, 0.1, lean), 1, 0.1);
      if (air > 0) {
        for (let sd = 0; sd < 2; sd++) legAir(p, c, sd, D.hipX + 0.02 + 0.03 * sd, D.ankleY + 0.03 + (sd ? 0.12 : 0.0) * lean, -0.03 - (sd ? 0.1 : 0) * lean, -0.9, 0.05, 0.2, 0, 1);
      }
      p[P.HEAD_RX] += -0.7 * lean;
      p[P.SPI_RX] += -0.12 * lean;
      // fly with the hands where an arms-up reach would put them, then onto the rim
      const fly = smooth(seg(u, 0.05, 0.3));
      const fx = Math.cos(s.facing), fz = Math.sin(s.facing);
      const rx = s.x + fx * 0.08 * c.H, ry = s.y + 1.25 * c.H, rz = s.z + fz * 0.08 * c.H;
      const r2 = BALL_R + 0.012;
      const lx = fz, lz = -fx; // left of facing
      const wFly = fly * (1 - fin);
      if (wFly > 0) {
        armWorld(p, 0, rx + lx * r2, ry, rz + lz * r2, wFly);
        armWorld(p, 1, rx - lx * r2, ry, rz - lz * r2, wFly);
      }
      slamTwoHands(p, c, fin);
      for (let sd = 0; sd < 2; sd++) { const i = armI(sd); p[i + A.WW] = Math.max(wFly, fin); }
      assist = Math.max(fly, fin);
      p[P.LOOKW] = 0;
      break;
    }
    case 'oop': {
      const reach = easeOut(seg(u, 0.0, 0.35));
      const caught = c.catchT >= 0 && s.hasBall;
      const ct = caught ? smooth(seg(c.catchT, 0, 0.08)) : 0;
      for (let sd = 0; sd < 2; sd++) {
        arm(p, sd, lerp(sx + 0.05, 0.13, reach), lerp(-0.1, 0.5, reach), lerp(0.12, 0.18, reach), 1, 0.2, -0.4);
        handDir(p, sd, 0, 1, 0.3, -0.5, 0.1, 0.9, reach);
      }
      setBall(p, 0, 0, 0, 0);
      if (caught) hold2(p, c, 0, 0.5, 0.16, ct, 0.2);
      else if (s.hasBall && u < 0.1) hold2(p, c, 0, 0.0, 0.19, 1);
      p[P.HEAD_RX] += -0.3 * reach;
      p[P.LOOKW] = 0.8;
      if (air > 0) airLegs(p, c, 0.4, 0.3, 0.2, 0.05);
      slamTwoHands(p, c, fin);
      break;
    }
  }
  // after the slam point (if the sim keeps us in 'dunk' a little longer) ride the ball down
  if (t > T) {
    const d = easeOut(seg(t, T, T + 0.12)) * 0.2;
    for (let sd = 0; sd < 2; sd++) { const i = armI(sd); if (p[i + A.WW] > 0) p[i + A.WY] -= d; }
  }
  if (!s.hasBall) setBall(p, 0, 0, 0, 0);
  p[P.ASSIST] = assist;
}

export function poseHang(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  neutral(p, c);
  slamLift = 0;
  const t = s.actT, dur = Math.max(0.2, s.actDur || HANG_DUR);
  const D = c.D;
  computeSlam(c, s);
  const rel = smooth(seg(t, dur - 0.12, dur));
  const grip = 1 - rel;
  // grip points on the front of the rim (palm on top of the tube)
  const cx = s.hoopX, cz = 0;
  const gy = RIM_Y + 0.03;
  for (let sd = 0; sd < 2; sd++) {
    // left hand at +angle (left of the player facing the rim)
    const ang = (sd === 0 ? 1 : -1) * 0.55;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const nx = c.nX * ca - c.nZ * sa, nz = c.nX * sa + c.nZ * ca;
    const rr = 0.2286 + 0.015;
    armWorld(p, sd, cx + nx * rr, gy, cz + nz * rr, grip);
    arm(p, sd, D.shoulderX + 0.05, 0.6, 0.15, 1, 0.1, -0.5);
    handDir(p, sd, 0, 0.1, 1, 0, -1, 0.1, grip);
  }
  // body swing + leg kicks
  const sw = Math.sin(t * 9) * Math.exp(-t * 3.5);
  p[P.PIV_RX] = -0.22 * sw - 0.08;
  const kick = Math.sin(t * 14);
  for (let sd = 0; sd < 2; sd++) {
    const k = sd === 0 ? kick : -kick;
    leg(p, sd, D.hipX + 0.03, D.ankleY + 0.1 + 0.08 * Math.max(0, k), 0.05 + 0.1 * k * Math.exp(-t * 2), -0.7, 0.15, 0.2, 0, 1);
  }
  p[P.SPI_RX] = 0.1 + 0.08 * sw;
  p[P.HEAD_RX] = -0.15;
  p[P.ASSIST] = grip;
  p[P.LOOKW] = 0.3;
  setBall(p, 0, 0, 0, 0);
}

/** Calibration pose (not a sim act): standing flat-footed, both arms straight up. */
export function poseReachTest(p: Pose, c: AnimCtx) {
  neutral(p, c);
  for (let sd = 0; sd < 2; sd++) { arm(p, sd, c.D.shoulderX, 1.2, 0.0, 1, 0, -0.2); handDir(p, sd, 0, 1, 0, -1, 0, 0, 1); }
  p[P.LOOKW] = 0;
}

export function poseFor(p: Pose, c: AnimCtx, s: PlayerRenderState) {
  if ((s.act as string) === '__reach') return poseReachTest(p, c);
  switch (s.act) {
    case 'jumpshot': return poseJumpshot(p, c, s);
    case 'layup': return poseLayup(p, c, s);
    case 'dunk': return poseDunk(p, c, s);
    case 'hang': return poseHang(p, c, s);
    case 'pass': return posePass(p, c, s);
    case 'steal': return poseSteal(p, c, s);
    case 'shove': return poseShove(p, c, s);
    case 'stumble': return poseStumble(p, c, s);
    case 'knockdown': return poseKnockdown(p, c, s);
    case 'block': return poseBlock(p, c, s);
    case 'rebound': return poseRebound(p, c, s);
    case 'tipoff': return poseTipoff(p, c, s);
    case 'celebrate': return poseCelebrate(p, c, s);
    case 'inbound': return poseInbound(p, c, s);
    case 'none':
    default: return poseNone(p, c, s);
  }
}
