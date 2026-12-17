// One game of pinball: physics + the table's rules + balls, bonus, ball save, tilt.
// Pure and deterministic: (table, seed, inputs) → the same game, every time, anywhere.
import { commas, compileExpr, compileText, ExprError, type Fn, type Scope } from './expr';
import { BALL_R, type Layout } from './layout';
import type { ActionSpec, LightSpec, LightState } from './spec';
import { BallState, DT, Ev, World, type Ball } from './world';

export type Phase = 'ready' | 'play' | 'bonus' | 'over';

/** Things the presentation layer reacts to. The simulation never reads these. */
export type Fx =
  | { k: 'hit'; el: number; part: number; x: number; y: number; z: number; v: number; main: boolean; ev: Ev }
  | { k: 'bounce'; el: number; col: number; x: number; y: number; z: number; v: number }
  | { k: 'flip'; side: 'left' | 'right'; down: boolean }
  | { k: 'launch'; power: number; auto: boolean }
  | { k: 'serve' } | { k: 'drain' } | { k: 'saved' } | { k: 'ballStart'; ball: number } | { k: 'gameStart' } | { k: 'gameOver'; score: number }
  | { k: 'bonus'; amount: number; x: number; total: number }
  | { k: 'say'; text: string; sub?: string; secs: number; big: boolean }
  | { k: 'sound'; name: string } | { k: 'music'; track: string }
  | { k: 'flash'; els: number[] | null; times: number } | { k: 'show'; name: string }
  | { k: 'prop'; el: number } | { k: 'shake'; amount: number } | { k: 'magnet'; el: number; secs: number }
  | { k: 'score'; n: number } | { k: 'setHit'; el: number; complete: boolean } | { k: 'multiball'; on: boolean; n: number }
  | { k: 'nudge'; x: number; y: number } | { k: 'tiltWarning'; n: number } | { k: 'tilt' } | { k: 'escaped' };

const LIGHT_STATES: LightState[] = ['off', 'on', 'blink', 'fast', 'pulse'];
export const lightName = (n: number) => LIGHT_STATES[n];
type Act = (g: Game) => void;
interface CRule { cond: Fn<Game> | null; do: Act[]; else: Act[] }

/** Rules compiled against a layout. Shared by every Game on the same table. */
export class Program {
  readonly L: Layout;
  readonly errors: string[] = [];
  vars = ['mult', 'bonusX', 'bonus']; varInit = [1, 1, 0]; perBall = new Set([0, 1, 2]);
  timers: string[] = [];
  lights: number[] = []; // element index per light
  lightOf = new Map<string, number>();
  colors: string[] = [];
  sets: { name: string; members: number[]; lights: number[]; laneChange: boolean; autoReset: boolean; full: number }[] = [];
  setOf: number[][] = [];
  events = new Map<string, number>();
  rules: CRule[][] = [];
  elMain: number[] = []; elEnter: number[] = []; elExit: number[] = []; elOut: number[] = []; elDone: number[] = []; elParts: number[][] = [];
  setHit: number[] = []; setDone: number[] = []; timerEnd: number[] = [];
  base: number[] = [];
  bonusFn: Fn<Game>;
  goals: { cond: Fn<Game> | null; text: (g: Game) => string; progress: Fn<Game> | null }[] = [];
  scope: Scope<Game>;
  /** A light called `shootAgain` follows the ball save by itself. */
  saveLight = -1;

  ev(name: string) { let i = this.events.get(name); if (i === undefined) { i = this.events.size; this.events.set(name, i); this.rules.push([]); } return i; }

