import { Vec, clamp } from './vec';
import { RNG } from './rng';
import { Ball, Prim, PhysParams, integrate, collide, Hit } from './physics';
import { TableConfig, BuiltTable, buildTable, normalizeConfig } from './table';
import { AutoPlayer } from './ai';

export type BallState = 'lane' | 'play' | 'dead';

export interface Flipper {
  pivot: Vec;
  length: number;
  radius: number;
  restAngle: number;
  flipAngle: number;
  side: 'left' | 'right';
  speed: number;
  angle: number;
  omega: number;
  pressed: boolean;
  prim: Prim;
}

export type GameEventType =
  | 'flipper'
  | 'bumper'
  | 'sling'
  | 'post'
  | 'target'
  | 'lane'
  | 'wall'
  | 'drain'
  | 'launch'
  | 'save'
  | 'gameover'
  | 'bonus'
  | 'light'
  | 'stuck';

export interface GameEvent {
  type: GameEventType;
  x: number;
  y: number;
  score?: number;
  strength?: number;
  id?: string;
  text?: string;
}

export interface GameOptions {
  seed: number;
  autoPlay: boolean;
  balls?: number;
  emitEvents?: boolean;
}

export interface GameSnapshot {
  score: number;
  balls: number;
  ballsLeft: number;
  drained: number;
  escaped: number;
  seconds: number;
  multiplier: number;
  gameOver: boolean;
  table: string;
  seed: number;
}

const FIXED_DT = 1 / 240;

export class PinballGame {
  config: TableConfig;
  built: BuiltTable;
  prims: Prim[];
  flippers: Flipper[] = [];
  ball: Ball | null = null;
  ballState: BallState = 'dead';

  rng: RNG;
  seed: number;
  time = 0;
  score = 0;
  multiplier = 1;
  streak = 0;
  streakTimer = 0;
  ballsTotal: number;
  ballsLeft: number;
  drained = 0;
  escaped = 0;
  gameOver = false;

  plungerCharge = 0;
  launchTarget = 1;
  ballSaveTimer = 0;
  ballSaveUsed = false;

  litLanes = new Set<string>();
  litTargets = new Set<string>();

  private accumulator = 0;
  private lowSpeedTime = 0;
  private ballAge = 0;
  private events: GameEvent[] = [];
  private emitEvents: boolean;
  private ai: AutoPlayer | null = null;
  autoPlay: boolean;
  params: PhysParams;

  // input state (manual play)
  private inputLeft = false;
  private inputRight = false;
  private inputLaunch = false;

  constructor(rawConfig: TableConfig | any, opts: GameOptions) {
    this.config = normalizeConfig(rawConfig);
    this.built = buildTable(this.config);
    this.prims = this.built.prims.slice();
    this.seed = opts.seed >>> 0;
    this.rng = new RNG(this.seed);
    this.autoPlay = opts.autoPlay;
    this.emitEvents = opts.emitEvents !== false;
    this.ballsTotal = opts.balls ?? this.config.balls;
    this.ballsLeft = this.ballsTotal;

    const ph = this.config.physics;
    this.params = {
      gravity: ph.gravity,
      drag: ph.drag,
      maxSpeed: ph.maxSpeed,
      restThreshold: ph.restThreshold,
    };

    this.buildFlippers();
    if (this.autoPlay) {
      this.ai = new AutoPlayer(this);
    }
    this.spawnBall();
  }

  private buildFlippers() {
    for (const def of this.config.flippers) {
      const radius = def.radius ?? 13;
      const prim: Prim = {
        kind: 'seg',
        a: { x: def.pivot[0], y: def.pivot[1] },
        b: { x: def.pivot[0], y: def.pivot[1] },
        r: radius,
        rest: 0.4,
        fric: 0.3,
        tag: 'flipper',
        motion: { pivot: { x: def.pivot[0], y: def.pivot[1] }, omega: 0 },
      };
      const flipper: Flipper = {
        pivot: { x: def.pivot[0], y: def.pivot[1] },
        length: def.length,
        radius,
        restAngle: def.restAngle,
        flipAngle: def.flipAngle,
        side: def.side,
        speed: def.speed ?? this.config.physics.flipperSpeed,
        angle: def.restAngle,
        omega: 0,
        pressed: false,
        prim,
      };
      this.updateFlipperPrim(flipper);
      this.flippers.push(flipper);
      this.prims.push(prim);
    }
  }

