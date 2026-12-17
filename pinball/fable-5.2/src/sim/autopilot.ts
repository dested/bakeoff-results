// A player that thinks ahead. When a ball comes into reach it saves the game, tries flips at
// many different moments on the real physics and the real rules, looks at what each one earns,
// then puts the game back and plays the best one. It only ever presses the same buttons you do.
import type { Game } from './game';
import { Rng } from './math';
import { BallState, type Ball } from './world';

interface Press { at: number; side: 'left' | 'right'; down: boolean }
export interface PilotOptions {
  /** Timing error in ms. 0 = machine-perfect. */
  sloppy?: number;
  /** Look at the dice (bumper and kicker randomness) too. A person can't. */
  psychic?: boolean;
}

const HOLD = 130, HORIZON = 1500;

export class Autopilot {
  private plan: Press[] = [];
  private next = 0;
  private a: Float64Array; private b: Float64Array; private c: Float64Array;
  private scale = 2000;
  private rng: Rng;
  private plungeUntil = 0; private plungeWait = 0;
  private busy = false;
  thinking = 0;

  constructor(readonly g: Game, readonly o: PilotOptions = {}) {
    const n = g.snapSize(); this.a = new Float64Array(n); this.b = new Float64Array(n); this.c = new Float64Array(n);
    this.rng = new Rng('pilot:' + g.seed);
  }

  /** Call once before every game.step(). */
  tick() {
    const g = this.g, now = g.world.tick;
    if (g.phase === 'over' || g.phase === 'bonus') { this.release(); return; }
    this.plunger(now);
    let k = 0;
    while (k < this.plan.length && this.plan[k].at <= now) { const p = this.plan[k++]; g.flip(p.side, p.down); }
    if (k) this.plan.splice(0, k);
    if (this.plan.length || now < this.next || g.tilted) return;
    this.next = now + 24;
    if (!this.anyLow()) { if (g.inLeft) g.flip('left', false); if (g.inRight) g.flip('right', false); return; }
    this.think(now);
  }

  private release() { const g = this.g; this.plan.length = 0; if (g.inLeft) g.flip('left', false); if (g.inRight) g.flip('right', false); if (g.inPlunge) g.plunge(false); }

  private plunger(now: number) {
    const g = this.g;
    if (g.autoPlunge) return;
    if (g.inPlunge) { if (now >= this.plungeUntil) { g.plunge(false); this.plungeWait = 0; } return; }
    if (g.phase !== 'ready' || g.autos > 0) return;
    const ready = g.world.balls.some((b) => g.world.inLane(b));
    if (!ready) { this.plungeWait = 0; return; }
    if (++this.plungeWait < 500) return;
    // try a few strengths, keep the one that earns most
    let best = 800, bv = -1e9; const fx = g.fx; g.fx = null; g.save(this.a);
    for (let ms = 420; ms <= 850; ms += 43) {
      g.plunge(true); for (let i = 0; i < ms; i++) g.step(); g.plunge(false);
      const v = this.judge(2600, 0); g.load(this.a);
      if (v > bv) { bv = v; best = ms; }
    }
    g.load(this.a); g.fx = fx;
    g.plunge(true); this.plungeUntil = now + best;
  }

  private near(b: Ball, i: number) {
    const f = this.g.L.flippers[i], dx = (b.x - f.x) * f.side, dy = b.y - f.y;
    return dx > -24 && dx < f.L + 34 && dy > -78 && dy < 64;
  }
  private anyLow() { for (const b of this.g.world.balls) if (b.state === BallState.Free && b.y > 560 && (b.vy > -250 || b.y > 800) && !this.g.world.inLane(b) && b.x < this.g.L.drainRight + 4) return true; return this.upper(); }
  private upper() { // tables with extra flippers higher up
    const F = this.g.L.flippers; if (F.length <= 2) return false;
    for (const b of this.g.world.balls) if (b.state === BallState.Free) for (let i = 0; i < F.length; i++) if (F[i].y < 700) { const dx = b.x - F[i].x, dy = b.y - F[i].y; if (dx * dx + dy * dy < 190 * 190) return true; }
    return false;
  }

