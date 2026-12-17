// Rules and scoring on top of the physics World. Everything table-specific comes from the
// JSON: element scores, lamps, and the event -> action rules.
import { hypot } from './dmath.ts';
import { FREE, HELD, PLUNGER, World, TICK, type Ball, type Ev } from './physics.ts';
import type { Compiled } from './table.ts';
import type { Action, Condition, RuleDef } from './types.ts';

export type Phase = 'ready' | 'play' | 'bonus' | 'over';

export type Fx =
  | { t: 'msg'; text: string; sub?: string; big?: boolean }
  | { t: 'show'; name: string }
  | { t: 'sound'; name: string }
  | { t: 'points'; n: number; x: number; y: number }
  | { t: 'ev'; e: Ev }
  | { t: 'lit'; id: string };

const DEFAULT_SCORES = {
  bumper: 1000,
  sling: 250,
  target: 2500,
  drop: 3000,
  rollover: 2000,
  spinner: 500,
  saucer: 5000,
  ramp: 15000,
  sensor: 0,
  orbit: 8000,
};

export class Game {
  t: Compiled;
  world: World;
  seed: number;
  phase: Phase = 'ready';
  score = 0;
  ballNo = 1;
  ballsPerGame: number;
  extraBalls = 0;
  multiplier = 1;
  bonusCount = 0;
  vars: Record<string, number> = {};
  lamps: Record<string, number> = {}; // 0 off, 1 on, 2 blinking
  lit: Record<string, boolean> = {}; // rollovers / targets currently lit
  modes: Record<string, number> = {};
  dropReset: { bank: string; t: number }[] = [];
  ballSaveT = 0;
  saveArmed = false;
  locked = 0;
  multiball = false;
  toServe = 0;
  serveT = 0;
  bonusT = 0;
  drained = 0;
  jackpot = 0;
  combo = 0;
  comboT = 0;
  skill = -1; // rollover index lit for the skill shot
  skillT = 0;
  tiltMeter = 0;
  tilted = false;
  lastOrbit: Record<number, { s: number; t: number }> = {};
  extraAwarded = false;
  autoLaunch = false; // headless and attract play launch by themselves
  fx: Fx[] = [];
  quiet = false;
  tally: Record<string, number> = {}; // how often each thing has been hit
  private depth = 0;

  constructor(t: Compiled, seed: number, opts?: { balls?: number }) {
    this.t = t;
    this.seed = seed;
    this.world = new World(t, seed);
    this.ballsPerGame = opts?.balls ?? t.def.game?.balls ?? 3;
    this.startBall();
  }

  get time(): number {
    return this.world.time;
  }

  clone(): Game {
    const g = Object.create(Game.prototype) as Game;
    Object.assign(g, this);
    g.world = this.world.clone();
    g.vars = { ...this.vars };
    g.lamps = { ...this.lamps };
    g.lit = { ...this.lit };
    g.modes = { ...this.modes };
    g.dropReset = this.dropReset.map((d) => ({ ...d }));
    g.lastOrbit = { ...this.lastOrbit };
    g.tally = { ...this.tally };
    g.fx = [];
    g.quiet = true;
    return g;
  }

  private push(f: Fx) {
    if (!this.quiet) this.fx.push(f);
  }

  private say(text: string, sub?: string, big?: boolean) {
    this.push({ t: 'msg', text, sub, big });
  }

  // ---- ball lifecycle ----

  private startBall() {
    this.phase = 'ready';
    this.bonusCount = 0;
    this.multiplier = 1;
    this.tilted = false;
    this.tiltMeter = 0;
    this.saveArmed = true;
    this.ballSaveT = 0;
    this.combo = 0;
    this.world.addBall();
    const group = this.t.def.game?.skillShot?.group;
    this.skill = -1;
    if (group) {
      const idx = this.t.rollovers.map((r, i) => (r.group === group ? i : -1)).filter((i) => i >= 0);
      if (idx.length) this.skill = idx[Math.floor(this.world.rng.next() * idx.length)];
    }
    this.skillT = 0;
    this.fire('ballStart');
  }

  launch(power: number): boolean {
    if (this.phase === 'over' || this.phase === 'bonus') return false;
    if (!this.world.plunge(power)) return false;
    if (this.phase === 'ready') {
      this.phase = 'play';
      this.skillT = 6;
      this.armSave();
      this.fire('launch');
    }
    return true;
  }

