/**
 * Deterministic PRNG (Mulberry32) and seed normalization.
 * Produces identical sequences across all platforms and JS runtimes.
 */
export function normalizeSeed(seed: number | string | null | undefined): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (Math.floor(seed) >>> 0) || 1;
  }
  if (typeof seed === 'string' && seed.trim().length > 0) {
    const trimmed = seed.trim();
    if (/^-?\d+$/.test(trimmed)) {
      const n = Number(trimmed);
      if (Number.isSafeInteger(n)) {
        return (n >>> 0) || 1;
      }
    }
    // FNV-1a 32-bit hash for arbitrary seed strings
    let h = 0x811c9dc5;
    for (let i = 0; i < trimmed.length; i++) {
      h ^= trimmed.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0) || 1;
  }
  return 1;
}

export class Rng {
  private state: number;

  constructor(seed: number | string) {
    this.state = normalizeSeed(seed);
  }

  /** Returns float in [0, 1) */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns float in [min, max) */
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** Returns integer in [min, max] inclusive */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Returns true with probability p */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Pick random element from non-empty array */
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }

  /** Fork an independent deterministic sub-RNG */
  fork(salt: number): Rng {
    const mixed = (this.state ^ Math.imul(salt | 0, 0x9e3779b1)) >>> 0;
    return new Rng(mixed || 1);
  }
}
