// Deterministic Mulberry32 PRNG — identical results across runs and engines
export class SeededRNG {
  private state: number;

  constructor(seed: number) {
    // Normalize seed to unsigned 32-bit integer
    this.state = (Math.floor(seed) ^ 0x6d2b79f5) >>> 0;
    if (this.state === 0) this.state = 0x9e3779b9;
  }

  /** Returns deterministic float in [0, 1) */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  int(min: number, maxInclusive: number): number {
    return min + Math.floor(this.next() * (maxInclusive - min + 1));
  }
}
