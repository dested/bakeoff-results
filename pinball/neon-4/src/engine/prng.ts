/**
 * Deterministic PRNG (Mulberry32) with string/number seed hashing.
 * Zero Math.random() calls anywhere in the simulation!
 */
export function normalizeSeed(seed: number | string | undefined): number {
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    return (Math.floor(seed) >>> 0) || 1;
  }
  if (typeof seed === 'string' && seed.length > 0) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1;
  }
  return 1337;
}

export class SeededRNG {
  private state: number;
  public readonly initialSeed: number;

  constructor(seed: number | string | undefined) {
    this.initialSeed = normalizeSeed(seed);
    this.state = this.initialSeed;
  }

  /** Returns deterministic float in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  int(min: number, maxInclusive: number): number {
    return Math.floor(this.range(min, maxInclusive + 1));
  }

  signed(): number {
    return this.next() * 2 - 1;
  }
}
