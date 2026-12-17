import { hypot } from './math';
import { compileExpr, type Compiled as Ex, type Scope } from './expr';
import { pointInPoly } from './geometry';
import { Rng } from './rng';
import type { Action, Part, TableDef } from './types';
import { Ball, Compiled, DT, R, World, type WorldEvents } from './world';

export type Fx =
  | { t: 'hit'; kind: string; id: string; part: number; x: number; y: number; z: number; v: number }
  | { t: 'show'; text: string; sub?: string; ms: number; fx?: string; big?: boolean }
  | { t: 'sound'; name: string }
  | { t: 'points'; n: number; x: number; y: number }
  | { t: 'lightshow'; kind: string }
  | { t: 'shake'; n: number }
  | { t: 'flash'; id: string }
  | { t: 'game'; what: 'start' | 'ball' | 'launched' | 'saved' | 'drain' | 'multiball' | 'multiballEnd' | 'over' | 'tilt' | 'bonus' | 'extraBall' };

const DEFAULT_SCORE: Record<string, number> = { bumper: 100, sling: 10, target: 500, lane: 100, spinner: 50, ramp: 2500, hole: 1000, kickback: 1000, zone: 0 };

interface CAct { a: Action; score?: Ex; bonus?: Ex; set?: [string, Ex][]; disc?: [string, Ex][]; timer?: [string, Ex][]; mb?: Ex; save?: Ex; cond?: Ex; do?: CAct[]; else?: CAct[] }
interface CRule { cond?: Ex; do: CAct[]; else?: CAct[] }

/** Compiled table: geometry plus rules. Build once per table and share it. */
export class Table extends Compiled {
  rules = new Map<string, CRule[]>();
  scores: (Ex | null)[];
  banks = new Map<string, number[]>();
  hitName: string[]; enterName: string[];
  constructor(def: TableDef) {
    super(def);
    const acts = (l?: Action[]): CAct[] => (l ?? []).map((a) => ({
      a, score: a.score !== undefined ? compileExpr(a.score) : undefined, bonus: a.bonus !== undefined ? compileExpr(a.bonus) : undefined,
      set: a.set && Object.entries(a.set).map(([k, v]) => [k, compileExpr(v)] as [string, Ex]),
      disc: a.disc && Object.entries(a.disc).map(([k, v]) => [k, compileExpr(v)] as [string, Ex]),
      timer: a.timer && Object.entries(a.timer).map(([k, v]) => [k, compileExpr(v)] as [string, Ex]),
      mb: a.multiball !== undefined ? compileExpr(a.multiball) : undefined, save: a.ballSave !== undefined ? compileExpr(a.ballSave) : undefined,
      cond: a.if !== undefined ? compileExpr(a.if) : undefined, do: a.do && acts(a.do), else: a.else && acts(a.else),
    }));
    for (const r of def.rules ?? []) for (const on of Array.isArray(r.on) ? r.on : [r.on]) {
      const k = on.trim(); if (!this.rules.has(k)) this.rules.set(k, []);
      this.rules.get(k)!.push({ cond: r.if !== undefined ? compileExpr(r.if) : undefined, do: acts(r.do), else: r.else && acts(r.else) });
    }
    this.scores = this.parts.map((p) => (p.score !== undefined ? compileExpr(p.score) : DEFAULT_SCORE[p.type] ? compileExpr(DEFAULT_SCORE[p.type]) : null));
    this.hitName = this.parts.map((p) => `hit ${p.id}`); this.enterName = this.parts.map((p) => `enter ${p.id}`);
    this.parts.forEach((p, i) => { if ((p.type === 'target' || p.type === 'lane') && p.bank) { if (!this.banks.has(p.bank)) this.banks.set(p.bank, []); this.banks.get(p.bank)!.push(i); } });
  }
}

export interface Input { left: boolean; right: boolean; plunge: boolean }

export class Game implements WorldEvents, Scope {
  world: World; rng: Rng;
  score = 0; ball = 0; totalBalls: number; bonus = 0; bonusX = 1;
  phase: 'attract' | 'plunge' | 'live' | 'bonus' | 'over' = 'attract';
  vars: Record<string, number> = {};
  lights = new Map<string, number>(); // 0 off 1 on 2 blink
  timers = new Map<string, number>();
  input: Input = { left: false, right: false, plunge: false };
  pull = 0;
  multiball = false;
  pending = 0; private launchAt = 0;
  saveUntil = -1; saveLen = 0; private phaseAt = 0;
  extraBalls = 0; tilted = false; private tiltMeter = 0;
  drained = 0; escaped = 0; searches = 0; lost = 0;
  fxq: Fx[] = [];
  quiet: boolean;
  /** running tally the autoplayer uses to judge a shot */
  progress = 0;
  private resets = new Map<string, number>();
  private depth = 0; private idle = false;
  private lastMove = 0;