  get ballOnPlunger(): boolean {
    return this.world.balls.some((b) => b.mode === PLUNGER);
  }

  setFlipper(button: 'left' | 'right', on: boolean) {
    if (on && (this.tilted || this.phase === 'over')) return;
    const changed = this.t.flippers.some((f, i) => f.button === button && this.world.flippers[i].on !== on);
    this.world.setFlipper(button, on);
    if (on && changed) this.rotateLanes(button === 'left' ? -1 : 1);
  }

  private rotateLanes(dir: number) {
    const groups = new Map<string, string[]>();
    for (const r of this.t.rollovers) {
      if (!r.group) continue;
      let g = groups.get(r.group);
      if (!g) groups.set(r.group, (g = []));
      g.push(r.id);
    }
    for (const ids of groups.values()) {
      const state = ids.map((id) => !!this.lit[id]);
      ids.forEach((id, i) => (this.lit[id] = state[(i - dir + ids.length) % ids.length]));
    }
  }

  nudge(dx: number, dy: number) {
    if (this.tilted || this.phase !== 'play') return;
    for (const b of this.world.balls) {
      if (b.mode !== FREE) continue;
      b.vx += dx * 140;
      b.vy += dy * 140;
    }
    this.tiltMeter += 1;
    this.push({ t: 'sound', name: 'nudge' });
    if (this.tiltMeter > 3.2) {
      this.tilted = true;
      this.world.setFlipper('left', false);
      this.world.setFlipper('right', false);
      this.say('TILT', 'no bonus', true);
      this.push({ t: 'sound', name: 'tilt' });
    } else if (this.tiltMeter > 2.1) {
      this.say('DANGER', 'careful...');
      this.push({ t: 'sound', name: 'warn' });
    }
  }

  // ---- the tick ----

  step() {
    const w = this.world;
    if (this.phase === 'over') return;
    w.events.length = 0;
    w.step();
    for (let i = 0; i < w.events.length; i++) this.handle(w.events[i]);
    w.events.length = 0;

    if (this.tiltMeter > 0) this.tiltMeter = Math.max(0, this.tiltMeter - 0.6 * TICK);
    if (this.ballSaveT > 0) this.ballSaveT -= TICK;
    if (this.comboT > 0 && (this.comboT -= TICK) <= 0) this.combo = 0;
    if (this.skillT > 0 && (this.skillT -= TICK) <= 0) this.skill = -1;
    for (const m in this.modes) {
      this.modes[m] -= TICK;
      if (this.modes[m] <= 0) {
        delete this.modes[m];
        this.fire(`modeEnd:${m}`);
      }
    }
    for (let i = this.dropReset.length - 1; i >= 0; i--) {
      const d = this.dropReset[i];
      if ((d.t -= TICK) <= 0) {
        this.t.drops.forEach((e, j) => {
          // do not raise a target under a ball
          if (e.bank === d.bank && !w.balls.some((b) => hypot(b.x - e.at[0], b.y - e.at[1]) < 30)) w.dropDown[j] = 0;
        });
        if (this.t.drops.some((e, j) => e.bank === d.bank && w.dropDown[j])) d.t = 0.5;
        else {
          this.dropReset.splice(i, 1);
          this.push({ t: 'sound', name: 'reset' });
        }
      }
    }
    if (this.toServe > 0 && (this.serveT -= TICK) <= 0 && !this.ballOnPlunger) {
      w.addBall(1);
      this.toServe--;
      this.serveT = 0.9;
    }
    // balls served by the machine are launched by it; a player's own plunge that rolls back
    // waits for the player
    if (this.phase === 'play' || this.autoLaunch) {
      const p = w.balls.find((b) => b.mode === PLUNGER && (b.auto || this.autoLaunch));
      if (p) {
        p.holdT += TICK;
        if (p.holdT > 0.7) this.launch(this.phase === 'ready' ? w.rng.range(0.2, 0.9) : w.rng.range(0.55, 0.95));
      }
    }
    if (this.multiball && this.toServe === 0 && w.balls.length <= 1) {
      this.multiball = false;
      this.say('MULTIBALL OVER');
      this.fire('multiballEnd');
    }
    if (this.phase === 'bonus' && (this.bonusT -= TICK) <= 0) this.nextBall();
  }

