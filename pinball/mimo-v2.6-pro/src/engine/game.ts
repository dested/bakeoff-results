import { mulberry32, hashSeed, type Rng } from './rng';
import {
  clamp,
  collideBumper,
  collideCapsule,
  surfaceVelAt,
  type BallState,
  type Bumper,
  type Capsule,
} from './physics';
import type { FlipperDef, GameEvent, TableDef } from './types';

export const FIXED_DT = 1 / 480;
const MAX_SPEED = 3400;
const STUCK_SPEED = 18;
const STUCK_TIME = 3.2;

export type GameState = 'ready' | 'playing' | 'balllost' | 'gameover';

export interface FlipperRuntime {
  def: FlipperDef;
  angle: number;
  omega: number;
  pressed: boolean;
}

interface CompiledTable {
  def: TableDef;
  capsules: Capsule[];
  bumpers: Bumper[];
  flipperCapsules: Capsule[];
}

export class PinballGame {
  readonly table: TableDef;
  readonly seed: number;
  readonly ballsTotal: number;
  rng: Rng;

  state: GameState = 'ready';
  score = 0;
  ballNumber = 1;
  drained = 0;
  escaped = 0;
  simTime = 0;
  readyTime = 0;
  stateTime = 0;
  ball: BallState | null = null;
  flippers: FlipperRuntime[] = [];
  events: GameEvent[] = [];
  plungerCharge = 0;
  lastHitTime = -99;
  combo = 1;
  shake = 0;
  /** number of ball-search nudges applied (diagnostic) */
  nudges = 0;
  /** wall-clock seconds spent in simulation (measured by callers) */
  private stuckTimer = 0;
  private ballStartTime = 0;
  private compiled: CompiledTable;
  private substep = 0;

  constructor(table: TableDef, seed: number, ballsTotal = 3) {
    this.table = table;
    this.seed = seed >>> 0;
    this.ballsTotal = Math.max(1, Math.min(99, Math.floor(ballsTotal)));
    this.rng = mulberry32(hashSeed(this.seed));
    this.compiled = compileTable(table);
    this.flippers = table.flippers.map((def) => ({
      def,
      angle: def.restAngle,
      omega: 0,
      pressed: false,
    }));
    this.serveBall();
  }

  serveBall(): void {
    const p = this.table.plunger;
    this.ball = {
      x: p.x,
      y: p.y,
      vx: 0,
      vy: 0,
      r: this.table.ballRadius,
    };
    this.state = 'ready';
    this.readyTime = 0;
    this.stateTime = 0;
    this.plungerCharge = 0;
    this.stuckTimer = 0;
    this.events.push({ kind: 'ballstart', x: p.x, y: p.y, power: 1 });
  }

  setFlipper(side: 'left' | 'right', pressed: boolean): void {
    const f = this.flippers.find((fl) => fl.def.side === side);
    if (!f) return;
    if (pressed && !f.pressed) {
      this.events.push({ kind: 'flipper', x: f.def.x, y: f.def.y, power: 1 });
    }
    f.pressed = pressed;
  }

  launch(power?: number): void {
    if (this.state !== 'ready' || !this.ball) return;
    const pl = this.table.plunger;
    const p = clamp(power ?? pl.minPower, pl.minPower * 0.5, pl.maxPower);
    this.ball.vy = -p;
    this.ball.vx = 0;
    this.state = 'playing';
    this.stateTime = 0;
    this.stuckTimer = 0;
    this.ballStartTime = this.simTime;
    this.events.push({ kind: 'launch', x: this.ball.x, y: this.ball.y, power: p });
  }

  isOver(): boolean {
    return this.state === 'gameover';
  }

  /** Advance one fixed physics tick.  Fully deterministic. */
  step(dt: number = FIXED_DT): void {
    this.simTime += dt;
    this.stateTime += dt;
    this.substep++;

    // decay timers
    for (const c of this.compiled.capsules) if (c.cd > 0) c.cd -= dt;
    for (const b of this.compiled.bumpers) {
      if (b.cd > 0) b.cd -= dt;
      if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 3);
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.5);

    // flippers
    for (let i = 0; i < this.flippers.length; i++) {
      const f = this.flippers[i];
      const target = f.pressed ? f.def.upAngle : f.def.restAngle;
      const speed = f.pressed ? (f.def.upSpeed ?? 28) : (f.def.downSpeed ?? 15);
      const delta = target - f.angle;
      const stp = clamp(delta, -speed * dt, speed * dt);
      f.omega = dt > 0 ? stp / dt : 0;
      f.angle += stp;
      const cap = this.compiled.flipperCapsules[i];
      if (cap) {
        const tip = flipperTip(f);
        cap.ax = f.def.x;
        cap.ay = f.def.y;
        cap.bx = tip.x;
        cap.by = tip.y;
      }
    }