  constructor(L: Layout) {
    this.L = L; const R = L.spec.rules ?? { on: [] };
    const err = (w: string, e: unknown) => { this.errors.push(`${w}: ${e instanceof ExprError ? e.message : String((e as Error)?.message ?? e)}`); };
    for (const n of ['game.start', 'ball.start', 'ball.launch', 'ball.drain', 'ball.saved', 'multiball.start', 'multiball.end', 'tilt', 'game.over']) this.ev(n);
    L.els.forEach((e, i) => {
      const id = e.id ?? `_${i}`;
      this.elMain.push(this.ev(id));
      this.elEnter.push(e.type === 'ramp' || e.type === 'spinner' ? this.ev(id + '.enter') : -1);
      this.elExit.push(e.type === 'ramp' ? this.ev(id + '.exit') : -1);
      this.elOut.push(e.type === 'kicker' ? this.ev(id + '.out') : -1);
      this.elDone.push(e.type === 'drops' ? this.ev(id + '.complete') : -1);
      this.elParts.push(e.type === 'drops' ? Array.from({ length: e.count }, (_, k) => this.ev(`${id}.${k + 1}`)) : []);
      if (e.type === 'light') { this.lightOf.set(id, this.lights.length); this.lights.push(i); }
      this.setOf.push([]);
    });
    this.saveLight = this.lightOf.get('shootAgain') ?? -1;
    for (const [k, v] of Object.entries(R.vars ?? {})) { const i = this.vars.indexOf(k); if (i >= 0) this.varInit[i] = v; else { this.vars.push(k); this.varInit.push(v); } }
    for (const k of R.perBall ?? []) { const i = this.vars.indexOf(k); if (i < 0) err('perBall', `unknown var "${k}"`); else this.perBall.add(i); }
    for (const [name, s] of Object.entries(R.sets ?? {})) {
      const members = (s.members ?? []).map((m) => L.index.get(m) ?? -1), lights = (s.lights ?? []).map((l) => this.lightOf.get(l) ?? -1);
      (s.members ?? []).forEach((m, i) => { if (members[i] < 0) err(`set "${name}"`, `no element "${m}"`); });
      (s.lights ?? []).forEach((m, i) => { if (lights[i] < 0) err(`set "${name}"`, `no light "${m}"`); });
      const si = this.sets.length;
      members.forEach((m) => { if (m >= 0) this.setOf[m].push(si); });
      this.sets.push({ name, members, lights, laneChange: !!s.laneChange, autoReset: s.autoReset !== false, full: (1 << members.length) - 1 });
      this.setHit.push(this.ev(name)); this.setDone.push(this.ev(name + '.complete'));
    }
    const walk = (acts: ActionSpec[] | undefined, f: (a: any) => void) => { for (const a of acts ?? []) { f(a); if ('if' in a) { walk(a.do, f); walk(a.else, f); } } };
    for (const r of R.on ?? []) for (const list of [r.do, r.else]) walk(list, (a) => {
      if (a.timer && !this.timers.includes(a.timer)) this.timers.push(a.timer);
      if (a.event) this.ev(a.event);
    });
    this.timerEnd = this.timers.map((t) => this.ev(t + '.end'));

    const builtin: Record<string, Fn<Game>> = {
      score: (g) => g.score, ball: (g) => g.ballNo, balls: (g) => g.world.count() + g.pending, multiball: (g) => (g.multiball ? 1 : 0),
      time: (g) => g.world.tick * DT, saving: (g) => (g.saveUntil > g.world.tick ? 1 : 0), value: (g) => g.lastSpeed,
    };
    this.scope = {
      rand: (g) => g.world.rng.next(),
      name: (id) => {
        const v = this.vars.indexOf(id); if (v >= 0) return (g) => g.vars[v];
        if (builtin[id]) return builtin[id];
        const [ns, key] = id.split('.');
        if (key) {
          if (ns === 'lit') { const l = this.lightOf.get(key); if (l !== undefined) return (g) => (g.ls[l] ? 1 : 0); }
          if (ns === 'timer') { const t = this.timers.indexOf(key); if (t >= 0) return (g) => Math.max(0, (g.timers[t] - g.world.tick) * DT); }
          if (ns === 'hits') { const e = L.index.get(key); if (e !== undefined) return (g) => g.hits[e]; }
          if (ns === 'set') { const s = this.sets.findIndex((q) => q.name === key); if (s >= 0) return (g) => { let n = 0, m = g.masks[s]; while (m) { n += m & 1; m >>= 1; } return n; }; }
          if (ns === 'down') { const e = L.index.get(key); if (e !== undefined && L.els[e].type === 'drops') { const c = (L.els[e] as any).count; return (g) => c - g.world.dropsUp(e); } }
          if (ns === 'held') { const e = L.index.get(key); if (e !== undefined) return (g) => (g.world.heldAt(e) ? 1 : 0); }
        }
        return null;
      },
    };
    const ex = (w: string, s: number | string | undefined, dflt = 0): Fn<Game> => { if (s === undefined) return () => dflt; try { return compileExpr(s, this.scope); } catch (e) { err(w, e); return () => dflt; } };
    const tx = (w: string, s: string) => { try { return compileText(s, this.scope); } catch (e) { err(w, e); return () => s; } };
    const elId = (w: string, id: string, type?: string) => { const i = L.index.get(id); if (i === undefined) { err(w, `no element "${id}"`); return -1; } if (type && L.els[i].type !== type) err(w, `"${id}" is a ${L.els[i].type}, not a ${type}`); return i; };
    const colorId = (c?: string) => { if (!c) return 0; let i = this.colors.indexOf(c); if (i < 0) { i = this.colors.length; this.colors.push(c); } return i + 1; };

    const act = (w: string, a0: ActionSpec): Act => {
      const a = a0 as any; const keys = Object.keys(a);
      if ('if' in a) { const c = ex(w, a.if), d = (a.do ?? []).map((x: ActionSpec) => act(w, x)), e = (a.else ?? []).map((x: ActionSpec) => act(w, x)); return (g) => { for (const f of c(g) ? d : e) f(g); }; }
      if ('score' in a) { const f = ex(w, a.score); return (g) => g.addScore(f(g)); }
      if ('bonus' in a) { const f = ex(w, a.bonus); return (g) => { g.vars[2] += f(g); }; }
      if ('set' in a || 'add' in a) {
        const list = Object.entries((a.set ?? a.add) as Record<string, number | string>).map(([k, v]) => { const i = this.vars.indexOf(k); if (i < 0) err(w, `unknown var "${k}" (declare it in rules.vars)`); return { i, f: ex(w, v) }; }).filter((q) => q.i >= 0);
        return 'set' in a ? (g) => { for (const q of list) g.vars[q.i] = q.f(g); } : (g) => { for (const q of list) g.vars[q.i] += q.f(g); };
      }
      if ('light' in a) {
        const ids = (Array.isArray(a.light) ? a.light : [a.light]).map((id: string) => { const l = this.lightOf.get(id); if (l === undefined) err(w, `no light "${id}"`); return l ?? -1; }).filter((l: number) => l >= 0);
        const to = a.to ?? 'on', st = LIGHT_STATES.indexOf(to), c = colorId(a.color), secs = a.for;
        if (to !== 'toggle' && st < 0) err(w, `light state "${to}"? use off, on, blink, fast, pulse or toggle`);
        return (g) => { for (const l of ids) g.setLight(l, to === 'toggle' ? (g.ls[l] ? 0 : 1) : st, c, secs); };
      }
      if ('say' in a) { const f = tx(w, a.say), s = a.sub ? tx(w, a.sub) : null, secs = a.secs ?? (a.big ? 2.4 : 1.6); return (g) => { if (g.fx) g.fx.push({ k: 'say', text: f(g), sub: s?.(g), secs, big: !!a.big }); }; }
      if ('sound' in a) return (g) => { g.fx?.push({ k: 'sound', name: a.sound }); };
      if ('music' in a) return (g) => { g.fx?.push({ k: 'music', track: a.music }); };
      if ('kick' in a) { const i = elId(w, a.kick, 'kicker'); return (g) => g.world.release(i); }
      if ('reset' in a) {
        const s = this.sets.findIndex((q) => q.name === a.reset);
        if (s >= 0) return (g) => g.clearSet(s);
        const i = elId(w, a.reset, 'drops'); return (g) => g.world.resetDrops(i);
      }
      if ('multiball' in a) { const f = ex(w, a.multiball); return (g) => g.startMultiball(f(g), a.save ?? 12); }
      if ('ballsave' in a) { const f = ex(w, a.ballsave); return (g) => { g.saveUntil = Math.max(g.saveUntil, g.world.tick + f(g) / DT); }; }
      if ('timer' in a) { const t = this.timers.indexOf(a.timer), f = ex(w, a.secs, 10); return (g) => { g.timers[t] = g.world.tick + f(g) / DT; }; }
      if ('stop' in a) { const t = this.timers.indexOf(a.stop); if (t < 0) err(w, `no timer "${a.stop}"`); return (g) => { if (t >= 0) g.timers[t] = 0; }; }
      if ('flash' in a) { const els = a.flash === 'all' ? null : (Array.isArray(a.flash) ? a.flash : [a.flash]).map((id: string) => elId(w, id)).filter((i: number) => i >= 0); return (g) => { g.fx?.push({ k: 'flash', els, times: a.times ?? 3 }); }; }
      if ('show' in a) return (g) => { g.fx?.push({ k: 'show', name: a.show }); };
      if ('magnet' in a) { const i = elId(w, a.magnet, 'magnet'), f = ex(w, a.secs, 1.5); return (g) => { const s = f(g); g.world.magnetOn(i, s); g.fx?.push({ k: 'magnet', el: i, secs: s }); }; }
      if ('open' in a) { const i = elId(w, a.open); return (g) => { if (i >= 0) g.world.setEnabled(i, false); }; }
      if ('close' in a) { const i = elId(w, a.close); return (g) => { if (i >= 0) g.world.setEnabled(i, true); }; }
      if ('prop' in a) { const i = elId(w, a.prop); return (g) => { g.fx?.push({ k: 'prop', el: i }); }; }
      if ('shake' in a) return (g) => { g.fx?.push({ k: 'shake', amount: a.shake }); };
      if ('event' in a) { const e = this.ev(a.event); return (g) => g.fire(e); }
      err(w, `unknown action ${JSON.stringify(keys)}`); return () => {};
    };
    (R.on ?? []).forEach((r, i) => {
      const w = `rules.on[${i}] (${Array.isArray(r.on) ? r.on.join(', ') : r.on})`;
      const c: CRule = { cond: r.if !== undefined ? ex(w, r.if, 1) : null, do: (r.do ?? []).map((a) => act(w, a)), else: (r.else ?? []).map((a) => act(w, a)) };
      for (const name of Array.isArray(r.on) ? r.on : [r.on]) {
        const e = this.events.get(name);
        if (e === undefined) err(w, `no such event "${name}"`); else this.rules[e].push(c);
      }
    });
    const BASE: Record<string, number> = { bumper: 100, sling: 10, target: 500, drops: 500, rollover: 100, spinner: 100, kicker: 1000, ramp: 2000 };
    this.base = L.els.map((e, i) => (this.rules[this.elMain[i]].length || this.elParts[i].some((p) => this.rules[p].length) ? 0 : BASE[e.type] ?? 0));
    this.bonusFn = ex('rules.bonus', R.bonus, 0);
    (R.goals ?? []).forEach((q, i) => this.goals.push({ cond: q.if !== undefined ? ex(`goals[${i}]`, q.if) : null, text: tx(`goals[${i}]`, q.text), progress: q.progress !== undefined ? ex(`goals[${i}]`, q.progress) : null }));
  }
}

