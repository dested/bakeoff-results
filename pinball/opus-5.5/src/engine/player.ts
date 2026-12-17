import { hypot } from './math';
/**
 * A player that thinks ahead. It copies the whole machine (balls, flippers, rules, lights), tries a
 * flip at different moments in the copy, and watches what would happen. It has no idea what a "ramp"
 * or a "jackpot" is: it only sees points, progress and drained balls, so it can play any table.
 * All work is counted in simulation steps, never in wall-clock time, so a seed always plays the same.
 */
import { Game } from './game';
import { Rng } from './rng';
import { R } from './world';

interface Key { at: number; left?: boolean; right?: boolean }
interface Plan { keys: Key[]; value: number; until: number }
interface Search { refined?: boolean; tried: { k: Key[]; v: number }[]; cands: Key[][]; i: number; best: Plan | null; deadline: number; end: number; cradle: boolean }

export interface Skill { /** timing error, ms */ error: number; /** steps between look-ahead runs: lower = more thinking */ pace: number; /** how far ahead, steps */ horizon: number; /** how quickly a repeated shot gets boring, 0 = never */ variety: number }
export const SKILL: Record<string, Skill> = { good: { error: 2.2, pace: 9, horizon: 1150, variety: 1 }, sharp: { error: 1.1, pace: 8, horizon: 1300, variety: 1 }, single: { error: 1.1, pace: 8, horizon: 1300, variety: 0 } };

export class AutoPlayer {
  private shadow: Game; private keys: Key[] = []; private search: Search | null = null; private rest = 0; private rng: Rng; private pullTo = 0; private aimed = false; private lastLook = 0; thinking = 0;
  constructor(public g: Game, seed: unknown, public skill: Skill = SKILL.good) { this.shadow = new Game(g.T, 1, { quiet: true, balls: g.totalBalls }); this.rng = new Rng(`player ${seed}`);
    // remember which shots were made lately, so that the same one over and over loses its charm
    const major = g.T.parts.map((p) => p.type === 'ramp' || p.type === 'hole' || p.type === 'spinner' || (p.type === 'lane' && !p.bank)); this.bored = new Float64Array(g.T.parts.length);
    const real = g.hit.bind(g); g.hit = (k, p, b, v) => { if (major[p] && k !== 'enter') this.bored[p] += k === 'spinner' ? 0.12 : 1; real(k, p, b, v); };
    const s = this.shadow, fake = s.hit.bind(s); s.hit = (k, p, b, v) => { if (major[p] && k !== 'enter') this.dull = Math.max(this.dull, this.bored[p] * this.skill.variety); fake(k, p, b, v); };
  }
  private bored: Float64Array; private dull = 0;

  /** Call once before every game step. */
  tick() {
    const g = this.g, now = g.world.steps;
    if (g.phase === 'over' || g.phase === 'attract') { g.input.left = g.input.right = g.input.plunge = false; return; }
    this.plunge(); if (now % 1000 === 0) for (let i = 0; i < this.bored.length; i++) this.bored[i] *= 0.955;
    while (this.keys.length && this.keys[0].at <= now) { const k = this.keys.shift()!; if (k.left !== undefined) g.input.left = k.left; if (k.right !== undefined) g.input.right = k.right; }
    if (now < this.rest) return;
    if (this.search) { if (now % this.skill.pace === 0 || now >= this.search.deadline) this.think(now); }
    else if (now - this.lastLook >= 24) { this.lastLook = now; this.look(now); }
  }

  private plunge() {
    const g = this.g, b = g.ballInLane(); if (g.phase !== 'plunge' || !b || b.captive) { if (g.input.plunge) g.input.plunge = false; this.aimed = false; return; }
    if (!this.aimed) { if (b.y < g.T.plunger.y - 6 || Math.abs(b.vy) > 40) return; this.aimed = true; this.pullTo = this.rng.range(0.6, 1); }
    g.input.plunge = g.pull < this.pullTo; if (!g.input.plunge) this.aimed = false;
  }

  /** Is a ball about to come within reach of a flipper, or resting on one? */
  private look(now: number) {
    const g = this.g, w = g.world, fl = w.flippers; if (g.tilted) return;
    let near = false; for (const b of w.balls) if (!b.locked && b.mode < 2 && b.y > g.T.H * 0.5 && (b.mode === 1 || b.vy > -200)) near = true; if (!near) { if (!this.keys.length) { g.input.left = g.input.right = false; } return; }
    // resting on a raised flipper: take aim
    for (const f of fl) if (f.on) for (const b of w.balls) if (b.mode === 0 && hypot(b.x - f.x, b.y - f.y) < f.len + 30 && hypot(b.vx, b.vy) < 70 && b.y > f.y - 70) { this.aim(now, f.left); return; }
    const s = this.shadow; s.copyFrom(g); const base = s.world.balls.length; let t0 = -1, t1 = -1, side: boolean | null = null;
    for (let i = 0; i < 620; i++) {
      s.step(); let inside = false;
      for (const b of s.world.balls) { if (b.mode !== 0) continue; for (const f of s.world.flippers) { const d = hypot(b.x - f.x, b.y - f.y); if (d < f.len + R + 6 && b.y > f.y - 34 && b.y < f.y + 62 && (f.left ? b.x > f.x - 14 : b.x < f.x + 14)) { if (side === null) { side = f.left; t0 = i; } if (side === f.left) inside = true; } } }
      if (inside) t1 = i; else if (t0 >= 0 && i > t1 + 6) break; if (s.world.balls.length < base && t0 >= 0) break;
    }
    if (t0 < 0 || side === null) return; if (t0 > 330) return; // early days, look again in a moment
    const from = now + Math.max(2, t0 - 8), to = now + Math.max(t0 + 24, t1 + 2), left = side, n = Math.min(44, Math.max(10, Math.round((to - from) / 4))), K = (t: number, v: boolean): Key => (left ? { at: t, left: v } : { at: t, right: v });
    const cands: Key[][] = [[]]; // doing nothing is a move too: let it bounce across
    cands.push([K(Math.max(now + 1, from - 60), true)]); // hold the flipper up and trap it
    cands.push([K(from + Math.round((to - from) * 0.5), true)]);
    for (const k of order(n)) { const t = Math.round(from + ((to - from) * k) / (n - 1)); cands.push([K(t, true), K(t + 130, false)]); }
    // a live catch: raise it just as the ball arrives, and keep it there
    for (const k of [0.25, 0.75]) cands.push([K(Math.round(from + (to - from) * k), true)]);
    if (g.input.left !== g.input.right || g.input.left) cands.push([{ at: now + 1, left: false, right: false }]);
    this.search = { tried: [], cands, i: 0, best: null, deadline: from - 1, end: to, cradle: false };
  }
  private aim(now: number, left: boolean) {
    const K = (t: number, v: boolean): Key => (left ? { at: t, left: v } : { at: t, right: v }); const cands: Key[][] = []; const go = now + 470;
    for (const k of order(34)) { const d = 110 + k * 11; cands.push([K(go, false), K(go + d, true), K(go + d + 130, false)]); }
    this.search = { tried: [], cands, i: 0, best: null, deadline: go - 4, end: go + 600, cradle: true };
  }