  constructor(public T: Table, seed: unknown, opts: { quiet?: boolean; balls?: number } = {}) {
    this.rng = new Rng(seed); this.quiet = !!opts.quiet;
    this.world = new World(T, this, this.rng);
    this.totalBalls = opts.balls ?? T.def.balls ?? 3;
    this.resetState();
  }
  private resetState() {
    this.vars = { mult: 1, ...(this.T.def.vars ?? {}) };
    this.lights.clear();
    for (const p of this.T.parts) if (p.type === 'light' && p.on) this.lights.set(p.id!, p.on === 'blink' ? 2 : 1); else if (p.type === 'kickback' && p.lit) this.lights.set(p.id!, 1);
  }

  copyFrom(g: Game) {
    this.world.copyFrom(g.world);
    this.score = g.score; this.ball = g.ball; this.totalBalls = g.totalBalls; this.bonus = g.bonus; this.bonusX = g.bonusX; this.phase = g.phase;
    for (const k in g.vars) this.vars[k] = g.vars[k];
    this.lights.clear(); for (const [k, v] of g.lights) this.lights.set(k, v);
    this.timers.clear(); for (const [k, v] of g.timers) this.timers.set(k, v);
    this.resets.clear(); for (const [k, v] of g.resets) this.resets.set(k, v);
    this.input.left = g.input.left; this.input.right = g.input.right; this.input.plunge = g.input.plunge; this.pull = g.pull;
    this.multiball = g.multiball; this.pending = g.pending; this.launchAt = g.launchAt; this.saveUntil = g.saveUntil; this.saveLen = g.saveLen; this.phaseAt = g.phaseAt;
    this.extraBalls = g.extraBalls; this.tilted = g.tilted; this.tiltMeter = g.tiltMeter; this.drained = g.drained; this.escaped = g.escaped; this.searches = g.searches; this.lost = g.lost;
    this.progress = g.progress; this.lastMove = g.lastMove;
  }

  // ---------------------------------------------------------------- expression scope
  get(n: string): number {
    switch (n) {
      case 'score': return this.score; case 'ball': return this.ball; case 'balls': return this.inPlay(); case 'multiball': return this.multiball ? 1 : 0;
      case 'bonusX': return this.bonusX; case 'bonus': return this.bonus; case 'time': return this.world.time; case 'locked': return this.world.balls.filter((b) => b.locked).length;
      case 'saving': return this.world.time < this.saveUntil ? 1 : 0;
    }
    return this.vars[n] ?? 0;
  }
  call(fn: string, id: string): number {
    const bank = this.T.banks.get(id);
    if (fn === 'count') return bank ? bank.reduce((n, i) => n + (this.isDone(i) ? 1 : 0), 0) : 0;
    if (fn === 'blinking') return this.lights.get(id) === 2 ? 1 : 0;
    if (fn === 'down') { const i = this.T.byId.get(id); if (i !== undefined) return this.world.down[i]; return bank && bank.every((k) => this.world.down[k]) ? 1 : 0; }
    if (bank && !this.T.byId.has(id)) return bank.every((i) => this.isDone(i)) ? 1 : 0;
    return (this.lights.get(id) ?? 0) > 0 ? 1 : 0;
  }
  rand() { return this.rng.next(); }
  private isDone(i: number) { const p = this.T.parts[i]; return p.type === 'target' && p.drop ? !!this.world.down[i] : (this.lights.get(p.id!) ?? 0) === 1; }