export interface GameOptions { balls?: number; fx?: boolean; autoPlunge?: boolean }

export class Game {
  readonly L: Layout; readonly P: Program; readonly world: World;
  fx: Fx[] | null;
  score = 0; ballNo = 1; ballsTotal: number; drained = 0; phase: Phase = 'ready';
  vars: Float64Array; timers: Float64Array; hits: Int32Array; masks: Int32Array;
  ls: Uint8Array; lc: Uint8Array; lu: Float64Array; lp: Uint8Array;
  saveUntil = 0; pending = 0; nextServe = 0; autos = 0; multiball = false;
  laneT = 0; pull = 0; phaseT = 0; tiltMeter = 0; warnings = 0; tilted = false; bonusAmt = 0;
  lastSpeed = 0;
  autoPlunge: boolean;
  inLeft = false; inRight = false; inPlunge = false;
  private depth = 0;

  constructor(P: Program, readonly seed: number | string, o: GameOptions = {}) {
    this.P = P; this.L = P.L; this.world = new World(P.L, seed);
    this.fx = o.fx === false ? null : [];
    this.autoPlunge = !!o.autoPlunge;
    this.ballsTotal = Math.max(1, Math.floor(o.balls ?? P.L.spec.balls ?? 3));
    this.vars = Float64Array.from(P.varInit); this.timers = new Float64Array(P.timers.length);
    this.hits = new Int32Array(P.L.els.length); this.masks = new Int32Array(P.sets.length);
    const n = P.lights.length;
    this.ls = new Uint8Array(n); this.lc = new Uint8Array(n); this.lu = new Float64Array(n); this.lp = new Uint8Array(n);
    P.lights.forEach((el, i) => { this.ls[i] = Math.max(0, LIGHT_STATES.indexOf((P.L.els[el] as LightSpec).state ?? 'off')); });
    this.world.listen = (ev, el, part, b, v) => this.onWorld(ev, el, part, b, v);
    this.fx?.push({ k: 'gameStart' });
    this.fire(P.events.get('game.start')!);
    this.startBall();
  }

