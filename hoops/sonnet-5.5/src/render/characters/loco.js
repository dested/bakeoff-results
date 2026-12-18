// Locomotion: idle / walk / run / sprint / defend / dribble with a distance-locked foot cycle (leg IK).
import * as THREE from 'three';
import { CH, clamp, sstep, lerp } from './pose.js';
import { D2R, toRoot, gripBall, GRIP, smax } from './util.js';

const TAU = Math.PI * 2;
const _b = new THREE.Vector3();

/** Foot target for one leg at cycle phase psi. Returns via out [off, lift, pitchDeg, depth]. */
function footCycle(psi, sf, Lx, hMax, out) {
  if (psi < sf) {
    const u = psi / sf;
    out[0] = (0.5 - u) * Lx;
    out[1] = 0.01 * sstep((u - 0.8) / 0.2) * Math.min(1, Lx * 4);
    out[2] = lerp(-10, 34, sstep((u - 0.55) / 0.45)) * Math.min(1, Lx * 3);
    out[3] = Math.sin(Math.PI * u);
  } else {
    const w = (psi - sf) / (1 - sf);
    const e = w * w * (3 - 2 * w);
    out[0] = (-0.5 + (0.12 * w + 0.88 * e)) * Lx;
    out[1] = hMax * Math.pow(Math.sin(Math.PI * Math.pow(w, 0.75)), 1.1);
    out[2] = lerp(38, -14, sstep(w * 1.15));
    out[3] = 0;
  }
  return out;
}

const _f = [0, 0, 0, 0];

