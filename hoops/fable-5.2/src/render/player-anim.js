// RIM RIOT — procedural animation library for the player rig.
// Every anim is fn(S, P, v, sp): fills the pose P from the view v (and the small state S). No allocations.
//
// Pose authoring conventions (all lengths in units of player height H unless noted):
//  hx,hy,hz  pelvis offset from standing; h/s/c/n r{x,y,z} = hips / spine / chest / head euler (x: + = pitch forward,
//            y: + = turn to the figure's left, z: + = lean to the figure's right)
//  pr{x,y,z} whole-body rotation about the centre of mass (flips, spins); sw{x,z} pendulum swing about pc{x,y,z}
//  A[0]=left arm, A[1]=right arm: hand target relative to the shoulder in ARM LENGTHS, in chest space
//            (x: + = outward, y: up, z: forward) ; pole = elbow direction ; hf/ht/hd = wrist flex / twist / deviation
//            gb = weight of "palm on the ball" (palm normal n, mirrored x), hg = weight of "palm on world point w"
//  G[0]=left leg, G[1]=right leg: ground target f* (offset of the ankle from its stance spot; fo = outward) and
//            air target g* (ankle relative to the hip joint in LEG LENGTHS, hips space). P.air blends (auto from view.y).
//  ball: cb* chest-space (relative to the chest joint), b* rig-space (relative to the feet), bC picks (1 = chest),
//            bW blends toward the world point bw*.
import { COURT } from '../sim/constants.js';

const PI = Math.PI, TAU = PI * 2;
const BR = COURT.ballR, RIMR = COURT.rimR;
export const ss = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
const c01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const bump = (a, b, c, d, x) => ss(a, b, x) * (1 - ss(c, d, x));

function mkArm() { return { x: 0, y: 0, z: 0, pa: 1, px: 0, py: 0, pz: 0, hf: 0, ht: 0, hd: 0, gb: 0, nx: 1, ny: 0, nz: 0, nC: 0, cnx: 0, cny: 0, cnz: 0, gox: 0, goy: 0, goz: 0, hg: 0, wx: 0, wy: 0, wz: 0, hnx: 0, hny: -1, hnz: 0 }; }
function mkLeg() { return { fx: 0, fo: 0, fy: 0, fz: 0, fp: 0, fyaw: 0, gx: 0, gy: 0, gz: 0, gp: 0, kx: 0 }; }
export function makePose() {
  const P = { A: [mkArm(), mkArm()], G: [mkLeg(), mkLeg()] };
  resetPose(P); return P;
}
export function resetPose(P) {
  P.hx = 0; P.hy = -0.012; P.hz = 0; P.hrx = 0; P.hry = 0; P.hrz = 0;
  P.srx = 0; P.sry = 0; P.srz = 0; P.crx = 0; P.cry = 0; P.crz = 0; P.nrx = 0; P.nry = 0; P.nrz = 0;
  P.prx = 0; P.pry = 0; P.prz = 0; P.swx = 0; P.swz = 0; P.pcx = 0; P.pcy = 0.56; P.pcz = 0; P.pox = 0; P.poy = 0; P.poz = 0;
  P.air = -1; P.bx = 0; P.by = 0.5; P.bz = 0.15; P.cbx = 0; P.cby = 0; P.cbz = 0.17; P.bC = 1;
  P.bW = 0; P.bwx = 0; P.bwy = 0; P.bwz = 0; P.fix = 0; P.fixMin = 0; P.fixMax = 0.98; P.brow = 0; P.mouth = 0;
  for (let i = 0; i < 2; i++) {
    const a = P.A[i];
    a.x = 0.15; a.y = -0.9; a.z = 0.1; a.pa = 1; a.px = 0; a.py = 0; a.pz = 0; a.hf = 0; a.ht = 0; a.hd = 0;
    a.gb = 0; a.nx = 1; a.ny = 0; a.nz = 0.1; a.nC = 0; a.cnx = 0; a.cny = 0; a.cnz = 0; a.gox = 0; a.goy = 0; a.goz = 0;
    a.hg = 0; a.wx = 0; a.wy = 0; a.wz = 0; a.hnx = 0; a.hny = -1; a.hnz = 0;
    const g = P.G[i];
    g.fx = 0; g.fo = 0; g.fy = 0; g.fz = 0; g.fp = 0; g.fyaw = 0.14; g.gx = 0.03; g.gy = -0.96; g.gz = 0.04; g.gp = 0.55; g.kx = 0.12;
  }
}
// ---- layered-lerp helpers
function arm(a, w, x, y, z) { a.x += (x - a.x) * w; a.y += (y - a.y) * w; a.z += (z - a.z) * w; }
function pole(a, w, x, y, z) {
  if (w <= 0) return;
  if (a.pa >= 1) { a.px = x; a.py = y; a.pz = z; } else { a.px += (x - a.px) * w; a.py += (y - a.py) * w; a.pz += (z - a.pz) * w; }
  a.pa *= 1 - w;
}
function hand(a, w, f, t, d) { a.hf += (f - a.hf) * w; a.ht += (t - a.ht) * w; a.hd += (d - a.hd) * w; }
function grip(a, g, nx, ny, nz, w = 1) { a.gb = g; a.nx += (nx - a.nx) * w; a.ny += (ny - a.ny) * w; a.nz += (nz - a.nz) * w; }
function legA(g, w, x, y, z, p) { g.gx += (x - g.gx) * w; g.gy += (y - g.gy) * w; g.gz += (z - g.gz) * w; g.gp += (p - g.gp) * w; }
function cb(P, w, x, y, z) { P.cbx += (x - P.cbx) * w; P.cby += (y - P.cby) * w; P.cbz += (z - P.cbz) * w; }

