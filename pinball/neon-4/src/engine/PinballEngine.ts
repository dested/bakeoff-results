import type {
  TableConfig,
  FlipperDef,
  BumperDef,
  TargetDef,
  RolloverDef,
  SpinnerDef,
  SaucerDef,
} from '../schema/tableSchema';
import {
  compileTableGeometry,
  sampleRampAtS,
  type CapsuleSegment,
  type CompiledGeometry,
  type CompiledRamp,
} from './geometry';
import { SeededRNG } from './prng';
import type { DmdMessage, GameEvent } from './events';

export const FIXED_DT = 1 / 240;

export interface BallState {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  layer: 0 | 1;
  rampId: string | null;
  rampS: number;
  rampU: number;
  rampVs: number;
  rampVu: number;
  rampCrested: boolean;
  inShooterLane: boolean;
  capturedBySaucerId: string | null;
  stuckTimer: number;
  rampExitCooldown: number;
  rolloverInside: Set<string>;
  spinnerLastSign: Map<string, number>;
}

export interface FlipperRuntime {
  def: FlipperDef;
  restAngle: number;
  activeAngle: number;
  angle: number;
  prevAngle: number;
  omega: number;
  pressed: boolean;
  swingGlow: number;
}

export interface BumperRuntime {
  def: BumperDef;
  flash: number;
  recoil: number;
  hits: number;
}

export interface SlingshotRuntime {
  id: string;
  color: string;
  flash: number;
  cooldown: number;
}

export interface TargetRuntime {
  def: TargetDef;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  isDown: boolean;
  dropAnim: number; // 0 = up, 1 = retracted
  lit: boolean;
  flash: number;
  cooldown: number;
}

export interface RolloverRuntime {
  def: RolloverDef;
  lit: boolean;
  flash: number;
  cooldown: number;
}

export interface SpinnerRuntime {
  def: SpinnerDef;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  nx: number;
  ny: number;
  angle: number;
  omega: number;
  accumRad: number;
  flash: number;
}

export interface SaucerRuntime {
  def: SaucerDef;
  ballId: number | null;
  holdTimer: number;
  cooldown: number;
  flash: number;
}

export interface RampRuntime {
  compiled: CompiledRamp;
  flash: number;
  chaseProgress: number; // 0..1 when active
  activeBallCount: number;
}

export interface EngineOptions {
  seed?: number | string;
  ballsPerGame?: number;
  headless?: boolean;
  collectEvents?: boolean;
}

export interface HeadlessPlayResult {
  score: number;
  drained: number;
  escaped: number;
  seconds: number;
}

const DEG2RAD = Math.PI / 180;
const MULTIPLIER_LADDER = [1, 2, 3, 4, 6, 8, 10];

export class PinballEngine {
  public readonly config: TableConfig;
  public readonly geometry: CompiledGeometry;
  public rng: SeededRNG;
  public readonly headless: boolean;
  public readonly collectEvents: boolean;

  public mode: 'ready' | 'playing' | 'game_over' = 'playing';
  public score = 0;
  public highScore = 0;
  public ballNumber = 1;
  public ballsPerGame: number;
  public drainedCount = 0;
  public physicalDrains = 0;
  public escapedCount = 0;
  public elapsedSeconds = 0;

  public multiplierIndex = 0;
  public ballBonus = 0;
  public comboCount = 0;
  public comboTimer = 0;
  public bumperComboCount = 0;
  public bumperComboTimer = 0;

  public ballSaveTimer = 0;
  public skillShotTimer = 0;
  public skillShotRolloverId: string | null = null;
  public lockCount = 0;
  public lockLit = true; // First lock open right away for exciting early progression!
  public multiballActive = false;
  public jackpotCount = 0;
  public superJackpotLit = false;
  public frenzyTimer = 0;
  public kickbackLit = true;

  public tiltWarnings = 0;
  public tilted = false;
  public nudgeCooldown = 0;
  public nudgeShakeX = 0;
  public nudgeShakeY = 0;

  public lightShowMode: 'play' | 'multiball' | 'frenzy' | 'jackpot' | 'tilt' = 'play';
  public lightShowTimer = 0;
  public dmdMessage: DmdMessage | null = null;

  public plungerPower = 0;
  public plungerPulling = false;
  public plungerSpringAnim = 0;

  public balls: BallState[] = [];
  private nextBallId = 1;
  private pendingAutoLaunchQueue: Array<{ delay: number; power: number }> = [];
  private nextBallServeTimer = 0;

  public flippers: FlipperRuntime[] = [];
  public bumpers: Map<string, BumperRuntime> = new Map();
  public slingshots: Map<string, SlingshotRuntime> = new Map();
  public targets: Map<string, TargetRuntime> = new Map();
  public bankResetTimers: Map<string, number> = new Map();
  public rollovers: Map<string, RolloverRuntime> = new Map();
  public rolloverGroups: Map<string, RolloverRuntime[]> = new Map();
  public spinners: Map<string, SpinnerRuntime> = new Map();
  public saucers: Map<string, SaucerRuntime> = new Map();
  public ramps: Map<string, RampRuntime> = new Map();

  public leftFlipperInput = false;
  public rightFlipperInput = false;

  public events: GameEvent[] = [];

  constructor(config: TableConfig, options: EngineOptions = {}) {
    this.config = config;
    this.geometry = compileTableGeometry(config);
    this.headless = Boolean(options.headless);
    this.collectEvents = options.collectEvents ?? !this.headless;
    this.ballsPerGame = options.ballsPerGame ?? config.rules.ballsPerGame;
    this.rng = new SeededRNG(options.seed ?? 1337);

    this.initElements();
    this.startNewGame(options.seed ?? 1337, this.ballsPerGame);
  }

  public get multiplier(): number {
    return MULTIPLIER_LADDER[Math.min(this.multiplierIndex, MULTIPLIER_LADDER.length - 1)];
  }

  public get ballsRemaining(): number {
    if (this.mode === 'game_over') return 0;
    return Math.max(0, this.ballsPerGame - this.ballNumber + 1);
  }

  private initElements(): void {
    this.flippers = this.config.flippers.map((def) => {
      const restAngle = def.restAngleDeg * DEG2RAD;
      const activeAngle = def.activeAngleDeg * DEG2RAD;
      return {
        def,
        restAngle,
        activeAngle,
        angle: restAngle,
        prevAngle: restAngle,
        omega: 0,
        pressed: false,
        swingGlow: 0,
      };
    });

    this.bumpers.clear();
    for (const def of this.config.bumpers) {
      this.bumpers.set(def.id, { def, flash: 0, recoil: 0, hits: 0 });
    }

    this.slingshots.clear();
    for (const def of this.config.slingshots) {
      this.slingshots.set(def.id, { id: def.id, color: def.color, flash: 0, cooldown: 0 });
    }

    this.targets.clear();
    for (const def of this.config.targets) {
      const rad = def.angleDeg * DEG2RAD;
      const half = def.width * 0.5;
      const dx = Math.cos(rad) * half;
      const dy = Math.sin(rad) * half;
      this.targets.set(def.id, {
        def,
        ax: def.x - dx,
        ay: def.y - dy,
        bx: def.x + dx,
        by: def.y + dy,
        isDown: false,
        dropAnim: 0,
        lit: false,
        flash: 0,
        cooldown: 0,
      });
    }

    this.rollovers.clear();
    this.rolloverGroups.clear();
    for (const def of this.config.rollovers) {
      const rt: RolloverRuntime = { def, lit: false, flash: 0, cooldown: 0 };
      this.rollovers.set(def.id, rt);
      const list = this.rolloverGroups.get(def.groupId) ?? [];
      list.push(rt);
      this.rolloverGroups.set(def.groupId, list);
    }

    this.spinners.clear();
    for (const def of this.config.spinners) {
      const rad = def.angleDeg * DEG2RAD;
      const half = def.width * 0.5;
      const dx = Math.cos(rad) * half;
      const dy = Math.sin(rad) * half;
      const len = Math.hypot(dx * 2, dy * 2) || 1;
      this.spinners.set(def.id, {
        def,
        ax: def.x - dx,
        ay: def.y - dy,
        bx: def.x + dx,
        by: def.y + dy,
        nx: -(dy * 2) / len,
        ny: (dx * 2) / len,
        angle: 0,
        omega: 0,
        accumRad: 0,
        flash: 0,
      });
    }

    this.saucers.clear();
    for (const def of this.config.saucers) {
      this.saucers.set(def.id, {
        def,
        ballId: null,
        holdTimer: 0,
        cooldown: 0,
        flash: 0,
      });
    }

    this.ramps.clear();
    for (const compiled of this.geometry.ramps) {
      this.ramps.set(compiled.def.id, {
        compiled,
        flash: 0,
        chaseProgress: 0,
        activeBallCount: 0,
      });
    }
  }

