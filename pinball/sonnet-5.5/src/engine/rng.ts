// Small seeded PRNG (mulberry32). All randomness in the simulation goes through this so the
// same seed and the same inputs replay exactly.
export class Rng {
  s: number;
  constructor(seed: number) {
    this.s = hashSeed(seed);
  }
  next(): number {
    let t = (this.s = (this.s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }
  clone(): Rng {
    const r = new Rng(0);
    r.s = this.s;
    return r;
  }
}

export function hashSeed(seed: number | string): number {
  const str = String(seed);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  return (h ^ (h >>> 15)) | 0;
}
