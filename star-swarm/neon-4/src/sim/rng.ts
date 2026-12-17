// Deterministic seeded PRNG (Mulberry32 + FNV-1a seed hashing)
// Used everywhere in simulation, map generation, and AI for exact reproducibility.

export function hashSeed(seed: number | string): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    let x = Math.imul(seed | 0, 0x9e3779b1) ^ 0x85ebca6b;
    x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d);
    x = Math.imul(x ^ (x >>> 12), 0x297a2d39);
    return (x ^ (x >>> 15)) >>> 0;
  }
  const str = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export class RNG {
  private state: number;

  constructor(seed: number | string) {
    this.state = hashSeed(seed) || 0x13579bdf;
  }

  /** Returns uniform float in [0, 1). */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Float in [min, max). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Integer in [min, max] inclusive. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Pick random element from non-empty array. */
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }

  /** Fork an independent deterministic RNG stream. */
  fork(salt: number): RNG {
    return new RNG((this.state ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0);
  }
}
