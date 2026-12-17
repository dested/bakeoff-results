// The game itself, with no pictures and no sound. The player, the film and the bot all run this.
import { World, along } from './gen.js';
import { R, STEP, CENTRE, steer, flightY, landOn, offCentre, blocks, obstacleU } from './rules.js';

export class Sim {
  constructor(seed) {
    this.world = new World(seed);
    this.seed = seed >>> 0;
    this.m = { u: 0, v: 0 };
    this.i = 0; this.t = 0; this.state = 'run';
    this.bounces = 0; this.score = 0; this.streak = 0; this.bestStreak = 0; this.gold = 0; this.beadRun = 0;
    this.reason = null; this.events = []; this.deadFor = 0;
    this.near = new Set();
    this.refresh();
    this.y = this.a.y + R; this.s = 0; this.vy = 0;
  }
  refresh() { this.a = this.world.row(this.i); this.b = this.world.row(this.i + 1); }
  /** Bounce in place on the first plate, `beats` beats before setting off. */
  hold(beats = 1) { this.state = 'hold'; this.t = -beats * this.a.dur; this.go = false; }
  get beat() { const a = this.a; return a.beat + (this.t - a.t) / a.dur * a.hop; }
  get phase() { return (this.t - this.a.t) / this.a.dur; }
  emit(type, data) { this.events.push({ type, t: this.t, ...data }); }

  step(target) {
    const m = this.m;
    if (this.state === 'run' || this.state === 'hold') steer(m, target);
    this.t += STEP;
    if (this.state === 'hold') {
      const a = this.a, lim = a.shapes[0].half - 0.25;
      if (m.u > lim) m.u = lim; else if (m.u < -lim) m.u = -lim;
      let p = this.t / a.dur; p -= Math.floor(p);
      this.y = a.y + R + 4 * 1.6 * p * (1 - p); this.s = 0;
      if (this.t >= 0) { if (this.go) { this.state = 'run'; this.land(a, true); } else { this.t -= a.dur; this.emit('idle', { row: a, u: m.u }); } }
      return;
    }
    if (this.state === 'run') return this.run();
    // falling: a plain thrown ball, until it meets the glaze
    this.deadFor += STEP;
    if (this.state === 'fall') {
      const f = this.f; f.vy -= f.g * STEP; this.y += f.vy * STEP; this.s += f.vs * STEP; m.u += f.vu * STEP;
      if (this.y < -0.1) { this.state = 'dead'; this.emit('splash', { s: this.s, u: m.u }); }
    }
  }

  run() {
    const m = this.m, a = this.a, b = this.b;
    const p = this.phase;
    if (p < 1) {
      const y0 = this.y;
      this.s = a.s + a.len * p; this.y = flightY(a, b, p) + R; this.vy = (this.y - y0) / STEP;
      const beat = a.beat + a.hop * p;
      for (const o of a.obs) if (this.touch(o, beat)) return;
      for (const o of b.obs) if (o.p < 0.2 && this.touch(o, beat)) return;
      for (const g of a.beads) if (!g.got && !g.gone && p >= g.p) {
        if (Math.abs(m.u - g.u) < 0.62) { g.got = true; g.at = this.t; this.beadRun++; this.gold++; this.score++; this.emit('bead', { bead: g, row: a, run: this.beadRun }); }
        else { g.gone = true; this.beadRun = 0; }
      }
      for (const g of a.hoops) if (!g.done && p >= g.p) {
        g.done = true;
        if (Math.abs(m.u - g.u) < g.r) { g.got = true; g.at = this.t; this.score += 5; this.emit('hoop', { hoop: g, row: a }); }
      }
      return;
    }
    // down on row b, exactly on the beat
    this.i++; this.refresh();
    this.land(this.a, false);
  }

  land(row, first) {
    const m = this.m, s = landOn(row, m.u);
    this.s = row.s; this.y = row.y + R;
    if (!s) {
      let near = 1e9, shape = null;
      for (const q of row.shapes) { const d = q.hole && Math.abs(m.u - q.u) < q.hole ? q.hole - Math.abs(m.u - q.u) : Math.abs(m.u - q.u) - q.half; if (d < near) { near = d; shape = q; } }
      return this.die('missed', { row, shape, by: near, hole: !!(shape.hole && Math.abs(m.u - shape.u) < shape.hole) });
    }
    if (!first) this.bounces++;
    const off = offCentre(s, m.u), edge = s.half - Math.abs(m.u - s.u);
    const inner = s.hole ? Math.abs(m.u - s.u) - s.hole : 1;
    const grade = off < CENTRE ? 'centre' : edge < 0.12 || inner < 0.1 ? 'rim' : 'plain';
    if (grade === 'centre') { if (!first) this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak); } else this.streak = 0;
    const gain = first ? 0 : grade === 'centre' ? 1 + Math.min(this.streak, 4) : grade === 'rim' ? 2 : 1;
    this.score += gain;
    this.emit('land', { row, shape: s, u: m.u, off, grade, gain, streak: this.streak, first });
  }

  touch(o, beat) {
    const m = this.m;
    if (blocks(o, this.s, m.u, this.y, beat)) {
      const ou = obstacleU(o, beat);
      this.die('hit', { obstacle: o, row: this.a, side: Math.sign(m.u - ou) || 1 });
      return true;
    }
    if (!o.passed && this.s > o.s) {
      o.passed = true;
      const gap = Math.abs(m.u - obstacleU(o, beat)) - o.r - R;
      if (gap < 0.38 && this.y - R < o.top) { this.score += 2; this.emit('near', { obstacle: o, row: this.a, gap, side: Math.sign(m.u - obstacleU(o, beat)) }); }
    }
    return false;
  }

  die(reason, info) {
    this.state = 'fall'; this.reason = reason; this.why = info; this.streak = 0;
    const a = this.a, pv = this.world.row(Math.max(0, this.i - (reason === 'missed' ? 1 : 0)));
    const speed = pv.len / pv.dur, g = 8 * 1.6 / Math.pow(60 / a.bpm, 2);
    if (reason === 'missed') {
      // slide off the rim it nearly caught
      const s = info.shape, d = Math.sign(this.m.u - s.u) || 1, push = info.hole ? -d * 0 : info.by < R ? d * 1.6 : 0;
      this.f = { vy: -Math.sqrt(2 * g * 1.6), g, vs: speed * (info.hole ? 0.12 : 0.55), vu: this.m.v * 0.5 + push };
    } else this.f = { vy: Math.min(this.vy, 0) + 3.2, g, vs: -speed * 0.32, vu: info.side * 2.2 };
    this.emit('die', { reason, ...info });
  }

  pos(out = {}) {
    let i = this.i, f;
    let r = this.a;
    while (this.s > r.s + r.len) r = this.world.row(++i);
    while (this.s < r.s && i > 0) r = this.world.row(--i);
    f = (this.s - r.s) / r.len;
    along(r, f, this.m.u, out); out.y = this.y; return out;
  }
}