  private nextBall() {
    if (this.extraBalls > 0) {
      this.extraBalls--;
      this.say('SHOOT AGAIN');
    } else if (this.ballNo >= this.ballsPerGame) {
      this.phase = 'over';
      this.world.setFlipper('left', false);
      this.world.setFlipper('right', false);
      this.say('GAME OVER', this.score.toLocaleString('en-US'), true);
      this.push({ t: 'sound', name: 'gameover' });
      return;
    } else this.ballNo++;
    this.startBall();
  }

  private onDrain() {
    this.drained++;
    if (this.phase !== 'play') return;
    const left = this.world.balls.filter((b) => b.mode !== 4).length + this.toServe;
    if (this.ballSaveT > 0 && !this.tilted) {
      this.toServe++;
      this.serveT = 0.5;
      this.say('BALL SAVED');
      this.push({ t: 'sound', name: 'save' });
      return;
    }
    if (left > 0) return;
    // ball over
    this.multiball = false;
    this.modes = {};
    this.phase = 'bonus';
    this.bonusT = 2.2;
    this.world.kickbackOn = this.t.kickbacks.map(() => false);
    const tilted = this.tilted;
    const bonus = tilted ? 0 : this.bonusCount * (this.t.def.game?.bonusPerSwitch ?? 500) * this.multiplier;
    this.award(bonus, undefined, undefined, true); // may cross the extra-ball score
    this.say(`BONUS ${bonus.toLocaleString('en-US')}`, `${this.bonusCount} switches x ${this.multiplier}`, true);
    this.push({ t: 'sound', name: 'drain' });
    // end-of-ball rules (lamps going out) must run even after a tilt
    this.tilted = false;
    this.fire('drain');
    this.tilted = tilted;
  }

  // ---- events ----

  private award(n: number, x?: number, y?: number, noMultiplier?: boolean) {
    if (this.tilted || !n) return;
    const v = Math.round(noMultiplier ? n : n * (this.multiball ? 2 : 1));
    this.score += v;
    if (x !== undefined && y !== undefined) this.push({ t: 'points', n: v, x, y });
    const at = this.t.def.game?.extraBallAt;
    if (at && !this.extraAwarded && this.score >= at) {
      this.extraAwarded = true;
      this.extraBalls++;
      this.say('EXTRA BALL', undefined, true);
      this.push({ t: 'sound', name: 'extra' });
    }
  }

  private count(key: string) {
    this.tally[key] = (this.tally[key] ?? 0) + 1;
  }