// =====================================================================================================
// move: idle / jog / sprint / guard / dribble
function aMove(S, P, v, sp) {
  const H = S.H;
  const cf = Math.cos(v.facing), sf = Math.sin(v.facing);
  const inv = sp > 1e-3 ? 1 / sp : 0;
  const dz = (v.vx * cf + v.vz * sf) * inv, dx = (v.vx * sf - v.vz * cf) * inv;
  const g = S.guardW, d = S.dribW, tm = S.time;
  const r = ss(0.2, 2.2, sp), s = ss(3.2, 6.8, sp) * (1 - 0.6 * g), tb = v.turbo ? 1 : 0;
  const ph = S.run * TAU;
  const freq = 1.25 + 0.2 * sp + 0.5 * g;
  let amp = sp * lerp(0.46, 0.36, s) / (2 * freq) / H;
  amp = Math.min(amp, lerp(0.2, 0.1, g));
  const lift = lerp(0.05, 0.2, s) * r * (1 - 0.45 * g), adz = Math.abs(dz);
  const bias = 0.22 * s * (dz > 0 ? dz : 0); // sprint: touch down under the hips, push off far behind
  for (let i = 0; i < 2; i++) {
    const L = P.G[i], phi = ph + i * PI, c = Math.cos(phi), sn = Math.sin(phi), sw = Math.max(0, -sn);
    L.fz = amp * dz * (c * (1 - bias) - bias);
    L.fx = amp * dx * c * 0.6;
    L.fy = lift * Math.pow(sw, 0.7) + s * 0.1 * sw * Math.max(0, -c * dz) + r * 0.03 * c * c * (c < 0 ? 1 : 0.2) * adz;
    L.fp = r * dz * (0.55 * Math.max(0, -c) - 0.22 * Math.max(0, c) * (sn < 0 ? 1 : 0.2));
    L.fo = 0.085 * g + 0.012 * d * (1 - r);
    L.fyaw = 0.14 + 0.22 * g;
    L.kx = 0.12 + 0.3 * g;
  }
  const bob = Math.cos(2 * ph + 0.5);
  const idle = 1 - r;
  P.hy = -0.012 - 0.006 * r + (0.01 + 0.012 * s) * r * bob - 0.1 * g - 0.022 * d * idle + 0.004 * idle * Math.sin(tm * 1.9);
  const lean = 0.06 * r + 0.2 * s + 0.07 * tb * s;
  P.hrx = dz * lean * 0.45 + 0.12 * g;
  P.srx = dz * lean * 0.8 + 0.3 * g + 0.08 * d;
  P.crx = dz * lean * 0.2 - 0.12 * g + 0.012 * idle * Math.sin(tm * 1.9);
  P.hrz = -dx * 0.1 * r; P.srz = -dx * 0.08 * r;
  P.hz = dz * 0.015 * r - 0.035 * g;
  const tw = r * dz * Math.cos(ph);
  P.hry = -0.13 * tw; P.cry = 0.3 * tw * (1 - 0.5 * g);
  P.hx = 0.012 * r * Math.sin(ph) + 0.008 * idle * Math.sin(tm * 0.7);
  P.hrz += -0.02 * idle * Math.sin(tm * 0.7);
  P.nrx = -(P.hrx + P.srx + P.crx) * 0.8;
  P.nry = 0.1 * idle * (1 - g) * Math.sin(tm * 0.45) - 0.5 * P.cry;
  for (let i = 0; i < 2; i++) {
    const a = P.A[i], phi = ph + i * PI, q = lerp(0.5, 0.5 - 0.5 * Math.cos(phi), 0.25 + 0.75 * adz);
    arm(a, r, lerp(lerp(0.16, 0.2, s), lerp(0.1, 0.03, s), q), lerp(lerp(-0.8, -0.5, s), lerp(-0.6, -0.2, s), q), lerp(lerp(-0.18, -0.52, s), lerp(0.42, 0.64, s), q));
    pole(a, r, 0.55, -0.25, -0.8);
    a.z += idle * 0.02 * Math.sin(tm * 1.7 + i * 1.3);
    arm(a, g, 0.8 + 0.03 * Math.sin(tm * 2.3 + i), -0.08 + 0.06 * Math.sin(tm * 5.2 + i * 2.1), 0.42 + 0.05 * Math.sin(tm * 3.1 + i));
    pole(a, g, 0.2, -1, -0.3);
    hand(a, g, -0.5, 0, 0);
  }
  P.brow = 0.5 * g + 0.2 * s;
  // ---- dribble
  const i = v.hand < 0 ? 0 : 1, sx = i === 0 ? 1 : -1, a = P.A[i], o = P.A[1 - i];
  const psi = S.drib - Math.floor(S.drib);
  const hgt = Math.pow(Math.abs(Math.cos(PI * psi)), 0.85);
  const top = 0.47 - 0.07 * g - 0.035 * s - 0.02 * idle, lo = BR / H;
  const yb = lerp(lo, top, hgt);
  P.bC = 0;
  P.bx = sx * (0.165 + 0.02 * r) + P.hx; P.by = yb; P.bz = 0.11 + 0.05 * r + 0.11 * s + 0.035 * (1 - hgt) * r;
  if (d > 0.001) {
    grip(a, d, 0.1, -1, 0.14);
    a.goy = Math.max(0, top - 0.13 - yb);
    arm(o, d * idle, 0.32, -0.72, 0.28);
    P.srz += sx * 0.05 * d; P.cry += sx * -0.1 * d * idle; P.nrx -= 0.05 * d;
  } else { P.by = 0.5; }
}

// hold: ball overhead in both hands (inbound)
function aHold(S, P, v) {
  const tm = S.time, sw = Math.sin(tm * 1.3);
  P.bC = 1; cb(P, 1, 0.03 * sw, 0.5, 0.0);
  for (let i = 0; i < 2; i++) {
    const a = P.A[i];
    arm(a, 1, 0.05, 0.9, 0.1); pole(a, 1, 0.9, -0.2, 0.45);
    if (v.hasBall) grip(a, 1, 1, 0.22, 0.05);
    P.G[i].fo = 0.02;
  }
  P.crx = -0.08; P.cry = 0.1 * sw; P.nry = 0.25 * Math.sin(tm * 0.9); P.hrz = 0.02 * sw;
}

