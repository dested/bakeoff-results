// Small shared helpers: deterministic RNG, math, names.

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
export const dist2 = (ax: number, ay: number, bx: number, by: number) => (ax - bx) ** 2 + (ay - by) ** 2;
export const angleTo = (ax: number, ay: number, bx: number, by: number) => Math.atan2(by - ay, bx - ax);
export const pick = <T,>(arr: T[], r: () => number): T => arr[Math.floor(r() * arr.length)];
export const randInt = (r: () => number, a: number, b: number) => a + Math.floor(r() * (b - a + 1));
export const randRange = (r: () => number, a: number, b: number) => a + r() * (b - a);
export const now = () => Date.now();

const SYL_A = ['Ash', 'Cor', 'Vel', 'Mor', 'Bran', 'Sil', 'Thorn', 'Grim', 'Hal', 'Kor', 'Ysol', 'Dae', 'Fen', 'Rag', 'Wen', 'Ulf', 'Bael', 'Cae', 'Dorn', 'Ely'];
const SYL_B = ['va', 'ren', 'dor', 'ith', 'wyn', 'mar', 'sk', 'lin', 'gath', 'zul', 'beth', 'ric', 'ahn', 'ora', 'vel', 'tus', 'mir', 'dal', 'kesh', 'vay'];
const SYL_C = ['', ' the Ash', ' Emberborn', ' of Hollow', ' Ninefingers', ' the Quiet', ' Duskwalker', ' Cinderhand', ' the Grey', ' Two-Tones'];

export function genName(r: () => number): string {
  const n = pick(SYL_A, r) + pick(SYL_B, r);
  return r() < 0.18 ? n + pick(SYL_C, r) : n;
}

export function dirIndex(dx: number, dy: number): number {
  // screen-space direction -> 8 compass dirs (iso: +x is right-down, +y is left-down)
  const a = Math.atan2(dy, dx);
  return Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * DIRS_N) % DIRS_N;
}
const DIRS_N = 8;

export function dirAngle(i: number): number { return (i / DIRS_N) * Math.PI * 2; }

export function fmt(n: number): string {
  if (n >= 1000) return (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'k';
  return String(Math.round(n));
}