import { World } from './physics';
import type { Ball } from './physics';
import type { TableDef } from './table';
import { buildTable, pointNearSegment } from './tablebuild';
import type { BuiltTable } from './tablebuild';
import { Rng, clamp } from './math';
import type { Vec } from './math';

export type SimPhase = 'ready' | 'play' | 'ballEnd' | 'gameOver';

export interface SimEvent {
  kind:
    | 'score'
    | 'bumper'
    | 'sling'
    | 'target'
    | 'lane'
    | 'ramp'
    | 'spin'
    | 'drain'
    | 'save'
    | 'launch'
    | 'mode'
    | 'flip'
    | 'extra'
    | 'bonus'
    | 'gameover'
    | 'ball';
  x?: number;
  y?: number;
  value?: number;
  label?: string;
  id?: string;
}

export interface SimOptions {
  seed: number;
  /** Number of balls to play.  Extra balls awarded by the table rules are added on top. */
  balls: number;
  /** Called for every scoring / feedback event. */
  onEvent?: (e: SimEvent) => void;
}

export const FIXED_DT = 1 / 240;

export class Sim {
  table: TableDef;
  built: BuiltTable;
  world: World;
  rng: Rng;
  seed: number;
  ballsTotal: number;
  ballNumber = 1;
  score = 0;
  bonus = 0;
  shots = 0;
  mult = 1;
  combo = 0;
  comboTimer = 0;
  phase: SimPhase = 'ready';
  time = 0;
  drained = 0;
  escaped = 0;
  events: SimEvent[] = [];
  onEvent?: (e: SimEvent) => void;
  plungerHeld = false;
  plungerCharge = 0;
  private ballSave = 0;
  private modeTimer = 0;
  private modeName = '';
  private stuckTimer = 0;
  private crawlTimer = 0;
  private endTimer = 0;
  private extraBallAwarded: number[] = [];

  constructor(table: TableDef, opts: SimOptions) {
    this.table = table;
    this.seed = opts.seed >>> 0;
    this.ballsTotal = Math.max(1, opts.balls);
    this.rng = new Rng(this.seed ^ 0x9e3779b9);
    this.built = buildTable(table);
    this.world = this.built.world;
    this.onEvent = opts.onEvent;
    this.resetBall(true);
  }

  get ball(): Ball | undefined {
    return this.world.balls[0];
  }

  get ballsLeft(): number {
    return Math.max(0, this.ballsTotal - this.ballNumber + 1);
  }

  get mode(): string {
    return this.modeName;
  }

  get modeRemaining(): number {
    return Math.max(0, this.modeTimer);
  }

  private emit(e: SimEvent) {
    this.events.push(e);
    if (this.onEvent) this.onEvent(e);
  }

  private resetBall(first: boolean) {
    const b = this.built;
    this.world.balls.length = 0;
    const ball = this.world.spawnBall(b.plunger.x, b.plunger.y - b.ballR, b.ballR, 0, 0, 1);
    ball.launched = false;
    this.phase = 'ready';
    this.plungerCharge = 0;
    this.plungerHeld = false;
    this.bonus = 0;
    this.shots = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.mult = this.table.rules?.startMult ?? 1;
    this.ballSave = this.table.rules?.ballSaver ?? 0;
    this.modeTimer = 0;
    this.modeName = '';
    this.stuckTimer = 0;
    for (const t of this.built.targets) {
      if (t.down) {
        t.down = false;
        if (!this.world.colliders.includes(t.collider)) this.world.colliders.push(t.collider);
      }
    }
    if (!first) this.emit({ kind: 'launch', label: 'BALL ' + this.ballNumber });
  }

  pressFlipper(side: 'left' | 'right', down: boolean) {
    this.world.setFlipper(side, down);
  }

  holdPlunger(down: boolean) {
    this.plungerHeld = down;
  }

