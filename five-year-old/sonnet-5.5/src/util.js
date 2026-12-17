export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
export const backOut = (t) => { t = clamp(t, 0, 1); const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export const approach = (v, target, rate, dt) => v + (target - v) * (1 - Math.exp(-rate * dt));

// Seeded generator so the monkey test can be replayed.
export class Rng {
  constructor(seed = 1) { this.seed(seed); }
  seed(s) { this.s = (Number(s) >>> 0) || 0x9e3779b9; }
  next() {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(n) { return Math.floor(this.next() * n); }
  pick(arr) { return arr[this.int(arr.length)]; }
  chance(p) { return this.next() < p; }
}

// Timers that run on game time, never on wall-clock time.
export class Timers {
  constructor() { this.list = []; }
  after(sec, fn, tag) { this.list.push({ t: sec, fn, tag }); }
  clear(tag) { this.list = tag ? this.list.filter((x) => x.tag !== tag) : []; }
  update(dt) {
    if (!this.list.length) return;
    const due = [];
    for (let i = 0; i < this.list.length; i++) {
      const it = this.list[i];
      it.t -= dt;
      if (it.t <= 0) due.push(it);
    }
    if (due.length) {
      this.list = this.list.filter((x) => x.t > 0);
      for (const it of due) it.fn();
    }
  }
}
