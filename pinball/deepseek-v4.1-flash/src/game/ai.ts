import { STEP_DT, type FlipperSide, type PinballEngine } from './engine';
import { RNG } from './rng';
import type { Seed } from './types';

interface FlipperPlan {
  hold: number;
  cooldown: number;
  engaged: boolean;
}

function pointSegmentDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const abx = bx - ax;
  const aby = by - ay;
  const l2 = abx * abx + aby * aby || 1;
  let t = ((px - ax) * abx + (py - ay) * aby) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
}

function predictCrossY(engine: PinballEngine, targetY: number, maxT: number): { t: number; x: number } | null {
  const b = engine.ball;
  if (b.y >= targetY) return null;
  let x = b.x;
  let y = b.y;
  let vx = b.vx;
  let vy = b.vy;
  const g = engine.physics.gravity;
  const drag = engine.physics.drag;
  const dt = 1 / 180;
  for (let t = dt; t <= maxT + 1e-9; t += dt) {
    vy += g * dt;
    const damp = Math.max(0, 1 - drag * dt);
    vx *= damp;
    vy *= damp;
    x += vx * dt;
    y += vy * dt;
    if (y >= targetY) {
      if (vy <= 0) return null;
      return { t, x };
    }
  }
  return null;
}

/**
 * A real-time "good player" controller. It watches the ball, predicts where a
 * descending ball will cross the flipper line and fires the matching flipper
 * with a human-like lead time. It presses the same flipper inputs a person
 * would, so it plays by exactly the same rules and physics.
 */
export class SkilledAI {
  private rng: RNG;
  private plans: Record<FlipperSide, FlipperPlan> = {
    left: { hold: 0, cooldown: 0, engaged: false },
    right: { hold: 0, cooldown: 0, engaged: false },
  };
  private launchClock = 0;
  private launchDelay = 0.72;
  private wasReady = false;
  private cradleTime = { left: 0, right: 0 };
  private flick = { left: false, right: false };
  skill = 0.92;

  constructor(seed: Seed = 1) {
    this.rng = new RNG((typeof seed === 'number' ? seed : hash(seed)) ^ 0x1a2b3c4d);
    this.launchDelay = 0.55 + this.rng.range(0, 0.35);
  }

  reset(seed: Seed = 1): void {
    this.rng = new RNG((typeof seed === 'number' ? seed : hash(seed)) ^ 0x1a2b3c4d);
    this.launchDelay = 0.55 + this.rng.range(0, 0.35);
    this.plans.left = { hold: 0, cooldown: 0, engaged: false };
    this.plans.right = { hold: 0, cooldown: 0, engaged: false };
    this.launchClock = 0;
    this.wasReady = false;
    this.cradleTime = { left: 0, right: 0 };
  }

  private shouldFlip(side: FlipperSide, engine: PinballEngine): boolean {
    const b = engine.ball;
    if (b.state !== 'inPlay') return false;
    // Never chase a ball that is flying upward unless it is resting on the flipper.
    const f = side === 'left' ? engine.flippers[0] : engine.flippers[1];
    const minX = side === 'left' ? f.px - 32 : f.px - f.length - 36;
    const maxX = side === 'left' ? f.px + f.length + 36 : f.px + 32;
    if (b.x < minX || b.x > maxX) return false;
    if (side === 'left' && b.x > 286) return false;
    if (side === 'right' && b.x < 250) return false;

    const cos = Math.cos(f.rest);
    const sin = Math.sin(f.rest);
    const tipX = f.px + cos * f.length;
    const tipY = f.py + sin * f.length;
    const dist = pointSegmentDist(b.x, b.y, f.px, f.py, tipX, tipY);

    // Ball already sitting on or just above the flipper rubber.
    if (dist < 60 && b.y > 858 && b.y < 946 && b.vy > -90) {
      return true;
    }

    // Predict where a descending ball will cross the strike line.
    const strikeY = 900 + this.rng.range(-1.5, 1.5) * (1 - this.skill) * 10;
    const lead = 0.074 + this.rng.range(-0.008, 0.014);
    const pred = predictCrossY(engine, strikeY, lead + 0.02);
    if (!pred) return false;
    if (pred.t > lead) return false;
    if (pred.x < (side === 'left' ? f.px - 26 : f.px - f.length - 30)) return false;
    if (pred.x > (side === 'left' ? f.px + f.length + 30 : f.px + 26)) return false;
    return true;
  }

  update(engine: PinballEngine, dt: number = STEP_DT): void {
    const b = engine.ball;

    // Launch as soon as the new ball has settled on the plunger.
    if (b.state === 'ready') {
      if (!this.wasReady) {
        this.wasReady = true;
        this.launchClock = 0;
      }
      this.launchClock += dt;
      if (this.launchClock >= this.launchDelay) {
        engine.launch();
        this.wasReady = false;
        this.launchClock = 0;
      }
    } else {
      this.wasReady = false;
      this.launchClock = 0;
    }

    for (const side of ['left', 'right'] as const) {
      const p = this.plans[side];
      const f = side === 'left' ? engine.flippers[0] : engine.flippers[1];
      if (p.hold > 0) {
        p.hold -= dt;
        // Cradle a slow ball for a beat before snapping it away.
        const cos = Math.cos(f.angle);
        const sin = Math.sin(f.angle);
        const dist = pointSegmentDist(b.x, b.y, f.px, f.py, f.px + cos * f.length, f.py + sin * f.length);
        const slowOnFlipper = b.state === 'inPlay' && dist < 36 && Math.hypot(b.vx, b.vy) < 110 && this.cradleTime[side] < 0.34;
        if (slowOnFlipper) {
          this.cradleTime[side] += dt;
          p.hold += dt;
        } else {
          this.cradleTime[side] = 0;
        }
        if (p.hold <= 0) {
          p.engaged = false;
          p.cooldown = 0.085 + this.rng.range(0, 0.035);
          this.cradleTime[side] = 0;
        }
      } else if (p.cooldown > 0) {
        p.cooldown -= dt;
        p.engaged = false;
      } else if (b.state === 'inPlay' && this.shouldFlip(side, engine)) {
        p.engaged = true;
        p.hold = 0.115 + this.rng.range(0, 0.06);
        p.cooldown = 0;
        this.cradleTime[side] = 0;
        this.flick[side] = true;
      } else {
        p.engaged = false;
      }
      engine.setFlipper(side, p.engaged);
    }
  }
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
