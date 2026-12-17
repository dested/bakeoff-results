// The autoplayer: a good player with good foresight. When a ball heads for the flippers it
// tries many flip timings on copies of the game, scores how each turns out and plays the
// best one. It spends a fixed amount of thinking per simulated millisecond, so what it does
// depends only on the game state: the same seed gives the same game at any frame rate.
import { sin as dsin, cos as dcos, hypot } from './dmath.ts';
import type { Game } from './game.ts';
import { FREE, HELD, PLUNGER, RAIL, TICK, type Ball } from './physics.ts';
import { Rng } from './rng.ts';

/** how much a player enjoys making each kind of shot, before boredom sets in */
const APPEAL: Record<string, number> = { rampExit: 150, saucer: 90, drop: 90, target: 75, orbit: 160, rollover: 55, bumper: 45, spinner: 4 };

type Button = 'left' | 'right';
interface Input {
  at: number; // tick
  b: Button;
  on: boolean;
}
interface Plan {
  inputs: Input[];
  nudge?: { at: number; dx: number; dy: number };
  plunge?: { at: number; power: number };
}

interface Job {
  ball: number;
  queue: Plan[];
  next: number;
  best: Plan | null;
  bestV: number;
  started: number;
  deadline: number;
  kind: 'shot' | 'cradle' | 'plunge';
}

const ms = (s: number) => Math.round(s / TICK);

export type BotInput =
  | { at: number; k: 'flip'; b: Button; on: boolean }
  | { at: number; k: 'launch'; power: number }
  | { at: number; k: 'nudge'; dx: number; dy: number };

export function applyInput(g: Game, i: BotInput) {
  if (i.k === 'flip') g.setFlipper(i.b, i.on);
  else if (i.k === 'launch') g.launch(i.power);
  else g.nudge(i.dx, i.dy);
}

export class Bot {
  /** told about everything the bot does to the game, so it can be replayed elsewhere */
  out: ((i: BotInput) => void) | null = null;
  /** ticks between candidate evaluations; smaller thinks harder */
  pace = 3;
  private job: Job | null = null;
  private inputs: Input[] = [];
  private nudgeAt: Plan['nudge'];
  private plungeAt: Plan['plunge'];
  private busyUntil = 0;
  private lastPlanned = new Map<number, number>();
  private recent = new Map<string, number>(); // fades: what has been done lately
  private seen: Record<string, number> = {};
  private rng: Rng | null = null;

  private act(g: Game, i: BotInput) {
    if (i.k === 'flip' && !g.t.flippers.some((f, k) => f.button === i.b && g.world.flippers[k].on !== i.on)) return;
    applyInput(g, i);
    this.out?.(i);
  }

  private flipperY(g: Game) {
    return g.t.flippers[0]?.py ?? g.t.h - 140;
  }

  drive(g: Game) {
    const w = g.world;
    const now = w.ticks;
    this.rng ??= new Rng(g.seed ^ 0xb07);
    if (now % 100 === 0) {
      for (const [k, v] of this.recent) this.recent.set(k, v * 0.993);
      for (const k in g.tally) {
        const d = g.tally[k] - (this.seen[k] ?? 0);
        if (d > 0) this.recent.set(k, (this.recent.get(k) ?? 0) + Math.min(d, 4));
        this.seen[k] = g.tally[k];
      }
    }
    // carry out what was decided
    for (let i = 0; i < this.inputs.length; i++) {
      const q = this.inputs[i];
      if (q.at <= now) {
        this.act(g, { at: now, k: 'flip', b: q.b, on: q.on });
        this.inputs.splice(i--, 1);
      }
    }
    if (this.nudgeAt && this.nudgeAt.at <= now) {
      this.act(g, { at: now, k: 'nudge', dx: this.nudgeAt.dx, dy: this.nudgeAt.dy });
      this.nudgeAt = undefined;
    }
    if (this.plungeAt && this.plungeAt.at <= now) {
      this.act(g, { at: now, k: 'launch', power: this.plungeAt.power });
      this.plungeAt = undefined;
      this.busyUntil = now + ms(0.3);
    }
    if (g.phase === 'over') return;

    if (this.job) {
      if ((now - this.job.started) % this.pace === 0 && this.job.next < this.job.queue.length) this.evaluate(g, this.job);
      if (this.job.next >= this.job.queue.length || now >= this.job.deadline) this.commit(g);
      return;
    }
    if (now % 8) return;

    // skill shot: choose the plunger strength
    const waiting = w.balls.find((b) => b.mode === PLUNGER && !b.auto);
    if (waiting && g.phase !== 'bonus' && !this.plungeAt) {
      const queue: Plan[] = [];
      for (let k = 0; k <= 12; k++) queue.push({ inputs: [], plunge: { at: now + ms(1.1), power: k / 12 } });
      this.job = { ball: waiting.id, queue, next: 0, best: null, bestV: -Infinity, started: now, deadline: now + ms(1), kind: 'plunge' };
      return;
    }

    // most urgent ball near the flippers
    const fy = this.flipperY(g);
    let ball: Ball | null = null;
    let urgency = -Infinity;
    for (const b of w.balls) {
      if (b.mode !== FREE || b.y < fy - 260 || b.y > fy + 40) continue;
      if (b.x > g.t.def.plunger.at[0] - 25) continue;
      const u = b.y + b.vy * 0.15;
      if (u > urgency) {
        urgency = u;
        ball = b;
      }
    }
    if (!ball) {
      // let go of raised flippers once nothing is near them
      if (!this.inputs.length && now > this.busyUntil) {
        this.act(g, { at: now, k: 'flip', b: 'left', on: false });
        this.act(g, { at: now, k: 'flip', b: 'right', on: false });
      }
      return;
    }
    const speed = hypot(ball.vx, ball.vy);
    const held = g.t.flippers.findIndex((f, i) => w.flippers[i].on && hypot(ball!.x - f.px, ball!.y - f.py) < f.len + 30);
    if (held >= 0 && speed < 140) {
      // trapped on a raised flipper: line up an aimed shot
      const b = g.t.flippers[held].button;
      const queue: Plan[] = [];
      for (let d = 0.05; d < 0.75; d += 0.009)
        queue.push({
          inputs: [
            { at: now + ms(0.2), b, on: false },
            { at: now + ms(0.2 + d), b, on: true },
            { at: now + ms(0.2 + d + 0.16), b, on: false },
          ],
        });
      this.job = { ball: ball.id, queue, next: 0, best: null, bestV: -Infinity, started: now, deadline: now + ms(0.19), kind: 'cradle' };
      this.pace = 2;
      return;
    }
    if (now - (this.lastPlanned.get(ball.id) ?? -1e9) < ms(0.12)) return;
    if (now < this.busyUntil) return;
    this.plan(g, ball);
  }