// shoot: jump shot. gather -> rise -> set -> release (relT>=0) with wrist flick and held follow-through
function aShoot(S, P, v) {
  const t = v.t, rel = v.relT, i = v.hand < 0 ? 0 : 1, sx = i === 0 ? 1 : -1, a = P.A[i], o = P.A[1 - i];
  const gone = rel >= 0 ? rel : (v.hasBall ? -1 : 0.2);
  const k = ss(0.0, 0.27, t), rr = gone >= 0 ? ss(0, 0.085, gone) : 0, down = gone >= 0 ? ss(0.34, 0.62, gone) : 0;
  const cr = bump(-0.02, 0.085, 0.1, 0.22, t);
  P.hy -= 0.08 * cr; P.srx += 0.24 * cr - 0.07 * k + 0.12 * rr; P.hrx += 0.08 * cr; P.crx += -0.06 * k + 0.05 * rr;
  P.nrx = -0.14 * k - 0.1 * cr;
  legA(P.G[i], 1, 0.03, -0.95, -0.04, 0.8); legA(P.G[1 - i], 1, 0.03, -0.93, -0.1, 0.85);
  P.G[0].fo = 0.004; P.G[1].fo = 0.004; P.G[i].fz = 0.03;
  P.bC = 1;
  cb(P, 1, sx * 0.07, -0.06, 0.17); cb(P, k, sx * 0.05, 0.385, 0.1); P.cbz += 0.075 * Math.sin(PI * k);
  const gw = gone >= 0 ? 1 - ss(0, 0.05, gone) : 1;
  grip(a, gw, lerp(0.9, 0.2, k), lerp(0.1, 0.74, k), lerp(0.15, 0.6, k));
  grip(o, gw, 1, 0.04, 0.12);
  arm(a, 1, 0.05, 0.93, 0.34); pole(a, 1 - 0.5 * rr, 0.1, -0.6, 0.8);
  hand(a, 1, 1.2 * rr, 0, 0);
  arm(o, 1, 0.22, 0.6, 0.4); pole(o, 1, 0.9, -0.4, 0.3);
  arm(a, down, 0.2, -0.35, 0.4); arm(o, down, 0.2, -0.55, 0.3); a.hf *= 1 - down;
  P.brow = 0.35;
}

// layup: knee up, ball carried high in one hand and rolled off the fingers
function aLayup(S, P, v) {
  const t = v.t, rel = v.relT, i = v.hand < 0 ? 0 : 1, sx = i === 0 ? 1 : -1, a = P.A[i], o = P.A[1 - i];
  const gone = rel >= 0 ? rel : (v.hasBall ? -1 : 0.2);
  const k = ss(0.02, 0.38, t), rr = gone >= 0 ? ss(0, 0.1, gone) : 0, down = gone >= 0 ? ss(0.18, 0.42, gone) : 0;
  const sh = S.D.shoulderUp / S.H, sw = S.D.shoulderW / S.H, AL = S.AL / S.H;
  P.bC = 1;
  cb(P, 1, sx * 0.15, -0.07, 0.14);
  cb(P, k, sx * (sw + 0.02), sh + 0.93 * AL + 0.02, 0.3 * AL + 0.03);
  P.cbz += 0.1 * Math.sin(PI * k);
  const gw = gone >= 0 ? 1 - ss(0, 0.06, gone) : 1;
  grip(a, gw, lerp(0.5, 0.05, k), lerp(0.5, 0.95, k), lerp(0.2, 0.3, k));
  grip(o, gw * (1 - ss(0.35, 0.7, k)), 1, -0.1, 0.1);
  arm(a, 1, 0.03, 0.95, 0.3); hand(a, 1, 0.9 * rr, 0, 0);
  arm(o, ss(0.3, 0.8, k), 0.35, -0.2, 0.35);
  arm(a, down, 0.2, -0.3, 0.35); a.hf *= 1 - down;
  const up = ss(0.0, 0.3, t) * (1 - ss(0.5, 0.75, t));
  legA(P.G[i], up, 0.06, -0.46, 0.52, 0.35); legA(P.G[1 - i], up, 0.03, -0.97, -0.12, 0.9);
  P.srx = 0.1 - 0.16 * k; P.crx = -0.1 * k; P.cry = sx * -0.25 * k; P.crz = sx * 0.12 * k; P.nrx = -0.25 * k;
  P.brow = 0.3; P.mouth = 0.2;
}