  public startNewGame(seed: number | string = 1337, ballsPerGame?: number): void {
    this.rng = new SeededRNG(seed);
    this.ballsPerGame = ballsPerGame ?? this.config.rules.ballsPerGame;
    this.mode = 'playing';
    this.score = 0;
    this.ballNumber = 1;
    this.drainedCount = 0;
    this.physicalDrains = 0;
    this.escapedCount = 0;
    this.elapsedSeconds = 0;

    this.multiplierIndex = 0;
    this.ballBonus = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.bumperComboCount = 0;
    this.bumperComboTimer = 0;
    this.ballSaveTimer = 0;
    this.skillShotTimer = 0;
    this.skillShotRolloverId = null;
    this.lockCount = 0;
    this.lockLit = true;
    this.multiballActive = false;
    this.jackpotCount = 0;
    this.superJackpotLit = false;
    this.frenzyTimer = 0;
    this.kickbackLit = true;

    this.tiltWarnings = 0;
    this.tilted = false;
    this.nudgeCooldown = 0;
    this.nudgeShakeX = 0;
    this.nudgeShakeY = 0;
    this.lightShowMode = 'play';
    this.lightShowTimer = 0;
    this.dmdMessage = null;

    this.plungerPower = 0;
    this.plungerPulling = false;
    this.plungerSpringAnim = 0;
    this.leftFlipperInput = false;
    this.rightFlipperInput = false;

    this.balls = [];
    this.nextBallId = 1;
    this.pendingAutoLaunchQueue = [];
    this.nextBallServeTimer = 0;
    this.bankResetTimers.clear();
    this.events = [];

    for (const f of this.flippers) {
      f.angle = f.restAngle;
      f.prevAngle = f.restAngle;
      f.omega = 0;
      f.pressed = false;
      f.swingGlow = 0;
    }
    for (const b of this.bumpers.values()) {
      b.flash = 0;
      b.recoil = 0;
      b.hits = 0;
    }
    for (const s of this.slingshots.values()) {
      s.flash = 0;
      s.cooldown = 0;
    }
    for (const t of this.targets.values()) {
      t.isDown = false;
      t.dropAnim = 0;
      t.lit = false;
      t.flash = 0;
      t.cooldown = 0;
    }
    for (const r of this.rollovers.values()) {
      r.lit = false;
      r.flash = 0;
      r.cooldown = 0;
    }
    for (const sp of this.spinners.values()) {
      sp.angle = 0;
      sp.omega = 0;
      sp.accumRad = 0;
      sp.flash = 0;
    }
    for (const sc of this.saucers.values()) {
      sc.ballId = null;
      sc.holdTimer = 0;
      sc.cooldown = 0;
      sc.flash = 0;
    }
    for (const rm of this.ramps.values()) {
      rm.flash = 0;
      rm.chaseProgress = 0;
      rm.activeBallCount = 0;
    }

    this.emit({ type: 'game_start', seed: this.rng.initialSeed });
    this.serveBallToShooter();
    this.showDmd(`BALL ${this.ballNumber}`, 'LAUNCH FOR SKILL SHOT', undefined, 2, 2.2, 'normal');
  }

  public emit(event: GameEvent): void {
    if (!this.collectEvents) return;
    this.events.push(event);
  }

  public drainEvents(): GameEvent[] {
    if (this.events.length === 0) return [];
    const out = this.events;
    this.events = [];
    return out;
  }

  public showDmd(
    title: string,
    subtitle: string | undefined,
    value: string | undefined,
    priority: number,
    duration: number,
    style: DmdMessage['style'],
  ): void {
    if (this.headless) return;
    if (this.dmdMessage && this.dmdMessage.remaining > 0 && this.dmdMessage.priority > priority) {
      return;
    }
    this.dmdMessage = {
      title,
      subtitle,
      value,
      priority,
      duration,
      remaining: duration,
      style,
    };
  }

  private addScore(basePoints: number, includeMultiplier = true): number {
    const frenzyMult = this.frenzyTimer > 0 ? 2 : 1;
    const mult = includeMultiplier ? this.multiplier : 1;
    const total = Math.round(basePoints * mult * frenzyMult);
    this.score += total;
    if (this.score > this.highScore) this.highScore = this.score;
    return total;
  }

  public serveBallToShooter(): BallState {
    const r = this.config.dimensions.ballRadius;
    const px = this.config.plunger.x;
    const py = this.config.plunger.restY - r - 1;
    const ball: BallState = {
      id: this.nextBallId++,
      x: px,
      y: py,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      layer: 0,
      rampId: null,
      rampS: 0,
      rampU: 0,
      rampVs: 0,
      rampVu: 0,
      rampCrested: false,
      inShooterLane: true,
      capturedBySaucerId: null,
      stuckTimer: 0,
      rampExitCooldown: 0,
      rolloverInside: new Set(),
      spinnerLastSign: new Map(),
    };
    this.balls.push(ball);

    // Pick a flashing skill-shot top rollover lane
    const skillCandidates = Array.from(this.rollovers.values()).filter((ro) => ro.def.skillShot);
    if (skillCandidates.length > 0) {
      const idx = this.rng.int(0, skillCandidates.length - 1);
      this.skillShotRolloverId = skillCandidates[idx].def.id;
      this.skillShotTimer = 8.0;
    }

    return ball;
  }

  public hasBallInShooterLane(): boolean {
    return this.balls.some(
      (b) => b.inShooterLane && b.y > this.config.plunger.restY - 90 && !b.capturedBySaucerId,
    );
  }

  public setFlipper(side: 'left' | 'right', pressed: boolean): void {
    const prev = side === 'left' ? this.leftFlipperInput : this.rightFlipperInput;
    if (side === 'left') this.leftFlipperInput = pressed;
    else this.rightFlipperInput = pressed;

    if (pressed && !prev && !this.tilted && this.mode === 'playing') {
      // Lane change on top rollover groups!
      this.rotateLaneChangeGroups(side === 'left' ? -1 : 1);
      // Emit flipper clack for each flipper on this side
      for (const f of this.flippers) {
        if (f.def.side === side) {
          this.emit({ type: 'flipper', side, active: true, x: f.def.x, y: f.def.y });
        }
      }
    } else if (!pressed && prev && !this.tilted) {
      for (const f of this.flippers) {
        if (f.def.side === side) {
          this.emit({ type: 'flipper', side, active: false, x: f.def.x, y: f.def.y });
        }
      }
    }
  }

  private rotateLaneChangeGroups(dir: -1 | 1): void {
    for (const group of this.rolloverGroups.values()) {
      if (group.length < 2 || !group[0].def.laneChange) continue;
      const states = group.map((r) => r.lit);
      if (!states.some(Boolean) || states.every(Boolean)) continue;
      for (let i = 0; i < group.length; i++) {
        const src = (i - dir + group.length) % group.length;
        group[i].lit = states[src];
      }
    }
  }

  public setPlungerPulling(pulling: boolean): void {
    if (this.mode !== 'playing') return;
    if (pulling && !this.plungerPulling) {
      this.plungerPulling = true;
    } else if (!pulling && this.plungerPulling) {
      this.plungerPulling = false;
      if (this.plungerPower > 0.08) {
        this.releasePlunger(this.plungerPower);
      }
      this.plungerPower = 0;
    }
  }

  public releasePlunger(powerOverride?: number): boolean {
    if (this.mode !== 'playing') return false;
    const power = Math.max(0.15, Math.min(1, powerOverride ?? this.plungerPower));
    const shooterBalls = this.balls.filter(
      (b) => b.inShooterLane && b.y > this.config.plunger.restY - 120 && !b.capturedBySaucerId,
    );
    if (shooterBalls.length === 0) {
      this.plungerPower = 0;
      this.plungerPulling = false;
      return false;
    }

    const minSpeed = this.config.physics.plungerMaxSpeed * 0.42;
    const maxSpeed = this.config.physics.plungerMaxSpeed;
    // Slight deterministic seeded speed variance so every seed takes a unique authentic path
    const jitter = 1 + this.rng.signed() * 0.014;
    const launchSpeed = (minSpeed + Math.pow(power, 1.1) * (maxSpeed - minSpeed)) * jitter;

    for (const ball of shooterBalls) {
      ball.vy = -launchSpeed;
      ball.vx = this.rng.signed() * 8;
      ball.y = Math.min(ball.y, this.config.plunger.restY - this.config.dimensions.ballRadius - 2);
    }

    this.plungerSpringAnim = 1.0;
    this.plungerPower = 0;
    this.plungerPulling = false;

    // Activate ball save when first ball launches
    if (!this.multiballActive && this.ballSaveTimer <= 0 && this.config.rules.ballSaveSeconds > 0) {
      this.ballSaveTimer = this.config.rules.ballSaveSeconds;
    }

    this.emit({
      type: 'plunger_launch',
      speed: launchSpeed,
      x: this.config.plunger.x,
      y: this.config.plunger.restY,
    });
    return true;
  }