export function locoPose(M, P, dt, now) {
  const c = M.cur, L = M.loco, H = M.H, D = M.D;
  // ---- local velocity (character frame: z forward, x left)
  let vf = P.vx * M.sy + P.vz * M.cy, vl = P.vx * M.cy - P.vz * M.sy;
  if (!(P.vx !== undefined)) { vf = P.speed || 0; vl = 0; }
  const kv = 1 - Math.exp(-dt * 16);
  L.vf += (vf - L.vf) * kv; L.vl += (vl - L.vl) * kv;
  const sp = Math.hypot(L.vf, L.vl);
  const mw = sstep((sp - 0.25) / 0.9);                 // moving weight
  const kd = 1 - Math.exp(-dt * 9);
  const defT = P.stance === 'defend' ? 1 : 0, offT = P.stance === 'offense' ? 1 : 0;
  L.def += (defT - L.def) * kd; L.off = (L.off || 0) + (offT - (L.off || 0)) * kd;
  const def = L.def, off = L.off;
  const grounded = P.y < 0.03;

  // ---- cycle
  const stepH = lerp(0.28 + 0.07 * Math.min(sp, 9.5), 0.2 + 0.07 * Math.min(sp, 6), def);
  L.cyc = (L.cyc + (dt * sp) / (2 * stepH * H)) % 1;
  const sf = clamp(0.62 - 0.05 * sp, 0.26, 0.6);
  const Lx = Math.min(2 * stepH * sf, lerp(0.44, 0.3, def)) * mw;
  const hMax = Math.min(0.2, 0.02 + 0.02 * sp) * mw * lerp(1, 0.45, def);
  const dirx = sp > 0.05 ? L.vl / sp : 0, dirz = sp > 0.05 ? L.vf / sp : 1;
  const fw0 = lerp(lerp(0.07, 0.05, mw), 0.15, def);

  const run = sstep((sp - 1.2) / 3.5);                 // 0 walk .. 1 run
  const crouch = lerp(0.012 + 0.012 * off, 0.02 + 0.0045 * Math.min(sp, 8) + 0.012 * off, mw) + 0.075 * def + 0.012 * off;
  let depthMax = 0;
  const bobAmp = (0.008 + 0.0035 * sp) * mw;
  for (let k = 0; k < 2; k++) {
    const psi = (L.cyc + (k === 0 ? 0 : 0.5)) % 1;
    footCycle(psi, sf, Lx, hMax, _f);
    const b = k === 0 ? CH.Lfx : CH.Rfx, s = k === 0 ? 1 : -1;
    c[b] = fw0 + s * dirx * _f[0];
    c[b + 1] = D.ankleH + _f[1];
    c[b + 2] = dirz * _f[0] + (k === 0 ? 0.012 : -0.012) * (1 - mw) * (1 - def);
    c[b + 3] = grounded ? 1 : 0;
    c[b + 4] = _f[2] * D2R;
    depthMax = Math.max(depthMax, _f[3]);
  }
  // pelvis: crouch + stance dip, lean, sway
  const lean = clamp(P.lean || 0, -1, 1);
  const tlean = lerp(0, 0.1 + 0.012 * Math.min(sp, 8), run) * (L.vf >= -0.2 ? 1 : -0.35) + 0.09 * def + 0.035 * off + (P.usingTurbo ? 0.06 : 0) + lean * 0.1;
  L.lean += (tlean - L.lean) * (1 - Math.exp(-dt * 10));
  c[CH.tp] = L.lean;
  c[CH.poy] = -(crouch + bobAmp * depthMax);
  c[CH.poz] = 0.012 * run + 0.01 * def;
  const swayCos = Math.cos(TAU * L.cyc);
  c[CH.pox] = -0.008 * mw * Math.sin(TAU * L.cyc * 2 + 0.5);
  // pelvis / chest twist (counter-rotating) and head stabilisation
  const tw = (6 + 2.2 * Math.min(sp, 8)) * D2R * mw * (1 - 0.4 * def);
  c[CH.ply] = -tw * swayCos * 0.5;
  c[CH.spy] = tw * swayCos * 0.9;
  c[CH.plz] = 0.02 * mw * Math.sin(TAU * L.cyc);
  c[CH.spz] = -0.5 * c[CH.plz];
  const breathe = Math.sin(now * 2.6 + M.rig.D.b * 5) * (1 - mw * 0.7);
  c[CH.spx] = (4 + 5 * def + 5 * run + 1.4 * breathe) * D2R;
  c[CH.hdx] = -(L.lean + c[CH.spx]) * 0.75 + 0.02;
  c[CH.hdy] = -c[CH.spy] * 0.7;
  c[CH.shrug] = 0.03 * breathe + 0.05 * run;
  c[CH.mouth] = 0.06 * run * mw + 0.0;

  // ---- arms (FK swing; replaced by IK when the ball is handled)
  const A = Math.min(52, 10 + 7.5 * sp) * mw * lerp(1, 0.4, def);
  const el0 = lerp(24, lerp(80, 96, clamp((sp - 5) / 3)), run) * mw + 8 * (1 - mw);
  const sw0 = 4 + 6 * (1 - mw);
  for (let k = 0; k < 2; k++) {
    const b = k === 0 ? CH.Lsw : CH.Rsw;
    const sgn = k === 0 ? -1 : 1;
    const th = sgn * A * swayCos;                        // + forward
    c[b] = (sw0 + th) * D2R;
    c[b + 1] = lerp(8, 14, 1 - mw) * D2R;
    c[b + 2] = 0;
    c[b + 3] = (el0 + 0.55 * Math.max(0, th)) * D2R;
    // defend: hands up and out, palms forward
    if (def > 0.001) {
      c[b] = lerp(c[b], (62 + 6 * Math.sin(now * 5 + k * 2.1) * mw) * D2R, def);
      c[b + 1] = lerp(c[b + 1], 48 * D2R, def);
      c[b + 2] = lerp(c[b + 2], 62 * D2R, def);
      c[b + 3] = lerp(c[b + 3], 92 * D2R, def);
      c[b + 6] = lerp(c[b + 6], 40 * D2R, def);
    }
  }

  // ---- ball handling
  const bm = P.ballMode | 0;
  if (bm === 1) {
    gripBall(M, 0, GRIP.hold, 1); gripBall(M, 1, GRIP.hold, 1);
    c[CH.mouth] = 0;
  } else if (bm === 2 || bm === 3) {
    const k = bm === 2 ? 1 : 0;
    dribbleArm(M, P, k);
    // dribbling pose: slight crouch, free arm protects/pumps
    c[CH.poy] -= 0.012 * (1 - def);
    const f = 1 - k;
    const fb = f === 0 ? CH.Lsw : CH.Rsw;
    c[fb] = lerp(c[fb], (50 + 6 * Math.sin(now * 6)) * D2R * 0.9, 1 - mw * 0.6);
    c[fb + 1] = lerp(c[fb + 1], 40 * D2R, 1 - mw * 0.6);
    c[fb + 3] = lerp(c[fb + 3], 70 * D2R, 1 - mw * 0.6);
  }
  else if (bm === 4) {
    gripBall(M, 0, GRIP.reach, 1); gripBall(M, 1, GRIP.reach, 1);
  } else if (bm === 5) {
    toRoot(M, P.bx, P.by, P.bz, _b);
    const k = _b.x > 0.02 ? 0 : 1;
    gripBall(M, k, GRIP.swat, 1);
  }
  // ---- turbo: fiercer pumping
  if (P.usingTurbo) { c[CH.spx] += 5 * D2R; }
}

/** One-hand dribble: hand rides on top of the ball but never goes lower than waist height; flick at release. */
function dribbleArm(M, P, k) {
  const r = gripBall(M, k, GRIP.top, 1);
  // hand follow limit: the hand can't chase the ball to the floor
  const yMin = 0.34 + 0.02 * Math.sin(M.time * 3);
  const handY = smax(r.ty, yMin + 0.03, 0.035);
  const pushPhase = clamp(((P.dribble ?? 0.5) - 0.5) / 0.4, 0, 1);   // 0 at apex .. 1 when the ball is leaving the hand
  r.ty = handY;
  r.wf = (0.5 * pushPhase - 0.15) * 1.0;
  r.px = 0.5; r.py = -1; r.pz = -0.4;
}