  // ---------------------------------------------------------------- flow
  start() {
    this.world.balls.length = 0; this.score = 0; this.ball = 0; this.bonus = 0; this.bonusX = 1; this.multiball = false; this.pending = 0; this.extraBalls = 0;
    this.timers.clear(); this.resets.clear(); this.world.down.fill(0); this.drained = 0; this.escaped = 0;
    this.resetState();
    this.push({ t: 'game', what: 'start' });
    this.dispatch('game start');
    this.nextBall(false);
  }
  private nextBall(again: boolean) {
    if (!again) this.ball++;
    this.tilted = false; this.tiltMeter = 0; this.bonus = 0; this.bonusX = 1; this.phase = 'plunge'; this.vars.mult = 1; this.lastMove = this.world.time;
    this.serve();
    this.push({ t: 'game', what: 'ball' });
    this.dispatch('ball start');
  }
  private serve(): Ball {
    const p = this.T.plunger; const b = this.world.addBall(p.x, p.y - 12); return b;
  }
  /** balls on the table that are not locked away */
  inPlay() { let n = this.pending; for (const b of this.world.balls) if (!b.locked && b.mode !== 3) n++; return n; }
  ballInLane(): Ball | null {
    const p = this.T.plunger; for (const b of this.world.balls) if (b.mode === 0 && Math.abs(b.x - p.x) < 20 && b.y > p.y - 60) return b; return null;
  }

  nudge(dx: number, dy: number) {
    if (this.phase !== 'live' && this.phase !== 'plunge') return;
    this.world.nudge(dx, dy); this.tiltMeter += hypot(dx, dy) / 260;
    this.push({ t: 'sound', name: 'nudge' });
    if (this.tiltMeter > 3.4 && !this.tilted) { this.tilted = true; this.push({ t: 'game', what: 'tilt' }); this.show('TILT', undefined, 2500, 'shake'); this.dispatch('tilt'); }
    else if (this.tiltMeter > 2.3) this.show('CAREFUL', undefined, 900);
  }

  step() {
    const w = this.world, inp = this.input, live = !this.tilted && (this.phase === 'live' || this.phase === 'plunge');
    for (const f of w.flippers) {
      const on = live && (f.left ? inp.left : inp.right);
      if (on !== f.on) { f.on = on; this.fxAt(on ? 'flipperUp' : 'flipperDown', f.x, f.y, 10, 1000, f.part); if (on) this.rotateLanes(f.left ? -1 : 1); }
    }
    this.plunger();
    w.step();
    if (this.tiltMeter > 0) this.tiltMeter -= 0.45 * DT;
    if (this.timers.size) for (const [k, t] of this.timers) if (w.time >= t) { this.timers.delete(k); this.dispatch(`timer ${k}`); }
    if (this.resets.size) for (const [k, t] of this.resets) if (w.time >= t) { this.resets.delete(k); this.resetBank(k); }
    if (this.phase === 'bonus' && w.time >= this.phaseAt) {
      if (this.extraBalls > 0) { this.extraBalls--; this.show('SHOOT AGAIN', undefined, 1600); this.nextBall(true); }
      else if (this.ball >= this.totalBalls) { this.phase = 'over'; this.push({ t: 'game', what: 'over' }); this.dispatch('game over'); }
      else this.nextBall(false);
    }
    if (w.steps % 8 === 0) this.watch();
  }

  private plunger() {
    const w = this.world, p = this.T.plunger, b = this.ballInLane();
    const ready = b && b.y > p.y - 6 && Math.abs(b.vy) < 60;
    if (this.input.plunge) { this.pull = Math.min(1, this.pull + DT / 0.85); }
    else if (this.pull > 0) {
      if (ready) this.launch(b!, 0.3 + 0.7 * this.pull);
      this.fxAt('plungerRelease', p.x, p.y, 5, 1000 * this.pull, p.part); this.pull = 0;
    }
    if (this.pending > 0 && !b && w.time > this.launchAt - 0.5) { this.pending--; const n = this.serve(); n.captive = true; this.launchAt = Math.max(this.launchAt, w.time + 0.45); this.fxAt('trough', p.x, p.y, 0, 800, p.part); }
    if (b && b.captive && ready && w.time >= this.launchAt) { b.captive = false; this.launch(b, 0.97); this.launchAt = w.time + 0.9; this.fxAt('autoLaunch', p.x, p.y, 5, 2000, p.part); }
  }
  private launch(b: Ball, f: number) {
    const v = this.T.plunger.power * f * this.rng.range(0.985, 1.015); b.vy = -v; b.wx = v / R; this.lastMove = this.world.time;
  }

