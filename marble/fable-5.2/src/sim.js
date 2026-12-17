// The marble. One fixed step for everybody: thumb, mouse and bot all set `target`.
import { MARBLE, VMAX, AMAX, STIFF, XLIM, FORGIVE, OBS_FORGIVE, plateX, obsX, hopY, hopS } from './rules.js';
import { clamp } from './rng.js';

export class Sim {
  constructor(world) {
    this.world = world; this.t = 0; this.i = 1; this.x = 0; this.v = 0; this.y = 0; this.s = 0; this.target = 0;
    this.alive = true; this.reason = ''; this.bounces = 0; this.score = 0; this.streak = 0; this.bestStreak = 0; this.events = []; this.grazed = new Map(); this.u = 0; this.lim = 1.05; this.beat = 0;
    this.world.ensure(12);
  }
  step(dt) {
    const rows = this.world.rows; if (this.i + 10 >= rows.length) this.world.ensure(this.i + 12);
    const a = rows[this.i - 1], b = rows[this.i];
    let t1 = this.t + dt, lands = false;
    if (t1 >= b.t) { dt = Math.max(0, b.t - this.t); t1 = b.t; lands = true; } // land exactly on the beat
    // steering
    const ramp = b.wind ? Math.sin(Math.PI * clamp((this.t - a.t) / (b.t - a.t), 0, 1)) : 0;
    // the first few plates can't be missed, wherever the hand happens to be when the run starts
    const lim = (this.lim = this.i < 5 ? 1.05 : Math.min(XLIM, 1.05 + (this.i - 4) * 0.6));
    const goal = clamp(this.target, -lim, lim) + b.wind * ramp;
    const want = clamp((goal - this.x) * STIFF, -VMAX, VMAX), dv = clamp(want - this.v, -AMAX * dt, AMAX * dt);
    this.v += dv; this.x += this.v * dt; this.t = t1;
    const u0 = this.u, u = (this.u = clamp((this.t - a.t) / (b.t - a.t), 0, 1));
    this.beat = a.beat + (b.beat - a.beat) * u; this.s = hopS(a, b, u); this.y = hopY(a, b, u);
    // beads
    for (const bd of b.beads) if (!bd.got && u0 < bd.f && u >= bd.f) {
      if (Math.abs(this.x - bd.x) < 0.62) { bd.got = true; this.score += 1; this.events.push({ type: 'bead', t: this.t, index: b.beads.indexOf(bd), x: this.x, row: b }); } else bd.missed = true;
    }
    // things in the way
    for (let k = this.i - 1; k <= this.i + 1; k++) for (const o of rows[k].obs) {
      const ds = this.s - o.s; if (Math.abs(ds) > 2) continue;
      const dx = this.x - obsX(o, this.beat), d = Math.hypot(dx, ds), hit = o.r + MARBLE - OBS_FORGIVE;
      if (d < hit) { o.hit = true; this.die('hit', { obs: o, dx }); return; }
      const g = this.grazed.get(o); if (g === undefined || d < g) this.grazed.set(o, d);
      if (ds > 0.15 && !o.passed) { o.passed = true; if ((this.grazed.get(o) ?? 9) < o.r + MARBLE + 0.34) { this.score += 3; this.events.push({ type: 'graze', t: this.t, x: this.x, side: Math.sign(dx), row: b }); } this.grazed.delete(o); }
    }
    if (!lands) return;
    let best = null, bd = 1e9;
    for (const p of b.plates) { const d = Math.abs(this.x - plateX(p, b.beat)); const q = d - p.hw + (p.cracked ? 1 : 0); if (d <= p.hw + FORGIVE && q < bd) { bd = q; best = p; } } // in doubt, the sound plate
    if (!best) { this.die('missed', { row: b }); return; }
    if (best.cracked) { best.broken = true; this.die('cracked', { row: b, plate: best }); return; }
    const off = this.x - plateX(best, b.beat), center = clamp(1 - Math.abs(off) / best.hw, 0, 1), perfect = Math.abs(off) < Math.max(0.2, Math.min(0.34, best.hw * 0.3));
    this.bounces++; let gain = 1; const was = this.streak;
    if (perfect) { this.streak++; gain += Math.min(5, this.streak); } else if (Math.abs(off) > best.hw * 0.5 && !b.obs.some((o) => o.model === 'center')) this.streak = 0; // nobody can land in the middle of an ornament
    this.bestStreak = Math.max(this.bestStreak, this.streak); this.score += gain;
    const rim = !b.floor && Math.abs(off) > best.hw - 0.1; if (rim) this.score += 3;
    this.events.push({ type: 'land', t: this.t, row: b, prev: a, plate: best, off, center, perfect, rim, gain, streak: this.streak, broke: was > 2 && this.streak === 0 });
    best.landed = { t: this.t, off }; this.i++; this.u = 0;
  }
  die(reason, info) { this.alive = false; this.reason = reason; this.events.push({ type: 'die', t: this.t, reason, x: this.x, v: this.v, ...info }); }
}