  /** find when the ball reaches a flipper if nothing is done, then try timings around it */
  private plan(g: Game, ball: Ball) {
    const now = g.world.ticks;
    this.lastPlanned.set(ball.id, now);
    const probe = g.clone();
    probe.setFlipper('left', false);
    probe.setFlipper('right', false);
    let near = -1;
    let side: Button = 'left';
    let drains = false;
    for (let i = 0; i < 700; i++) {
      probe.step();
      const b = probe.world.balls.find((q) => q.id === ball.id);
      if (!b || b.mode !== FREE) {
        drains = !b;
        break;
      }
      if (near < 0)
        for (let k = 0; k < g.t.flippers.length; k++) {
          const f = g.t.flippers[k];
          const a = probe.world.flippers[k].a;
          const d = segDist(b.x, b.y, f.px, f.py, f.px + dcos(a) * f.len, f.py + dsin(a) * f.len);
          if (d < 13.5 + f.r1 + 14) {
            near = probe.world.ticks;
            side = f.button;
          }
        }
    }
    const queue: Plan[] = [{ inputs: [] }];
    if (near >= 0) {
      for (let t = Math.max(now + 4, near - 70); t <= near + 200; t += 7) {
        queue.push({ inputs: [{ at: t, b: side, on: true }, { at: t + ms(0.17), b: side, on: false }] });
      }
      // catch it instead: raise early and hold
      for (const lead of [0.12, 0.06, 0.02, -0.03]) {
        const t = Math.max(now + 2, near - ms(lead));
        queue.push({ inputs: [{ at: t, b: side, on: true }, { at: t + ms(1.6), b: side, on: false }] });
      }
      const other: Button = side === 'left' ? 'right' : 'left';
      for (let t = Math.max(now + 4, near - 20); t <= near + 260; t += 24)
        queue.push({ inputs: [{ at: t, b: other, on: true }, { at: t + ms(0.17), b: other, on: false }] });
    } else if (drains) {
      // no flipper will reach it: shove the table
      for (const dx of [-1, 1, -2, 2]) for (const d of [0.02, 0.1, 0.2, 0.3]) queue.push({ inputs: [], nudge: { at: now + ms(d), dx, dy: -0.8 } });
    } else return;
    const first = near >= 0 ? Math.max(now + 6, near - 70) : now + ms(0.02);
    this.pace = Math.max(1, Math.min(4, Math.floor((first - now + 60) / queue.length)));
    this.job = { ball: ball.id, queue, next: 0, best: null, bestV: -Infinity, started: now, deadline: now + ms(0.45), kind: 'shot' };
  }

  private evaluate(g: Game, job: Job) {
    const now = g.world.ticks;
    let plan = job.queue[job.next++];
    // a timing that is already in the past cannot be played
    while (plan && plan.inputs.length && plan.inputs[0].at < now && job.next <= job.queue.length) plan = job.queue[job.next++];
    if (!plan) return;
    const v = this.value(g, plan, job);
    if (v > job.bestV) {
      job.bestV = v;
      job.best = plan;
      // act as soon as the leading candidate is due
      if (plan.inputs.length && job.kind === 'shot') job.deadline = Math.min(now + ms(0.45), Math.max(now, plan.inputs[0].at));
    }
    if (job.best?.inputs.length && job.best.inputs[0].at <= now) job.deadline = now;
  }