  /** Housekeeping at 125 Hz: launches, escapes and stuck balls. */
  private watch() {
    const w = this.world, p = this.T.plunger;
    let moving = false, waiting = false;
    for (const b of [...w.balls]) {
      if (!b.launched && b.mode === 0 && hypot(b.x - p.x, b.y - p.y) > 420) {
        b.launched = true;
        if (this.phase === 'plunge') { this.phase = 'live'; this.save(this.T.def.ballSave ?? 10); this.push({ t: 'game', what: 'launched' }); this.dispatch('ball launched'); }
      }
      // the honest check: is the centre of the ball outside the outer wall of the table?
      if (b.mode <= 1 && (!Number.isFinite(b.x + b.y + b.z + b.vx + b.vy) || (!pointInPoly(b.x, b.y, this.T.outline) && b.y < this.T.H - 1) || b.y > this.T.H + 5)) {
        if (!b.escaped) { b.escaped = true; this.escaped++; }
        w.removeBall(b); this.pending++; continue;
      }
      const held = b.mode === 2 && !b.locked;
      if (b.mode === 0 && Math.abs(b.x - p.x) < 20 && b.y > p.y - 30 && !b.captive) waiting = true;
      const sp = hypot(b.vx, b.vy);
      if (b.mode === 1 || held || sp > 22) { if (!b.locked) moving = true; }
      else if (b.mode === 0 && !b.locked) { // resting on a raised flipper is the player's choice
        for (const f of w.flippers) if (f.on && hypot(b.x - f.x, b.y - f.y) < f.len + 40) moving = true;
      }
    }
    if (moving || waiting || this.phase !== 'live' || this.pending > 0) { this.lastMove = w.time; if (moving && this.searches && w.steps % 4000 === 0) this.searches = 0; }
    else if (w.time - this.lastMove > 2.5) {
      // ball search, as a real machine does it: fire everything
      this.lastMove = w.time - 1.2; this.searches++; w.shakeLoose(500 + 150 * this.searches); this.push({ t: 'sound', name: 'knocker' });
      if (this.searches > 8) { const b = w.balls.find((q) => !q.locked && q.mode === 0); if (b) { w.removeBall(b); this.pending++; this.lost++; } this.searches = 0; }
    }
  }
  private save(sec: number) { if (sec > 0) { this.saveUntil = Math.max(this.saveUntil, this.world.time + sec); this.saveLen = sec; } }

  fx(kind: string, x: number, y: number, z: number, v: number, part: number) { this.fxAt(kind, x, y, z, v, part); }
  private push(f: Fx) { if (!this.quiet) this.fxq.push(f); }
  private fxAt(kind: string, x: number, y: number, z: number, v: number, part: number) {
    if (!this.quiet) this.fxq.push({ t: 'hit', kind, id: part >= 0 ? this.T.parts[part].id! : '', part, x, y, z, v });
  }
  show(text: string, sub?: string, ms = 1800, fx?: string) { if (!this.quiet) this.fxq.push({ t: 'show', text, sub, ms, fx }); }

  addScore(n: number) {
    if (this.tilted || !(this.phase === 'live' || this.phase === 'plunge' || this.phase === 'bonus')) return;
    n = Math.round(n * (this.phase === 'bonus' ? 1 : this.vars.mult || 1)); this.score += n;
  }