  /** Release the plunger, launching the ball with the charged power. */
  private releasePlunger() {
    const b = this.built;
    const ball = this.ball;
    if (!ball || ball.launched) return;
    const power = b.plunger.min + (b.plunger.max - b.plunger.min) * this.plungerCharge;
    ball.vy = -power;
    ball.launched = true;
    this.phase = 'play';
    this.plungerCharge = 0;
    this.emit({ kind: 'launch', x: ball.x, y: ball.y, value: Math.round(power) });
  }

  step(dt: number = FIXED_DT) {
    this.time += dt;
    if (this.phase === 'ready') {
      if (this.plungerHeld) {
        this.plungerCharge = clamp(this.plungerCharge + dt * 1.6, 0, 1);
      } else if (this.plungerCharge > 0.02) {
        this.releasePlunger();
        return;
      }
      // Keep the ball parked on the plunger.
      const ball = this.ball;
      if (ball) {
        ball.x = this.built.plunger.x;
        ball.y = this.built.plunger.y - this.built.ballR + this.plungerCharge * 26;
        ball.vx = 0;
        ball.vy = 0;
      }
      return;
    }

    if (this.phase === 'ballEnd') {
      this.endTimer -= dt;
      if (this.endTimer <= 0) {
        if (this.ballNumber >= this.ballsTotal) {
          this.phase = 'gameOver';
          this.emit({ kind: 'gameover' });
        } else {
          this.ballNumber++;
          this.resetBall(false);
        }
      }
      return;
    }

    if (this.phase === 'gameOver') return;

    // --- live play --------------------------------------------------------
    this.world.step(dt);
    this.processEvents();
    this.checkSensors(dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.mult = this.table.rules?.startMult ?? 1;
      }
    }
    if (this.modeTimer > 0) {
      this.modeTimer -= dt;
      if (this.modeTimer <= 0) {
        this.modeName = '';
        this.emit({ kind: 'mode', label: '' });
      }
    }
    if (this.ballSave > 0) this.ballSave -= dt;

    const ball = this.ball;
    if (!ball) return;

    // Out of bounds -> escaped (should never happen on a well built table).
    if (ball.x < -20 || ball.y < -20 || ball.x > this.table.width + 20 || ball.y > this.table.height + 20) {
      this.escaped++;
      this.world.removeBall(ball);
      this.emit({ kind: 'drain', x: ball.x, y: ball.y, label: 'ESCAPE' });
      this.endBall(false);
      return;
    }

    // Drain
    const d = this.built.drain;
    if (ball.x > d.x && ball.x < d.x + d.w && ball.y > d.y) {
      if (this.ballSave > 0) {
        this.ballSave = 0;
        ball.x = this.built.plunger.x;
        ball.y = 880;
        ball.vx = 0;
        ball.vy = -260;
        ball.launched = true;
        this.phase = 'play';
        this.emit({ kind: 'save', x: ball.x, y: ball.y });
      } else {
        this.emit({ kind: 'drain', x: ball.x, y: ball.y });
        this.endBall(true);
      }
      return;
    }

    // A ball that rolls back into the shooter lane is caught by the plunger.
    if (ball.x > this.built.plunger.x - 48 && ball.y > 950 && ball.vy > -60) {
      this.phase = 'ready';
      ball.launched = false;
      ball.vx = 0;
      ball.vy = 0;
      this.plungerCharge = 0;
      this.emit({ kind: 'save', x: ball.x, y: ball.y, label: 'LANE' });
      return;
    }

