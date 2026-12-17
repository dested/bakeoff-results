// Shared constants and tiny helpers. World units are "px at scale 1".

export const R = 22;              // marble radius
export const GRAV = 4400;         // gravity, world units / s^2
export const BEAT = 0.66;         // seconds of air time on a flat landing
export const JUMP = (GRAV * BEAT) / 2;
export const APEX = (JUMP * JUMP) / (2 * GRAV);
export const VMAX = 700;          // hardest steering limit a person has
export const ACC = 2100;          // horizontal acceleration
export const DRAG = 0.28;         // coast decay per second
export const LAND_TOL = R * 0.42; // landing grace at platform edges
export const VSAFE = 600;         // generation keeps the ideal line under this

export const PLAT_TH = 46;        // slab thickness

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, dt, tau) => lerp(a, b, 1 - Math.exp(-dt / tau));

export function hashSeed(n) {
  n = Math.floor(Math.abs(Number(n)) || 0) >>> 0;
  let h = (n ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function makeRng(seed) {
  let a = (seed >>> 0) || 0x1a2b3c4d;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next: f,
    range: (lo, hi) => lo + (hi - lo) * f(),
    int: (lo, hi) => Math.floor(lo + (hi - lo + 1) * f()),
    pick: (arr) => arr[Math.min(arr.length - 1, Math.floor(f() * arr.length))],
    chance: (p) => f() < p,
  };
}

// Time for a body launched upward at JUMP from height y0 to come back down to y1.
// Returns null when y1 is above the apex (unreachable).
export function flightTime(y0, y1) {
  const dy = y1 - y0;
  const disc = JUMP * JUMP + 2 * GRAV * dy;
  if (disc < 0) return null;
  return (JUMP + Math.sqrt(disc)) / GRAV;
}

// Height above the launch point at time t (positive = up).
export function arcHeight(t) {
  return JUMP * t - 0.5 * GRAV * t * t;
}

// Time (from now) until a body at (y, vy) is descending through targetY.
export function descendTime(y, vy, targetY) {
  const a = 0.5 * GRAV;
  const b = vy;
  const c = y - targetY;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const t1 = (-b + s) / (2 * a);
  const t2 = (-b - s) / (2 * a);
  const cand = [t1, t2].filter((t) => t > 0 && vy + GRAV * t > 0);
  if (!cand.length) return null;
  return Math.max(...cand);
}