  hit(kind: string, part: number, b: Ball | undefined, v: number) {
    const T = this.T, p = T.parts[part];
    if (!this.quiet) { const at = b && b.mode !== 3 ? b : null; const q = p as any; this.fxAt(kind, kind === 'spinner' || !at ? q.at?.[0] ?? 0 : at.x, kind === 'spinner' || !at ? q.at?.[1] ?? 0 : at.y, at?.z ?? 0, v, part); }
    if (kind === 'flipper') { this.dispatch('flipper'); return; }
    if (this.tilted) return;
    if (kind === 'enter') { this.dispatch(T.enterName[part]); return; }
    const sc = T.scores[part];
    if (sc) { const n = sc(this); const before = this.score; this.addScore(n); if (!this.quiet && this.score - before >= 1000) this.fxq.push({ t: 'points', n: this.score - before, x: (p as any).at?.[0] ?? b?.x ?? 0, y: (p as any).at?.[1] ?? b?.y ?? 0 }); }
    if (kind === 'ramp') this.progress += 1.6; else if (kind === 'hole') this.progress += 1;
    if (kind === 'kickback') { this.world.lit[part] = 0; this.lights.set(p.id!, 0); }
    const bank = (p as any).bank as string | undefined;
    if (bank && (p.type === 'target' || p.type === 'lane')) {
      const id = p.id!;
      if (!this.resets.has(bank)) {
        const fresh = (this.lights.get(id) ?? 0) !== 1;
        if (fresh) { this.setLight(id, 'on'); this.progress += (p as any).drop ? 2.4 : 1; this.dispatch(`lit ${bank}`); }
        if (fresh && T.banks.get(bank)!.every((i) => this.isDone(i))) {
          this.progress += 4; if (!(p as any).hold) this.resets.set(bank, this.world.time + 0.9);
          if (!this.quiet) for (const i of T.banks.get(bank)!) this.fxq.push({ t: 'flash', id: T.parts[i].id! });
          this.dispatch(`complete ${bank}`);
        }
      }
    }
    // counters on bumpers and spinners are not progress, or the autoplayer would farm them
    this.idle = kind === 'bumper' || kind === 'spinner' || kind === 'sling'; this.dispatch(T.hitName[part]);
    this.dispatch(kind); this.idle = false;
  }
  onDrain(b: Ball) {
    const w = this.world; w.removeBall(b);
    this.fxAt('drain', b.x, b.y, 0, 1000, -1);
    if (this.phase === 'over' || this.phase === 'attract') return;
    if (!this.tilted && w.time < this.saveUntil + 1.2 && this.phase === 'live') {
      this.pending++; this.launchAt = Math.max(this.launchAt, w.time + 1.1);
      if (!this.multiball) { this.saveUntil = -1; this.show('BALL SAVED', undefined, 1800, 'waves'); this.push({ t: 'game', what: 'saved' }); this.dispatch('ball saved'); }
      return;
    }
    const left = this.inPlay();
    this.progress -= left > 0 ? 6 : 40;
    if (left > 0) { if (left === 1 && this.multiball) { this.multiball = false; this.push({ t: 'game', what: 'multiballEnd' }); this.dispatch('multiball end'); } return; }
    if (this.multiball) { this.multiball = false; this.dispatch('multiball end'); }
    // a locked ball must never strand the game: it simply stays for the next ball
    this.drained++;
    this.push({ t: 'game', what: 'drain' });
    this.dispatch('ball drain');
    this.phase = 'bonus'; this.timers.clear(); this.saveUntil = -1;
    const b2 = this.tilted ? 0 : this.bonus * this.bonusX; this.phaseAt = w.time + (b2 > 0 ? 2.4 : 1.4);
    if (b2 > 0) { this.addScore(b2); this.show(`BONUS ${fmt(this.bonus)}`, this.bonusX > 1 ? `x${this.bonusX} = ${fmt(b2)}` : undefined, 2200); this.push({ t: 'game', what: 'bonus' }); }
  }

  private rotateLanes(dir: number) {
    for (const [, ids] of this.T.banks) {
      const p0 = this.T.parts[ids[0]]; if (p0.type !== 'lane' || !p0.rotate) continue;
      const st = ids.map((i) => this.lights.get(this.T.parts[i].id!) ?? 0), n = ids.length;
      ids.forEach((i, k) => this.lights.set(this.T.parts[i].id!, st[(k - dir + n) % n]));
    }
  }
  private setLight(id: string, s: string) {
    const bank = !this.T.byId.has(id) ? this.T.banks.get(id) : undefined;
    if (bank) { for (const i of bank) this.setLight(this.T.parts[i].id!, s); return; }
    const cur = this.lights.get(id) ?? 0; const n = s === 'on' ? 1 : s === 'blink' ? 2 : s === 'toggle' ? (cur ? 0 : 1) : 0;
    this.lights.set(id, n);
    const i = this.T.byId.get(id); if (i !== undefined && this.T.parts[i].type === 'kickback') this.world.lit[i] = n ? 1 : 0;
    if (n === 1 && cur !== 1) this.push({ t: 'flash', id });
  }
  private resetBank(name: string) {
    for (const i of this.T.banks.get(name) ?? []) {
      const p = this.T.parts[i]; this.lights.set(p.id!, 0);
      if (this.world.down[i]) {
        // never raise a target into a ball
        const q = p as any; if (this.world.balls.some((b) => b.mode === 0 && hypot(b.x - q.at[0], b.y - q.at[1]) < R + 16)) { this.resets.set(name, this.world.time + 0.25); continue; }
        this.world.down[i] = 0; this.fxAt('dropReset', q.at[0], q.at[1], 0, 900, i);
      }
    }
  }