  // ------------------------------------------------------------ snapshot
  snapSize() { return this.world.snapSize() + 32 + this.vars.length + this.timers.length + this.hits.length + this.masks.length + this.ls.length * 4; }
  save(a: Float64Array) {
    let o = this.world.save(a, 0);
    for (const v of [this.score, this.ballNo, this.drained, ['ready', 'play', 'bonus', 'over'].indexOf(this.phase), this.saveUntil, this.pending, this.nextServe, this.autos, this.multiball ? 1 : 0,
      this.laneT, this.pull, this.phaseT, this.tiltMeter, this.warnings, this.tilted ? 1 : 0, this.bonusAmt, this.inLeft ? 1 : 0, this.inRight ? 1 : 0, this.inPlunge ? 1 : 0, this.lastSpeed]) a[o++] = v;
    for (const q of [this.vars, this.timers, this.hits, this.masks, this.ls, this.lc, this.lu, this.lp]) { a.set(q, o); o += q.length; }
  }
  load(a: Float64Array) {
    let o = this.world.load(a, 0);
    this.score = a[o++]; this.ballNo = a[o++]; this.drained = a[o++]; this.phase = (['ready', 'play', 'bonus', 'over'] as Phase[])[a[o++]]; this.saveUntil = a[o++]; this.pending = a[o++]; this.nextServe = a[o++]; this.autos = a[o++]; this.multiball = a[o++] > 0;
    this.laneT = a[o++]; this.pull = a[o++]; this.phaseT = a[o++]; this.tiltMeter = a[o++]; this.warnings = a[o++]; this.tilted = a[o++] > 0; this.bonusAmt = a[o++]; this.inLeft = a[o++] > 0; this.inRight = a[o++] > 0; this.inPlunge = a[o++] > 0; this.lastSpeed = a[o++];
    for (const q of [this.vars, this.timers, this.hits, this.masks, this.ls, this.lc, this.lu, this.lp]) for (let i = 0; i < q.length; i++) q[i] = a[o++];
  }

