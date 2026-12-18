// Shared helpers for the animation functions.
import * as THREE from 'three';
import { CH } from './pose.js';

export const D2R = Math.PI / 180;
export const BALL_R = 0.125;

/** world position -> character root space in H units (x = character's left, y up from the root, z forward). */
export function toRoot(M, wx, wy, wz, out) {
  const P = M.P, dx = wx - P.x, dz = wz - P.z, sy = M.sy, cy = M.cy;
  out.set((dx * cy - dz * sy) / M.H, (wy - P.y) / M.H, (dx * sy + dz * cy) / M.H);
  return out;
}

/** root space (H units) -> world metres */
export function toWorld(M, x, y, z, out) {
  const P = M.P, H = M.H, sy = M.sy, cy = M.cy;
  out.set(P.x + (x * cy + z * sy) * H, P.y + y * H, P.z + (-x * sy + z * cy) * H);
  return out;
}

export function smax(a, b, k) { return 0.5 * (a + b + Math.sqrt((a - b) * (a - b) + k * k)); }

/** Grip presets: how the hand sits on the ball relative to the shoulder (sh), the body side (side), up and back. */
export const GRIP = {
  hold: { sh: 0.35, side: 1.0, up: 0.1, back: 0.25, off: 0.0, aim: 0.85 },
  top: { sh: 0.3, side: 0.0, up: 1.0, back: 0.1, off: 0.0, aim: 0.7 },
  under: { sh: 0.2, side: 0.2, up: -1.0, back: 0.15, off: 0.0, aim: 0.7 },
  back: { sh: 0.2, side: 0.5, up: 0.4, back: 1.0, off: 0.0, aim: 0.7 },
  side: { sh: 0.2, side: 1.0, up: 0.0, back: 0.0, off: 0.0, aim: 0.8 },
  reach: { sh: 0.6, side: 0.4, up: 0.2, back: 0.3, off: 0.0, aim: 0.5 },
  swat: { sh: 0.8, side: 0.0, up: 0.5, back: 0.0, off: 0.0, aim: 0.3 },
};

const _B = new THREE.Vector3(), _sh = new THREE.Vector3(), _d = new THREE.Vector3();
/**
 * Make arm k IK to the ball (world bx,by,bz from P). g = grip preset; want = target weight (0..1).
 * The wrist target sits on the ball surface in a direction mixed from the shoulder, the body side, up and back.
 */
export function gripBall(M, k, g, want = 1, bx, by, bz) {
  const P = M.P, s = k === 0 ? 1 : -1;
  const X = bx ?? P.bx, Y = by ?? P.by, Z = bz ?? P.bz;
  if (!(Math.abs(X + Y + Z) < 1e5)) { M.arm[k].want = 0; return M.arm[k]; }   // no usable ball position: stay FK
  toRoot(M, X, Y, Z, _B);
  const rb = BALL_R / M.H;
  _sh.copy(M.shRoot[k]);
  _d.copy(_sh).sub(_B);
  const l = _d.length() || 1;
  _d.multiplyScalar(g.sh / l);
  _d.x += s * g.side; _d.y += g.up; _d.z -= g.back;
  _d.normalize().multiplyScalar(rb + 0.058 + g.off);
  const r = M.arm[k];
  r.want = want;
  r.tx = _B.x + _d.x; r.ty = _B.y + _d.y; r.tz = _B.z + _d.z;
  r.ax = _B.x; r.ay = _B.y; r.az = _B.z; r.aimK = g.aim;
  M.bRoot = M.bRoot || new THREE.Vector3(); M.bRoot.copy(_B);
  return r;
}

/** Arm IK to an explicit root-space point (H units). */
export function armTo(M, k, want, x, y, z, ax, ay, az, aimK = 0) {
  const r = M.arm[k];
  r.want = want; r.tx = x; r.ty = y; r.tz = z;
  r.ax = ax ?? x; r.ay = ay ?? y; r.az = az ?? z; r.aimK = aimK;
  return r;
}

export function setPole(M, k, px, py, pz) { const r = M.arm[k]; r.px = px; r.py = py; r.pz = pz; }

export function resetArmReq(M) {
  for (let k = 0; k < 2; k++) {
    const r = M.arm[k];
    r.want = 0; r.px = 0.55; r.py = -1; r.pz = -0.2; r.aimK = 0.5; r.wf = r.wd = r.wr = 0; r.rate = 18;
  }
}

export { CH };

// ---- pose helpers --------------------------------------------------------------------------------------------
const SWAP = [];
for (const n of ['sw', 'az', 'tw', 'el', 'wf', 'wd', 'wr', 'hs', 'ha', 'ht', 'kn', 'ax', 'ar', 'fx', 'fy', 'fz', 'fw', 'fp']) SWAP.push([CH['L' + n], CH['R' + n]]);
const NEG = [CH.tr, CH.ty, CH.bx, CH.ply, CH.plz, CH.pox, CH.spy, CH.spz, CH.hdy, CH.hdz];
/** Left/right mirror a pose in place (used to reuse right-handed moves for left-handed ones). */
export function mirrorPose(p) {
  for (const [a, b] of SWAP) { const t = p[a]; p[a] = p[b]; p[b] = t; }
  for (const i of NEG) p[i] = -p[i];
  return p;
}
export const ARM_FIRST = CH.Lsw, ARM_LAST = CH.Rwr;
/** copy the arm channels of src into dst with weight k */
export function blendArms(dst, src, k) {
  for (let i = ARM_FIRST; i <= ARM_LAST; i++) dst[i] += (src[i] - dst[i]) * k;
}
/** feet sugar: both feet planted on the floor (root-space IK targets). x = outward half distance. */
export const FEET = (w = 1, x = 0.085, zl = 0.03, zr = -0.03, fy = 0.045) => ({ lf: [x, fy, zl, w, 0], rf: [x, fy, zr, w, 0] });
