// Plays through the same `target` a thumb moves, and only knows the next few rows.
import { plan } from './planner.js';
import { plateX } from './rules.js';
import { clamp, lerp } from './rng.js';

const LOOK = 6, HAND = 26; // rows it looks ahead; fastest hand movement, units/s
export class Bot {
  constructor(sim, { beads = false, flair = 0 } = {}) { this.sim = sim; this.beads = beads; this.flair = flair; this.at = -1; this.path = null; this.tick = 0; this.hand = sim.x; }
  think() {
    const s = this.sim, rows = s.world.rows; let p = null;
    for (const o of [{ speed: 11, margin: 0.22, obsMargin: 0.2 }, { speed: 12, margin: 0.12, obsMargin: 0.1 }, { speed: 13, margin: 0.02, obsMargin: 0.02 }]) {
      p = plan(rows, s.i, s.i + LOOK - 1, s.x, s.t, { ...o, beads: this.beads, center: 1 }); if (p) break;
    }
    this.path = p; this.from = { t: s.t, x: s.x };
  }
  update(dt) {
    const s = this.sim; if (!s.alive) return;
    if (this.at !== s.i || --this.tick <= 0) { this.at = s.i; this.tick = 14; this.think(); }
    let want = this.hand;
    if (this.path) {
      const t = s.t + 0.05; let t0 = this.from.t, x0 = this.from.x;
      for (let m = 0; m < this.path.cps.length; m++) { const c = this.path.cps[m]; if (t <= c.t) { const u = clamp((t - t0) / Math.max(1e-3, c.t - t0), 0, 1); want = lerp(x0, this.path.xs[m], u); break; } t0 = c.t; x0 = this.path.xs[m]; want = x0; }
    } else { const r = s.world.rows[s.i]; const p = r.plates.find((q) => !q.cracked); want = plateX(p, r.beat); }
    const row = s.world.rows[s.i]; if (row.wind) { const pv = s.world.rows[s.i - 1]; want -= row.wind * Math.sin(Math.PI * clamp((s.t + 0.02 - pv.t) / (row.t - pv.t), 0, 1)); }
    this.hand += clamp(want - this.hand, -HAND * dt, HAND * dt); s.target = this.hand;
  }
}