  dispatch(name: string) {
    const rs = this.T.rules.get(name); if (!rs || this.depth > 12) return;
    this.depth++;
    for (const r of rs) { if (!r.cond || r.cond(this)) this.run(r.do); else if (r.else) this.run(r.else); }
    this.depth--;
  }
  private run(list: CAct[]) {
    const w = this.world;
    for (const c of list) {
      const a = c.a;
      if (c.cond) { if (!c.cond(this)) { if (c.else) this.run(c.else); continue; } if (c.do) this.run(c.do); }
      if (c.set) for (const [k, e] of c.set) { const v = e(this); if (k === 'bonusX') this.bonusX = v; else if (v !== this.vars[k]) { if (v > (this.vars[k] ?? 0) && !this.idle) this.progress += 0.5; this.vars[k] = v; } }
      if (c.score) this.addScore(c.score(this));
      if (c.bonus) this.bonus += c.bonus(this);
      if (a.light) for (const k in a.light) { if (a.light[k] !== 'off') this.progress += 0.3; this.setLight(k, a.light[k]); }
      if (a.show && (!this.quiet || a.show.includes('rand(') || a.sub?.includes('rand('))) this.show(this.tpl(a.show), a.sub && this.tpl(a.sub), a.ms, a.fx); // dice are rolled even when nobody looks, so that seeds stay true
      if (a.sound) this.push({ t: 'sound', name: a.sound });
      if (a.lightshow) this.push({ t: 'lightshow', kind: a.lightshow });
      if (a.shake) this.push({ t: 'shake', n: a.shake });
      if (a.magnet) for (const k in a.magnet) { const i = this.T.byId.get(k), m = w.mags.find((q) => q.part === i), v = a.magnet[k]; if (m) { m.on = v !== 'off' && v !== 0; m.until = typeof v === 'number' && v > 0 ? w.time + v / 1000 : 0; if (m.on) this.fxAt('magnet', m.x, m.y, 0, 1000, m.part); } }
      if (c.disc) for (const [k, e] of c.disc) { const i = this.T.byId.get(k), d = w.discs.find((q) => q.part === i); if (d) d.target = (e(this) * Math.PI) / 30; }
      if (c.timer) for (const [k, e] of c.timer) { const s = e(this); if (s > 0) this.timers.set(k, w.time + s); else this.timers.delete(k); }
      if (c.save) this.save(c.save(this));
      if (a.extraBall) { this.extraBalls++; this.progress += 20; this.push({ t: 'game', what: 'extraBall' }); }
      if (a.reset) { this.resets.delete(a.reset); this.resetBank(a.reset); }
      if (a.lock) this.lock(a.lock);
      if (a.release) this.release(a.release);
      if (c.mb) this.startMultiball(Math.min(6, c.mb(this)));
      if (a.emit) this.dispatch(a.emit);
    }
  }
  private tpl(s: string) { return s.replace(/\{([^}]+)\}/g, (_, e) => { try { return fmt(compileExpr(e)(this)); } catch { return '?'; } }); }
  private holeOf(id: string) { const i = this.T.byId.get(id); return this.world.holes.findIndex((h) => h.part === i); }
  private lock(id: string) {
    const h = this.holeOf(id); let any = false;
    for (const b of this.world.balls) if (b.mode === 2 && b.hole === h && !b.locked) { b.locked = true; any = true; }
    if (any) { this.progress += 12; if (this.inPlay() === 0) { this.pending++; this.launchAt = Math.max(this.launchAt, this.world.time + 1.4); this.save(8); } }
  }
  private release(id: string) { const h = this.holeOf(id); let n = 0; for (const b of this.world.balls) if (b.locked && b.hole === h) { b.locked = false; b.holeT = -0.45 * n++; } }
  private startMultiball(n: number) {
    let k = 0; for (const b of this.world.balls) if (b.locked) { b.locked = false; b.holeT = -0.5 * k++ - 0.3; }
    const need = n - this.inPlay(); if (need > 0) { this.pending += need; this.launchAt = Math.max(this.launchAt, this.world.time + 0.8); }
    if (!this.multiball && n > 1) { this.multiball = true; this.progress += 25; this.push({ t: 'game', what: 'multiball' }); }
    this.save(12);
  }
}

export function fmt(n: number) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
