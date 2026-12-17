// ?film=1 — a good player has one minute. Everything here goes through the
// same touch / move / lift as real fingers; only the rainbow is set to fill
// faster so a whole day fits, and the dice are fixed so it goes the same way twice.
import { makeRng, clamp, damp, easeInOut, lerp } from './util.js';

export class Film {
  constructor(game, audio) {
    const g = this.g = game; this.audio = audio; this.t = 0; this.cues = []; this.hand = { x: g.W * 0.5, y: g.H * 1.15, down: false, on: true }; this.want = null; this.drags = []; this.n = 100; g.rng = makeRng(20); g.film = true;
    const s = g.save; s.friends = ['squeak', 'rocket', 'pickle', 'tuba', 'duchess']; s.hats = {}; s.button = true; s.day = 2; s.seen = []; g.start(); g.plan_ = []; g.gag = 999; this.script();
  }
  u(n) { return this.g.herd.find(u => u.name === n); }
  at(t, fn) { this.cues.push({ t, fn }); }
  xy(o) { const g = this.g; if (o.sx !== undefined) return [o.sx * g.W, o.sy * g.H]; return g.project(o.cx ?? o.x, o.cy ?? o.y, o.cz ?? o.z); }
  // move the hand to something, press it, hold, let go
  press(t, get, hold = 0.12, lead = 0.45) {
    this.at(t - lead, () => { this.want = { get, t0: t - lead, t1: t, x: this.hand.x, y: this.hand.y }; });
    this.at(t, () => { const id = this.id = this.n++; const o = get(); if (!o) return; const [x, y] = this.xy(o); this.hand.x = x; this.hand.y = y; this.hand.down = true; this.g.touch(id, x, y); this.at(this.t + hold, () => { this.g.lift(id); this.hand.down = false; }); });
  }
  sweep(t, pts, dur) { // one long stroke through points given as screen fractions
    this.at(t - 0.4, () => { this.want = { get: () => ({ sx: pts[0][0], sy: pts[0][1] }), t0: t - 0.4, t1: t, x: this.hand.x, y: this.hand.y }; }); this.at(t, () => { const id = this.n++, g = this.g; g.touch(id, pts[0][0] * g.W, pts[0][1] * g.H); this.hand.down = true; this.drags.push({ id, pts, t0: t, dur }); });
  }
  lens(t, z, x, y, speed = 1.2) { this.at(t, () => { this.g.lensTo(z, x, y, 999, speed); }); }
  food(t, type, who) { // pick something ripe off the tree for somebody
    const g = this.g; this.at(t - 0.9, () => { const f = g.foods.find(f => f.state === 'hang'); if (f && f.type !== type) { const i = f.slot; f.dead = true; const n = g.addFood(type, f.x, f.y, f.z); n.slot = i; g.tree.foods[i] = n; n.grow = 0.5; this.pickF = n; } else this.pickF = f; g.lead = this.u(who); const u = this.u(who); if (u.free) { u.state = 'idle'; u.wait = 3; } }); this.press(t, () => this.pickF, 0.1, 0.5);
  }
  stage(t, order) { // everyone to their marks, so the picture stays balanced
    this.at(t, () => { const g = this.g; order.forEach((n, i) => { const u = this.u(n); if (u.state === 'faint') u.later(1.2, () => u.go(0, 0, 3)); if (u.free) u.go(lerp(-0.66, 0.62, i / (order.length - 1)) * g.bounds(0), i % 2 ? -0.6 : 1.0, 3.4); }); });
  }
  script() {
    const g = this.g, u = (n) => () => this.u(n);
    this.at(0, () => { g.lensTo(1.16, 0.5, 0.72, 999, 99); });
    // wake everybody, left to right
    this.at(0.01, () => { const l = g.herd.slice().sort((a, b) => a.x - b.x); l.forEach((q, i) => this.press(1.3 + i * 0.32, () => q, 0.07, i ? 0.27 : 0.6)); });
    this.lens(3.0, 1, 0.5, 0.5, 1.5);
    // come here, all of you
    this.press(4.6, () => ({ sx: 0.52, sy: 0.83 }), 1.3, 0.6);
    // one enormous one, and a hand through the bubbles while she is up there
    this.at(6.3, () => { this.u('poppy').go(1.2, 1.2, 3); }); this.lens(6.7, 1.25, 0.56, 0.62, 2.2); this.press(7.0, u('poppy'), 2.3, 0.5); this.lens(9.3, 1, 0.5, 0.5, 2.6);
    this.sweep(11.2, [[0.3, 0.6], [0.45, 0.35], [0.62, 0.25], [0.7, 0.45], [0.5, 0.5], [0.36, 0.28]], 1.4);
    // the cheese
    this.stage(10.6, ['tuba', 'squeak', 'duchess', 'pickle', 'rocket']); this.stage(13.0, ['tuba', 'duchess', 'pickle', 'poppy', 'rocket']);
    this.food(13.4, 'cheese', 'pickle'); this.lens(14.2, 1.18, 0.5, 0.64, 1.6); this.lens(20.2, 1, 0.5, 0.5, 1.6);
    this.at(15.5, () => { g.plan_ = ['whale']; g.arriveNext(0); g.plan_ = []; });
    // cake
    this.stage(20.3, ['pickle', 'tuba', 'duchess', 'rocket', 'squeak', 'poppy']);
    this.food(20.8, 'cake', 'duchess');
    // the big red button
    for (const t of [22.6, 24.4, 25.3]) this.stage(t, ['squeak', 'pickle', 'rocket', 'duchess', 'poppy', 'tuba']);
    this.lens(25.6, 1.12, 0.45, 0.62, 2); this.press(26.0, () => g.button, 2.4, 0.6); this.lens(28.4, 1, 0.5, 0.5, 3);
    // a hill, surely
    this.press(31.3, () => g.hill, 0.95, 0.55); this.at(33.0, () => { g.colour = Math.max(g.colour, 6.93); g.allow = 7; g.energy = 1; });
    // the parade: every tap is the next note
    this.at(34.1, () => { if (g.phase === 'play') g.party(); });
    const beat = 0.285; let t = 35.5; const B = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5, 0.5, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5, 0.5, 2]; B.forEach((b, i) => { const at = t; this.press(at, () => g.herd[i % g.herd.length], 0.06, Math.min(0.26, beat * b * 0.9)); t += beat * b; });
    this.at(t - 0.2, () => { g.partyDone = true; for (let i = 0; i < 8; i++) g.after(i * 0.2, () => g.firework(g.rng.range(-0.85, 0.85) * g.halfW(-4), g.skyTop * g.rng.range(0.6, 0.95), -4)); });
    // and to bed
    this.at(t + 0.8, () => { g.bedtime(); g.todV = 0.34; }); const b = t + 2.5; this.lens(b, 1.12, 0.5, 0.62, 0.7);
    this.at(b - 0.9, () => { const l = g.herd.slice().sort((a, c) => a.x - c.x); l.forEach((q, i) => { this.at(b + i * 0.4 - 0.05, () => { if (!q.free && !q.asleep) { q.state = 'idle'; q.y = 0; } }); this.press(b + i * 0.4, () => q, 0.07, 0.32); }); });
    this.at(b + 3, () => { g.autoBed = 0; });
    // the lullaby is under her fingers too
    const n = b + 4.2; [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14].forEach((k, i) => this.press(n + k * 0.42, () => ({ sx: 0.36 + 0.14 * Math.sin(i * 1.9) + i * 0.011, sy: 0.2 + 0.1 * Math.cos(i * 2.3) }), 0.06, 0.34));
    this.lens(n + 2.6, 1.05, 0.5, 0.55, 0.5); this.press(n + 7.2, () => g.moon, 0.5, 0.6); this.at(n + 7.9, () => { this.hand.on = false; });
  }
  step(dt) {
    const g = this.g; this.t += dt; g.idle = 0; if (g.phase === 'play') { const k = clamp((this.t - 4) / 29) * 6.95; g.allow = Math.max(g.allow, k); g.energy = Math.max(g.energy, k - g.colour); }
    for (;;) { const i = this.cues.findIndex(c => !c.done && c.t <= this.t); if (i < 0) break; const c = this.cues[i]; c.done = true; c.fn(); } if (this.cues.length > 60 && Math.random() < 0.02) this.cues = this.cues.filter(c => !c.done);
    const w = this.want; if (w && !this.hand.down && this.t <= w.t1 + 0.02) { const o = w.get(); if (o) { const [x, y] = this.xy(o), f = easeInOut(clamp((this.t - w.t0) / (w.t1 - w.t0))); this.hand.x = lerp(w.x, x, f); this.hand.y = lerp(w.y, y, f) - Math.sin(f * Math.PI) * g.H * 0.04; } }
    for (const d of this.drags) { const f = clamp((this.t - d.t0) / d.dur), q = f * (d.pts.length - 1), i = Math.min(d.pts.length - 2, Math.floor(q)), k = q - i; const P = (j) => d.pts[clamp(j, 0, d.pts.length - 1)]; const c = (a) => { const p0 = P(i - 1)[a], p1 = P(i)[a], p2 = P(i + 1)[a], p3 = P(i + 2)[a]; return 0.5 * (2 * p1 + (p2 - p0) * k + (2 * p0 - 5 * p1 + 4 * p2 - p3) * k * k + (3 * p1 - p0 - 3 * p2 + p3) * k * k * k); }; const x = c(0) * g.W, y = c(1) * g.H; this.hand.x = x; this.hand.y = y; g.move(d.id, x, y); if (f >= 1) { g.lift(d.id); this.hand.down = false; d.done = true; } } this.drags = this.drags.filter(d => !d.done);
  }
}
