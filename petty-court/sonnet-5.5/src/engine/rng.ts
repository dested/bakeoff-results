export function hashStr(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

export function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Rng {
  private f: () => number;
  constructor(seed: string | number) {
    this.f = mulberry32(typeof seed === 'number' ? seed : hashStr(seed));
  }
  next() {
    return this.f();
  }
  int(n: number) {
    return Math.floor(this.f() * n);
  }
  range(a: number, b: number) {
    return a + this.f() * (b - a);
  }
  chance(p: number) {
    return this.f() < p;
  }
  pick<T>(arr: readonly T[]): T {
    return arr[this.int(arr.length)];
  }
  /** pick avoiding recently-used items (by identity) */
  pickFresh<T>(arr: readonly T[], used: Set<T>): T {
    const pool = arr.filter((x) => !used.has(x));
    const v = pool.length ? this.pick(pool) : this.pick(arr);
    used.add(v);
    return v;
  }
  shuffle<T>(arr: readonly T[]): T[] {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  weighted<T>(items: readonly T[], w: (t: T) => number): T {
    let total = 0;
    for (const it of items) total += Math.max(0, w(it));
    let r = this.f() * total;
    for (const it of items) {
      r -= Math.max(0, w(it));
      if (r <= 0) return it;
    }
    return items[items.length - 1];
  }
}

export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