  private think(now: number) {
    const g = this.g, w = g.world, F = g.L.flippers;
    const fx = g.fx; g.fx = null; this.busy = true; this.thinking++;
    g.save(this.a);
    if (!this.o.psychic) { w.rng.s[0] ^= 0x5bd1e995 ^ now; g.save(this.a); }
    const trueRng = Int32Array.from(w.rng.s); if (!this.o.psychic) trueRng[0] ^= 0x5bd1e995 ^ now;

    const cradle = (['left', 'right'] as const).find((s) => (s === 'left' ? g.inLeft : g.inRight) && w.balls.some((b) => b.state === BallState.Free && Math.abs(b.vx) + Math.abs(b.vy) < 160 && F.some((f, i) => f.button === s && this.near(b, i))));
    const other = cradle === 'left' ? 'right' : 'left';
    if (cradle) { g.flip(cradle, false); if (other === 'left' ? g.inLeft : g.inRight) g.flip(other, false); }
    const t0 = w.tick, LONG = cradle ? 620 : 300;
    type Opt = { v: number; side: 'left' | 'right' | null; d: number; hold: boolean };
    const opts: Opt[] = [];
    // walk the do-nothing future; branch off wherever a flipper could touch a ball
    let reached = -1;
    const coarse = 14;
    const tryAt = (d: number) => {
      for (const side of ['left', 'right'] as const) {
        if (side === 'left' ? g.inLeft : g.inRight) continue;
        let hit = false; for (let i = 0; i < F.length; i++) if (F[i].button === side) for (const b of w.balls) if (b.state === BallState.Free && this.near(b, i) && b.vy > -900) hit = true;
        if (!hit) continue;
        if (reached < 0) reached = d;
        g.save(this.b);
        g.flip(side, true); for (let i = 0; i < HOLD; i++) g.step(); g.flip(side, false);
        opts.push({ v: this.judge(HORIZON - HOLD, d), side, d, hold: false });
        g.load(this.b);
        if (!cradle && d % (coarse * 3) === 0 && !g.multiball) { // catch it and hold
          g.flip(side, true); const v = this.judge(900, d, side); opts.push({ v, side, d, hold: true }); g.load(this.b);
        }
      }
    };
    for (let d = 0; d <= LONG; d++) {
      if (d % coarse === 0) tryAt(d);
      if (reached >= 0 && d > reached + 260 && !cradle) break;
      g.step();
      if (w.count() === 0) break;
    }
    const idle = this.judge(700, 0) + (cradle ? -0.6 : 0);
    let best: Opt = { v: idle, side: null, d: 0, hold: false };
    opts.sort((p, q) => q.v - p.v);
    // sharpen the best two
    const tops = opts.filter((q) => !q.hold).slice(0, 2);
    for (const q of tops) {
      g.load(this.a); if (cradle) { g.flip(cradle, false); g.flip(other, false); }
      const from = Math.max(0, q.d - coarse + 4); while (w.tick < t0 + from) g.step();
      for (let d = from; d < q.d + coarse; d++) {
        if ((d - from) % 4 === 0 && d !== q.d) { g.save(this.b); g.flip(q.side!, true); for (let i = 0; i < HOLD; i++) g.step(); g.flip(q.side!, false); opts.push({ v: this.judge(HORIZON - HOLD, d), side: q.side, d, hold: false }); g.load(this.b); }
        g.step();
      }
    }
    for (const q of opts) if (q.v > best.v + 0.02) best = q;
    g.load(this.a); w.rng.s.set(trueRng); g.fx = fx; this.busy = false;

    const err = this.o.sloppy ? Math.round(this.o.sloppy * this.rng.tri()) : 0;
    if (!best.side) {
      if (reached >= 0 && !cradle) this.next = now + 40;
      if (cradle) { this.plan.push({ at: now, side: cradle, down: false }); this.next = now + 60; }
      return;
    }
    // nothing pressing: a ball still far away can be looked at again later with better information
    if (!cradle && best.d > 70) { this.next = now + Math.min(60, best.d - 50); return; }
    if (cradle) this.plan.push({ at: now, side: cradle, down: false });
    const at = now + Math.max(cradle ? 1 : 0, best.d + err);
    this.plan.push({ at, side: best.side, down: true });
    if (best.hold) this.next = at + 420; // let it settle
    else { this.plan.push({ at: at + HOLD, side: best.side, down: false }); this.next = at + HOLD + 10; }
  }

  /** Play on for `ms` and say how good it was. */
  private judge(ms: number, delay: number, holding?: 'left' | 'right'): number {
    const g = this.g, w = g.world, s0 = g.score, n0 = w.count() + g.pending, e0 = g.drained, h0 = this.hits();
    let lost = 0;
    for (let i = 0; i < ms; i++) { g.step(); if (g.drained > e0 || (w.count() + g.pending < n0 && i % 8 === 0)) { lost = 1; if (g.drained > e0 || w.count() === 0) { lost = 3; break; } } }
    let v = (g.score - s0) / this.scale + (this.hits() - h0);
    if (!this.busyScale) this.scale = Math.max(500, this.scale * 0.999 + (g.score - s0) * 0.0015);
    v -= lost * 3;
    for (const b of w.balls) if (b.state === BallState.Free && b.y > 760 && b.vy > 0) {
      const cx = g.L.drainRight / 2, off = Math.abs(b.x - cx);
      if (b.y > 915) v -= 2; else if (off < 30) v -= 0.8; else if (off > 175) v -= 0.7;
    }
    if (holding) { const ok = w.balls.some((b) => b.state === BallState.Free && Math.abs(b.vx) + Math.abs(b.vy) < 140 && g.L.flippers.some((f, i) => f.button === holding && this.near(b, i))); v += ok ? 0.55 : -0.3; }
    return v - delay * 0.0002;
  }
  private busyScale = false;
  /** Worth of everything hit so far; rarely-hit features are worth more. */
  private hits() {
    const g = this.g, els = g.L.els; let v = 0;
    for (let i = 0; i < els.length; i++) { const h = g.hits[i]; if (!h) continue; const t = els[i].type; const k = t === 'ramp' ? 1 : t === 'kicker' ? 0.8 : t === 'drops' || t === 'target' ? 0.35 : t === 'spinner' ? 0.02 : t === 'rollover' ? 0.1 : 0.02; v += k * Math.min(h, 2 + 0.6 * h); }
    return v;
  }
}