    if (this.state === 'ready') {
      this.readyTime += dt;
      // plunger charging is visual; ball sits still
      return;
    }

    if (this.state === 'balllost') {
      if (this.stateTime > 1.15) {
        if (this.ballNumber < this.ballsTotal) {
          this.ballNumber++;
          this.serveBall();
        } else {
          this.state = 'gameover';
          this.stateTime = 0;
          this.events.push({ kind: 'gameover', x: this.table.width / 2, y: this.table.height / 2, power: 1 });
        }
      }
      return;
    }

    if (this.state === 'gameover') return;

    const ball = this.ball;
    if (!ball) return;

    // integrate
    ball.vy += this.table.gravity * dt;
    const drag = 1 - this.table.airDrag * dt;
    ball.vx *= drag;
    ball.vy *= drag;
    const sp2 = ball.vx * ball.vx + ball.vy * ball.vy;
    if (sp2 > MAX_SPEED * MAX_SPEED) {
      const s = MAX_SPEED / Math.sqrt(sp2);
      ball.vx *= s;
      ball.vy *= s;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // collision passes
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.compiled.capsules) {
        const hit = collideCapsule(ball, c, null, true);
        if (hit) {
          this.onColliderHit(c, hit.power, hit.nx, hit.ny);
          if (pass === 0) this.shake = Math.min(1, this.shake + hit.power / 2600);
        }
      }
      for (let i = 0; i < this.compiled.flipperCapsules.length; i++) {
        const c = this.compiled.flipperCapsules[i];
        const f = this.flippers[i];
        const sv = f ? surfaceVelAt(f.omega, f.def.x, f.def.y, (c.ax + c.bx) / 2, (c.ay + c.by) / 2) : null;
        const hit = collideCapsule(ball, c, sv, true);
        if (hit) {
          this.onColliderHit(c, hit.power, hit.nx, hit.ny);
          if (pass === 0) this.shake = Math.min(1, this.shake + hit.power / 2600);
        }
      }
      for (const b of this.compiled.bumpers) {
        const hit = collideBumper(ball, b);
        if (hit) {
          b.flash = 1;
          this.onBumperHit(b, hit.power);
          this.shake = Math.min(1, this.shake + hit.power / 1800);
        }
      }
    }

    // stuck rescue ("ball search", like a real machine)
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < STUCK_SPEED) {
      this.stuckTimer += dt;
      if (this.stuckTimer > STUCK_TIME) {
        this.stuckTimer = 0;
        this.nudges++;
        const r = this.rng();
        if (ball.x > 452) {
          // trapped in the shooter lane: re-plunge
          ball.vx = 0;
          ball.vy = -2350;
        } else {
          const towardCenter = ball.x < this.table.width / 2 ? 1 : -1;
          const ang = -Math.PI * 0.5 + towardCenter * (0.55 + r * 0.65);
          const power = 1500 + r * 700;
          ball.vx += Math.cos(ang) * power;
          ball.vy += Math.sin(ang) * power;
        }
        this.shake = 1;
        this.events.push({ kind: 'wall', x: ball.x, y: ball.y, power: 900 });
      }
    } else {
      this.stuckTimer = 0;
    }

    // per-ball time safety: never let one ball run forever
    if (this.simTime - this.ballStartTime > 300) {
      this.drainBall();
      return;
    }

    // drain / escape
    if (ball.y > this.table.drainY) {
      this.drainBall();
      return;
    }
    const m = 60;
    if (ball.x < -m || ball.x > this.table.width + m || ball.y < -m || ball.y > this.table.height + 240) {
      this.escaped++;
      this.drainBall();
    }
  }

  private drainBall(): void {
    const ball = this.ball;
    this.drained++;
    this.combo = 1;
    this.state = 'balllost';
    this.stateTime = 0;
    this.shake = 0.8;
    if (ball) {
      this.events.push({ kind: 'drain', x: ball.x, y: Math.min(ball.y, this.table.height), power: 1 });
    }
    this.ball = null;
  }

  private onColliderHit(c: Capsule, power: number, nx: number, ny: number): void {
    const pts = c.points;
    let ev: GameEvent | null = null;
    if (c.kind === 'sling') {
      if (pts > 0) this.addScore(pts);
      ev = { kind: 'sling', x: c.ax + (c.bx - c.ax) * 0.5, y: c.ay + (c.by - c.ay) * 0.5, power, points: pts };
    } else if (c.kind === 'target') {
      if (pts > 0 && power > 80) {
        this.addScore(pts);
        ev = { kind: 'target', x: c.ax + (c.bx - c.ax) * 0.5, y: c.ay + (c.by - c.ay) * 0.5, power, points: pts, color: c.color };
      }
    } else if (c.kind === 'rubber') {
      if (pts > 0 && power > 80) {
        this.addScore(pts);
        ev = { kind: 'target', x: (c.ax + c.bx) / 2, y: (c.ay + c.by) / 2, power, points: pts, color: c.color };
      }
    } else if (power > 220) {
      ev = { kind: 'wall', x: (c.ax + c.bx) / 2 + nx * 10, y: (c.ay + c.by) / 2 + ny * 10, power };
    }
    if (ev) this.events.push(ev);
  }

  private onBumperHit(b: Bumper, power: number): void {
    if (b.cd <= 0) {
      this.addScore(b.points);
      b.cd = 0.15;
      this.events.push({ kind: 'bumper', x: b.x, y: b.y, power, points: b.points, color: b.color });
    } else {
      this.events.push({ kind: 'bumper', x: b.x, y: b.y, power: power * 0.4, points: 0, color: b.color });
    }
  }

  addScore(points: number): void {
    const now = this.simTime;
    if (now - this.lastHitTime < 2.2) {
      this.combo = Math.min(8, this.combo + 0.12);
    } else {
      this.combo = 1;
    }
    this.lastHitTime = now;
    this.score += Math.round(points * this.combo);
  }

  takeEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  get bumpers(): Bumper[] {
    return this.compiled.bumpers;
  }

  get wallCapsules(): Capsule[] {
    return this.compiled.capsules;
  }

  /** Run n fixed steps. */
  runSteps(n: number): void {
    for (let i = 0; i < n; i++) this.step(FIXED_DT);
  }

  /** Advance by wall seconds in fixed steps. */
  tick(seconds: number): void {
    const n = Math.max(1, Math.round(seconds / FIXED_DT));
    this.runSteps(n);
  }
}