  public nudge(dir: 'left' | 'right' | 'up'): void {
    if (this.mode !== 'playing' || this.tilted || this.nudgeCooldown > 0) return;
    this.nudgeCooldown = 0.35;
    this.tiltWarnings++;

    const impulseX = dir === 'left' ? -155 : dir === 'right' ? 155 : this.rng.signed() * 35;
    const impulseY = dir === 'up' ? -165 : -65;

    this.nudgeShakeX = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    this.nudgeShakeY = -1;

    if (this.tiltWarnings >= 3) {
      this.tilted = true;
      this.leftFlipperInput = false;
      this.rightFlipperInput = false;
      this.lightShowMode = 'tilt';
      this.ballBonus = 0;
      this.showDmd('TILT!', 'FLIPPERS DISABLED', undefined, 10, 4.0, 'tilt');
      this.emit({ type: 'nudge', dir, warnings: this.tiltWarnings, tilted: true });
      return;
    }

    for (const ball of this.balls) {
      if (ball.inShooterLane || ball.capturedBySaucerId || ball.layer === 1) continue;
      ball.vx += impulseX;
      ball.vy += impulseY;
    }

    const msg = this.tiltWarnings === 2 ? 'DANGER! DANGER!' : 'DANGER!';
    this.showDmd(msg, `TILT WARNING ${this.tiltWarnings}/2`, undefined, 6, 1.4, 'tilt');
    this.emit({ type: 'nudge', dir, warnings: this.tiltWarnings, tilted: false });
  }

  public step(dt: number = FIXED_DT): void {
    if (this.mode !== 'playing') return;

    this.elapsedSeconds += dt;

    // Update plunger charging if held
    if (this.plungerPulling) {
      this.plungerPower = Math.min(1, this.plungerPower + dt * 0.92);
    }
    this.plungerSpringAnim = Math.max(0, this.plungerSpringAnim - dt * 5.5);

    // Decay visual / gameplay timers
    if (this.nudgeCooldown > 0) this.nudgeCooldown = Math.max(0, this.nudgeCooldown - dt);
    this.nudgeShakeX *= Math.pow(0.002, dt);
    this.nudgeShakeY *= Math.pow(0.002, dt);

    if (this.ballSaveTimer > 0 && !this.hasBallInShooterLane()) {
      this.ballSaveTimer = Math.max(0, this.ballSaveTimer - dt);
    }
    if (this.skillShotTimer > 0 && !this.hasBallInShooterLane()) {
      this.skillShotTimer = Math.max(0, this.skillShotTimer - dt);
      if (this.skillShotTimer === 0) this.skillShotRolloverId = null;
    }
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.comboCount = 0;
    }
    if (this.bumperComboTimer > 0) {
      this.bumperComboTimer = Math.max(0, this.bumperComboTimer - dt);
      if (this.bumperComboTimer === 0) this.bumperComboCount = 0;
    }
    if (this.frenzyTimer > 0) {
      this.frenzyTimer = Math.max(0, this.frenzyTimer - dt);
      if (this.frenzyTimer === 0 && !this.multiballActive && !this.tilted) {
        this.lightShowMode = 'play';
      }
    }
    if (this.lightShowTimer > 0) {
      this.lightShowTimer = Math.max(0, this.lightShowTimer - dt);
      if (this.lightShowTimer === 0 && !this.tilted) {
        this.lightShowMode = this.multiballActive
          ? 'multiball'
          : this.frenzyTimer > 0
            ? 'frenzy'
            : 'play';
      }
    }
    if (this.dmdMessage && this.dmdMessage.remaining > 0) {
      this.dmdMessage.remaining = Math.max(0, this.dmdMessage.remaining - dt);
      if (this.dmdMessage.remaining === 0) this.dmdMessage = null;
    }

    // Pending auto-launch balls (multiball / ball save)
    if (this.pendingAutoLaunchQueue.length > 0) {
      for (let i = this.pendingAutoLaunchQueue.length - 1; i >= 0; i--) {
        this.pendingAutoLaunchQueue[i].delay -= dt;
        if (this.pendingAutoLaunchQueue[i].delay <= 0) {
          const item = this.pendingAutoLaunchQueue.splice(i, 1)[0];
          const b = this.serveBallToShooter();
          b.vy = -this.config.physics.plungerMaxSpeed * item.power;
          b.vx = this.rng.signed() * 10;
          this.plungerSpringAnim = 1.0;
          this.emit({
            type: 'plunger_launch',
            speed: Math.abs(b.vy),
            x: this.config.plunger.x,
            y: this.config.plunger.restY,
          });
        }
      }
    }

    // Next ball serve timer after drain
    if (this.nextBallServeTimer > 0) {
      this.nextBallServeTimer -= dt;
      if (this.nextBallServeTimer <= 0 && this.balls.length === 0 && this.mode === 'playing') {
        this.serveBallToShooter();
        this.showDmd(`BALL ${this.ballNumber}`, 'SKILL SHOT READY', undefined, 2, 2.0, 'normal');
      }
    }

    // Update element timers & animations
    for (const b of this.bumpers.values()) {
      b.flash = Math.max(0, b.flash - dt * 4.5);
      b.recoil = Math.max(0, b.recoil - dt * 11);
    }
    for (const s of this.slingshots.values()) {
      s.flash = Math.max(0, s.flash - dt * 5.0);
      s.cooldown = Math.max(0, s.cooldown - dt);
    }
    for (const t of this.targets.values()) {
      t.flash = Math.max(0, t.flash - dt * 4.0);
      t.cooldown = Math.max(0, t.cooldown - dt);
      const targetAnim = t.isDown ? 1 : 0;
      t.dropAnim += (targetAnim - t.dropAnim) * Math.min(1, dt * 18);
    }
    for (const [bankId, timer] of this.bankResetTimers.entries()) {
      const nextT = timer - dt;
      if (nextT <= 0) {
        this.bankResetTimers.delete(bankId);
        for (const t of this.targets.values()) {
          if (t.def.bankId === bankId) {
            t.isDown = false;
            t.lit = false;
            t.flash = 0.8;
          }
        }
      } else {
        this.bankResetTimers.set(bankId, nextT);
      }
    }
    for (const r of this.rollovers.values()) {
      r.flash = Math.max(0, r.flash - dt * 3.8);
      r.cooldown = Math.max(0, r.cooldown - dt);
    }
    for (const sp of this.spinners.values()) {
      sp.flash = Math.max(0, sp.flash - dt * 4.5);
      if (Math.abs(sp.omega) > 0.2) {
        const dTheta = sp.omega * dt;
        sp.angle += dTheta;
        sp.accumRad += Math.abs(dTheta);
        sp.omega *= Math.pow(0.18, dt); // realistic bearing drag
        while (sp.accumRad >= Math.PI) {
          sp.accumRad -= Math.PI;
          if (!this.tilted) {
            const pts = this.addScore(sp.def.pointsPerSpin);
            this.ballBonus += 350;
            sp.flash = 1.0;
            this.emit({
              type: 'spinner_tick',
              id: sp.def.id,
              x: sp.def.x,
              y: sp.def.y,
              speed: Math.abs(sp.omega),
              points: pts,
            });
          }
        }
      } else {
        sp.omega = 0;
        // Gently settle vertical
        sp.angle *= Math.pow(0.05, dt);
      }
    }
    for (const rm of this.ramps.values()) {
      rm.flash = Math.max(0, rm.flash - dt * 2.2);
      rm.activeBallCount = 0;
    }

    // Saucers hold & eject
    for (const sc of this.saucers.values()) {
      sc.flash = Math.max(0, sc.flash - dt * 2.5);
      sc.cooldown = Math.max(0, sc.cooldown - dt);
      if (sc.ballId !== null) {
        sc.holdTimer -= dt;
        const heldBall = this.balls.find((b) => b.id === sc.ballId);
        if (!heldBall) {
          sc.ballId = null;
        } else if (sc.holdTimer <= 0) {
          this.ejectFromSaucer(sc, heldBall);
        }
      }
    }

    // Determine adaptive micro-substeps to guarantee zero tunneling even during rapid flipper swings!
    const ballR = this.config.dimensions.ballRadius;
    const maxStepDist = ballR * 0.24; // <= 3.24 units per substep!
    let maxSpeed = 0;
    for (const b of this.balls) {
      if (b.capturedBySaucerId) continue;
      const spd = b.layer === 1 ? Math.abs(b.rampVs) : Math.hypot(b.vx, b.vy);
      if (spd > maxSpeed) maxSpeed = spd;
    }
    let flipperActiveMotion = false;
    for (const f of this.flippers) {
      const want = !this.tilted && (f.def.side === 'left' ? this.leftFlipperInput : this.rightFlipperInput);
      const target = want ? f.activeAngle : f.restAngle;
      if (Math.abs(target - f.angle) > 1e-4) {
        flipperActiveMotion = true;
        const tipSpeed = f.def.length * this.config.physics.flipperSpeed;
        if (tipSpeed > maxSpeed) maxSpeed = tipSpeed;
      }
    }