  // ------------------------------------------------------------ input
  flip(side: 'left' | 'right', down: boolean) {
    if ((side === 'left' ? this.inLeft : this.inRight) === down) return;
    if (side === 'left') this.inLeft = down; else this.inRight = down;
    if (this.tilted || this.phase === 'over') { this.world.setFlipper(side, false); return; }
    this.world.setFlipper(side, down);
    this.fx?.push({ k: 'flip', side, down });
    if (down) this.P.sets.forEach((s, i) => {
      if (!s.laneChange || !this.masks[i]) return;
      const n = s.members.length, m = this.masks[i];
      this.masks[i] = (side === 'right' ? (m << 1) | (m >> (n - 1)) : (m >> 1) | ((m & 1) << (n - 1))) & s.full;
      this.showSet(i);
    });
  }
  plunge(down: boolean) {
    if (this.inPlunge && !down && this.pull > 0) { this.launch(this.pull, false); this.pull = 0; }
    this.inPlunge = down;
  }
  nudge(x: number, y: number) {
    if (this.tilted || this.phase === 'over') return;
    this.world.nudgeX += x * 9000; this.world.nudgeY += y * 9000;
    this.fx?.push({ k: 'nudge', x, y });
    this.tiltMeter += 1;
    if (this.tiltMeter > 2.3) {
      this.tiltMeter = 0.6; this.warnings++;
      if (this.warnings > 2) { this.tilted = true; this.world.flippersDead = true; this.saveUntil = 0; this.fx?.push({ k: 'tilt' }); this.fire(this.P.events.get('tilt')!); }
      else this.fx?.push({ k: 'tiltWarning', n: this.warnings });
    }
  }
  launch(power: number, auto: boolean) {
    const l = this.L.lane; if (!l) return;
    let any = false;
    for (const b of this.world.balls) if (this.world.inLane(b)) {
      b.vy = -l.speed * (0.28 + 0.72 * Math.min(1, power)) * (1 + 0.012 * this.world.rng.tri()); any = true; b.stillT = 0;
    }
    if (!any) return;
    this.fx?.push({ k: 'launch', power, auto });
    if (this.phase === 'ready') {
      this.phase = 'play';
      this.saveUntil = Math.max(this.saveUntil, this.world.tick + (this.L.spec.rules?.ballSave ?? 8) / DT);
      this.fire(this.P.events.get('ball.launch')!);
    }
  }