// ---- dunks -----------------------------------------------------------------------------------------
// variant: 0 tomahawk 1 two-hand 2 windmill 3 reverse 4 360 5 between-the-legs 6 front flip 7 rocket (8 = oop cradle)
function dunkCore(S, P, v, u, post, hangT, variant) {
  const H = S.H, i = v.hand < 0 ? 0 : 1, sx = i === 0 ? 1 : -1, a = P.A[i], o = P.A[1 - i];
  const Lh = P.G[i], Lo = P.G[1 - i];
  const two = variant === 1 || variant === 3 || variant === 6 || variant === 7 || variant === 8;
  const x = c01((u - 0.6) / 0.4), w = x * x, ws = ss(0.66, 1.0, u), up = ss(0.0, 0.4, u);
  P.bC = 1; P.mouth = 0.25 + 0.75 * ss(0.45, 0.9, u); P.brow = 0.9;
  let hand2 = 0; // weight of the off hand on the ball at the slam
  switch (variant) {
    default:
    case 0: { // one-hand tomahawk
      const cock = bump(0.08, 0.5, 0.72, 1.0, u);
      cb(P, 1, sx * 0.16, -0.05, 0.13); cb(P, ss(0.08, 0.52, u), sx * 0.2, 0.37, -0.17);
      grip(a, 1, 0.3, 0.45, 0.8); grip(a, 1, 0.0, -1, 0.22, ws);
      grip(o, 1 - ss(0.1, 0.26, u), 1, 0, 0.1);
      arm(o, ss(0.1, 0.4, u), 0.6, 0.1, 0.55); arm(o, ws, 0.62, -0.55, -0.25);
      pole(a, cock, 0.5, 0.5, 0.7);
      P.crx = -0.3 * cock + 0.32 * ws; P.srx = -0.16 * cock + 0.26 * ws; P.cry = sx * (0.42 * cock - 0.3 * ws); P.nrx = 0.1 * cock - 0.15 * ws;
      legA(Lo, up, 0.06, -0.5, 0.48, 0.5); legA(Lh, up, 0.05, -0.6, -0.52, 0.95);
      legA(Lo, ws, 0.07, -0.8, 0.22, 0.6); legA(Lh, ws, 0.05, -0.86, -0.3, 0.9);
      break;
    }
    case 8:
    case 1: { // two-hand power jam
      const cock = bump(0.08, 0.5, 0.74, 1.0, u), k = variant === 8 ? 1 : ss(0.08, 0.55, u);
      cb(P, 1, 0, -0.04, 0.17); cb(P, k, 0, 0.5, -0.05);
      grip(a, 1, 1, 0.1, 0.1); grip(o, 1, 1, 0.1, 0.1); hand2 = 1;
      pole(a, cock, 0.8, 0.2, 0.6); pole(o, cock, 0.8, 0.2, 0.6);
      P.crx = -0.3 * cock + 0.36 * ws; P.srx = -0.22 * cock + 0.3 * ws; P.nrx = 0.12 * cock - 0.2 * ws;
      legA(Lo, up, 0.1, -0.6, -0.48, 0.95); legA(Lh, up, 0.1, -0.62, -0.44, 0.95);
      legA(Lo, ws, 0.1, -0.62, 0.42, 0.4); legA(Lh, ws, 0.1, -0.66, 0.36, 0.4);
      break;
    }
    case 2: { // windmill: straight arm sweeps down, back, up and over
      const al = lerp(-0.95, PI * 1.08, ss(0.02, 0.76, u)), ca = Math.cos(al), sa = Math.sin(al);
      const rho = (S.AL * 0.96 + S.D.grip + BR * 0.25) / H;
      P.cbx = sx * (S.D.shoulderW / H + 0.1 * rho * Math.max(0, sa)); P.cby = S.D.shoulderUp / H - rho * ca; P.cbz = -rho * sa;
      grip(a, 1, 0.0, -1, 0.22); a.nC = 1 - ws; a.cnx = -0.15; a.cny = -ca; a.cnz = -sa;
      grip(o, 1 - ss(0.04, 0.14, u), 1, 0, 0.1);
      arm(o, ss(0.05, 0.3, u), 0.85, 0.05, 0.3); arm(o, ws, 0.6, -0.5, -0.3);
      const bk = Math.max(0, sa);
      P.cry = sx * (0.5 * bk * (1 - ws) - 0.28 * ws); P.crx = -0.22 * bk * (1 - ws) + 0.3 * ws; P.srx = 0.12 - 0.2 * bk + 0.22 * ws;
      P.crz = sx * 0.15 * bk * (1 - ws);
      legA(Lo, up, 0.08, -0.5, 0.5, 0.4); legA(Lh, up, 0.06, -0.72, -0.6, 1.0);
      legA(Lo, ws, 0.08, -0.72, 0.3, 0.5); legA(Lh, ws, 0.06, -0.9, -0.25, 0.9);
      break;
    }
    case 3: { // reverse: turn the back to the basket, dunk backwards over the head
      const turn = ss(0.04, 0.6, u);
      P.pry = -sx * PI * turn;
      if (post > hangT) P.pry = -sx * PI * (1 + ss(hangT, hangT + 0.36, post));
      cb(P, 1, 0, -0.06, 0.17); cb(P, ss(0.25, 0.68, u), 0, 0.34, 0.16);
      grip(a, 1, 1, 0.1, 0.1); grip(o, 1, 1, 0.1, 0.1); hand2 = 1;
      grip(a, 1, 0.45, -0.9, -0.1, ws); grip(o, 1, 0.45, -0.9, -0.1, ws);
      P.crx = 0.15 * turn * (1 - ws) - 0.5 * ws; P.srx = 0.1 * turn * (1 - ws) - 0.32 * ws; P.nrx = -0.55 * ws; P.hrx = -0.12 * ws;
      legA(Lo, up, 0.1, -0.66, -0.36, 0.9); legA(Lh, up, 0.08, -0.6, 0.2, 0.6);
      legA(Lo, ws, 0.09, -0.86, 0.3, 0.5); legA(Lh, ws, 0.09, -0.82, 0.38, 0.5);
      break;
    }
    case 4: { // 360 spin
      P.pry = sx * TAU * ss(0.03, 0.88, u);
      const tuck = bump(0.05, 0.25, 0.62, 0.86, u);
      cb(P, 1, sx * 0.13, -0.09, 0.15); cb(P, ss(0.5, 0.8, u), sx * 0.2, 0.4, -0.04);
      grip(a, 1, 0.8, 0.3, 0.3); grip(a, 1, 0.0, -1, 0.22, ws);
      grip(o, 1 - ss(0.5, 0.64, u), 1, 0, 0.1);
      arm(o, ss(0.5, 0.75, u), 0.8, 0.0, 0.2); arm(o, ws, 0.6, -0.55, -0.25);
      P.srx = 0.22 * tuck + 0.2 * ws; P.crx = 0.12 * tuck + 0.25 * ws; P.cry = -sx * 0.25 * ws; P.prz = sx * 0.12 * tuck;
      legA(Lo, up, 0.1, -0.5, 0.36, 0.5); legA(Lh, up, 0.1, -0.56, -0.3, 0.9);
      legA(Lo, ws, 0.07, -0.82, 0.2, 0.6); legA(Lh, ws, 0.05, -0.88, -0.28, 0.9);
      break;
    }
    case 5: { // between the legs: off hand feeds the ball under the raised dunk-side thigh
      const k1 = ss(0.1, 0.33, u), k2 = ss(0.33, 0.52, u), k3 = ss(0.5, 0.76, u);
      const leg = bump(0.03, 0.22, 0.5, 0.72, u), crunch = bump(0.08, 0.3, 0.44, 0.66, u);
      cb(P, 1, -sx * 0.17, -0.1, 0.14); cb(P, k1, sx * 0.04, -0.36, 0.2); cb(P, k2, sx * 0.3, -0.14, 0.1); cb(P, k3, sx * 0.2, 0.4, -0.1);
      grip(o, 1 - ss(0.3, 0.42, u), 0.7, 0.55, 0.2);
      grip(a, ss(0.24, 0.36, u), 0.6, 0.7, 0.1); grip(a, a.gb, 0.2, 0.4, 0.85, k3); grip(a, a.gb, 0.0, -1, 0.22, ws);
      arm(a, 1, 0.3, -0.75, 0.2);
      arm(o, ss(0.4, 0.6, u), 0.8, 0.1, 0.25); arm(o, ws, 0.6, -0.55, -0.25);
      P.srx = 0.42 * crunch + 0.24 * ws - 0.12 * k3 * (1 - ws); P.crx = 0.22 * crunch + 0.3 * ws - 0.2 * k3 * (1 - ws);
      P.cry = sx * 0.4 * k3 * (1 - ws) - sx * 0.28 * ws; P.nrx = -0.2 * crunch;
      legA(Lh, 1, 0.05, -0.7, -0.3, 0.9); legA(Lh, leg, 0.26, -0.2, 0.62, 0.2);
      legA(Lo, up, 0.05, -0.82, -0.36, 1.0);
      legA(Lo, ws, 0.07, -0.8, 0.22, 0.6); legA(Lh, ws, 0.05, -0.88, -0.28, 0.9);
      break;
    }
    case 6: { // front flip
      P.prx = TAU * ss(0.05, 0.85, u);
      const tuck = bump(0.06, 0.28, 0.62, 0.88, u);
      cb(P, 1, 0, -0.03, 0.18); cb(P, ss(0.62, 0.86, u), 0, 0.48, 0.02);
      grip(a, 1, 1, 0.1, 0.1); grip(o, 1, 1, 0.1, 0.1); hand2 = 1;
      P.srx = 0.55 * tuck + 0.25 * ws; P.crx = 0.3 * tuck + 0.3 * ws; P.nrx = 0.35 * tuck - 0.2 * ws; P.hrx = 0.1 * tuck;
      legA(Lo, up, 0.1, -0.7, -0.3, 0.9); legA(Lh, up, 0.1, -0.7, -0.3, 0.9);
      legA(Lo, tuck, 0.13, -0.4, 0.42, 0.2); legA(Lh, tuck, 0.13, -0.42, 0.38, 0.2);
      legA(Lo, ws, 0.1, -0.7, 0.3, 0.5); legA(Lh, ws, 0.1, -0.74, 0.24, 0.5);
      break;
    }
    case 7: { // rocket: tight tuck, ball cocked way behind the head, explode
      const cock = bump(0.06, 0.42, 0.7, 0.96, u);
      cb(P, 1, 0, 0.0, 0.17); cb(P, ss(0.06, 0.44, u), 0, 0.36, -0.2);
      grip(a, 1, 0.75, 0.3, 0.6); grip(o, 1, 0.75, 0.3, 0.6); hand2 = 1;
      pole(a, cock, 0.6, 0.7, 0.5); pole(o, cock, 0.6, 0.7, 0.5);
      P.prx = -0.3 * cock + 0.1 * ws;
      P.crx = -0.26 * cock + 0.42 * ws; P.srx = -0.2 * cock + 0.34 * ws; P.nrx = 0.2 * cock - 0.25 * ws; P.hrx = -0.12 * cock;
      legA(Lo, up, 0.14, -0.5, -0.36, 1.1); legA(Lh, up, 0.14, -0.52, -0.3, 1.1);
      legA(Lo, ss(0.74, 1, u), 0.08, -0.72, 0.42, 0.4); legA(Lh, ss(0.74, 1, u), 0.08, -0.76, 0.36, 0.4);
      break;
    }
  }
  if (hand2) { grip(a, 1, 0.5, -0.86, 0.1, ws); grip(o, 1, 0.5, -0.86, 0.1, ws); }
  if (!S.hasTarget) return;
  // ---- the slam: ball (and the hands on it) converge on the rim exactly at u = 1
  const tx = v.target.x, ty = v.target.y, tz = v.target.z;
  const hw = post >= 0 ? ss(0, 0.07, post) * (1 - ss(hangT, hangT + 0.14, post)) : 0;
  const rel = post >= 0 ? 1 - ss(0.0, 0.05, post) : 1;
  P.bW = post < 0 ? w : 1; P.bwx = tx; P.bwy = ty - (post > 0 ? Math.min(post * 6, 0.8) : 0); P.bwz = tz;
  a.gb *= rel; o.gb *= rel;
  P.fix = Math.max(w, hw); P.fixMax = 0.975; P.fixMin = 0.9 * hw;
  if (post >= 0) {
    // hang on the rim: hands on the near edge, body swings underneath
    let ux = tx - v.x, uz = tz - v.z; const ul = Math.hypot(ux, uz);
    if (ul > 0.04) { ux /= ul; uz /= ul; } else { ux = Math.cos(v.facing); uz = Math.sin(v.facing); }
    const flip = variant === 3 ? -1 : 1, be = two ? 0.62 : 0.12;
    const cbv = Math.cos(be) * RIMR, sbv = Math.sin(be) * RIMR;
    for (let j = 0; j < 2; j++) {
      const q = P.A[j], sj = (j === 0 ? 1 : -1) * flip;
      if (!two && j !== i) continue;
      q.hg = hw; q.wx = tx - ux * cbv + uz * sbv * sj; q.wy = ty + COURT.rimTube; q.wz = tz - uz * cbv - ux * sbv * sj;
      q.hnx = 0; q.hny = -1; q.hnz = 0;
    }
    const om = TAU / 0.95, dec = Math.exp(-post * 1.1);
    P.pcx = S.lx / H; P.pcy = S.ly / H; P.pcz = (S.lz - RIMR) / H;
    P.swx = -(two ? 0.42 : 0.5) * Math.sin(om * post) * dec * hw;
    P.swz = two ? 0 : sx * 0.14 * Math.sin(om * post * 0.5) * dec * hw;
    const lag = Math.sin(om * post - 1.0) * dec;
    for (let j = 0; j < 2; j++) legA(P.G[j], hw, 0.05, -0.9, 0.06 + 0.22 * lag + (j === 0 ? 0.05 : -0.05), 0.6);
    const out = ss(hangT, hangT + 0.2, post);
    if (!two) { arm(o, ss(0, 0.2, post) * (1 - out), 0.75, -0.25, 0.2); }
    arm(a, out, 0.34, -0.52, 0.24); arm(o, out, 0.36, -0.56, 0.2);
    P.crx = lerp(P.crx, -0.08, ss(0, 0.15, post)); P.srx = lerp(P.srx, 0.02, ss(0, 0.15, post)); P.cry *= 1 - ss(0, 0.15, post);
    P.nrx = lerp(P.nrx, -0.25 * hw, ss(0, 0.15, post));
    P.mouth = 0.9 - 0.6 * out; P.brow = 0.9 - 0.6 * out;
  }
}
function aDunk(S, P, v) {
  const slamT = Math.max(0.2, v.slamT || 0.8), hangT = Math.max(0, v.hangT || 0);
  dunkCore(S, P, v, c01(v.t / slamT), v.t - slamT, hangT, (v.variant | 0) & 7);
}
function aOop(S, P, v) {
  const slamT = Math.max(0.2, v.slamT || 0.8), hangT = Math.max(0, v.hangT || 0), u = c01(v.t / slamT), post = v.t - slamT;
  if (v.hasBall || post >= 0) { dunkCore(S, P, v, u, post, hangT, 8); return; }
  const i = v.hand < 0 ? 0 : 1, up = ss(0, 0.35, u);
  for (let j = 0; j < 2; j++) {
    const a = P.A[j];
    arm(a, ss(0, 0.3, u), 0.22, 0.9, -0.1 + (j === i ? 0.1 : 0)); pole(a, 1, 0.9, -0.2, 0.4); hand(a, 1, -0.3, 0, 0);
  }
  legA(P.G[1 - i], up, 0.1, -0.6, -0.48, 0.95); legA(P.G[i], up, 0.1, -0.62, -0.44, 0.95);
  P.crx = -0.22 * up; P.srx = -0.12 * up; P.nrx = -0.4 * up; P.mouth = 0.5; P.brow = 0.4;
  cb(P, 1, 0, 0.5, -0.05);
}