    const neededSubsteps = Math.max(
      flipperActiveMotion ? 3 : 2,
      Math.min(10, Math.ceil((maxSpeed * dt) / maxStepDist)),
    );
    const subDt = dt / neededSubsteps;

    for (let s = 0; s < neededSubsteps; s++) {
      this.stepPhysicsSubstep(subDt);
    }

    // Post-substep drain & escape checks
    this.handleDrainsAndEscapes(dt);
  }

  private stepPhysicsSubstep(subDt: number): void {
    const { physics, dimensions } = this.config;
    const ballR = dimensions.ballRadius;

    // 1. Advance flippers smoothly
    for (const f of this.flippers) {
      f.prevAngle = f.angle;
      const want = !this.tilted && (f.def.side === 'left' ? this.leftFlipperInput : this.rightFlipperInput);
      f.pressed = want;
      const target = want ? f.activeAngle : f.restAngle;
      const speed = want ? physics.flipperSpeed : physics.flipperReturnSpeed;
      const diff = target - f.angle;
      const maxDelta = speed * subDt;
      if (Math.abs(diff) <= maxDelta) {
        f.angle = target;
      } else {
        f.angle += Math.sign(diff) * maxDelta;
      }
      f.omega = (f.angle - f.prevAngle) / subDt;
      if (Math.abs(f.omega) > 6) {
        f.swingGlow = Math.min(1, f.swingGlow + subDt * 18);
      } else {
        f.swingGlow = Math.max(0, f.swingGlow - subDt * 6);
      }
    }

    // 2. Advance each ball
    for (const ball of this.balls) {
      if (ball.capturedBySaucerId) continue;
      if (ball.rampExitCooldown > 0) ball.rampExitCooldown = Math.max(0, ball.rampExitCooldown - subDt);

      if (ball.layer === 1 && ball.rampId) {
        this.stepBallOnRamp(ball, subDt);
        continue;
      }

      // Layer 0 (playfield) gravity & subtle rolling drag
      ball.vy += physics.gravity * subDt;
      const dragFactor = Math.max(0, 1 - physics.rollingDrag * subDt);
      ball.vx *= dragFactor;
      ball.vy *= dragFactor;

      // Clamp max speed to keep physics crisp & realistic
      const spd = Math.hypot(ball.vx, ball.vy);
      if (spd > physics.maxBallSpeed) {
        const scale = physics.maxBallSpeed / spd;
        ball.vx *= scale;
        ball.vy *= scale;
      }

      ball.x += ball.vx * subDt;
      ball.y += ball.vy * subDt;
      ball.z = 0;
      ball.vz = 0;

      // Shooter lane tracking & plunger floor
      if (ball.inShooterLane) {
        const plungerTipY = this.config.plunger.restY + this.plungerPower * 52;
        if (ball.x > this.config.dimensions.shooterWallX && ball.y + ballR > plungerTipY) {
          ball.y = plungerTipY - ballR;
          if (ball.vy > 0) ball.vy = -ball.vy * 0.25;
        }
        // Once ball exits shooter lane cleanly past the divider top, close the one-way gate!
        if (
          ball.x < this.config.dimensions.shooterWallX - ballR * 0.45 &&
          ball.y < this.config.plunger.laneTopY + 12
        ) {
          ball.inShooterLane = false;
        }
      }

      // Check ramp entrances (if ball moving upward into a ramp mouth)
      if (!ball.inShooterLane && ball.rampExitCooldown <= 0) {
        if (this.tryEnterRamp(ball)) continue;
      }

      // Collide with static walls, outer cabinet, and closed one-way gate
      for (const seg of this.geometry.outerSegments) {
        this.collideBallCapsule(ball, seg, ballR);
      }
      if (!ball.inShooterLane) {
        this.collideBallCapsule(ball, this.geometry.shooterGate, ballR);
      }
      for (const seg of this.geometry.wallSegments) {
        this.collideBallCapsule(ball, seg, ballR);
      }

      // Collide with slingshots
      for (const seg of this.geometry.slingshotSegments) {
        this.collideBallCapsule(ball, seg, ballR);
      }

      // Collide with posts
      for (const post of this.config.posts) {
        this.collideBallCircle(
          ball,
          post.x,
          post.y,
          post.radius,
          ballR,
          post.restitution,
          0,
          'rubber',
        );
      }

      // Collide with pop bumpers
      for (const bumper of this.bumpers.values()) {
        const hit = this.collideBallCircle(
          ball,
          bumper.def.x,
          bumper.def.y,
          bumper.def.radius,
          ballR,
          0.9,
          this.tilted ? 0 : bumper.def.kickSpeed,
          'bumper',
        );
        if (hit && !this.tilted) {
          this.onBumperHit(bumper, ball);
        }
      }

      // Collide with targets (standup & active drop targets)
      for (const target of this.targets.values()) {
        if (target.def.kind === 'drop' && target.isDown) continue;
        const hit = this.collideBallTarget(ball, target, ballR);
        if (hit && !this.tilted && target.cooldown <= 0) {
          this.onTargetHit(target, ball);
        }
      }

      // Collide with flippers (tapered moving capsules!)
      for (const flipper of this.flippers) {
        this.collideBallFlipper(ball, flipper, ballR);
      }

      // Re-enforce outer shell after flipper & bumper impulses so nothing can ever be pinched out
      for (const seg of this.geometry.outerSegments) {
        this.collideBallCapsule(ball, seg, ballR, true);
      }
      if (!ball.inShooterLane) {
        this.collideBallCapsule(ball, this.geometry.shooterGate, ballR, true);
      }

      // Non-solid sensors: Rollovers, Spinners, Saucers, Left Outlane Kickback
      if (!ball.inShooterLane) {
        this.checkRollovers(ball);
        this.checkSpinners(ball);
        this.checkSaucers(ball);
      }
    }

    // 3. Ball-to-ball steel collisions (for multiball)
    if (this.balls.length > 1) {
      for (let i = 0; i < this.balls.length; i++) {
        const a = this.balls[i];
        if (a.capturedBySaucerId || a.layer !== 0) continue;
        for (let j = i + 1; j < this.balls.length; j++) {
          const b = this.balls[j];
          if (b.capturedBySaucerId || b.layer !== 0) continue;
          this.collideBallBall(a, b, ballR);
        }
      }
    }
  }

  private tryEnterRamp(ball: BallState): boolean {
    const ballR = this.config.dimensions.ballRadius;
    for (const rampRt of this.ramps.values()) {
      const r = rampRt.compiled;
      const dx = ball.x - r.entryX;
      const dy = ball.y - r.entryY;
      // Project onto ramp entry frame
      const along = dx * r.entryTx + dy * r.entryTy;
      const rightNx = -r.entryTy;
      const rightNy = r.entryTx;
      const lateral = dx * rightNx + dy * rightNy;

      if (along >= -16 && along <= 34 && Math.abs(lateral) <= r.entryHalfWidth - ballR * 0.28) {
        const vAlong = ball.vx * r.entryTx + ball.vy * r.entryTy;
        if (vAlong >= r.def.entryMinSpeed) {
          ball.layer = 1;
          ball.rampId = r.def.id;
          ball.rampS = Math.max(4, along);
          const maxU = Math.max(1, r.entryHalfWidth - ballR);
          ball.rampU = Math.max(-maxU, Math.min(maxU, lateral));
          // Slight speed boost on clean ramp entry so crisp flipper shots feel exhilarating!
          ball.rampVs = vAlong * 1.12;
          ball.rampVu = (ball.vx * rightNx + ball.vy * rightNy) * 0.6;
          ball.rampCrested = false;
          rampRt.flash = 0.7;
          this.emit({
            type: 'ramp_enter',
            id: r.def.id,
            name: r.def.name,
            x: r.entryX,
            y: r.entryY,
            color: r.def.color,
          });
          return true;
        }
      }
    }
    return false;
  }

  private stepBallOnRamp(ball: BallState, subDt: number): void {
    const rampRt = ball.rampId ? this.ramps.get(ball.rampId) : undefined;
    if (!rampRt) {
      ball.layer = 0;
      ball.rampId = null;
      return;
    }

    rampRt.activeBallCount++;
    const compiled = rampRt.compiled;
    const def = compiled.def;
    const ballR = this.config.dimensions.ballRadius;

    const sample = sampleRampAtS(compiled, ball.rampS);
    // Longitudinal 3D gravity: table slope gravity along +y, plus climb resistance along +z!
    const gravity = this.config.physics.gravity;
    const climbAccel = -gravity * 1.35 * def.climbGravityScale * sample.tz;
    const tableSlopeAccel = gravity * 0.75 * sample.ty;
    const accelS = tableSlopeAccel + climbAccel - ball.rampVs * 0.14;

    ball.rampVs += accelS * subDt;
    // Keep speed bounded
    ball.rampVs = Math.max(-1200, Math.min(1850, ball.rampVs));

    ball.rampS += ball.rampVs * subDt;
    ball.rampU += ball.rampVu * subDt;
    ball.rampVu *= Math.max(0, 1 - 1.8 * subDt);

    // Track visual chase LED progress along the ramp
    rampRt.chaseProgress = Math.max(0, Math.min(1, ball.rampS / compiled.totalLength));
    rampRt.flash = Math.max(rampRt.flash, 0.45);

    if (!ball.rampCrested && ball.rampS >= compiled.totalLength * 0.45) {
      ball.rampCrested = true;
      // Ensure downhill return track has brisk momentum so balls never stall on the wireform
      if (ball.rampVs < 360) ball.rampVs = 360;
    }

    // Check if weak shot rolled back down out the entrance
    if (ball.rampS < 0) {
      const exitSample = compiled.samples[0];
      ball.layer = 0;
      ball.rampId = null;
      ball.rampExitCooldown = 0.35;
      ball.x = exitSample.x + exitSample.nx * ball.rampU - exitSample.tx * 18;
      ball.y = exitSample.y + exitSample.ny * ball.rampU - exitSample.ty * 18;
      ball.z = 0;
      const spd = Math.min(-180, ball.rampVs);
      ball.vx = exitSample.tx * spd;
      ball.vy = exitSample.ty * spd;
      ball.vz = 0;
      return;
    }

    // Check if ball completed the ramp!
    if (ball.rampS >= compiled.totalLength) {
      const endSample = compiled.samples[compiled.samples.length - 1];
      ball.layer = 0;
      ball.rampId = null;
      ball.rampExitCooldown = 0.4;
      ball.x = endSample.x;
      ball.y = endSample.y;
      ball.z = 0;
      const outSpeed = Math.max(def.exitSpeed, Math.min(540, Math.abs(ball.rampVs) * 0.55));
      const len2 = Math.hypot(endSample.tx, endSample.ty) || 1;
      ball.vx = (endSample.tx / len2) * outSpeed;
      ball.vy = (endSample.ty / len2) * outSpeed;
      ball.vz = 0;
      if (!this.tilted) {
        this.onRampComplete(rampRt, ball);
      }
      return;
    }

    // Update exact 3D world position from curvilinear coords (u strictly bounded inside guardrails!)
    const updated = sampleRampAtS(compiled, ball.rampS);
    const maxU = Math.max(1.5, updated.halfWidth - ballR);
    if (ball.rampU > maxU) {
      ball.rampU = maxU;
      if (ball.rampVu > 0) ball.rampVu = -ball.rampVu * 0.45;
    } else if (ball.rampU < -maxU) {
      ball.rampU = -maxU;
      if (ball.rampVu < 0) ball.rampVu = -ball.rampVu * 0.45;
    }

    ball.x = updated.x + updated.nx * ball.rampU;
    ball.y = updated.y + updated.ny * ball.rampU;
    ball.z = updated.z;
    ball.vx = updated.tx * ball.rampVs + updated.nx * ball.rampVu;
    ball.vy = updated.ty * ball.rampVs + updated.ny * ball.rampVu;
    ball.vz = updated.tz * ball.rampVs;
  }

  private onRampComplete(rampRt: RampRuntime, ball: BallState): void {
    const def = rampRt.compiled.def;
    rampRt.flash = 1.0;

    // Combo escalation
    this.comboCount = this.comboTimer > 0 ? Math.min(8, this.comboCount + 1) : 1;
    this.comboTimer = 5.5;
    const comboBonus = this.comboCount > 1 ? this.comboCount * 8000 : 0;

    let isJackpot = false;
    let totalAward = 0;

    if (this.multiballActive && def.isJackpotShot) {
      isJackpot = true;
      this.jackpotCount++;
      const isSuper = this.superJackpotLit || this.jackpotCount % 3 === 0;
      const baseJackpot = this.config.rules.jackpotBase * (isSuper ? 2.5 : 1);
      totalAward = this.addScore(baseJackpot + comboBonus);
      this.superJackpotLit = !isSuper && this.jackpotCount % 3 === 2;
      this.lightShowMode = 'jackpot';
      this.lightShowTimer = 2.0;
      this.showDmd(
        isSuper ? 'SUPER JACKPOT!' : 'JACKPOT!',
        def.name.toUpperCase(),
        `+${totalAward.toLocaleString()}`,
        8,
        2.6,
        'jackpot',
      );
      this.emit({
        type: 'jackpot',
        points: totalAward,
        superJackpot: isSuper,
        x: ball.x,
        y: ball.y,
      });
    } else {
      totalAward = this.addScore(def.pointsValue + comboBonus);
      this.ballBonus += 4500;
      // Completing a ramp lights Lock if not yet lit
      if (!this.lockLit && !this.multiballActive) {
        this.lockLit = true;
      }
      const title = this.comboCount >= 2 ? `${this.comboCount}X RAMP COMBO!` : def.name.toUpperCase();
      this.showDmd(
        title,
        this.lockLit && !this.multiballActive ? 'LOCK IS LIT!' : 'CLEAN SHOT!',
        `+${totalAward.toLocaleString()}`,
        5,
        2.0,
        this.comboCount >= 2 ? 'combo' : 'flash',
      );
    }

    this.emit({
      type: 'ramp_complete',
      id: def.id,
      name: def.name,
      points: totalAward,
      combo: this.comboCount,
      isJackpot,
      x: ball.x,
      y: ball.y,
      color: def.color,
    });
  }

  private collideBallCapsule(
    ball: BallState,
    seg: CapsuleSegment,
    ballR: number,
    silent = false,
  ): boolean {
    const abx = seg.bx - seg.ax;
    const aby = seg.by - seg.ay;
    const abLenSq = abx * abx + aby * aby;
    let t = 0;
    if (abLenSq > 1e-8) {
      t = ((ball.x - seg.ax) * abx + (ball.y - seg.ay) * aby) / abLenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
    }
    const cx = seg.ax + abx * t;
    const cy = seg.ay + aby * t;
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const distSq = dx * dx + dy * dy;
    const minDist = ballR + seg.radius;

    if (distSq >= minDist * minDist) return false;

    const dist = Math.sqrt(distSq);
    let nx: number;
    let ny: number;
    if (dist > 1e-6) {
      nx = dx / dist;
      ny = dy / dist;
    } else {
      const len = Math.sqrt(abLenSq) || 1;
      nx = -aby / len;
      ny = abx / len;
    }

    const penetration = minDist - dist;
    ball.x += nx * penetration;
    ball.y += ny * penetration;

    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      const impactSpeed = -vn;
      // Check active slingshot kicker!
      if (
        seg.kind === 'slingshot_active' &&
        !this.tilted &&
        seg.outNx !== undefined &&
        seg.outNy !== undefined &&
        nx * seg.outNx + ny * seg.outNy > 0.55 &&
        impactSpeed > 70
      ) {
        const sling = this.slingshots.get(seg.refId);
        if (sling && sling.cooldown <= 0) {
          sling.cooldown = 0.12;
          sling.flash = 1.0;
          const kick = (seg.kickSpeed ?? 720) * (1 + this.rng.signed() * 0.04);
          const tx = -ny;
          const ty = nx;
          const vt = ball.vx * tx + ball.vy * ty;
          ball.vx = nx * kick + tx * vt * 0.55;
          ball.vy = ny * kick + ty * vt * 0.55;

          const pts = this.addScore(seg.pointsValue ?? 750);
          this.ballBonus += 500;
          this.emit({
            type: 'slingshot_hit',
            id: seg.refId,
            x: cx,
            y: cy,
            points: pts,
            color: sling.color,
          });
          return true;
        }
      }

      const impulse = -(1 + seg.restitution) * vn;
      ball.vx += nx * impulse;
      ball.vy += ny * impulse;

      // Subtle tangential friction
      const tx = -ny;
      const ty = nx;
      const vt = ball.vx * tx + ball.vy * ty;
      ball.vx -= tx * vt * 0.04;
      ball.vy -= ty * vt * 0.04;

      if (!silent && impactSpeed > 140) {
        this.emit({
          type: 'wall_hit',
          x: cx,
          y: cy,
          speed: impactSpeed,
          material: seg.kind === 'outer' ? 'metal' : 'rubber',
        });
      }
    }
    return true;
  }

  private collideBallCircle(
    ball: BallState,
    cx: number,
    cy: number,
    radius: number,
    ballR: number,
    restitution: number,
    kickSpeed: number,
    kind: 'rubber' | 'bumper',
  ): boolean {
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const distSq = dx * dx + dy * dy;
    const minDist = ballR + radius;
    if (distSq >= minDist * minDist) return false;

    const dist = Math.sqrt(distSq) || 0.001;
    const nx = dx / dist;
    const ny = dy / dist;

    ball.x = cx + nx * (minDist + 0.05);
    ball.y = cy + ny * (minDist + 0.05);

    const vn = ball.vx * nx + ball.vy * ny;
    if (kickSpeed > 0) {
      // Pop bumper radial kick with tiny seeded angle perturbation to avoid infinite collinear loops
      const angleJitter = this.rng.signed() * 0.06;
      const cosJ = Math.cos(angleJitter);
      const sinJ = Math.sin(angleJitter);
      const knx = nx * cosJ - ny * sinJ;
      const kny = nx * sinJ + ny * cosJ;

      const tx = -ny;
      const ty = nx;
      const vt = ball.vx * tx + ball.vy * ty;
      const outSpeed = Math.max(kickSpeed, Math.abs(vn) * 0.72 + kickSpeed * 0.58);
      ball.vx = knx * outSpeed + tx * vt * 0.45;
      ball.vy = kny * outSpeed + ty * vt * 0.45;
      return true;
    }

    if (vn < 0) {
      const imp = -(1 + restitution) * vn;
      ball.vx += nx * imp;
      ball.vy += ny * imp;
      if (-vn > 150 && kind === 'rubber') {
        this.emit({ type: 'wall_hit', x: cx + nx * radius, y: cy + ny * radius, speed: -vn, material: 'rubber' });
      }
    }
    return true;
  }

  private collideBallTarget(ball: BallState, target: TargetRuntime, ballR: number): boolean {
    const abx = target.bx - target.ax;
    const aby = target.by - target.ay;
    const abLenSq = abx * abx + aby * aby;
    let t = 0;
    if (abLenSq > 1e-8) {
      t = ((ball.x - target.ax) * abx + (ball.y - target.ay) * aby) / abLenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
    }
    const cx = target.ax + abx * t;
    const cy = target.ay + aby * t;
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const distSq = dx * dx + dy * dy;
    const minDist = ballR + target.def.thickness * 0.5;
    if (distSq >= minDist * minDist) return false;

    const dist = Math.sqrt(distSq) || 0.001;
    const nx = dx / dist;
    const ny = dy / dist;
    ball.x += nx * (minDist - dist + 0.05);
    ball.y += ny * (minDist - dist + 0.05);

    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      const restitution = target.def.kind === 'drop' ? 0.45 : 0.78;
      const imp = -(1 + restitution) * vn;
      ball.vx += nx * imp;
      ball.vy += ny * imp;
      return true;
    }
    return false;
  }

  private collideBallFlipper(ball: BallState, flipper: FlipperRuntime, ballR: number): void {
    const { def, angle, omega } = flipper;
    const ax = def.x;
    const ay = def.y;
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    const bx = ax + dirX * def.length;
    const by = ay + dirY * def.length;

    const abx = bx - ax;
    const aby = by - ay;
    const abLenSq = abx * abx + aby * aby;
    let t = ((ball.x - ax) * abx + (ball.y - ay) * aby) / abLenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;

    const cx = ax + abx * t;
    const cy = ay + aby * t;
    const flipR = def.baseRadius + (def.tipRadius - def.baseRadius) * t;
    const dx = ball.x - cx;
    const dy = ball.y - cy;
    const distSq = dx * dx + dy * dy;
    const minDist = ballR + flipR;

    if (distSq >= minDist * minDist) return;

    const dist = Math.sqrt(distSq) || 0.001;
    const nx = dx / dist;
    const ny = dy / dist;

    // Push ball outside tapered capsule cleanly
    ball.x = cx + nx * (minDist + 0.08);
    ball.y = cy + ny * (minDist + 0.08);

    // Exact surface linear velocity at contact point C from rotational omega
    // Screen space (+x right, +y down): v = (-omega * ry, +omega * rx)
    const rx = cx - ax;
    const ry = cy - ay;
    const vfx = -omega * ry;
    const vfy = omega * rx;

    const relVx = ball.vx - vfx;
    const relVy = ball.vy - vfy;
    const vn = relVx * nx + relVy * ny;

    if (vn < 0) {
      const isSwinging = Math.abs(omega) > 1.2;
      // Soft damped bounce when cradling on stationary flipper; snappy energized strike when actively flipping!
      const restitution = isSwinging ? 0.58 : Math.abs(vn) < 200 ? 0.22 : 0.44;
      const imp = -(1 + restitution) * vn;
      const boost = isSwinging ? 1.12 : 1.0;

      ball.vx += nx * imp * boost;
      ball.vy += ny * imp * boost;

      // Subtle rubber grip along flipper bat for realistic aiming control
      const tx = -ny;
      const ty = nx;
      const relVt = relVx * tx + relVy * ty;
      const grip = isSwinging ? 0.14 : 0.06;
      ball.vx -= tx * relVt * grip;
      ball.vy -= ty * relVt * grip;

      // Enforce max speed
      const spd = Math.hypot(ball.vx, ball.vy);
      if (spd > this.config.physics.maxBallSpeed) {
        const s = this.config.physics.maxBallSpeed / spd;
        ball.vx *= s;
        ball.vy *= s;
      }
    }
  }

  private collideBallBall(a: BallState, b: BallState, ballR: number): void {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const distSq = dx * dx + dy * dy;
    const minDist = ballR * 2;
    if (distSq >= minDist * minDist || distSq < 1e-8) return;

    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const ny = dy / dist;
    const overlap = (minDist - dist) * 0.5;
    a.x -= nx * overlap;
    a.y -= ny * overlap;
    b.x += nx * overlap;
    b.y += ny * overlap;

    const rvx = b.vx - a.vx;
    const rvy = b.vy - a.vy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      const imp = -(1 + 0.9) * vn * 0.5;
      a.vx -= nx * imp;
      a.vy -= ny * imp;
      b.vx += nx * imp;
      b.vy += ny * imp;
      if (-vn > 120) {
        this.emit({
          type: 'ball_ball_hit',
          x: (a.x + b.x) * 0.5,
          y: (a.y + b.y) * 0.5,
          speed: -vn,
        });
      }
    }
  }

  private onBumperHit(bumper: BumperRuntime, ball: BallState): void {
    bumper.flash = 1.0;
    bumper.recoil = 1.0;
    bumper.hits++;
    this.bumperComboCount = this.bumperComboTimer > 0 ? this.bumperComboCount + 1 : 1;
    this.bumperComboTimer = 2.4;

    const pts = this.addScore(bumper.def.points + Math.min(10, this.bumperComboCount) * 250);
    this.ballBonus += 600;

    if (this.bumperComboCount === 10 || this.bumperComboCount === 20) {
      const bonus = this.addScore(15000);
      this.showDmd(
        'SUPER JETS!',
        `${this.bumperComboCount} BUMPER HITS`,
        `+${bonus.toLocaleString()}`,
        4,
        1.6,
        'flash',
      );
    }

    this.emit({
      type: 'bumper_hit',
      id: bumper.def.id,
      x: bumper.def.x,
      y: bumper.def.y,
      points: pts,
      color: bumper.def.color,
      comboCount: this.bumperComboCount,
    });
  }

  private onTargetHit(target: TargetRuntime, _ball: BallState): void {
    target.cooldown = 0.16;
    target.flash = 1.0;
    target.lit = true;
    if (target.def.kind === 'drop') {
      target.isDown = true;
    }

    const pts = this.addScore(target.def.points);
    this.ballBonus += 1200;

    this.emit({
      type: 'target_hit',
      id: target.def.id,
      bankId: target.def.bankId,
      x: target.def.x,
      y: target.def.y,
      points: pts,
      color: target.def.color,
      dropped: target.def.kind === 'drop',
    });

    // Check bank completion!
    const bankTargets = Array.from(this.targets.values()).filter(
      (t) => t.def.bankId === target.def.bankId,
    );
    const allComplete = bankTargets.every((t) => (t.def.kind === 'drop' ? t.isDown : t.lit));
    if (allComplete && !this.bankResetTimers.has(target.def.bankId)) {
      const bonusPts = this.addScore(target.def.bankBonus);
      this.ballBonus += 5000;
      this.bankResetTimers.set(target.def.bankId, 1.35);

      const reward = target.def.reward;
      let subtitle = 'BANK COMPLETE!';
      if (reward === 'lock') {
        this.lockLit = true;
        subtitle = 'BALL LOCK IS LIT!';
      } else if (reward === 'multiplier') {
        this.multiplierIndex = Math.min(MULTIPLIER_LADDER.length - 1, this.multiplierIndex + 1);
        subtitle = `BONUS ${this.multiplier}X!`;
      } else if (reward === 'frenzy') {
        this.frenzyTimer = this.config.rules.frenzyDuration;
        if (!this.multiballActive) this.lightShowMode = 'frenzy';
        subtitle = '2X FRENZY ACTIVATED!';
        this.emit({ type: 'frenzy_start', duration: this.frenzyTimer });
      } else if (reward === 'kickback') {
        this.kickbackLit = true;
        subtitle = 'LEFT KICKBACK LIT!';
      } else if (reward === 'jackpot') {
        this.superJackpotLit = true;
        subtitle = 'SUPER JACKPOT LIT!';
      }

      this.showDmd('TARGET BANK!', subtitle, `+${bonusPts.toLocaleString()}`, 5, 2.1, 'flash');
      this.emit({
        type: 'bank_complete',
        bankId: target.def.bankId,
        reward,
        points: bonusPts,
        x: target.def.x,
        y: target.def.y,
      });
    }
  }

  private checkRollovers(ball: BallState): void {
    const ballR = this.config.dimensions.ballRadius;
    for (const ro of this.rollovers.values()) {
      const dist = Math.hypot(ball.x - ro.def.x, ball.y - ro.def.y);
      const inside = dist < ro.def.radius + ballR * 0.55;
      const wasInside = ball.rolloverInside.has(ro.def.id);

      if (inside && !wasInside) {
        ball.rolloverInside.add(ro.def.id);
        if (!this.tilted && ro.cooldown <= 0) {
          ro.cooldown = 0.25;
          ro.flash = 1.0;

          // Left outlane kickback save!
          if (ro.def.role === 'outlane' && ro.def.x < this.config.dimensions.width * 0.4 && this.kickbackLit) {
            this.kickbackLit = false;
            ball.vy = -1280;
            ball.vx = 95;
            const pts = this.addScore(10000);
            this.showDmd('KICKBACK SAVE!', 'BALL LAUNCHED!', `+${pts.toLocaleString()}`, 6, 1.8, 'flash');
            this.emit({ type: 'kickback', x: ro.def.x, y: ro.def.y });
          }

          // Check Skill Shot!
          if (this.skillShotTimer > 0 && this.skillShotRolloverId === ro.def.id) {
            this.skillShotTimer = 0;
            this.skillShotRolloverId = null;
            const skillPts = this.addScore(25000);
            this.multiplierIndex = Math.min(MULTIPLIER_LADDER.length - 1, this.multiplierIndex + 1);
            this.showDmd(
              'SKILL SHOT!',
              `BONUS ${this.multiplier}X`,
              `+${skillPts.toLocaleString()}`,
              7,
              2.4,
              'jackpot',
            );
            this.emit({ type: 'skill_shot', points: skillPts, x: ro.def.x, y: ro.def.y });
          }

          const pts = this.addScore(ro.def.points);
          this.ballBonus += 750;
          ro.lit = true;

          this.emit({
            type: 'rollover_hit',
            id: ro.def.id,
            groupId: ro.def.groupId,
            x: ro.def.x,
            y: ro.def.y,
            points: pts,
            color: ro.def.color,
            label: ro.def.label,
          });

          // Check group completion (e.g., Top A-B-C lanes -> increase multiplier!)
          const group = this.rolloverGroups.get(ro.def.groupId);
          if (group && group.length >= 2 && group.every((g) => g.lit)) {
            for (const g of group) {
              g.lit = false;
              g.flash = 1.0;
            }
            if (ro.def.role === 'top') {
              this.multiplierIndex = Math.min(MULTIPLIER_LADDER.length - 1, this.multiplierIndex + 1);
              const bonusPts = this.addScore(10000);
              this.showDmd(
                `BONUS ${this.multiplier}X!`,
                'LANES COMPLETED',
                `+${bonusPts.toLocaleString()}`,
                5,
                2.0,
                'flash',
              );
              this.emit({
                type: 'lane_group_complete',
                groupId: ro.def.groupId,
                multiplier: this.multiplier,
              });
            } else {
              const bonusPts = this.addScore(8000);
              this.kickbackLit = true;
              this.showDmd('LANES LIT!', 'KICKBACK READY', `+${bonusPts.toLocaleString()}`, 4, 1.6, 'flash');
            }
          }
        }
      } else if (!inside && wasInside) {
        ball.rolloverInside.delete(ro.def.id);
      }
    }
  }

  private checkSpinners(ball: BallState): void {
    for (const sp of this.spinners.values()) {
      const dx = ball.x - sp.def.x;
      const dy = ball.y - sp.def.y;
      // Signed distance along normal
      const signedDist = dx * sp.nx + dy * sp.ny;
      // Lateral distance along spinner bar
      const tx = -sp.ny;
      const ty = sp.nx;
      const lateral = Math.abs(dx * tx + dy * ty);

      const prevSign = ball.spinnerLastSign.get(sp.def.id);
      const currSign = signedDist >= 0 ? 1 : -1;

      if (lateral <= sp.def.width * 0.55 + this.config.dimensions.ballRadius * 0.4) {
        if (prevSign !== undefined && prevSign !== currSign) {
          const speedThrough = Math.abs(ball.vx * sp.nx + ball.vy * sp.ny);
          if (speedThrough > 90) {
            const spinImpulse = Math.max(10, Math.min(62, speedThrough * 0.048));
            sp.omega += spinImpulse * (currSign > prevSign ? 1 : -1);
            sp.flash = 1.0;
          }
        }
      }
      ball.spinnerLastSign.set(sp.def.id, currSign);
    }
  }

  private checkSaucers(ball: BallState): void {
    const spd = Math.hypot(ball.vx, ball.vy);
    for (const sc of this.saucers.values()) {
      if (sc.ballId !== null || sc.cooldown > 0) continue;
      const dist = Math.hypot(ball.x - sc.def.x, ball.y - sc.def.y);
      if (dist < sc.def.radius * 0.92 && spd < 1200) {
        sc.ballId = ball.id;
        sc.holdTimer = sc.def.holdSeconds;
        sc.flash = 1.0;
        ball.capturedBySaucerId = sc.def.id;
        ball.x = sc.def.x;
        ball.y = sc.def.y;
        ball.vx = 0;
        ball.vy = 0;

        if (!this.tilted) {
          this.onSaucerCapture(sc);
        }
        break;
      }
    }
  }

  private onSaucerCapture(sc: SaucerRuntime): void {
    const pts = this.addScore(sc.def.points);
    this.ballBonus += 3500;
    this.emit({
      type: 'saucer_capture',
      id: sc.def.id,
      x: sc.def.x,
      y: sc.def.y,
      label: sc.def.label ?? 'SCOOP',
      color: sc.def.color,
    });

    if (sc.def.role === 'lock' && !this.multiballActive) {
      if (this.lockLit) {
        this.lockCount++;
        this.emit({
          type: 'ball_locked',
          lockCount: this.lockCount,
          required: this.config.rules.multiballLockCount,
        });

        if (this.lockCount >= this.config.rules.multiballLockCount) {
          this.startMultiball();
        } else {
          this.showDmd(
            `BALL ${this.lockCount} LOCKED!`,
            `${this.config.rules.multiballLockCount - this.lockCount} MORE FOR MULTIBALL`,
            `+${pts.toLocaleString()}`,
            7,
            2.2,
            'flash',
          );
        }
      } else {
        this.lockLit = true;
        this.showDmd('LOCK ARMED!', 'SHOOT SCOOP AGAIN', `+${pts.toLocaleString()}`, 5, 1.8, 'flash');
      }
    } else if (sc.def.role === 'mystery' || this.multiballActive) {
      if (this.multiballActive) {
        const jp = this.addScore(this.config.rules.jackpotBase * 0.75);
        this.showDmd('SCOOP JACKPOT!', 'KEEP JUGGLING!', `+${jp.toLocaleString()}`, 6, 1.8, 'jackpot');
        this.emit({
          type: 'jackpot',
          points: jp,
          superJackpot: false,
          x: sc.def.x,
          y: sc.def.y,
        });
      } else {
        // Mystery award!
        const roll = this.rng.int(0, 2);
        if (roll === 0) {
          this.frenzyTimer = this.config.rules.frenzyDuration;
          this.lightShowMode = 'frenzy';
          this.showDmd('MYSTERY: FRENZY!', '2X ALL SCORES', `+${pts.toLocaleString()}`, 6, 2.2, 'flash');
          this.emit({ type: 'frenzy_start', duration: this.frenzyTimer });
        } else if (roll === 1) {
          this.multiplierIndex = Math.min(MULTIPLIER_LADDER.length - 1, this.multiplierIndex + 1);
          this.showDmd('MYSTERY: +MULT!', `NOW ${this.multiplier}X`, `+${pts.toLocaleString()}`, 6, 2.0, 'flash');
        } else {
          const big = this.addScore(25000);
          this.showDmd('MYSTERY BONUS!', 'BIG POINTS!', `+${big.toLocaleString()}`, 6, 2.0, 'flash');
        }
      }
    } else {
      this.showDmd(sc.def.label ?? 'SAUCER BONUS', 'HOLDING BALL...', `+${pts.toLocaleString()}`, 4, 1.4, 'normal');
    }
  }

  private startMultiball(): void {
    this.multiballActive = true;
    this.lockCount = 0;
    this.jackpotCount = 0;
    this.superJackpotLit = false;
    this.ballSaveTimer = Math.max(this.ballSaveTimer, 11);
    this.lightShowMode = 'multiball';
    this.lightShowTimer = 0;

    const targetCount = this.config.rules.multiballBallCount;
    const toSpawn = Math.max(1, targetCount - this.balls.length);
    for (let i = 0; i < toSpawn; i++) {
      this.pendingAutoLaunchQueue.push({
        delay: 0.35 + i * 0.85,
        power: this.rng.range(0.76, 0.95),
      });
    }

    this.showDmd('MULTIBALL!', `${targetCount}-BALL OVERDRIVE — SHOOT RAMPS!`, 'JACKPOTS LIT', 9, 3.2, 'multiball');
    this.emit({ type: 'multiball_start', ballCount: targetCount });
  }

  private ejectFromSaucer(sc: SaucerRuntime, ball: BallState): void {
    sc.ballId = null;
    sc.cooldown = 0.65;
    sc.flash = 1.0;
    ball.capturedBySaucerId = null;

    const jitterDeg = this.rng.signed() * 4.5;
    const rad = (sc.def.ejectAngleDeg + jitterDeg) * DEG2RAD;
    const speed = sc.def.ejectSpeed * (1 + this.rng.signed() * 0.04);

    ball.x = sc.def.x + Math.cos(rad) * (sc.def.radius * 0.6);
    ball.y = sc.def.y + Math.sin(rad) * (sc.def.radius * 0.6);
    ball.vx = Math.cos(rad) * speed;
    ball.vy = Math.sin(rad) * speed;

    this.emit({
      type: 'saucer_eject',
      id: sc.def.id,
      x: sc.def.x,
      y: sc.def.y,
      color: sc.def.color,
    });
  }

  private handleDrainsAndEscapes(dt: number): void {
    const { width, height, ballRadius } = this.config.dimensions;
    const { drainTriggerY, drainMinX, drainMaxX } = this.geometry;

    for (let i = this.balls.length - 1; i >= 0; i--) {
      const ball = this.balls[i];
      if (ball.capturedBySaucerId) continue;

      // 1. Honest escape detection: did ball EVER leave the outer cabinet rectangle?
      if (
        ball.x < -ballRadius ||
        ball.x > width + ballRadius ||
        ball.y < -ballRadius ||
        ball.y > height + ballRadius ||
        !Number.isFinite(ball.x) ||
        !Number.isFinite(ball.y)
      ) {
        this.escapedCount++;
        this.balls.splice(i, 1);
        continue;
      }

      // 2. Ball search / anti-stall check (just like a real pinball machine's solenoid ball search!)
      if (!ball.inShooterLane && ball.layer === 0) {
        const speed = Math.hypot(ball.vx, ball.vy);
        if (speed < 16) {
          ball.stuckTimer += dt;
          if (ball.stuckTimer > 2.2) {
            ball.stuckTimer = 0;
            // Gentle authentic ball-search nudge toward center playfield
            const centerX = this.config.dimensions.shooterWallX * 0.5;
            const dx = centerX - ball.x;
            const len = Math.abs(dx) || 1;
            ball.vx += (dx / len) * 260 + this.rng.signed() * 90;
            ball.vy += 220;
          }
        } else {
          ball.stuckTimer = 0;
        }
      }

      // 3. Clean drain detection inside drain trough pocket
      if (!ball.inShooterLane && ball.layer === 0 && ball.y >= drainTriggerY && ball.x >= drainMinX && ball.x <= drainMaxX) {
        this.balls.splice(i, 1);
        this.physicalDrains++;

        // Ball Save active? Auto-relaunch immediately without ending the turn!
        if (this.ballSaveTimer > 0 && !this.tilted) {
          this.pendingAutoLaunchQueue.push({
            delay: 0.45,
            power: this.rng.range(0.75, 0.94),
          });
          this.showDmd('BALL SAVED!', 'SHOOT AGAIN!', undefined, 7, 2.0, 'flash');
          this.emit({ type: 'ball_save', x: ball.x, y: ball.y });
          continue;
        }

        // If multiball drops down to 1 remaining ball, end multiball cleanly
        const totalLive = this.balls.length + this.pendingAutoLaunchQueue.length;
        if (this.multiballActive && totalLive <= 1) {
          this.multiballActive = false;
          this.lockLit = true;
          if (!this.tilted) {
            this.lightShowMode = this.frenzyTimer > 0 ? 'frenzy' : 'play';
          }
        }

        // If NO balls remain in play (or queued), end this ball turn!
        if (totalLive === 0) {
          this.onBallTurnEnded();
        }
      }
    }

    // If all balls escaped (should never happen!), advance cleanly so headless never hangs
    if (
      this.balls.length === 0 &&
      this.pendingAutoLaunchQueue.length === 0 &&
      this.nextBallServeTimer <= 0 &&
      this.mode === 'playing'
    ) {
      this.onBallTurnEnded();
    }
  }

  private onBallTurnEnded(): void {
    this.drainedCount++;
    const bonusAward = this.tilted ? 0 : this.addScore(this.ballBonus, true);

    this.emit({
      type: 'ball_drain',
      ballNumber: this.ballNumber,
      ballsRemaining: Math.max(0, this.ballsPerGame - this.ballNumber),
      bonus: bonusAward,
    });

    if (this.ballNumber >= this.ballsPerGame) {
      this.mode = 'game_over';
      this.lightShowMode = 'play';
      this.showDmd(
        'GAME OVER',
        `FINAL SCORE`,
        this.score.toLocaleString(),
        10,
        10.0,
        'normal',
      );
      this.emit({ type: 'game_over', finalScore: this.score });
      return;
    }

    // Prepare next ball
    this.ballNumber++;
    this.multiplierIndex = 0;
    this.ballBonus = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.bumperComboCount = 0;
    this.bumperComboTimer = 0;
    this.tiltWarnings = 0;
    this.tilted = false;
    this.kickbackLit = true;
    this.frenzyTimer = 0;
    this.lightShowMode = 'play';
    this.nextBallServeTimer = this.headless ? 0.15 : 1.1;

    if (bonusAward > 0) {
      this.showDmd(
        'BALL BONUS',
        `NEXT: BALL ${this.ballNumber}`,
        `+${bonusAward.toLocaleString()}`,
        8,
        1.5,
        'normal',
      );
    }
  }
}