  private updateFlipperPrim(f: Flipper) {
    const tip = {
      x: f.pivot.x + Math.cos(f.angle) * f.length,
      y: f.pivot.y + Math.sin(f.angle) * f.length,
    };
    f.prim.a = { x: f.pivot.x, y: f.pivot.y };
    f.prim.b = tip;
    if (f.prim.motion) f.prim.motion.omega = f.omega;
  }

  private spawnBall() {
    const pl = this.config.plunger;
    this.ball = {
      p: { x: pl.x, y: pl.y },
      v: { x: 0, y: 0 },
      r: this.config.physics.ballRadius,
      alive: true,
      inLane: true,
    };
    this.ballState = 'lane';
    this.plungerCharge = 0;
    this.ballSaveTimer = 0;
    this.ballSaveUsed = false;
    this.lowSpeedTime = 0;
    this.ballAge = 0;
    // seeded launch target for the plunger
    this.launchTarget = this.rng.range(0.86, 1.0);
  }

  private launchBall() {
    if (!this.ball) return;
    const pl = this.config.plunger;
    const power = (pl.power ?? this.config.physics.launchPower) * this.plungerCharge;
    const variation = 0.93 + 0.14 * this.rng.next();
    this.ball.v.x = this.rng.range(-40, 40);
    this.ball.v.y = -power * variation;
    this.ball.inLane = false;
    this.ballState = 'play';
    this.ballSaveTimer = this.config.ballSaveTime ?? 6;
    this.pushEvent({ type: 'launch', x: this.ball.p.x, y: this.ball.p.y });
  }

  setFlipper(side: 'left' | 'right', pressed: boolean) {
    if (side === 'left') this.inputLeft = pressed;
    else this.inputRight = pressed;
  }

  pressLaunch() {
    this.inputLaunch = true;
  }