// pass: 0 chest, 1 overhead, 2 behind the back, 3 one-hand lob
function aPass(S, P, v) {
  const t = v.t, rel = v.relT, vr = v.variant | 0, i = v.hand < 0 ? 0 : 1, sx = i === 0 ? 1 : -1, a = P.A[i], o = P.A[1 - i];
  const gone = rel >= 0 ? rel : (v.hasBall ? -1 : 0.1);
  const k = ss(0, 0.1, t), rr = gone >= 0 ? ss(0, 0.07, gone) : 0, gw = gone >= 0 ? 1 - ss(0, 0.04, gone) : 1;
  const back = ss(0.2, 0.3, t);
  let aim = 0;
  if (S.hasTarget) aim = Math.max(-0.9, Math.min(0.9, Math.atan2(S.lx, S.lz)));
  P.bC = 1;
  if (vr === 1) {
    cb(P, 1, 0, 0.44, -0.04); cb(P, k, 0, 0.42, 0.14);
    grip(a, gw, 1, 0.15, -0.2); grip(o, gw, 1, 0.15, -0.2);
    arm(a, 1, 0.08, 0.55, 0.8); arm(o, 1, 0.08, 0.55, 0.8); hand(a, 1, 0.8 * rr, 0, 0); hand(o, 1, 0.8 * rr, 0, 0);
    P.crx = -0.18 * (1 - k) + 0.22 * rr; P.srx = -0.1 * (1 - k) + 0.16 * rr; P.G[1 - i].fz = 0.07 * k; P.hz = 0.02 * k;
    P.cry = aim * 0.5; P.sry = aim * 0.3;
  } else if (vr === 2) {
    cb(P, 1, sx * 0.2, -0.1, 0.06); cb(P, k, sx * 0.1, -0.16, -0.2);
    grip(a, gw, 0.4, 0.2, -0.9); a.nx = lerp(a.nx, -0.9, k); a.nz = lerp(a.nz, -0.4, k);
    arm(a, 1, -0.25, -0.55, -0.5); pole(a, 1, 0.9, 0.1, -0.5); hand(a, 1, 0.7 * rr, 0, 0);
    arm(o, k, 0.5, -0.5, 0.3);
    P.cry = sx * 0.35 * k; P.nry = sx * 0.6 * k; P.srx = 0.1 * k; P.hry = sx * 0.12 * k;
  } else if (vr === 3) {
    cb(P, 1, sx * 0.17, -0.08, 0.14); cb(P, k, sx * 0.18, 0.3, 0.3);
    grip(a, gw, 0.2, 0.9, 0.25); grip(o, gw * (1 - k), 1, 0, 0.1);
    arm(a, 1, 0.08, 0.72, 0.62); hand(a, 1, 0.9 * rr, 0, 0);
    arm(o, k, 0.4, -0.55, 0.25);
    P.crx = -0.12 * k; P.hy -= 0.03 * (1 - k); P.nrx = -0.2 * k; P.cry = aim * 0.5; P.sry = aim * 0.3;
  } else {
    cb(P, 1, 0, 0.0, 0.15); cb(P, k, 0, 0.03, 0.36);
    grip(a, gw, 1, 0, -0.25); grip(o, gw, 1, 0, -0.25);
    arm(a, 1, 0.04, -0.04, 0.97); arm(o, 1, 0.04, -0.04, 0.97); hand(a, 1, -0.2, sx * -1.0 * rr, 0); hand(o, 1, -0.2, sx * 1.0 * rr, 0);
    pole(a, 1, 0.9, -0.3, -0.2); pole(o, 1, 0.9, -0.3, -0.2);
    P.srx = 0.06 + 0.2 * k; P.crx = 0.08 * k; P.G[1 - i].fz = 0.1 * k; P.hz = 0.035 * k; P.hy -= 0.02 * k;
    P.cry = aim * 0.5; P.sry = aim * 0.3; P.nry = aim * 0.3;
  }
  for (let j = 0; j < 2; j++) { const q = P.A[j]; arm(q, back, 0.16, -0.8, 0.12); q.hf *= 1 - back; q.ht *= 1 - back; }
  P.brow = 0.2;
}

