// Camera-following ambient particles (wrapped in a box around the focus point), drawn as immediate quads.
import { SPR } from './textures.js';
import { col, rr, TAU } from './util.js';

const W = 48; // box size (world units) around the focus
const HALF = W / 2;

// species: n, add, spr, col[a,b], int, size, h[min,max], vx, vy, up (ranges), wob, flick, blink, wander, flap, spin, life, alpha
const THEMES = {
  town: [
    { n: 60, add: true, spr: SPR.dot, col: ['#ff7a24', '#ffc070'], int: 3, size: [0.05, 0.1], h: [0.2, 6], vx: [-0.2, 0.3], vy: [-0.2, 0.2], up: [0.25, 0.7], wob: 0.5, flick: 7, life: [4, 9] },
    { n: 7, add: false, spr: SPR.moth, col: ['#d8d0c0', '#a8a090'], int: 1.2, size: [0.24, 0.32], h: [1.2, 4], wander: 1.6, flap: 28, life: [6, 12], alpha: 0.9 },
  ],
  fields: [
    { n: 190, add: false, spr: SPR.flake, col: ['#bab4ac', '#857f78'], int: 1.2, size: [0.07, 0.14], h: [0, 9], vx: [0.25, 0.6], vy: [-0.1, 0.2], up: [-0.7, -0.35], wob: 0.8, spin: [0.5, 2], life: [8, 14], alpha: 0.8 },
    { n: 16, add: true, spr: SPR.dot, col: ['#ff7a2a', '#ffb050'], int: 2.5, size: [0.04, 0.08], h: [0.2, 4], up: [0.2, 0.5], vx: [0.2, 0.5], wob: 0.6, flick: 8, life: [3, 6] },
  ],
  mire: [
    { n: 45, add: true, spr: SPR.dot, col: ['#c8ff6a', '#8aff9a'], int: 3.2, size: [0.12, 0.2], h: [0.3, 2.6], wander: 0.6, blink: true, life: [5, 10] },
    { n: 30, add: false, spr: SPR.smoke, col: ['#7a8a98', '#5a6a70'], int: 1, size: [3, 6], h: [0.4, 1.4], vx: [-0.25, 0.25], vy: [-0.25, 0.25], spin: [0.02, 0.08], life: [10, 16], alpha: 0.09 },
  ],
  vaults: [
    { n: 120, add: true, spr: SPR.dot, col: ['#ff5a1a', '#ffa040'], int: 3.5, size: [0.05, 0.11], h: [0, 7], up: [0.7, 1.6], vx: [-0.2, 0.2], wob: 1.0, flick: 10, life: [3, 6] },
    { n: 30, add: false, spr: SPR.flake, col: ['#5a5050', '#3a3434'], int: 1, size: [0.05, 0.09], h: [0, 7], up: [0.2, 0.5], wob: 0.6, spin: [1, 3], life: [5, 9], alpha: 0.8 },
  ],
  cathedral: [
    { n: 150, add: true, spr: SPR.dot, col: ['#c8d0e0', '#e8e0d0'], int: 1.3, size: [0.05, 0.1], h: [0.3, 8], vx: [-0.08, 0.08], vy: [-0.08, 0.08], up: [-0.05, 0.1], wob: 0.25, flick: 1.5, life: [6, 12], alpha: 0.7 },
    { n: 5, add: false, spr: SPR.moth, col: ['#e8e0d0', '#c8c0b0'], int: 1.3, size: [0.22, 0.32], h: [1.5, 5], wander: 1.4, flap: 30, life: [6, 12], alpha: 0.9 },
  ],
};

