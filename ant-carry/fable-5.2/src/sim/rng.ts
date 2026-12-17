/** Small seeded generator (sfc32). Same seed, same numbers, every machine. */
import { log } from './exact.ts';
export class Rng {
  private a: number; private b: number; private c: number; private d: number;
  private spare = 0; private hasSpare = false;

  constructor(seed: number) {
    this.a = 0x9e3779b9 ^ (seed >>> 0);
    this.b = 0x243f6a88 ^ Math.imul(seed | 0, 0x85ebca6b);
    this.c = 0xb7e15162 ^ Math.imul((seed | 0) + 77, 0xc2b2ae35);
    this.d = 1;
    for (let i = 0; i < 20; i++) this.next();
  }

  /** Uniform in [0, 1). */
  next(): number {
    const t = (((this.a + this.b) | 0) + this.d) | 0;
    this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9);
    this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11);
    this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }

  range(lo: number, hi: number): number { return lo + (hi - lo) * this.next(); }

  /** Standard normal. */
  gauss(): number {
    if (this.hasSpare) { this.hasSpare = false; return this.spare; }
    let u = 0, v = 0, s = 0;
    do { u = 2 * this.next() - 1; v = 2 * this.next() - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
    const m = Math.sqrt(-2 * log(s) / s);
    this.spare = v * m; this.hasSpare = true;
    return u * m;
  }

  /** Exponential waiting time with the given mean. */
  wait(mean: number): number { return -mean * log(1 - this.next()); }
}