function aSteal(S, P, v) {
  const t = v.t, i = v.hand < 0 ? 0 : 1, a = P.A[i], o = P.A[1 - i];
  const k = ss(0.03, 0.17, t), out = ss(0.2, 0.3, t), low = bump(0, 0.08, 0.2, 0.3, t);
  P.hy -= 0.1 * low; P.srx = 0.5 * low; P.hrx = 0.12 * low; P.nrx = -0.4 * low; P.hz = 0.06 * low;
  P.G[i].fz = 0.16 * low; P.G[1 - i].fz = -0.08 * low; P.G[0].fo = 0.03 * low; P.G[1].fo = 0.03 * low; P.G[1 - i].fp = 0.3 * low;
  arm(a, 1, 0.75, -0.3, 0.45); arm(a, k, -0.42, -0.42, 0.72); pole(a, 1, 0.3, -0.9, -0.3); hand(a, 1, 0.5 * k, 0, 0);
  arm(o, low, 0.55, -0.45, -0.2);
  const sx = i === 0 ? 1 : -1;
  P.cry = sx * (0.35 - 0.8 * k) * low;
  arm(a, out, 0.14, -0.9, 0.06);
  if (S.hasTarget) { // reach for the ball if it is close enough
    const d = Math.hypot(S.lx, S.lz);
    if (d < 1.6 * S.H * 0.4 + 0.5) { a.hg = 0.7 * bump(0.06, 0.15, 0.19, 0.28, t); a.wx = v.target.x; a.wy = v.target.y; a.wz = v.target.z; a.hnx = 0; a.hny = -0.3; a.hnz = 1; }
  }
  P.brow = 0.8; P.mouth = 0.2;
}

