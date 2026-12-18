// Flat pose vector: everything the rig needs, so poses can be blended with a plain lerp.
// Units: normalised (standing height = 1), radians.
// Arms/legs are IK-driven: targets are given with x mirrored per side (x > 0 = outward).
//   arm targets/poles/hand dirs: CHEST bone space; leg targets/poles: BODY space (pivot frame)

export const P = {
  // whole-body pivot (around the centre of mass) - cosmetic offsets + rotations (flip/spin/fall)
  PIV_X: 0, PIV_Y: 1, PIV_Z: 2, PIV_RX: 3, PIV_RY: 4, PIV_RZ: 5,
  PEL_X: 6, PEL_Y: 7, PEL_Z: 8, PEL_RX: 9, PEL_RY: 10, PEL_RZ: 11,
  SPI_RX: 12, SPI_RY: 13, SPI_RZ: 14,
  CHE_RX: 15, CHE_RY: 16, CHE_RZ: 17,
  HEAD_RX: 18, HEAD_RY: 19, HEAD_RZ: 20,
  LOOKW: 21,     // head-look weight
  ASSIST: 22,    // rim assist: move the body so world-targeted hands can reach
  BALL_R: 23, BALL_L: 24, BALL_2: 25, BALL_D: 26, // ball attach weights: right palm, left palm, between palms, dribble
  ARM0: 27,      // arm block start (left), ARM_N floats each
  LEG0: 27 + 2 * 20, // leg block start (left), LEG_N floats each
  N: 27 + 2 * 20 + 2 * 8,
} as const;

// arm block offsets
export const A = {
  TX: 0, TY: 1, TZ: 2,      // palm target (chest space, x outward)
  PX: 3, PY: 4, PZ: 5,      // elbow pole direction
  TWIST: 6, FLEX: 7,        // default hand orientation relative to forearm (pronation, palm-ward flex)
  FX: 8, FY: 9, FZ: 10,     // override: finger direction (chest space, x outward)
  NX: 11, NY: 12, NZ: 13,   // override: palm normal (chest space, x outward)
  HOW: 14,                  // override weight
  WX: 15, WY: 16, WZ: 17,   // world-space palm target (metres)
  WW: 18,                   // world target weight
  SHRUG: 19,                // extra clavicle elevation
} as const;
export const ARM_N = 20;

export const Lg = {
  TX: 0, TY: 1, TZ: 2,     // ankle target (body space, x outward)
  PX: 3, PY: 4, PZ: 5,     // knee pole
  PITCH: 6,                // foot pitch relative to body horizontal (+ = toes up)
  YAW: 7,                  // toe-out
} as const;
export const LEG_N = 8;

export type Pose = Float32Array;
export const newPose = () => new Float32Array(P.N);

export const armI = (side: number) => P.ARM0 + side * ARM_N;   // side 0 = left, 1 = right
export const legI = (side: number) => P.LEG0 + side * LEG_N;

export function lerpPose(out: Pose, a: Pose, b: Pose, t: number) {
  for (let i = 0; i < P.N; i++) out[i] = a[i] + (b[i] - a[i]) * t;
  return out;
}
/** out = out + (b - out) * t */
export function mixInto(out: Pose, b: Pose, t: number) {
  if (t <= 0) return out;
  if (t >= 1) { out.set(b); return out; }
  for (let i = 0; i < P.N; i++) out[i] += (b[i] - out[i]) * t;
  return out;
}

// ---------- easing ----------
export const clamp01 = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x;
export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const smooth = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const easeOut = (x: number) => { x = clamp01(x); return 1 - (1 - x) * (1 - x) * (1 - x); };
export const easeIn = (x: number) => { x = clamp01(x); return x * x * x; };
export const easeInOut = (x: number) => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const easeOutBack = (x: number, s = 1.7) => { x = clamp01(x) - 1; return 1 + (s + 1) * x * x * x + s * x * x; };
/** 0 -> 1 -> 0 bump over [a, b] peaking at the middle */
export const bump = (t: number, a: number, b: number) => { const x = seg(t, a, b); return Math.sin(Math.PI * x); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const wrapPi = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
