export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = (t) => t * t * (3 - 2 * t);
export const outBack = (t) => { t = clamp(t) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
export const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

export class Rng {
  constructor(seed = 1) { this.s = seed >>> 0 || 1; }
  next() { let t = (this.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a = 0, b = 1) { return a + (b - a) * this.next(); }
  int(n) { return Math.floor(this.next() * n); }
  pick(a) { return a[this.int(a.length)]; }
  chance(p) { return this.next() < p; }
  shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
}

// a value on a spring
export class Spring {
  constructor(v = 0, k = 120, d = 14) { this.v = v; this.to = v; this.s = 0; this.k = k; this.d = d; }
  step(dt) { // semi-implicit, safe at 1/30
    const n = dt > 0.02 ? 2 : 1, h = dt / n;
    for (let i = 0; i < n; i++) { this.s += ((this.to - this.v) * this.k - this.s * this.d) * h; this.v += this.s * h; }
    return this.v;
  }
  kick(s) { this.s += s; return this; }
  set(v) { this.v = this.to = v; this.s = 0; return this; }
}

// Little scripts written as generators: `yield 0.5` waits, `yield () => cond` waits for
// something, `yield otherScript()` runs another to its end. All on game time.
export class Scripts {
  constructor() { this.list = []; }
  run(gen, owner = null) { if (typeof gen === 'function') gen = gen(); const t = { stack: [gen], wait: 0, until: null, owner, done: false }; this.list.push(t); this.advance(t, 0); return t; }
  // stopping early still runs every `finally` in the script, so nothing is left half done
  stop(t) { if (!t || t.done) return; t.done = true; for (let i = t.stack.length - 1; i >= 0; i--) try { t.stack[i].return(); } catch { } }
  stopAll(owner) { for (const t of this.list.slice()) if (t.owner === owner) this.stop(t); }
  // a script that trips must never take the game down with it
  advance(t, dt) { try { this.advance_(t, dt); } catch (e) { t.done = true; this.onError?.(e, t); } }
  advance_(t, dt) {
    if (t.frame) { t.frame = false; t.wait = 0; } else t.wait -= dt; let guard = 0;
    while (!t.done && guard++ < 50) {
      if (t.until) { if (!t.until()) return; t.until = null; t.wait = 0; } else if (t.wait > 1e-6) return;
      const r = t.stack[t.stack.length - 1].next(), v = r.value;
      if (r.done) { t.stack.pop(); if (!t.stack.length) t.done = true; continue; }
      if (typeof v === 'number') { if (v < .002) { t.frame = true; return; } t.wait = Math.max(t.wait, -.05) + v; } // a tiny wait means "next frame"
      else if (typeof v === 'function') t.until = v;
      else if (v?.next) t.stack.push(v);
      else { t.frame = true; return; }
    }
  }
  step(dt) { const l = this.list, n = l.length; for (let i = 0; i < n; i++) if (!l[i].done) this.advance(l[i], dt); let j = 0; for (let i = 0; i < l.length; i++) if (!l[i].done) l[j++] = l[i]; l.length = j; }
}