function aShove(S, P, v) {
  const t = v.t, wind = bump(-0.02, 0.07, 0.08, 0.14, t), th = ss(0.07, 0.16, t), out = ss(0.25, 0.38, t), act = th * (1 - out);
  P.hy -= 0.05 * wind + 0.03 * act; P.srx = -0.08 * wind + 0.36 * act; P.hrx = 0.1 * act; P.hz = -0.02 * wind + 0.1 * act; P.nrx = -0.3 * act;
  P.G[0].fz = 0.17 * act; P.G[1].fz = -0.1 * act; P.G[1].fp = 0.35 * act; P.G[0].fo = 0.02; P.G[1].fo = 0.02;
  for (let j = 0; j < 2; j++) {
    const a = P.A[j];
    arm(a, 1 - out, 0.1, -0.22, 0.3); arm(a, act, 0.0, -0.02, 0.98); pole(a, 1, 0.8, -0.5, -0.3); hand(a, 1, -1.2 * act, 0, 0);
  }
  P.brow = 1; P.mouth = 0.6 * act;
}

// jump: 0 block, 1 rebound, 2 tip-off
function aJump(S, P, v) {
  const t = v.t, vr = v.variant | 0, i = v.hand < 0 ? 0 : 1, sx = i === 0 ? 1 : -1, a = P.A[i], o = P.A[1 - i];
  const up = ss(0.0, 0.2, t), cr = bump(-0.02, 0.05, 0.06, 0.16, t), dn = ss(0.5, 0.7, t);
  P.hy -= 0.05 * cr; P.srx = 0.12 * cr - 0.06 * up;
  legA(P.G[0], 1, 0.04, -0.95, -0.06, 0.9); legA(P.G[1], 1, 0.04, -0.93, -0.12, 0.9);
  P.brow = 0.7; P.mouth = 0.3;
  if (vr === 1) {
    P.bC = 1; cb(P, 1, 0, 0.26, 0.2);
    for (let j = 0; j < 2; j++) {
      const q = P.A[j];
      if (v.hasBall) { grip(q, 1, 1, 0.1, 0.1); pole(q, 1, 1, 0.15, -0.25); arm(q, 1, 0.3, 0.2, 0.4); }
      else { arm(q, up, 0.2, 0.96, 0.14 + (j === i ? 0.04 : 0)); hand(q, 1, -0.3, 0, 0); arm(q, dn, 0.3, 0.1, 0.4); }
    }
    P.crx = v.hasBall ? 0.12 : -0.12 * up; P.nrx = v.hasBall ? 0 : -0.35 * up * (1 - dn);
    legA(P.G[0], up, 0.12, -0.88, 0.05, 0.8); legA(P.G[1], up, 0.12, -0.86, -0.08, 0.8);
  } else if (vr === 2) {
    const tap = bump(0.24, 0.32, 0.36, 0.5, t);
    arm(a, up, 0.02, 0.99, 0.08); hand(a, 1, -0.4 + 1.2 * tap, 0, 0); arm(a, dn, 0.2, -0.4, 0.3);
    arm(o, up, 0.3, -0.75, -0.3);
    P.crz = sx * 0.2 * up * (1 - dn); P.srz = sx * 0.1 * up * (1 - dn); P.nrx = -0.4 * up * (1 - dn); P.crx = -0.1 * up;
  } else {
    const swat = bump(0.26, 0.36, 0.4, 0.55, t);
    arm(a, up, 0.06, 0.97, 0.16); arm(a, swat, 0.0, 0.72, 0.66); hand(a, 1, -0.5 + 1.3 * swat, 0, 0); arm(a, dn, 0.25, -0.3, 0.3);
    arm(o, up, 0.45, -0.35, 0.35);
    if (S.hasTarget) {
      const wgt = bump(0.08, 0.24, 0.4, 0.52, t) * 0.85;
      a.hg = wgt; a.wx = v.target.x; a.wy = v.target.y; a.wz = v.target.z; a.hnx = 0; a.hny = 0.15; a.hnz = 1;
    }
    P.crz = sx * 0.14 * up * (1 - dn); P.cry = -sx * 0.25 * swat; P.crx = -0.1 * up + 0.3 * swat; P.nrx = -0.3 * up * (1 - dn);
    legA(P.G[1 - i], up, 0.06, -0.8, 0.2, 0.7);
  }
}

// fall: 0 onto the back, 1 onto the chest; get up in the last 0.4 s
function aFall(S, P, v) {
  const t = v.t, dur = v.dur > 0.6 ? v.dur : 1.25, back = (v.variant | 0) !== 1;
  const k = ss(0, 0.34, t), e = ss(dur - 0.42, dur - 0.03, t), lie = k * (1 - e);
  const imp = bump(0.24, 0.34, 0.36, 0.56, t), sgn = back ? -1 : 1, se = Math.sin(PI * e);
  P.air = Math.min(ss(0.25, 0.7, lie), 1 - ss(0.02, 0.5, e));
  P.hrx = sgn * (PI / 2) * lie * 0.97;
  P.hy = lerp(-0.012, -0.468, lie) + 0.035 * imp + (back ? -0.03 : 0.1) * se;
  P.hz = sgn * 0.3 * lie;
  P.brow = -0.7; P.mouth = 0.7 * (1 - e);
  const fl = bump(0.02, 0.18, 0.28, 0.5, t);
  if (back) {
    for (let j = 0; j < 2; j++) {
      const L = P.G[j], a = P.A[j];
      legA(L, 1, 0.12, -0.74, 0.46 + (j ? 0.08 : 0), -0.3); L.gz += 0.35 * fl; L.gy += 0.25 * fl;
      arm(a, 1, 0.7, 0.4, 0.5); arm(a, ss(0.26, 0.46, t), 0.88, j ? 0.3 : 0.05, -0.1);
      arm(a, se, 0.45, -0.72, -0.35); arm(a, ss(0.6, 1, e), 0.14, -0.9, 0.06);
      L.fz = -0.06 * e; L.fo = 0.02;
    }
    P.srx = 0.3 * fl + 0.75 * se; P.crx = 0.15 * fl + 0.2 * se; P.nrx = 0.35 * fl + 0.25 * se;
  } else {
    for (let j = 0; j < 2; j++) {
      const L = P.G[j], a = P.A[j];
      legA(L, 1, 0.1, -0.95, -0.06 - (j ? 0.04 : 0), 1.0); L.gz -= 0.3 * fl;
      arm(a, 1, 0.4, 0.3, 0.75); arm(a, ss(0.24, 0.44, t), 0.6, 0.3, 0.3); pole(a, 1, 0.8, 0.1, -0.6);
      arm(a, ss(0.6, 1, e), 0.14, -0.9, 0.06);
      L.fz = 0.06 * e * (j ? 1 : -1); L.fo = 0.02;
    }
    P.srx = -0.14 * lie + 0.3 * se; P.crx = -0.1 * lie; P.nrx = -0.5 * lie; P.hz -= 0.12 * se;
  }
}