function compileTable(def: TableDef): CompiledTable {
  const capsules: Capsule[] = [];
  const add = (
    ax: number,
    ay: number,
    bx: number,
    by: number,
    radius: number,
    restitution: number,
    friction: number,
    kind: string,
    points: number,
    kick: number,
    oneWayUp: boolean,
    color: string,
  ) => {
    capsules.push({
      ax,
      ay,
      bx,
      by,
      radius,
      restitution,
      friction,
      kind,
      points,
      kick,
      oneWayUp,
      color,
      cd: 0,
    });
  };

  for (const w of def.walls) {
    const radius = w.radius ?? 6;
    const restitution = w.restitution ?? 0.52;
    const friction = w.friction ?? 0.06;
    const kind = w.kind ?? 'wall';
    const points = w.points ?? 0;
    const kick = w.kick ?? 0;
    const oneWay = w.oneWay === 'up';
    const color = w.color ?? '';
    for (let i = 0; i < w.pts.length - 1; i++) {
      const a = w.pts[i];
      const b = w.pts[i + 1];
      add(a.x, a.y, b.x, b.y, radius, restitution, friction, kind, points, kick, oneWay, color);
    }
  }

  const flipperCapsules: Capsule[] = [];
  for (const f of def.flippers) {
    const cap: Capsule = {
      ax: f.x,
      ay: f.y,
      bx: f.x + f.length,
      by: f.y,
      radius: f.radius,
      restitution: 0.28,
      friction: 0.08,
      kind: 'flipper',
      points: 0,
      kick: 0,
      oneWayUp: false,
      color: f.side,
      cd: 0,
    };
    flipperCapsules.push(cap);
  }

  const bumpers: Bumper[] = def.bumpers.map((b) => ({
    x: b.x,
    y: b.y,
    r: b.r,
    points: b.points,
    restitution: b.restitution ?? 0.88,
    kick: b.kick ?? 1050,
    color: b.color ?? '',
    ring: b.ring ?? '',
    flash: 0,
    cd: 0,
  }));

  return { def, capsules, bumpers, flipperCapsules };
}

export function flipperTip(f: FlipperRuntime): { x: number; y: number } {
  return {
    x: f.def.x + Math.cos(f.angle) * f.def.length,
    y: f.def.y + Math.sin(f.angle) * f.def.length,
  };
}