/**
 * Deterministic fast-as-possible headless game runner for `window.__pinball.play(seed, balls)`.
 * Plays a complete game with flapping flippers, exact physics, zero rendering overhead.
 * Same seed + same balls + same table => identical { score, drained, escaped, seconds }.
 */
export function runHeadlessFlappingGame(
  config: TableConfig,
  seed: number | string,
  balls = 3,
): HeadlessPlayResult {
  const safeBalls = Math.max(1, Math.floor(balls || config.rules.ballsPerGame));
  const engine = new PinballEngine(config, {
    seed,
    ballsPerGame: safeBalls,
    headless: true,
    collectEvents: false,
  });

  // Dedicated deterministic PRNG for flapper timing & plunger strength so seed variation is crisp
  const aiRng = new SeededRNG(`flapper_${engine.rng.initialSeed}`);
  const leftPeriod = aiRng.range(0.36, 0.46);
  const rightPeriod = aiRng.range(0.38, 0.49);
  const rightPhase = aiRng.range(0.11, 0.24);
  const holdFrac = 0.34;

  const maxSimSeconds = safeBalls * 600;
  const maxSteps = Math.ceil(maxSimSeconds / FIXED_DT);

  for (let step = 0; step < maxSteps && engine.mode === 'playing'; step++) {
    // Launch any ball waiting in shooter lane with deterministic seeded strength
    if (engine.hasBallInShooterLane()) {
      const shooterBall = engine.balls.find((b) => b.inShooterLane);
      if (shooterBall && Math.abs(shooterBall.vy) < 35) {
        engine.releasePlunger(aiRng.range(0.68, 0.99));
      }
    }

    // Flap both flippers rhythmically
    const t = engine.elapsedSeconds;
    const leftPressed = (t % leftPeriod) < leftPeriod * holdFrac;
    const rightPressed = ((t + rightPhase) % rightPeriod) < rightPeriod * holdFrac;
    engine.setFlipper('left', leftPressed);
    engine.setFlipper('right', rightPressed);

    engine.step(FIXED_DT);
  }

  return {
    score: engine.score,
    drained: engine.drainedCount,
    escaped: engine.escapedCount,
    seconds: Math.round(engine.elapsedSeconds * 100) / 100,
  };
}