    // Stuck detection: a wedged ball gets a deterministic nudge.
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp < 14) {
      this.stuckTimer += dt;
      if (this.stuckTimer > 1.6) {
        this.stuckTimer = 0;
        const a = this.rng.float() * Math.PI * 2;
        ball.vx += Math.cos(a) * 260;
        ball.vy += Math.sin(a) * 120 - 120;
      }
    } else {
      this.stuckTimer = 0;
    }
    // Ball search: if the ball has been crawling for too long the game gives up
    // on it and the ball is lost. Keeps a game from running forever.
    if (sp < 60) this.crawlTimer += dt;
    else this.crawlTimer = 0;
    if (this.crawlTimer > 12) {
      this.emit({ kind: 'drain', x: ball.x, y: ball.y, label: 'SEARCH' });
      this.endBall(true);
      return;
    }
  }

  private endBall(drained: boolean) {
    if (drained) this.drained++;
    const tiers = this.table.rules?.bonusTiers ?? [1, 2, 3, 4, 6, 8, 10];
    const tier = Math.min(tiers.length - 1, Math.floor(this.shots / 4));
    const award = Math.round(this.bonus * tiers[tier]);
    if (award > 0) {
      this.score += award;
      this.emit({ kind: 'bonus', value: award, label: 'BONUS' });
    }
    this.phase = 'ballEnd';
    this.endTimer = 1.1;
    for (const t of this.built.targets) {
      if (t.down) {
        t.down = false;
        if (!this.world.colliders.includes(t.collider)) this.world.colliders.push(t.collider);
      }
    }
  }

  private processEvents() {
    const evs = this.world.events;
    for (const e of evs) {
      if (e.type === 'flip') {
        this.emit({ kind: 'flip', label: e.side });
        continue;
      }
      if (e.type !== 'hit') continue;
      const ball = this.ball;
      const parts = e.id.split(':');
      const kind = parts[0];
      if (kind === 'bumper') {
        const i = Number(parts[1]);
        const b = this.built.bumpers[i];
        if (!b) continue;
        const mult = this.modeName === 'ORBIT' ? 5 : 1;
        this.award(b.def.points ?? 500, 'BUMPER', e.x, e.y);
        b.flash = 1;
        if (ball) {
          const sp = ball.vx * e.nx + ball.vy * e.ny;
          const power = b.def.power ?? 800;
          if (sp < power) {
            ball.vx = e.nx * power + ball.vx * 0.12;
            ball.vy = e.ny * power + ball.vy * 0.12;
          }
        }
        this.emit({ kind: 'bumper', x: e.x, y: e.y, value: (b.def.points ?? 500) * mult });
      } else if (kind === 'sling') {
        const i = Number(parts[1]);
        const s = this.built.slings[i];
        if (!s) continue;
        this.award(s.def.points ?? 100, 'SLING', e.x, e.y);
        s.flash = 1;
        if (ball) {
          const a = s.def.angle;
          const dx = Math.cos(a);
          const dy = Math.sin(a);
          const along = ball.vx * dx + ball.vy * dy;
          const power = s.def.power ?? 600;
          if (along < power) {
            ball.vx = dx * power + ball.vx * 0.1;
            ball.vy = dy * power + ball.vy * 0.1;
          }
        }
        this.emit({ kind: 'sling', x: e.x, y: e.y });
      } else if (kind === 'target') {
        const i = Number(parts[1]);
        const t = this.built.targets[i];
        if (!t || t.down) continue;
        this.award(t.def.points ?? 1000, 'TARGET', e.x, e.y);
        t.flash = 1;
        this.emit({ kind: 'target', x: e.x, y: e.y, value: t.def.points ?? 1000 });
        if (t.def.drop) {
          t.down = true;
          const idx = this.world.colliders.indexOf(t.collider);
          if (idx >= 0) this.world.colliders.splice(idx, 1);
          this.checkBankComplete();
        }
      }
    }
    evs.length = 0;
  }

  private checkBankComplete() {
    const bank = this.built.targets.filter((t) => t.bank && t.down);
    if (!bank.length) return;
    const total = this.built.targets.filter((t) => t.bank).length;
    if (bank.length >= total) {
      for (const t of bank) {
        t.down = false;
        if (!this.world.colliders.includes(t.collider)) this.world.colliders.push(t.collider);
      }
      this.award(25000, 'BANK', this.table.width / 2, 400);
      this.emit({ kind: 'mode', label: 'BANK CLEARED' });
    }
  }

  private award(points: number, label: string, x?: number, y?: number) {
    this.shots++;
    this.combo++;
    this.comboTimer = this.table.rules?.comboWindow ?? 2.2;
    const maxMult = this.table.rules?.maxMult ?? 12;
    this.mult = Math.min(maxMult, (this.table.rules?.startMult ?? 1) + Math.floor(this.combo / 2));
    const value = Math.round(points * this.mult);
    this.score += value;
    this.bonus += Math.round(points * 0.35);
    this.emit({ kind: 'score', x, y, value, label });
    for (const th of this.table.rules?.extraBalls ?? []) {
      if (this.score >= th && !this.extraBallAwarded.includes(th)) {
        this.extraBallAwarded.push(th);
        this.ballsTotal += 1;
        this.emit({ kind: 'extra', label: 'EXTRA BALL' });
      }
    }
  }

  private checkSensors(dt: number) {
    const ball = this.ball;
    if (!ball) return;
    const p: Vec = { x: ball.x, y: ball.y };

    for (const lane of this.built.lanes) {
      const d = pointNearSegment(p, lane.def.x, lane.def.y, lane.def.angle, lane.def.len);
      const inside = d < lane.def.width! / 2 + ball.r;
      if (inside && !lane.inside) {
        this.award(lane.def.points ?? 1000, 'LANE', lane.def.x, lane.def.y);
        lane.lit = true;
        this.emit({ kind: 'lane', x: lane.def.x, y: lane.def.y, value: lane.def.points ?? 1000, id: lane.def.group });
        this.checkLanesComplete();
      }
      lane.inside = inside;
    }

    for (const sp of this.built.spinners) {
      const d = pointNearSegment(p, sp.def.x, sp.def.y, sp.def.angle, sp.def.len);
      const inside = d < ball.r + 6;
      if (inside && !sp.inside) {
        this.award(sp.def.points ?? 500, 'SPIN', sp.def.x, sp.def.y);
        sp.spin = 1;
        sp.vel = 14;
        this.emit({ kind: 'spin', x: sp.def.x, y: sp.def.y });
      }
      sp.inside = inside;
      sp.vel *= Math.max(0, 1 - 2.2 * dt);
      sp.spin = Math.max(0, sp.spin - dt * 3);
    }

    for (const ramp of this.built.ramps) {
      ramp.cooldown = Math.max(0, ramp.cooldown - dt);
      const k = ramp.kicker;
      const d = Math.hypot(ball.x - k.x, ball.y - k.y);
      if (d < k.r + ball.r && ramp.cooldown <= 0) {
        const speed = k.power;
        const dx = Math.cos(k.angle);
        const dy = Math.sin(k.angle);
        ball.vx = dx * speed;
        ball.vy = dy * speed;
        ball.x = k.x + dx * (k.r + ball.r + 2);
        ball.y = k.y + dy * (k.r + ball.r + 2);
        ramp.cooldown = 0.9;
        this.award(ramp.def.points ?? 10000, 'RAMP', k.x, k.y);
        this.emit({ kind: 'ramp', x: k.x, y: k.y, value: ramp.def.points ?? 10000 });
      }
    }

    for (const b of this.built.bumpers) b.flash = Math.max(0, b.flash - dt * 3.5);
    for (const s of this.built.slings) s.flash = Math.max(0, s.flash - dt * 3.5);
    for (const t of this.built.targets) t.flash = Math.max(0, t.flash - dt * 3.5);
  }

  private checkLanesComplete() {
    const group = this.built.lanes.filter((l) => l.def.group === 'orbit');
    if (!group.length) return;
    if (group.every((l) => l.lit)) {
      for (const l of group) l.lit = false;
      this.modeName = 'ORBIT';
      this.modeTimer = 18;
      this.award(30000, 'ORBIT', this.table.width / 2, 200);
      this.emit({ kind: 'mode', label: 'ORBIT' });
    }
  }
}