  private handle(e: Ev) {
    this.push({ t: 'ev', e });
    if (e.k === 'bumper' || e.k === 'target' || e.k === 'drop' || e.k === 'rollover' || e.k === 'saucer' || e.k === 'rampExit' || e.k === 'spinner')
      this.count(`${e.k}:${e.i}`);
    const t = this.t;
    const w = this.world;
    switch (e.k) {
      case 'bumper': {
        const b = t.bumpers[e.i];
        this.bonusCount++;
        this.award(b.score ?? DEFAULT_SCORES.bumper, e.x, e.y);
        this.fire('bumper', b.id);
        break;
      }
      case 'sling': {
        const s = t.slings[e.i];
        this.award(s.score ?? DEFAULT_SCORES.sling);
        this.fire('sling', s.id);
        break;
      }
      case 'target': {
        const tg = t.targets[e.i];
        this.bonusCount++;
        this.award(tg.score ?? DEFAULT_SCORES.target, e.x, e.y);
        this.lit[tg.id] = true;
        this.push({ t: 'lit', id: tg.id });
        this.fire('target', tg.id);
        if (tg.bank) {
          const bank = t.targets.filter((q) => q.bank === tg.bank);
          if (bank.every((q) => this.lit[q.id])) {
            bank.forEach((q) => (this.lit[q.id] = false));
            this.fire(`bank:${tg.bank}`);
          }
        }
        break;
      }
      case 'drop': {
        const d = t.drops[e.i];
        this.bonusCount++;
        this.award(d.score ?? DEFAULT_SCORES.drop, e.x, e.y);
        this.fire('drop', d.id);
        if (t.drops.every((q, j) => q.bank !== d.bank || w.dropDown[j])) {
          this.fire(`bank:${d.bank}`);
          if (!this.dropReset.some((r) => r.bank === d.bank)) this.dropReset.push({ bank: d.bank, t: 1.6 });
        }
        break;
      }
      case 'rollover': {
        const r = t.rollovers[e.i];
        this.bonusCount++;
        this.award(r.score ?? DEFAULT_SCORES.rollover, e.x, e.y);
        if (this.skill === e.i && this.skillT > 0) {
          const n = t.def.game?.skillShot?.score ?? 25000;
          this.award(n, e.x, e.y);
          this.say('SKILL SHOT', n.toLocaleString('en-US'), true);
          this.push({ t: 'sound', name: 'skill' });
        }
        this.skill = -1;
        this.lit[r.id] = true;
        this.push({ t: 'lit', id: r.id });
        this.fire('rollover', r.id);
        if (r.group) {
          const g = t.rollovers.filter((q) => q.group === r.group);
          if (g.every((q) => this.lit[q.id])) {
            g.forEach((q) => (this.lit[q.id] = false));
            if (t.def.game?.multiplierGroup === r.group && this.multiplier < 6) {
              this.multiplier++;
              this.say(`BONUS ${this.multiplier}X`);
              this.push({ t: 'sound', name: 'multiplier' });
            }
            this.fire(`group:${r.group}`);
          }
        }
        break;
      }
      case 'spinner': {
        const s = t.spinners[e.i];
        this.award(s.score ?? DEFAULT_SCORES.spinner);
        this.fire('spinner', s.id);
        break;
      }
      case 'saucer': {
        const s = t.saucers[e.i];
        this.bonusCount++;
        this.award(s.score ?? DEFAULT_SCORES.saucer, e.x, e.y);
        this.fire('saucer', s.id, this.world.balls.find((b) => b.id === e.ball));
        break;
      }
      case 'sensor': {
        const s = t.sensors[e.i];
        if (s.score) this.award(s.score);
        this.fire('sensor', s.id);
        const orbits = t.def.game?.orbits ?? [];
        orbits.forEach((o, k) => {
          const end = s.id === o.a ? 0 : s.id === o.b ? 1 : -1;
          if (end < 0) return;
          const prev = this.lastOrbit[k * 8 + (e.ball % 8)];
          if (prev && prev.s !== end && this.time - prev.t < 2.5) {
            delete this.lastOrbit[k * 8 + (e.ball % 8)];
            this.count(`orbit:${k}`);
            this.shot(o.score ?? DEFAULT_SCORES.orbit, e.x, e.y);
            this.fire('orbit', o.id);
          } else this.lastOrbit[k * 8 + (e.ball % 8)] = { s: end, t: this.time };
        });
        break;
      }
      case 'rampExit': {
        const r = t.rails[e.i].def;
        this.bonusCount += 2;
        this.shot(r.score ?? DEFAULT_SCORES.ramp, e.x, e.y);
        this.fire('ramp', r.id);
        break;
      }
      case 'kickback': {
        w.kickbackOn[e.i] = false;
        this.say('KICKBACK');
        this.fire('kickback');
        break;
      }
      case 'drain':
        this.onDrain();
        break;
      case 'escape':
        // should never happen; give the ball back if it does
        this.toServe++;
        this.serveT = 0.5;
        break;
    }
  }

  /** ramps and orbits chain into combos */
  private shot(score: number, x: number, y: number) {
    this.combo = this.comboT > 0 ? Math.min(6, this.combo + 1) : 1;
    this.comboT = 4.5;
    this.award(score, x, y);
    if (this.combo > 1) {
      const n = 5000 * (this.combo - 1);
      this.award(n);
      this.say(`${this.combo}X COMBO`, `+${n.toLocaleString('en-US')}`);
      this.push({ t: 'sound', name: 'combo' });
    }
  }

  // ---- rules ----

  private test(c: Condition): boolean {
    if ('var' in c) {
      const v = this.vars[c.var] ?? 0;
      return (c.gte === undefined || v >= c.gte) && (c.lte === undefined || v <= c.lte) && (c.eq === undefined || v === c.eq);
    }
    if ('lit' in c) return !!this.lamps[c.lit];
    if ('unlit' in c) return !this.lamps[c.unlit];
    if ('mode' in c) return (this.modes[c.mode] ?? 0) > 0;
    if ('noMode' in c) return !((this.modes[c.noMode] ?? 0) > 0);
    if ('multiball' in c) return this.multiball === c.multiball;
    return true;
  }