  // ------------------------------------------------------------ one millisecond
  step() {
    if (this.phase === 'over') return;
    const w = this.world;
    w.step();
    const now = w.tick;
    if (this.inPlunge && this.phase !== 'bonus') this.pull = Math.min(1, this.pull + DT / 0.85);
    if (this.P.saveLight >= 0 && (now & 31) === 0) { const on = this.phase !== 'bonus' && (this.phase === 'ready' || this.saveUntil > now); this.ls[this.P.saveLight] = on ? (this.saveUntil > now && this.saveUntil - now < 3000 ? 3 : 2) : 0; }
    if (this.tiltMeter > 0) this.tiltMeter = Math.max(0, this.tiltMeter - DT * 0.75);
    for (let i = 0; i < this.timers.length; i++) if (this.timers[i] && now >= this.timers[i]) { this.timers[i] = 0; this.fire(this.P.timerEnd[i]); }
    if ((now & 15) === 0) for (let i = 0; i < this.lu.length; i++) if (this.lu[i] && now >= this.lu[i]) { this.lu[i] = 0; this.ls[i] = this.lp[i]; }
    // serving
    if (this.pending > 0 && now >= this.nextServe) {
      const l = this.L.lane;
      let busy = false;
      if (l) for (const b of w.balls) if (b.state && b.x > l.left && b.y > 300) busy = true;
      if (!busy) {
        const ok = l ? w.addBall(l.x, l.plungerY - BALL_R - 0.5) : w.addBall(this.L.W / 2 + w.rng.tri() * 30, 60);
        if (ok) { this.pending--; this.nextServe = now + 700; this.laneT = 0; this.fx?.push({ k: 'serve' }); if (!l) this.phase = 'play'; }
      }
    }
    // automatic plunger
    if (this.autos > 0 || this.autoPlunge) {
      let waiting = false;
      for (const b of w.balls) if (w.inLane(b)) waiting = true;
      if (waiting) { if (++this.laneT > 450) { this.laneT = 0; if (this.autos > 0) this.autos--; this.launch(0.86 + 0.14 * w.rng.next(), true); } } else this.laneT = 0;
    } else if (this.phase === 'play' && !this.inPlunge) { // a ball fell back into the lane: the machine sends it on
      let waiting = false;
      for (const b of w.balls) if (w.inLane(b)) waiting = true;
      if (waiting) { if (++this.laneT > 1500) { this.laneT = 0; this.launch(0.95, true); } } else this.laneT = 0;
    }
    if (this.multiball && this.pending === 0 && w.count() <= 1) { this.multiball = false; this.fx?.push({ k: 'multiball', on: false, n: 1 }); this.fire(this.P.events.get('multiball.end')!); }
    if (this.phase === 'play' && this.pending === 0 && w.count() === 0) this.endBall();
    else if (this.phase === 'bonus' && now >= this.phaseT) {
      this.score += this.bonusAmt; this.bonusAmt = 0;
      if (this.ballNo >= this.ballsTotal) { this.phase = 'over'; this.fire(this.P.events.get('game.over')!); this.fx?.push({ k: 'gameOver', score: this.score }); }
      else { this.ballNo++; this.startBall(); }
    }
  }