  /** Advance by real elapsed time (live play). */
  update(realDt: number) {
    this.accumulator += Math.min(realDt, 0.1);
    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < 60) {
      this.step(FIXED_DT);
      this.accumulator -= FIXED_DT;
      steps++;
    }
  }

  /** One fixed physics/logic step. */
  step(dt: number) {
    if (this.gameOver) return;
    this.time += dt;

    // --- flippers ---
    for (const f of this.flippers) {
      let pressed = false;
      if (this.autoPlay && this.ai) {
        pressed = this.ai.update(f, dt);
      } else {
        pressed = f.side === 'left' ? this.inputLeft : this.inputRight;
      }
      const prev = f.angle;
      f.pressed = pressed;
      const target = pressed ? f.flipAngle : f.restAngle;
      const diff = target - f.angle;
      const maxDelta = f.speed * dt;
      if (Math.abs(diff) <= maxDelta) {
        f.angle = target;
      } else {
        f.angle += Math.sign(diff) * maxDelta;
      }
      f.omega = dt > 0 ? (f.angle - prev) / dt : 0;
      this.updateFlipperPrim(f);
      if (pressed && prev === f.restAngle && f.angle !== f.restAngle) {
        // just started flipping
      }
    }

    // --- ball ---
    if (this.ball && this.ball.alive) {
      this.updateBall(dt);
    } else if (!this.gameOver) {
      // no ball: maybe spawn next
      this.trySpawnNext();
    }

    // streak timer
    if (this.streakTimer > 0) {
      this.streakTimer -= dt;
      if (this.streakTimer <= 0) {
        this.streak = 0;
        this.multiplier = 1;
      }
    }

    // ball save timer
    if (this.ballSaveTimer > 0 && this.ballState === 'play') {
      this.ballSaveTimer -= dt;
    }
  }

  private updateBall(dt: number) {
    const ball = this.ball!;

    if (this.ballState === 'lane') {
      // plunger charging
      this.plungerCharge = clamp(this.plungerCharge + dt / this.config.physics.plungerTime, 0, 1);
      // hold the ball in the lane (resting on plunger)
      ball.v.x = 0;
      ball.v.y = 0;
      ball.p.y = this.config.plunger.y;
      const threshold = this.autoPlay ? this.launchTarget : 1.0;
      if (this.inputLaunch) {
        // manual launch: guarantee a usable shot even on a tap
        this.plungerCharge = Math.max(this.plungerCharge, 0.9);
        this.launchBall();
      } else if (this.plungerCharge >= threshold && this.autoPlay) {
        this.launchBall();
      }
      this.inputLaunch = false;
      return;
    }

    // in play: integrate + collide
    integrate(ball, dt, this.params);
    const hits = collide(ball, this.prims, this.params);
    this.processHits(hits);

    // sensors (lanes)
    this.checkLanes();

    // safety: a launched ball that falls back into the plunger lane re-charges
    if (ball.p.x > 886 && ball.p.y > 470 && ball.v.y > -60) {
      this.ballState = 'lane';
      ball.inLane = true;
      ball.v.x = 0;
      ball.v.y = 0;
      this.plungerCharge = 0;
      return;
    }

    // safety: a ball that lives absurdly long is counted as drained
    this.ballAge += dt;
    if (this.ballAge > 120) {
      this.ballSaveTimer = 0;
      this.onDrain();
      return;
    }

    // drain / escape
    const cfg = this.config;
    if (ball.p.y > cfg.drainY) {
      this.onDrain();
      return;
    }
    const margin = 60;
    if (
      ball.p.x < -margin ||
      ball.p.x > cfg.width + margin ||
      ball.p.y < -margin
    ) {
      this.onEscape();
      return;
    }

    // anti-stuck
    const sp = Math.hypot(ball.v.x, ball.v.y);
    if (sp < 26) {
      this.lowSpeedTime += dt;
      if (this.lowSpeedTime > 0.7) {
        this.nudgeBall(this.lowSpeedTime > 2.0);
        this.lowSpeedTime = 0;
      }
    } else {
      this.lowSpeedTime = 0;
    }
  }

  private nudgeBall(strong: boolean) {
    const ball = this.ball!;
    const cfg = this.config;
    const cx = cfg.width / 2;
    let dirX = Math.sign(cx - ball.p.x);
    if (dirX === 0) dirX = this.rng.chance(0.5) ? 1 : -1;
    const power = strong ? this.rng.range(420, 640) : this.rng.range(170, 320);
    ball.v.x += dirX * power;
    ball.v.y -= this.rng.range(strong ? 420 : 220, strong ? 720 : 430);
    this.pushEvent({ type: 'stuck', x: ball.p.x, y: ball.p.y });
  }

  private processHits(hits: Hit[]) {
    const scored = new Set<Prim>();
    for (const hit of hits) {
      const prim = hit.prim;
      if (prim.tag === 'wall' || prim.tag === 'flipper') {
        if (hit.speed > 120) {
          this.pushEvent({
            type: prim.tag === 'flipper' ? 'flipper' : 'wall',
            x: hit.point.x,
            y: hit.point.y,
            strength: hit.speed,
          });
        }
        continue;
      }
      // scoring primitives: score once per step
      if (scored.has(prim)) continue;
      scored.add(prim);

      let base = prim.score ?? 0;
      if (prim.tag === 'bumper' || prim.tag === 'sling' || prim.tag === 'target') {
        this.registerStreak();
      }
      const gained = Math.round(base * this.multiplier);
      this.score += gained;

      if (prim.tag === 'bumper') {
        this.pushEvent({ type: 'bumper', x: hit.point.x, y: hit.point.y, score: gained, strength: hit.speed });
        this.flashRef(prim.ref);
      } else if (prim.tag === 'sling') {
        this.pushEvent({ type: 'sling', x: hit.point.x, y: hit.point.y, score: gained, strength: hit.speed });
      } else if (prim.tag === 'target') {
        this.pushEvent({ type: 'target', x: hit.point.x, y: hit.point.y, score: gained, id: prim.id });
        this.hitTarget(prim);
      } else if (prim.tag === 'post') {
        this.pushEvent({ type: 'post', x: hit.point.x, y: hit.point.y, score: gained, strength: hit.speed });
      }
    }
  }

  private flashRef(ref: unknown) {
    const r = ref as any;
    if (r && typeof r === 'object') {
      r._flash = 1;
    }
  }

  private hitTarget(prim: Prim) {
    if (!prim.id) return;
    this.litTargets.add(prim.id);
    const all = this.config.targets ?? [];
    if (all.length > 0 && this.litTargets.size >= all.length) {
      this.score += 5000;
      this.pushEvent({ type: 'bonus', x: this.config.width / 2, y: this.config.height / 2, score: 5000, text: 'TARGETS +5000' });
      this.litTargets.clear();
      this.bumpMultiplier();
    }
  }

  private checkLanes() {
    const ball = this.ball;
    if (!ball) return;
    for (const lane of this.config.lanes ?? []) {
      const inside =
        ball.p.x >= lane.x - lane.w / 2 &&
        ball.p.x <= lane.x + lane.w / 2 &&
        ball.p.y >= lane.y - lane.h / 2 &&
        ball.p.y <= lane.y + lane.h / 2;
      const key = `lane:${lane.id}`;
      const was = (this as any)[`_in_${key}`] as boolean | undefined;
      if (inside && !was) {
        const gained = Math.round(lane.score * this.multiplier);
        this.score += gained;
        this.registerStreak();
        this.litLanes.add(lane.id);
        this.pushEvent({ type: 'lane', x: lane.x, y: lane.y, score: gained, id: lane.id });
        const all = this.config.lanes ?? [];
        if (all.length > 0 && this.litLanes.size >= all.length) {
          this.score += 2500;
          this.pushEvent({ type: 'bonus', x: this.config.width / 2, y: 200, score: 2500, text: 'LANES +2500' });
          this.litLanes.clear();
          this.bumpMultiplier();
        }
      }
      (this as any)[`_in_${key}`] = inside;
    }
  }

  private registerStreak() {
    this.streak += 1;
    this.streakTimer = 3.0;
    this.multiplier = clamp(1 + Math.floor(this.streak / 5), 1, 6);
  }

  private bumpMultiplier() {
    this.multiplier = clamp(this.multiplier + 1, 1, 8);
    this.streakTimer = 4.0;
  }

  private onDrain() {
    const ball = this.ball!;
    // ball save?
    if (this.ballSaveTimer > 0 && !this.ballSaveUsed) {
      this.ballSaveUsed = true;
      this.pushEvent({ type: 'save', x: ball.p.x, y: ball.p.y, text: 'BALL SAVED' });
      // relaunch from the lane
      this.spawnBall();
      return;
    }
    this.drained += 1;
    this.ballsLeft -= 1;
    this.pushEvent({ type: 'drain', x: ball.p.x, y: ball.p.y });
    this.ball = null;
    this.ballState = 'dead';
    this.streak = 0;
    this.multiplier = 1;
    this.litLanes.clear();
    this.litTargets.clear();
    if (this.ballsLeft <= 0) {
      this.gameOver = true;
      this.pushEvent({ type: 'gameover', x: this.config.width / 2, y: this.config.height / 2 });
    }
  }

  private onEscape() {
    this.escaped += 1;
    this.ballsLeft -= 1;
    this.pushEvent({ type: 'drain', x: this.ball!.p.x, y: this.ball!.p.y });
    this.ball = null;
    this.ballState = 'dead';
    if (this.ballsLeft <= 0) {
      this.gameOver = true;
      this.pushEvent({ type: 'gameover', x: this.config.width / 2, y: this.config.height / 2 });
    }
  }

  private trySpawnNext() {
    if (this.gameOver) return;
    if (this.ballsLeft > 0 && !this.ball) {
      this.spawnBall();
    }
  }

  private pushEvent(e: GameEvent) {
    if (this.emitEvents) this.events.push(e);
  }

  drainEvents(): GameEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  snapshot(): GameSnapshot {
    return {
      score: this.score,
      balls: this.ballsTotal,
      ballsLeft: this.ballsLeft,
      drained: this.drained,
      escaped: this.escaped,
      seconds: this.time,
      multiplier: this.multiplier,
      gameOver: this.gameOver,
      table: this.config.name,
      seed: this.seed,
    };
  }
}

export { FIXED_DT };