  fire(kind: string, id?: string, ball?: Ball) {
    if (this.tilted || this.depth > 6) return;
    const rules = this.t.def.rules;
    if (!rules) return;
    const full = id ? `${kind}:${id}` : kind;
    this.depth++;
    // conditions are checked against the state as it was when the event happened
    const run: RuleDef[] = [];
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i];
      if (r.on !== full && r.on !== kind) continue;
      const conds = r.if ? (Array.isArray(r.if) ? r.if : [r.if]) : [];
      if (!conds.every((c) => this.test(c))) continue;
      if (r.every && r.every > 1) {
        const key = `#${i}`;
        this.vars[key] = (this.vars[key] ?? 0) + 1;
        if (this.vars[key] % r.every) continue;
      }
      run.push(r);
    }
    for (const r of run) for (const a of r.do) this.act(a, ball);
    this.depth--;
  }

  private act(a: Action, ball?: Ball) {
    const w = this.world;
    if ('mode' in a && 'seconds' in a) {
      // checked first: a mode may carry a msg of its own
      this.modes[a.mode] = a.seconds;
      if (a.msg) this.say(a.msg, `${a.seconds} seconds`, true);
      this.push({ t: 'sound', name: 'mode' });
    } else if ('score' in a) this.award(a.score, undefined, undefined, a.noMultiplier);
    else if ('add' in a) {
      this.vars[a.add] = (this.vars[a.add] ?? 0) + (a.by ?? 1);
      this.fire('var', a.add);
    } else if ('set' in a) this.vars[a.set] = a.to;
    else if ('light' in a) this.lamps[a.light] = 1;
    else if ('off' in a) this.lamps[a.off] = 0;
    else if ('blink' in a) this.lamps[a.blink] = 2;
    else if ('msg' in a) this.say(a.msg, a.sub);
    else if ('sound' in a) this.push({ t: 'sound', name: a.sound });
    else if ('show' in a) this.push({ t: 'show', name: a.show });
    else if ('lock' in a) {
      if (ball && ball.mode === HELD && !this.multiball) {
        this.locked++;
        const i = w.balls.indexOf(ball);
        if (i >= 0) w.balls.splice(i, 1);
        this.toServe++;
        this.serveT = 1.1;
        this.push({ t: 'sound', name: 'lock' });
      }
    } else if ('multiball' in a) {
      this.multiball = true;
      this.locked = 0;
      const have = w.balls.length + this.toServe;
      this.toServe += Math.max(0, Math.min(6, a.multiball) - have);
      this.serveT = 0.5;
      if (ball && ball.mode === HELD) ball.holdT = Math.max(ball.holdT, 1.8);
      this.say('MULTIBALL', 'jackpots are lit', true);
      this.push({ t: 'sound', name: 'multiball' });
      this.push({ t: 'show', name: 'storm' });
      this.fire('multiballStart');
    } else if ('jackpot' in a) {
      this.jackpot = this.jackpot || a.jackpot;
      this.award(this.jackpot);
      this.say('JACKPOT', this.jackpot.toLocaleString('en-US'), true);
      this.push({ t: 'sound', name: 'jackpot' });
      this.push({ t: 'show', name: 'jackpot' });
      this.jackpot += a.grow ?? 0;
    } else if ('ballSave' in a) this.ballSaveT = Math.max(this.ballSaveT, a.ballSave);
    else if ('extraBall' in a) {
      this.extraBalls++;
      this.say('EXTRA BALL', undefined, true);
      this.push({ t: 'sound', name: 'extra' });
    } else if ('multiplier' in a) this.multiplier = Math.min(6, this.multiplier + a.multiplier);
    else if ('resetBank' in a) {
      if (!this.dropReset.some((r) => r.bank === a.resetBank)) this.dropReset.push({ bank: a.resetBank, t: a.delay ?? 1.2 });
    } else if ('kickback' in a) w.kickbackOn = this.t.kickbacks.map(() => a.kickback);
    else if ('endMode' in a) delete this.modes[a.endMode];
  }

  /** the ball-save window starts when the first ball of a turn reaches the playfield */
  armSave() {
    if (this.saveArmed) {
      this.saveArmed = false;
      this.ballSaveT = this.t.def.game?.ballSave ?? 8;
    }
  }
}