  private startBall() {
    this.phase = 'ready'; this.tilted = false; this.world.flippersDead = false; this.warnings = 0; this.tiltMeter = 0; this.saveUntil = 0; this.multiball = false; this.autos = 0;
    this.P.perBall.forEach((i) => { this.vars[i] = this.P.varInit[i]; });
    this.pending = 1; this.nextServe = this.world.tick + 350; this.laneT = 0;
    this.fx?.push({ k: 'ballStart', ball: this.ballNo });
    this.fire(this.P.events.get('ball.start')!);
  }
  private endBall() {
    this.drained++;
    this.fx?.push({ k: 'drain' });
    this.fire(this.P.events.get('ball.drain')!);
    const x = this.vars[1], base = this.tilted ? 0 : Math.max(0, Math.round(this.P.bonusFn(this) + this.vars[2]));
    this.bonusAmt = base * x; this.phase = 'bonus'; this.phaseT = this.world.tick + (base > 0 ? 2600 : 1200);
    this.fx?.push({ k: 'bonus', amount: base, x, total: this.bonusAmt });
  }

  // ------------------------------------------------------------ rules
  fire(e: number) {
    if (e < 0 || this.depth > 8) return;
    if (this.tilted && e !== this.P.events.get('ball.drain') && e !== this.P.events.get('ball.start')) return;
    this.depth++;
    for (const r of this.P.rules[e]) for (const f of !r.cond || r.cond(this) ? r.do : r.else) f(this);
    this.depth--;
  }
  addScore(n: number) { if (this.tilted) return; n = Math.round((n * this.vars[0]) / 10) * 10; if (n) { this.score += n; this.fx?.push({ k: 'score', n }); } }
  setLight(l: number, st: number, color = 0, secs?: number) {
    if (secs) { if (!this.lu[l]) this.lp[l] = this.ls[l]; this.lu[l] = this.world.tick + secs / DT; } else { if (this.lu[l]) { this.lp[l] = st; if (color) this.lc[l] = color; return; } }
    this.ls[l] = st; if (color) this.lc[l] = color; else if (!secs && st === 0) this.lc[l] = 0;
  }
  private showSet(i: number) { const s = this.P.sets[i]; s.lights.forEach((l, k) => { if (l >= 0) { this.lu[l] = 0; this.ls[l] = (this.masks[i] >> k) & 1; } }); }
  clearSet(i: number) { this.masks[i] = 0; this.showSet(i); }
  startMultiball(n: number, save: number) {
    const have = this.world.count() + this.pending, add = Math.min(6, Math.floor(n)) - have;
    this.saveUntil = Math.max(this.saveUntil, this.world.tick + save / DT);
    if (add > 0) { this.pending += add; this.autos += add; this.nextServe = this.world.tick + 300; }
    if (!this.multiball) { this.multiball = true; this.fx?.push({ k: 'multiball', on: true, n }); this.fire(this.P.events.get('multiball.start')!); }
  }