  private value(g: Game, plan: Plan, job: Job): number {
    const s = g.clone();
    const w = s.world;
    const fy = this.flipperY(g);
    const score0 = s.score;
    const depth0 = s.vars.depth ?? 0;
    const locks0 = s.locked;
    const multi0 = s.multiball;
    const drained0 = s.drained;
    let inputs = plan.inputs.slice();
    if (!plan.inputs.length && !plan.plunge) {
      s.setFlipper('left', false);
      s.setFlipper('right', false);
    }
    let v = 0;
    let top = Infinity;
    let away = false;
    let ramps = 0;
    let trapped = 0;
    let saucer = false;
    const horizon = job.kind === 'plunge' ? ms(4.5) : ms(2.6);
    let plunged = false;
    let i = 0;
    for (; i < horizon; i++) {
      const t = w.ticks;
      for (let k = 0; k < inputs.length; k++)
        if (inputs[k].at <= t) {
          s.setFlipper(inputs[k].b, inputs[k].on);
          inputs.splice(k--, 1);
        }
      if (plan.nudge && plan.nudge.at === t) s.nudge(plan.nudge.dx, plan.nudge.dy);
      if (plan.plunge && !plunged && t >= plan.plunge.at) {
        plunged = true;
        s.launch(plan.plunge.power);
      }
      s.step();
      const b = w.balls.find((q) => q.id === job.ball);
      if (s.drained > drained0) break;
      if (!b) {
        saucer = true; // locked
        break;
      }
      if (b.mode === HELD) {
        saucer = true;
        break;
      }
      if (b.mode === RAIL) {
        ramps = Math.max(ramps, 1);
        away = true;
      }
      if (b.mode === FREE && b.x < g.t.def.plunger.at[0] - 25) {
        if (b.y < top) top = b.y;
        if (b.y < fy - 300) away = true;
        // stop once the ball is coming back for the next decision
        if (away && b.y > fy - 150 && b.vy > 0 && job.kind !== 'plunge') break;
        if (b.y > fy - 90 && Math.abs(b.vx) + Math.abs(b.vy) < 90) {
          if (++trapped > 250) break;
        }
      }
    }
    const drainedNow = s.drained > drained0;
    v += (s.score - score0) / 2500;
    // variety: shots not made for a while are worth more
    for (const k in s.tally) {
      const d = Math.min(4, s.tally[k] - (g.tally[k] ?? 0));
      if (d > 0) v += (d * (APPEAL[k.slice(0, k.indexOf(':'))] ?? 0)) / (1 + 1.6 * (this.recent.get(k) ?? 0));
    }
    if (drainedNow) v -= g.ballSaveT > 0 ? 500 : s.multiball ? 900 : 4000;
    if (ramps) v += 12;
    if (saucer) v += s.lamps['lockLamp'] || g.lamps['lockLamp'] ? 140 : 50;
    if (s.locked > locks0) v += 500;
    if (s.multiball && !multi0) v += 1500;
    if ((s.vars.depth ?? 0) > depth0) v += 260;
    if (trapped > 250) v += 70;
    if (top < Infinity) v += Math.max(0, fy - top) * 0.09;
    else if (!ramps && !saucer && !drainedNow) v -= 40;
    if (plan.nudge) v -= 120;
    // prefer doing little when it makes no difference
    if (plan.inputs.length) v -= 1;
    return v;
  }

  private commit(g: Game) {
    const job = this.job!;
    this.job = null;
    const best = job.best;
    const now = g.world.ticks;
    if (!best) return;
    if (best.plunge) {
      this.plungeAt = best.plunge;
      return;
    }
    if (best.nudge) this.nudgeAt = best.nudge;
    // no hands are perfect
    const slip = Math.round((this.rng!.next() - 0.5) * 9);
    this.inputs = best.inputs.map((q) => ({ ...q, at: q.at + slip }));
    if (!best.inputs.length) {
      this.act(g, { at: now, k: 'flip', b: 'left', on: false });
      this.act(g, { at: now, k: 'flip', b: 'right', on: false });
      this.busyUntil = now + ms(0.05);
    } else {
      // think again as soon as the flip has played out
      this.busyUntil = best.inputs[best.inputs.length - 1].at + ms(0.02);
      this.busyUntil = Math.min(this.busyUntil, best.inputs[0].at + ms(0.24));
    }
  }

  reset() {
    this.job = null;
    this.inputs = [];
    this.nudgeAt = undefined;
    this.plungeAt = undefined;
    this.lastPlanned.clear();
    this.recent.clear();
    this.seen = {};
    this.rng = null;
    this.busyUntil = 0;
  }
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  let t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return hypot(px - ax - dx * t, py - ay - dy * t);
}