function aStumble(S, P, v) {
  const t = v.t, w = bump(-0.02, 0.06, 0.3, 0.45, t), ph = t * 21;
  P.hy -= 0.05 * w; P.srx = 0.42 * w; P.hrx = 0.1 * w; P.srz = 0.22 * w * Math.sin(ph * 0.5); P.hrz = 0.1 * w * Math.sin(ph * 0.5 + 1);
  P.nrx = -0.3 * w; P.hz = 0.04 * w;
  for (let j = 0; j < 2; j++) {
    const L = P.G[j], a = P.A[j], s = Math.sin(ph + j * PI);
    L.fz = 0.1 * w * s; L.fy = 0.05 * w * Math.max(0, -Math.cos(ph + j * PI)); L.fo = 0.04 * w;
    arm(a, w, 0.75, 0.15 + 0.4 * Math.sin(ph * 0.8 + j * 2.4), 0.35 + 0.3 * Math.cos(ph * 0.8 + j * 2.4));
  }
  P.brow = -0.5; P.mouth = 0.5 * w;
}

// celebrate: 0 fist pump, 1 double biceps, 2 arms wide strut, 3 point to the sky hopping, 4 dejected
function aCelebrate(S, P, v) {
  const t = v.t, vr = v.variant | 0, i = v.hand < 0 ? 0 : 1, sx = i === 0 ? 1 : -1, a = P.A[i], o = P.A[1 - i];
  const inn = ss(0, 0.25, t);
  if (vr === 1) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 7);
    for (let j = 0; j < 2; j++) { const q = P.A[j]; arm(q, inn, 0.52 - 0.05 * pulse, 0.36 + 0.05 * pulse, 0.02); pole(q, 1, 0.75, -0.9, 0.0); hand(q, 1, 0.9, 0, 0); P.G[j].fo = 0.05 * inn; }
    P.crx = -0.2 * inn; P.cry = 0.25 * inn * Math.sin(t * 2.6); P.hy -= 0.03 * inn + 0.012 * pulse; P.nrx = -0.12 * inn; P.nry = 0.3 * inn * Math.sin(t * 2.6);
    P.brow = 1; P.mouth = 0.8;
  } else if (vr === 2) {
    const ph = t * 5;
    for (let j = 0; j < 2; j++) {
      const q = P.A[j], L = P.G[j];
      arm(q, inn, 0.94, 0.12 + 0.05 * Math.sin(ph + j), -0.08); hand(q, 1, -0.4, 0, 0);
      L.fy = 0.05 * inn * Math.max(0, Math.sin(ph + j * PI)); L.fo = 0.03 * inn;
    }
    P.crx = -0.25 * inn; P.srx = -0.08 * inn; P.nrx = -0.25 * inn; P.hrz = 0.07 * inn * Math.sin(ph); P.srz = -0.1 * inn * Math.sin(ph); P.hx = 0.02 * inn * Math.sin(ph);
    P.nry = 0.35 * inn * Math.sin(ph * 0.5); P.brow = 0.3; P.mouth = 0.9;
  } else if (vr === 3) {
    const ph = t * TAU * 1.7, hop = Math.max(0, Math.sin(ph)), cr = Math.max(0, -Math.sin(ph));
    P.poy = 0.07 * hop * inn; P.hy -= 0.04 * cr * inn;
    arm(a, inn, 0.04, 0.985, 0.08); hand(a, 1, -0.2, 0, 0);
    arm(o, inn, 0.3, -0.55 + 0.15 * hop, 0.3);
    for (let j = 0; j < 2; j++) { P.G[j].fp = 0.5 * hop; }
    P.nrx = -0.35 * inn; P.crz = sx * 0.1 * inn; P.crx = -0.1 * inn; P.brow = 0.2; P.mouth = 1;
  } else if (vr === 4) {
    const cyc = (t % 3.4) / 3.4, knees = bump(0.5, 0.62, 0.9, 1.0, cyc);
    for (let j = 0; j < 2; j++) {
      const q = P.A[j];
      arm(q, inn, -0.2, 0.56, 0.06); pole(q, inn, 1, 0.1, 0.35); hand(q, 1, 0.6, 0, 0);
      arm(q, knees, 0.02, -0.86, 0.36); q.pa = lerp(q.pa, 1, knees);
      P.G[j].fo = 0.03 * knees;
    }
    P.srx = 0.08 * inn + 0.62 * knees; P.crx = 0.3 * knees; P.hy -= 0.07 * knees; P.hz = -0.07 * knees;
    P.nrx = 0.2 * inn + 0.2 * knees; P.nry = 0.28 * Math.sin(t * 4.2) * (1 - knees) * inn;
    P.brow = -1; P.mouth = 0.15;
  } else {
    const ph = t * TAU * 1.9, pump = 0.5 - 0.5 * Math.cos(ph);
    arm(a, inn, 0.3, 0.72 - 0.85 * pump, 0.42 + 0.1 * pump); pole(a, 1, 0.6, -0.7, -0.4); hand(a, 1, 0.8, 0, 0);
    arm(o, inn, 0.3, -0.5, 0.25); hand(o, 1, 0.8, 0, 0);
    P.hy -= (0.03 + 0.04 * pump) * inn; P.srx = (0.08 + 0.16 * pump) * inn; P.cry = sx * -0.2 * pump * inn; P.nrx = -0.1 * inn;
    P.G[0].fo = 0.03 * inn; P.G[1].fo = 0.03 * inn;
    P.brow = 1; P.mouth = 0.5 + 0.5 * pump;
  }
}

function def(idx, fn, fade, ballKey) { return { idx, fn, fade: fade || 0.1, ballKey: !!ballKey }; }
export const ANIMS = {
  move: def(0, aMove, 0.12), shoot: def(1, aShoot, 0.09), layup: def(2, aLayup, 0.09), dunk: def(3, aDunk, 0.1),
  oop: def(4, aOop, 0.1, true), pass: def(5, aPass, 0.06), steal: def(6, aSteal, 0.06), shove: def(7, aShove, 0.06),
  jump: def(8, aJump, 0.08, true), fall: def(9, aFall, 0.07), stumble: def(10, aStumble, 0.07),
  celebrate: def(11, aCelebrate, 0.14), hold: def(12, aHold, 0.12, true),
};
