// Small deterministic PRNG (mulberry32) with helpers.
export class RNG {
  constructor(seed = 1) { this.s = (seed >>> 0) || 1; }
  next() {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(n) { return Math.floor(this.next() * n); }
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  gauss() { // approx normal(0,1)
    let u = 0;
    for (let i = 0; i < 4; i++) u += this.next();
    return (u - 2) * 1.7320508; // var = 4/12 => scale sqrt(3)
  }
  sign() { return this.next() < 0.5 ? -1 : 1; }
}