  private onWorld(ev: Ev, el: number, part: number, b: Ball, v: number) {
    const P = this.P, fx = this.fx;
    if (this.phase === 'ready' && el >= 0 && ev !== Ev.Bounce) { /* lane switches before launch */ }
    switch (ev) {
      case Ev.Hit: {
        this.lastSpeed = Math.round(v);
        fx?.push({ k: 'hit', el, part, x: b.x, y: b.y, z: b.z, v, main: true, ev });
        if (this.tilted) return;
        this.hits[el]++;
        if (P.base[el]) this.addScore(P.base[el]);
        for (const s of P.setOf[el]) {
          const S = P.sets[s], k = S.members.indexOf(el), bit = 1 << k;
          if (this.masks[s] & bit) continue;
          this.masks[s] |= bit; const done = this.masks[s] === S.full;
          this.showSet(s); fx?.push({ k: 'setHit', el, complete: done });
          this.fire(P.setHit[s]);
          if (done) {
            if (S.autoReset) { this.masks[s] = 0; S.lights.forEach((l) => { if (l >= 0) { this.lu[l] = 0; this.ls[l] = 0; this.setLight(l, 3, 0, 1); } }); }
            this.fire(P.setDone[s]);
          }
        }
        if (P.elParts[el].length) this.fire(P.elParts[el][part]);
        this.fire(P.elMain[el]);
        return;
      }
      case Ev.Enter: fx?.push({ k: 'hit', el, part, x: b.x, y: b.y, z: b.z, v, main: false, ev }); this.fire(P.elEnter[el]); return;
      case Ev.Exit: fx?.push({ k: 'hit', el, part, x: b.x, y: b.y, z: b.z, v, main: false, ev }); this.fire(P.elExit[el]); return;
      case Ev.Out: fx?.push({ k: 'hit', el, part, x: b.x, y: b.y, z: b.z, v, main: false, ev }); this.fire(P.elOut[el]); return;
      case Ev.Drop: fx?.push({ k: 'hit', el, part, x: 0, y: 0, z: 0, v, main: false, ev }); return;
      case Ev.Complete: {
        fx?.push({ k: 'hit', el, part: -1, x: 0, y: 0, z: 0, v, main: false, ev });
        this.fire(P.elDone[el]);
        const d = this.L.els[el] as any, t = d.resetAfter ?? 0.8; if (t >= 0) this.world.resetDrops(el, t);
        return;
      }
      case Ev.Bounce: fx?.push({ k: 'bounce', el, col: part, x: b.x, y: b.y, z: b.z, v }); return;
      case Ev.BallBall: fx?.push({ k: 'bounce', el: -2, col: -9, x: b.x, y: b.y, z: b.z, v }); return;
      case Ev.Drain:
        if (this.world.tick < this.saveUntil + 1200 && !this.tilted && this.saveUntil > 0) {
          this.pending++; this.autos++; this.nextServe = Math.max(this.nextServe, this.world.tick + 500);
          fx?.push({ k: 'saved' }); if (!this.multiball) { this.saveUntil = 0; this.fire(P.events.get('ball.saved')!); }
        }
        return;
      case Ev.Escape: case Ev.Rescue:
        this.pending++; this.autos++; this.nextServe = this.world.tick + 400;
        if (ev === Ev.Escape) fx?.push({ k: 'escaped' });
        return;
    }
  }

  goal(): { text: string; progress: number | null } | null {
    for (const q of this.P.goals) if (!q.cond || q.cond(this)) return { text: q.text(this), progress: q.progress ? Math.max(0, Math.min(1, q.progress(this))) : null };
    return null;
  }
  get seconds() { return Math.round(this.world.tick) / 1000; }
  ballsInPlay() { return this.world.count(); }
  scoreText() { return commas(this.score); }
  heldBall() { return this.world.balls.some((b) => b.state === BallState.Held); }
}