  private think(now: number) {
    const q = this.search!;
    if (q.i < q.cands.length && now < q.deadline) {
      const c = q.cands[q.i++]; if (c.length && c[0].at <= now) return; const v = this.tryOut(c, q); q.tried.push({ k: c, v }); if (!q.best || v > q.best.value) q.best = { keys: c, value: v, until: 0 };
      if (q.i < q.cands.length) return;
      if (!q.refined) { // look again, finer, around the most promising moments
        q.refined = true; const step = q.cradle ? [-5, 5, -3, 3] : [-2, 2]; const f = q.cradle ? 1 : 0;
        for (const b of q.tried.filter((x) => x.k.length >= 2).sort((a, b2) => b2.v - a.v).slice(0, 3)) for (const d of step) q.cands.push(b.k.map((k, i) => (i >= f ? { ...k, at: k.at + d } : k)));
        if (q.i < q.cands.length) return;
      }
    }
    this.search = null; const b = q.best; if (!b) { if (q.cradle) { this.rest = now + 60; } return; }
    if (!b.keys.length) { this.rest = now + 40; return; }
    const e = (this.rng.next() + this.rng.next() + this.rng.next() - 1.5) * 1.4 * this.skill.error; // an honest human error
    const ks = b.keys.map((k, i) => ({ ...k, at: Math.max(now + 1, Math.round(k.at + (q.cradle && i === 0 ? 0 : e))) })); this.keys = ks; this.rest = ks[ks.length - 1].at + (ks.length === 1 ? 260 : 6);
  }

  private tryOut(keys: Key[], q: Search): number {
    const s = this.shadow, g = this.g; s.copyFrom(g); this.dull = 0; const n0 = s.inPlay(), p0 = s.progress, sc0 = s.score, d0 = s.drained; let k = 0, extra = 1700; const last = keys.length ? keys[keys.length - 1].at : q.deadline; let end = Math.max(last, q.end - 60) + this.skill.horizon - (q.cradle ? 250 : 0), steps = 0;
    while (s.world.steps < end) {
      while (k < keys.length && keys[k].at <= s.world.steps) { const e = keys[k++]; if (e.left !== undefined) s.input.left = e.left; if (e.right !== undefined) s.input.right = e.right; }
      s.step(); steps++; if (s.drained > d0 || s.inPlay() < n0) break;
      // climbing a ramp at the end of the look-ahead: wait and see whether it makes it
      if (s.world.steps >= end && extra > 0 && s.world.balls.some((b) => b.mode === 1 && b.V > 250 && s.T.ramps[b.ramp].path.length - b.s > 60)) { end += 100; extra -= 100; }
    }
    this.thinking += steps; let v = (s.progress - p0) * 2.2 + Math.min(40, (s.score - sc0) / 2500) / (1 + 0.6 * this.dull) - Math.min(5, this.dull * 1.1);
    if (s.drained > d0) v -= 90; else if (s.inPlay() < n0) v -= 22;
    for (const b of s.world.balls) { if (b.locked || b.mode === 3) continue; if (b.mode === 1 && b.V > 0) v += 2.5; if (b.mode !== 0) continue; const sp = hypot(b.vx, b.vy), H = s.T.H, W = s.T.W;
      if (b.y > H * 0.7 && (b.x < 52 || (b.x > W - 100 && b.x < W - 55))) v -= 16; // heading for an outlane
      if (b.y > H * 0.82) { const held = s.world.flippers.some((f) => f.on && hypot(b.x - f.x, b.y - f.y) < f.len + 30); if (held && sp < 160) v += 5; else if (b.y > H * 0.86 && Math.abs(b.x - 235) < 34) v -= 22; else v -= sp / 400; } else v += (1 - b.y / H) * 2.2; }
    return v;
  }
}
/** 0..n-1, coarse first, so that a search cut short has still looked everywhere. */
function order(n: number): number[] { const out: number[] = [], seen = new Set<number>(); for (let s = n; s >= 1; s = s >> 1) for (let i = s >> 1; i < n; i += s) if (!seen.has(i)) { seen.add(i); out.push(i); } for (let i = 0; i < n; i++) if (!seen.has(i)) out.push(i); return out; }
