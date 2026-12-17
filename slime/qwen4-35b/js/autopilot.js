import { WORLD_W, WORLD_H } from './sim.js';
import { clamp } from './util.js';

export class Autopilot {
  constructor(sim, rng) {
    this.sim = sim;
    this.rng = rng;
    this.feedT = 1.6;
    this.cutT = 5.5;
    this.seedT = 8.5;
    this.stirT = 15;
    this.stroke = null;
    this.n = 0;
    this.onEvent = null;
  }

  pos() {
    this.n++;
    const x = ((this.n * 0.7548776662) % 1) * 0.84 + 0.08;
    const y = ((this.n * 0.5698402908) % 1) * 0.84 + 0.08;
    return { x: x * WORLD_W, y: y * WORLD_H };
  }

  makeStroke() {
    const rng = this.rng;
    let p = { x: (0.2 + rng() * 0.6) * WORLD_W, y: (0.2 + rng() * 0.6) * WORLD_H };
    let a = rng() * Math.PI * 2;
    const pts = [{ ...p }];
    const segs = 3 + Math.floor(rng() * 3);
    for (let i = 0; i < segs; i++) {
      a += (rng() - 0.5) * 1.8;
      const L = 130 + rng() * 200;
      p = {
        x: clamp(p.x + Math.cos(a) * L, 30, WORLD_W - 30),
        y: clamp(p.y + Math.sin(a) * L, 30, WORLD_H - 30),
      };
      pts.push({ ...p });
    }
    const cum = [0];
    let len = 0;
    for (let i = 1; i < pts.length; i++) {
      len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      cum.push(len);
    }
    const pointAt = (f) => {
      const d = clamp(f, 0, 1) * len;
      let i = 1;
      while (i < cum.length - 1 && cum[i] < d) i++;
      const t = (d - cum[i - 1]) / Math.max(cum[i] - cum[i - 1], 0.001);
      return {
        x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t,
        y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t,
      };
    };
    return { pts, len, t: 0, dur: 0.5 + len / 650, r: 40 + rng() * 18, pointAt };
  }

  update(dt) {
    const sim = this.sim;
    const rng = this.rng;

    this.feedT -= dt;
    if (this.feedT <= 0) {
      this.feedT = 2.0 + rng() * 3.2;
      const p = this.pos();
      sim.feedAt(p.x, p.y, 38 + rng() * 55, 0.6 + rng() * 0.8);
      if (this.onEvent) this.onEvent('feed');
    }

    this.cutT -= dt;
    if (this.cutT <= 0 && !this.stroke) {
      this.cutT = 6.5 + rng() * 8;
      this.stroke = this.makeStroke();
      if (this.onEvent) this.onEvent('cut');
    }
    if (this.stroke) {
      const s = this.stroke;
      s.t += dt;
      const f = Math.min(1, s.t / s.dur);
      const p = s.pointAt(f);
      sim.cutAt(p.x, p.y, s.r);
      if (f >= 1) this.stroke = null;
    }

    this.seedT -= dt;
    if (this.seedT <= 0) {
      this.seedT = 9 + rng() * 11;
      const p = this.pos();
      sim.seedAt(p.x, p.y, Math.floor(rng() * 3), 0.012 + rng() * 0.02);
      if (this.onEvent) this.onEvent('seed');
    }

    this.stirT -= dt;
    if (this.stirT <= 0) {
      this.stirT = 14 + rng() * 14;
      const p = this.pos();
      sim.stirAt(p.x, p.y, 120 + rng() * 90, 22 + rng() * 22);
      if (this.onEvent) this.onEvent('stir');
    }
  }
}