class Layer {
  constructor(theme, cx, cy) {
    this.theme = theme;
    this.alpha = 0; this.target = 1;
    this.species = THEMES[theme];
    let n = 0; for (const s of this.species) n += s.n;
    this.n = n;
    const F = (k) => new Float32Array(n);
    this.x = F(); this.y = F(); this.h = F(); this.vx = F(); this.vy = F(); this.vh = F(); this.size = F();
    this.age = F(); this.life = F(); this.seed = F(); this.rot = F(); this.spin = F(); this.cr = F(); this.cg = F(); this.cb = F(); this.al = F();
    this.sp = new Uint8Array(n);
    let i = 0;
    this.species.forEach((s, si) => { for (let k = 0; k < s.n; k++, i++) { this.sp[i] = si; this.spawn(i, cx, cy, true); } });
  }
  spawn(i, cx, cy, initial) {
    const s = this.species[this.sp[i]];
    this.x[i] = cx + (Math.random() - 0.5) * W;
    this.y[i] = cy + (Math.random() - 0.5) * W;
    this.h[i] = rr(s.h);
    this.vx[i] = rr(s.vx ?? 0); this.vy[i] = rr(s.vy ?? 0); this.vh[i] = rr(s.up ?? 0);
    if (s.wander) { const a = Math.random() * TAU; this.vx[i] = Math.cos(a) * s.wander * 0.5; this.vy[i] = Math.sin(a) * s.wander * 0.5; }
    this.size[i] = rr(s.size);
    this.life[i] = rr(s.life);
    this.age[i] = initial ? Math.random() * this.life[i] : 0;
    this.seed[i] = Math.random() * 100;
    this.rot[i] = Math.random() * TAU;
    this.spin[i] = s.spin ? rr(s.spin) * (Math.random() < 0.5 ? -1 : 1) : 0;
    const a = col(s.col[0]), b = col(s.col[1]), f = Math.random(), I = s.int ?? 1;
    this.cr[i] = (a.r + (b.r - a.r) * f) * I; this.cg[i] = (a.g + (b.g - a.g) * f) * I; this.cb[i] = (a.b + (b.b - a.b) * f) * I;
    this.al[i] = s.alpha ?? 1;
  }
  update(dt, cx, cy, fx) {
    this.alpha += Math.sign(this.target - this.alpha) * Math.min(Math.abs(this.target - this.alpha), dt / 1.2);
    const A = this.alpha;
    for (let i = 0; i < this.n; i++) {
      const s = this.species[this.sp[i]];
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) { this.spawn(i, cx, cy, false); }
      const ag = this.age[i], sd = this.seed[i];
      if (s.wander) {
        const a = Math.sin(ag * 0.9 + sd) * 2.5 + sd;
        this.vx[i] += Math.cos(a) * s.wander * 2 * dt;
        this.vy[i] += Math.sin(a) * s.wander * 2 * dt;
        const sp = Math.hypot(this.vx[i], this.vy[i]);
        if (sp > s.wander) { this.vx[i] *= s.wander / sp; this.vy[i] *= s.wander / sp; }
        this.vh[i] = Math.sin(ag * 1.3 + sd) * 0.3;
      }
      let wx = 0, wy = 0;
      if (s.wob) { wx = Math.sin(ag * 1.7 + sd) * s.wob; wy = Math.cos(ag * 1.3 + sd * 1.3) * s.wob; }
      this.x[i] += (this.vx[i] + wx) * dt;
      this.y[i] += (this.vy[i] + wy) * dt;
      this.h[i] += this.vh[i] * dt;
      this.rot[i] += this.spin[i] * dt;
      // wrap around the focus box
      let dx = this.x[i] - cx, dy = this.y[i] - cy;
      if (dx > HALF) { this.x[i] -= W; dx -= W; } else if (dx < -HALF) { this.x[i] += W; dx += W; }
      if (dy > HALF) { this.y[i] -= W; dy -= W; } else if (dy < -HALF) { this.y[i] += W; dy += W; }
      const h0 = s.h[0], h1 = s.h[1];
      if (this.h[i] > h1 + 0.5) this.h[i] = h0; else if (this.h[i] < h0 - 0.3) this.h[i] = h1;
      // fades: life, box edge
      const lf = Math.min(1, ag / 1.0, (this.life[i] - ag) / 1.0);
      const ef = Math.min(1, (HALF - Math.abs(dx)) / 4, (HALF - Math.abs(dy)) / 4);
      let a = A * this.al[i] * Math.max(0, lf) * Math.max(0, ef);
      if (s.flick) a *= 0.6 + 0.4 * Math.sin(ag * s.flick + sd * 7);
      if (s.blink) { const b = Math.max(0, Math.sin(ag * 1.6 + sd)); a *= b * b * b; }
      if (a < 0.01) continue;
      let asp = 1, rot = this.rot[i];
      if (s.flap) { asp = 0.25 + 0.75 * Math.abs(Math.sin(ag * s.flap + sd)); rot = Math.atan2(this.vy[i], this.vx[i]) * 0.3 + Math.sin(sd) * 0.4; }
      (s.add ? fx.add : fx.alpha).quad(this.x[i], this.h[i], this.y[i], this.size[i], this.cr[i], this.cg[i], this.cb[i], a, s.spr, rot, asp);
    }
  }
}

export class Ambient {
  constructor(fx) { this.fx = fx; this.layers = []; this.theme = null; this.cx = 0; this.cy = 0; }
  set(theme) {
    if (theme === this.theme) return;
    this.theme = theme;
    for (const L of this.layers) L.target = 0;
    if (theme && THEMES[theme]) {
      const ex = this.layers.find((L) => L.theme === theme);
      if (ex) ex.target = 1;
      else this.layers.push(new Layer(theme, this.cx, this.cy));
    }
  }
  update(dt, cx, cy) {
    this.cx = cx; this.cy = cy;
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const L = this.layers[i];
      L.update(dt, cx, cy, this.fx);
      if (L.target === 0 && L.alpha <= 0) this.layers.splice(i, 1);
    }
  }
}

export const AMBIENT_THEMES = Object.keys(THEMES);
