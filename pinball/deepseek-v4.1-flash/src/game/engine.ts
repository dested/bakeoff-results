import { normalizeTable } from './normalize';
import { RNG, hashSeed } from './rng';
import {
  DEFAULT_PHYSICS,
  type BallState,
  type ColorKey,
  type PhysicsConfig,
  type Seed,
  type TableConfig,
  type ThemeConfig,
} from './types';

export const TABLE_W = 600;
export const TABLE_H = 1000;
export const STEP_DT = 1 / 360;
export const LANE_BALL_X = 546;
export const LANE_BALL_Y = 938;
export const DRAIN_Y = 972;
export const GATE_Y = 200;
const DEG = Math.PI / 180;

export interface Vec {
  x: number;
  y: number;
}

export type FlipperSide = 'left' | 'right';

export type EventType =
  | 'bumper'
  | 'slingshot'
  | 'post'
  | 'dropTarget'
  | 'standup'
  | 'spinner'
  | 'lane'
  | 'lanesComplete'
  | 'bankComplete'
  | 'bankReset'
  | 'saucer'
  | 'saucerEject'
  | 'jackpot'
  | 'combo'
  | 'flipper'
  | 'launch'
  | 'drain'
  | 'nextBall'
  | 'gameOver'
  | 'bonus'
  | 'ballSearch'
  | 'escape';

export interface GameEvent {
  id: number;
  type: EventType;
  text?: string;
  points?: number;
  basePoints?: number;
  x?: number;
  y?: number;
  color?: string;
  data?: Record<string, unknown>;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  state: BallState;
  heldBy: string | null;
  rotation: number;
  stuckTime: number;
  searchCount: number;
  inLane: boolean;
}

export interface BumperState {
  id: string;
  label: string;
  x: number;
  y: number;
  r: number;
  colorKey: ColorKey;
  color: string;
  points: number;
  kick: number;
  bounce: number;
  flash: number;
  cooldown: number;
  hits: number;
  phase: number;
}

export interface PostState {
  x: number;
  y: number;
  r: number;
  color: string;
  bounce: number;
  flash: number;
}

export interface SlingshotState {
  a: Vec;
  b: Vec;
  c: Vec;
  nx: number;
  ny: number;
  kick: number;
  points: number;
  colorKey: ColorKey;
  color: string;
  flash: number;
  cooldown: number;
  hits: number;
}

interface StaticSeg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  r: number;
  e: number;
  kind: 'shell' | 'guide' | 'wall' | 'slingBack';
}

interface GateSeg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  r: number;
  e: number;
}

export interface DropTargetState {
  id: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  nx: number;
  ny: number;
  halfLen: number;
  thickness: number;
  bank: string;
  points: number;
  colorKey: ColorKey;
  color: string;
  label: string;
  down: boolean;
  flash: number;
  cooldown: number;
  hits: number;
}

export interface BankState {
  name: string;
  targets: DropTargetState[];
  resets: number;
  resetTimer: number;
  color: string;
}

export interface StandupState {
  id: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
  nx: number;
  ny: number;
  halfLen: number;
  thickness: number;
  points: number;
  colorKey: ColorKey;
  color: string;
  label: string;
  flash: number;
  cooldown: number;
  hits: number;
}

export interface SpinnerState {
  x: number;
  y: number;
  dirx: number;
  diry: number;
  nx: number;
  ny: number;
  width: number;
  points: number;
  colorKey: ColorKey;
  color: string;
  label: string;
  angle: number;
  angleVel: number;
  flash: number;
  cooldown: number;
  spins: number;
  prevSide: number;
}

export interface LaneState {
  id: string;
  x: number;
  y: number;
  r: number;
  points: number;
  colorKey: ColorKey;
  color: string;
  label: string;
  lit: boolean;
  flash: number;
  cooldown: number;
  order: number;
}

export interface SaucerState {
  id: string;
  x: number;
  y: number;
  r: number;
  hold: number;
  points: number;
  ejectAngle: number;
  ejectSpeed: number;
  jackpotEvery: number;
  jackpot: number;
  colorKey: ColorKey;
  color: string;
  label: string;
  captures: number;
  holdTimer: number;
  held: boolean;
  flash: number;
  cooldown: number;
}

export interface FlipperState {
  side: FlipperSide;
  px: number;
  py: number;
  length: number;
  r: number;
  rest: number;
  up: number;
  angle: number;
  omega: number;
  engaged: boolean;
  flash: number;
}

export interface WallState {
  id: string;
  points: Vec[];
  colorKey: ColorKey;
  color: string;
  thickness: number;
  style: 'neon' | 'rubber' | 'metal';
  bounce: number;
}

export interface FeatureSnapshot {
  bumpers: Array<{ id: string; label: string; color: string; points: number; flash: number; hits: number }>;
  targets: Array<{ id: string; label: string; color: string; bank: string; down: boolean; points: number; kind: 'drop' | 'standup' }>;
  banks: Array<{ name: string; color: string; down: number; total: number; resets: number; timer: number }>;
  lanes: Array<{ id: string; label: string; color: string; lit: boolean; points: number }>;
  spinners: Array<{ label: string; color: string; spins: number; points: number; speed: number }>;
  saucers: Array<{ id: string; label: string; color: string; captures: number; every: number; held: boolean; points: number }>;
}

export interface GameSnapshot {
  tableId: string;
  tableName: string;
  seed: string;
  time: number;
  score: number;
  combo: number;
  multiplier: number;
  comboTimer: number;
  bonus: number;
  bonusValue: number;
  maxCombo: number;
  drained: number;
  escaped: number;
  resolved: number;
  ballsTotal: number;
  ballNumber: number;
  ballState: BallState;
  phase: 'ready' | 'playing' | 'saucer' | 'ballLost' | 'gameOver';
  gameOver: boolean;
  leftHeld: boolean;
  rightHeld: boolean;
  ballX: number;
  ballY: number;
  ballVX: number;
  ballVY: number;
  features: FeatureSnapshot;
}

export interface EngineOptions {
  seed?: Seed;
  balls?: number;
  nextBallDelay?: number;
  collectEvents?: boolean;
}

function arcPoints(cx: number, cy: number, r: number, a0: number, a1: number, steps: number): Vec[] {
  const pts: Vec[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

function dedupe(points: Vec[]): Vec[] {
  const out: Vec[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (!last || Math.abs(last.x - p.x) > 1e-6 || Math.abs(last.y - p.y) > 1e-6) out.push(p);
  }
  return out;
}

function buildShell() {
  const outer: Vec[] = [];
  outer.push({ x: 20, y: 800 }, { x: 20, y: 180 });
  outer.push(...arcPoints(160, 180, 140, Math.PI, Math.PI * 1.5, 24));
  outer.push(...arcPoints(436, 180, 140, Math.PI * 1.5, Math.PI * 2, 24));
  outer.push({ x: 576, y: 968 }, { x: 516, y: 968 }, { x: 516, y: 202 });
  const shellOuter = dedupe(outer);
  const leftGuide: Vec[] = [
    { x: 20, y: 800 },
    { x: 164, y: 878 },
  ];
  const rightGuide: Vec[] = [
    { x: 516, y: 800 },
    { x: 372, y: 878 },
  ];
  const leftApron: Vec[] = [
    { x: 158, y: 878 },
    { x: 158, y: 1008 },
  ];
  const rightApron: Vec[] = [
    { x: 378, y: 878 },
    { x: 378, y: 1008 },
  ];
  return { shellOuter, leftGuide, rightGuide, leftApron, rightApron };
}

let idCounter = 0;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

export class PinballEngine {
  readonly table: TableConfig;
  readonly theme: ThemeConfig;
  readonly physics: PhysicsConfig;
  readonly seedInput: Seed;
  readonly seedHash: number;
  readonly ballsTotal: number;
  readonly nextBallDelayOverride: number | null;

  rng: RNG;
  time = 0;
  score = 0;
  combo = 0;
  comboTimer = 0;
  multiplier = 1;
  maxCombo = 0;
  bonus = 1;
  drained = 0;
  escaped = 0;
  resolved = 0;
  ballNumber = 1;
  gameOver = false;
  respawnTimer = 0;
  elapsedSinceStart = 0;

  leftHeld = false;
  rightHeld = false;

  events: GameEvent[] = [];
  private collectEvents: boolean;
  private eventSeq = 0;

  ball: Ball;
  flippers: FlipperState[];

  bumpers: BumperState[] = [];
  posts: PostState[] = [];
  slingshots: SlingshotState[] = [];
  dropTargets: DropTargetState[] = [];
  banks: BankState[] = [];
  standups: StandupState[] = [];
  spinners: SpinnerState[] = [];
  lanes: LaneState[] = [];
  saucers: SaucerState[] = [];
  walls: WallState[] = [];

  shellOuter: Vec[];
  leftGuide: Vec[];
  rightGuide: Vec[];
  leftApron: Vec[];
  rightApron: Vec[];

  private staticSegs: StaticSeg[] = [];
  private gate: GateSeg;
  private laneResetTimer = 0;
  private laneCompletions = 0;
  plungerKick = 0;
  private slingChain = 0;
  private slingLastTime = -10;

  constructor(tableInput: TableConfig, options: EngineOptions = {}) {
    this.table = normalizeTable(tableInput, tableInput?.id || 'table');
    this.theme = this.table.theme;
    this.physics = { ...DEFAULT_PHYSICS, ...(this.table.physics || {}) };
    this.seedInput = options.seed ?? 1;
    this.seedHash = hashSeed(this.seedInput);
    this.rng = new RNG((this.seedHash ^ 0x51ed270b) >>> 0);
    this.ballsTotal = Math.max(1, Math.min(12, Math.floor(options.balls ?? 3)));
    this.nextBallDelayOverride = options.nextBallDelay ?? null;
    this.collectEvents = options.collectEvents !== false;

    const shell = buildShell();
    this.shellOuter = shell.shellOuter;
    this.leftGuide = shell.leftGuide;
    this.rightGuide = shell.rightGuide;
    this.leftApron = shell.leftApron;
    this.rightApron = shell.rightApron;
    this.gate = { ax: 516, ay: GATE_Y, bx: 576, by: GATE_Y, r: 4, e: 0.45 };

    this.addPolylineSegments(shell.shellOuter, 6, this.physics.wallBounce, 'shell');
    this.addPolylineSegments(shell.leftGuide, 6, this.physics.wallBounce, 'guide');
    this.addPolylineSegments(shell.rightGuide, 6, this.physics.wallBounce, 'guide');
    this.addPolylineSegments(shell.leftApron, 6, 0.25, 'guide');
    this.addPolylineSegments(shell.rightApron, 6, 0.25, 'guide');

    this.flippers = [
      {
        side: 'left',
        px: 164,
        py: 878,
        length: 84,
        r: 10.5,
        rest: 26 * DEG,
        up: -24 * DEG,
        angle: 26 * DEG,
        omega: 0,
        engaged: false,
        flash: 0,
      },
      {
        side: 'right',
        px: 372,
        py: 878,
        length: 84,
        r: 10.5,
        rest: 154 * DEG,
        up: 204 * DEG,
        angle: 154 * DEG,
        omega: 0,
        engaged: false,
        flash: 0,
      },
    ];

    this.buildElements();
    this.ball = this.makeReadyBall();
    this.updateSpinnerSides();
  }

  private addPolylineSegments(points: Vec[], r: number, e: number, kind: StaticSeg['kind']) {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-5) continue;
      this.staticSegs.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, r, e, kind });
    }
  }

  private col(key: ColorKey): string {
    if (key === 'white') return '#ffffff';
    return this.theme.colors[key];
  }

  private buildElements() {
    const bankMap = new Map<string, DropTargetState[]>();
    let laneOrder = 0;
    for (let idx = 0; idx < this.table.elements.length; idx++) {
      const el = this.table.elements[idx];
      const fallbackId = `${el.type}-${idx + 1}`;
      switch (el.type) {
        case 'bumper': {
          const ck = el.color ?? 'primary';
          this.bumpers.push({
            id: el.id ?? fallbackId,
            label: el.label ?? 'POP',
            x: el.x,
            y: el.y,
            r: el.r ?? 26,
            colorKey: ck,
            color: this.col(ck),
            points: el.points ?? 150,
            kick: el.kick ?? 610,
            bounce: Number.isFinite(el.bounce) ? (el.bounce as number) : this.physics.bumperBounce,
            flash: 0,
            cooldown: 0,
            hits: 0,
            phase: (idx * 0.7) % (Math.PI * 2),
          });
          break;
        }
        case 'post': {
          const ck = el.color ?? 'secondary';
          this.posts.push({
            x: el.x,
            y: el.y,
            r: el.r ?? 8,
            color: this.col(ck),
            bounce: el.bounce ?? 0.88,
            flash: 0,
          });
          break;
        }
        case 'slingshot': {
          const a = { x: el.face[0][0], y: el.face[0][1] };
          const b = { x: el.face[1][0], y: el.face[1][1] };
          const c = { x: el.back[0], y: el.back[1] };
          const ex = b.x - a.x;
          const ey = b.y - a.y;
          const len = Math.hypot(ex, ey) || 1;
          let nx = ey / len;
          let ny = -ex / len;
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          if (nx * (c.x - mx) + ny * (c.y - my) > 0) {
            nx = -nx;
            ny = -ny;
          }
          const ck = el.color ?? 'accent';
          this.slingshots.push({
            a,
            b,
            c,
            nx,
            ny,
            kick: el.kick ?? 760,
            points: el.points ?? 75,
            colorKey: ck,
            color: this.col(ck),
            flash: 0,
            cooldown: 0,
            hits: 0,
          });
          this.staticSegs.push({ ax: a.x, ay: a.y, bx: c.x, by: c.y, r: 5, e: 0.35, kind: 'slingBack' });
          this.staticSegs.push({ ax: c.x, ay: c.y, bx: b.x, by: b.y, r: 5, e: 0.35, kind: 'slingBack' });
          break;
        }
        case 'dropTarget': {
          const ang = (el.angle ?? 90) * DEG;
          const dx = Math.cos(ang);
          const dy = Math.sin(ang);
          const ck = el.color ?? 'secondary';
          const length = el.length ?? 40;
          const thickness = el.thickness ?? 8;
          const t: DropTargetState = {
            id: fallbackId,
            x: el.x,
            y: el.y,
            dx,
            dy,
            nx: -dy,
            ny: dx,
            halfLen: length / 2,
            thickness,
            bank: el.bank ?? 'bank',
            points: el.points ?? 500,
            colorKey: ck,
            color: this.col(ck),
            label: el.label ?? 'DROP',
            down: false,
            flash: 0,
            cooldown: 0,
            hits: 0,
          };
          this.dropTargets.push(t);
          const arr = bankMap.get(t.bank) ?? [];
          arr.push(t);
          bankMap.set(t.bank, arr);
          break;
        }
        case 'standup': {
          const ang = (el.angle ?? 0) * DEG;
          const dx = Math.cos(ang);
          const dy = Math.sin(ang);
          const ck = el.color ?? 'primary';
          this.standups.push({
            id: fallbackId,
            x: el.x,
            y: el.y,
            dx,
            dy,
            nx: -dy,
            ny: dx,
            halfLen: (el.length ?? 36) / 2,
            thickness: el.thickness ?? 9,
            points: el.points ?? 350,
            colorKey: ck,
            color: this.col(ck),
            label: el.label ?? 'HIT',
            flash: 0,
            cooldown: 0,
            hits: 0,
          });
          break;
        }
        case 'spinner': {
          const ang = (el.angle ?? 0) * DEG;
          const ck = el.color ?? 'accent';
          this.spinners.push({
            x: el.x,
            y: el.y,
            dirx: Math.cos(ang),
            diry: Math.sin(ang),
            nx: -Math.sin(ang),
            ny: Math.cos(ang),
            width: el.width ?? 48,
            points: el.points ?? 200,
            colorKey: ck,
            color: this.col(ck),
            label: el.label ?? 'SPIN',
            angle: 0,
            angleVel: 0,
            flash: 0,
            cooldown: 0,
            spins: 0,
            prevSide: 0,
          });
          break;
        }
        case 'lane': {
          const ck = el.color ?? 'accent';
          this.lanes.push({
            id: fallbackId,
            x: el.x,
            y: el.y,
            r: el.r ?? 16,
            points: el.points ?? 300,
            colorKey: ck,
            color: this.col(ck),
            label: el.label ?? 'LANE',
            lit: false,
            flash: 0,
            cooldown: 0,
            order: laneOrder++,
          });
          break;
        }
        case 'saucer': {
          const ck = el.color ?? 'primary';
          this.saucers.push({
            id: el.id ?? fallbackId,
            x: el.x,
            y: el.y,
            r: el.r ?? 21,
            hold: el.hold ?? 0.85,
            points: el.points ?? 2500,
            ejectAngle: (el.ejectAngle ?? 90) * DEG,
            ejectSpeed: el.ejectSpeed ?? 440,
            jackpotEvery: el.jackpotEvery ?? 3,
            jackpot: el.jackpot ?? 25000,
            colorKey: ck,
            color: this.col(ck),
            label: el.label ?? 'WARP',
            captures: 0,
            holdTimer: 0,
            held: false,
            flash: 0,
            cooldown: 0,
          });
          break;
        }
        case 'wall': {
          const pts = el.points.map(([x, y]) => ({ x, y }));
          const ck = el.color ?? 'wall';
          const thickness = el.thickness ?? 6;
          const bounce = Number.isFinite(el.bounce) ? (el.bounce as number) : 0.45;
          this.walls.push({
            id: el.id ?? fallbackId,
            points: pts,
            colorKey: ck,
            color: this.col(ck),
            thickness,
            style: el.style ?? 'neon',
            bounce,
          });
          this.addPolylineSegments(pts, thickness / 2, bounce, 'wall');
          break;
        }
        default:
          break;
      }
    }
    for (const [name, targets] of bankMap) {
      this.banks.push({ name, targets, resets: 0, resetTimer: 0, color: targets[0]?.color ?? this.theme.colors.secondary });
    }
  }

  private makeReadyBall(): Ball {
    return {
      x: LANE_BALL_X,
      y: LANE_BALL_Y,
      vx: 0,
      vy: 0,
      r: this.physics.ballRadius,
      state: 'ready',
      heldBy: null,
      rotation: 0,
      stuckTime: 0,
      searchCount: 0,
      inLane: true,
    };
  }

  private pushEvent(ev: Omit<GameEvent, 'id'>): GameEvent | null {
    if (!this.collectEvents) return null;
    this.eventSeq += 1;
    const e: GameEvent = { ...ev, id: this.eventSeq };
    this.events.push(e);
    if (this.events.length > 600) this.events.splice(0, this.events.length - 600);
    return e;
  }

  drainEvents(): GameEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  setFlipper(side: FlipperSide, held: boolean): void {
    const f = this.flippers.find((x) => x.side === side);
    if (!f) return;
    if (f.engaged === held) return;
    f.engaged = held;
    if (side === 'left') this.leftHeld = held;
    else this.rightHeld = held;
    if (held) {
      f.flash = Math.max(f.flash, 0.8);
      this.pushEvent({
        type: 'flipper',
        text: side === 'left' ? 'LEFT FLIPPER' : 'RIGHT FLIPPER',
        data: { side },
      });
    }
  }

  setFlippers(left: boolean, right: boolean): void {
    this.setFlipper('left', left);
    this.setFlipper('right', right);
  }

  launch(): boolean {
    if (this.gameOver || this.ball.state !== 'ready') return false;
    const p = this.physics;
    const speed = p.launchSpeed + this.rng.range(-p.launchJitter, p.launchJitter);
    this.ball.state = 'inPlay';
    this.ball.inLane = true;
    this.ball.vx = this.rng.range(-16, 16);
    this.ball.vy = -speed;
    this.ball.stuckTime = 0;
    this.ball.searchCount = 0;
    this.plungerKick = 1;
    this.pushEvent({
      type: 'launch',
      text: 'BALL LAUNCHED',
      x: LANE_BALL_X,
      y: LANE_BALL_Y,
      color: this.theme.colors.accent,
      data: { speed },
    });
    return true;
  }

  private award(base: number, info: Omit<GameEvent, 'id' | 'points' | 'basePoints'>, useCombo = true): number {
    let mult = 1;
    if (useCombo) {
      this.combo += 1;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.comboTimer = 3.2;
      const newMult = Math.min(9, 1 + Math.floor(this.combo / 4));
      if (newMult !== this.multiplier) {
        this.multiplier = newMult;
        this.pushEvent({
          type: 'combo',
          text: `COMBO x${newMult}`,
          color: this.theme.colors.accent,
          x: this.ball.x,
          y: Math.max(120, this.ball.y - 40),
          data: { multiplier: newMult },
        });
      }
      mult = this.multiplier;
    }
    const pts = Math.round(base * mult);
    this.score += pts;
    this.pushEvent({ ...info, points: pts, basePoints: base });
    return pts;
  }

  private spawnBall(): void {
    const number = this.resolved + 1;
    this.ball = this.makeReadyBall();
    this.ballNumber = number;
    this.respawnTimer = 0;
    this.updateSpinnerSides();
    this.pushEvent({
      type: 'nextBall',
      text: `BALL ${number}`,
      color: this.theme.colors.text,
      data: { ball: number },
    });
  }

  private resolveBall(kind: 'drain' | 'escape'): void {
    const b = this.ball;
    if (b.state === 'drained') return;
    this.resolved += 1;
    if (kind === 'drain') {
      this.drained += 1;
      const endBonus = this.bonus * 1000;
      if (endBonus > 0) {
        this.score += endBonus;
        this.pushEvent({
          type: 'bonus',
          text: `BONUS ${endBonus.toLocaleString('en-US')}`,
          points: endBonus,
          x: 268,
          y: 820,
          color: this.theme.colors.accent,
        });
      }
    } else {
      this.escaped += 1;
      this.pushEvent({
        type: 'escape',
        text: 'BALL ESCAPED',
        x: b.x,
        y: b.y,
        color: this.theme.colors.danger,
      });
    }
    const sx = b.x;
    const sy = b.y;
    b.state = 'drained';
    b.heldBy = null;
    b.vx = 0;
    b.vy = 0;
    this.bonus = 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.laneResetTimer = 0;
    for (const l of this.lanes) {
      l.lit = false;
      l.flash = 0;
    }
    this.pushEvent({
      type: 'drain',
      text: kind === 'drain' ? 'BALL DRAINED' : 'OUT OF PLAY',
      x: sx,
      y: sy,
      color: this.theme.colors.danger,
    });
    if (this.resolved >= this.ballsTotal) {
      this.gameOver = true;
      this.ballNumber = this.ballsTotal;
      this.pushEvent({
        type: 'gameOver',
        text: 'GAME OVER',
        x: 268,
        y: 520,
        color: this.theme.colors.text,
      });
    } else {
      this.respawnTimer = this.nextBallDelayOverride ?? this.physics.nextBallDelay;
    }
  }

  private updateSpinnerSides(): void {
    for (const s of this.spinners) {
      s.prevSide = (this.ball.x - s.x) * s.nx + (this.ball.y - s.y) * s.ny;
    }
  }

  step(dt: number = STEP_DT): void {
    if (dt <= 0) return;
    this.time += dt;
    this.elapsedSinceStart += dt;

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboTimer = 0;
        this.combo = 0;
        this.multiplier = 1;
      }
    }
    if (this.plungerKick > 0) this.plungerKick = Math.max(0, this.plungerKick - dt * 4.5);

    this.updateFlippers(dt);
    this.updateEffects(dt);
    this.updateBanks(dt);

    if (this.laneResetTimer > 0) {
      this.laneResetTimer -= dt;
      if (this.laneResetTimer <= 0) {
        this.laneResetTimer = 0;
        for (const l of this.lanes) {
          l.lit = false;
        }
      }
    }

    const b = this.ball;

    if (b.state === 'saucer') {
      const s = this.saucers.find((x) => x.id === b.heldBy);
      if (s) {
        s.holdTimer -= dt;
        if (s.holdTimer <= 0) this.ejectSaucer(s);
      } else {
        b.state = 'inPlay';
      }
      this.updateSpinnerSides();
    } else if (b.state === 'ready') {
      this.updateSpinnerSides();
    } else if (b.state === 'drained') {
      if (!this.gameOver) {
        this.respawnTimer -= dt;
        if (this.respawnTimer <= 0) this.spawnBall();
      }
    } else {
      this.stepBall(dt);
    }
  }

  private updateFlippers(dt: number): void {
    const p = this.physics;
    for (const f of this.flippers) {
      const target = f.engaged ? f.up : f.rest;
      const speed = f.engaged ? p.flipperUpSpeed : p.flipperDownSpeed;
      const diff = target - f.angle;
      const prev = f.angle;
      const maxStep = speed * dt;
      if (Math.abs(diff) <= maxStep) {
        f.angle = target;
        f.omega = 0;
      } else {
        f.angle += Math.sign(diff) * maxStep;
        f.omega = (f.angle - prev) / dt;
      }
      if (f.flash > 0) f.flash = Math.max(0, f.flash - dt * 4.2);
    }
  }

  private updateEffects(dt: number): void {
    for (const bump of this.bumpers) {
      if (bump.flash > 0) bump.flash = Math.max(0, bump.flash - dt * 5);
      if (bump.cooldown > 0) bump.cooldown = Math.max(0, bump.cooldown - dt);
    }
    for (const p of this.posts) {
      if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 6);
    }
    for (const s of this.slingshots) {
      if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 6);
      if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);
    }
    for (const t of this.dropTargets) {
      if (t.flash > 0) t.flash = Math.max(0, t.flash - dt * 5);
      if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - dt);
    }
    for (const t of this.standups) {
      if (t.flash > 0) t.flash = Math.max(0, t.flash - dt * 5);
      if (t.cooldown > 0) t.cooldown = Math.max(0, t.cooldown - dt);
    }
    for (const sp of this.spinners) {
      if (sp.flash > 0) sp.flash = Math.max(0, sp.flash - dt * 5);
      if (sp.cooldown > 0) sp.cooldown = Math.max(0, sp.cooldown - dt);
      sp.angle += sp.angleVel * dt;
      if (sp.angleVel > 0) sp.angleVel = Math.max(0, sp.angleVel - sp.angleVel * 1.8 * dt - 4 * dt);
      if (sp.angle > Math.PI * 2) sp.angle -= Math.PI * 2;
    }
    for (const l of this.lanes) {
      if (l.flash > 0) l.flash = Math.max(0, l.flash - dt * 5);
      if (l.cooldown > 0) l.cooldown = Math.max(0, l.cooldown - dt);
    }
    for (const s of this.saucers) {
      if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 4);
      if (s.cooldown > 0) s.cooldown = Math.max(0, s.cooldown - dt);
    }
  }

  private updateBanks(dt: number): void {
    for (const bank of this.banks) {
      if (bank.resetTimer > 0) {
        bank.resetTimer -= dt;
        if (bank.resetTimer <= 0) {
          bank.resetTimer = 0;
          for (const t of bank.targets) {
            if (t.down) {
              t.down = false;
              t.flash = 1;
              t.cooldown = Math.max(t.cooldown, 0.08);
            }
          }
          this.pushEvent({
            type: 'bankReset',
            text: `${bank.name.toUpperCase()} BANK RESET`,
            x: bank.targets[0]?.x ?? 268,
            y: bank.targets[0]?.y ?? 520,
            color: bank.color,
          });
        }
      }
    }
  }

  private ejectSaucer(s: SaucerState): void {
    const b = this.ball;
    const ca = Math.cos(s.ejectAngle);
    const sa = Math.sin(s.ejectAngle);
    b.x = s.x + ca * Math.max(8, s.r * 0.35);
    b.y = s.y + sa * Math.max(8, s.r * 0.35);
    b.vx = ca * s.ejectSpeed;
    b.vy = sa * s.ejectSpeed;
    b.state = 'inPlay';
    b.heldBy = null;
    b.stuckTime = 0;
    s.held = false;
    s.cooldown = 0.5;
    s.flash = 1;
    this.updateSpinnerSides();
    this.pushEvent({
      type: 'saucerEject',
      text: `${s.label} EJECT`,
      x: s.x,
      y: s.y,
      color: s.color,
    });
  }

  private stepBall(dt: number): void {
    const b = this.ball;
    const p = this.physics;

    b.vy += p.gravity * dt;
    const damp = Math.max(0, 1 - p.drag * dt);
    b.vx *= damp;
    b.vy *= damp;

    // Clamp speed before integrating.
    let sp = Math.hypot(b.vx, b.vy);
    if (sp > p.maxSpeed) {
      const k = p.maxSpeed / sp;
      b.vx *= k;
      b.vy *= k;
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.rotation += (b.vx / Math.max(1, b.r)) * dt * 0.8;

    if (b.x < 516 + 6) b.inLane = false;

    const iterations = 3;
    for (let it = 0; it < iterations; it++) {
      this.collideStatic();
      this.collideGate();
      this.collideSlingshots();
      this.collideDropTargets();
      this.collideStandups();
      this.collideCircles();
      this.collideFlippers();
    }

    sp = Math.hypot(b.vx, b.vy);
    if (sp > p.maxSpeed) {
      const k = p.maxSpeed / sp;
      b.vx *= k;
      b.vy *= k;
    }

    // Ball search nudge for a stalled ball.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed < 16) {
      b.stuckTime += dt;
      if (b.stuckTime >= p.ballSearchDelay) {
        b.stuckTime = 0;
        b.searchCount += 1;
        b.vx += this.rng.range(-340, 340);
        b.vy -= this.rng.range(500, 720);
        this.pushEvent({
          type: 'ballSearch',
          text: 'BALL SEARCH',
          x: b.x,
          y: b.y,
          color: this.theme.colors.accent,
        });
      }
    } else if (b.stuckTime > 0) {
      b.stuckTime = Math.max(0, b.stuckTime - dt * 2);
    }

    if (b.state !== 'inPlay') return;

    // Sensors first.
    this.updateSpinnerSensors();
    this.updateLaneSensors();
    if (b.state !== 'inPlay') return;
    this.checkSaucerCapture();
    if (b.state !== 'inPlay') return;

    // Drain and escape checks.
    if (Number.isNaN(b.x) || Number.isNaN(b.y) || b.x < 12 || b.x > 588 || b.y < 34 || b.y > 1012) {
      this.resolveBall('escape');
      return;
    }
    if ((b.x < 512 && b.y > DRAIN_Y) || b.y > 990) {
      this.resolveBall('drain');
    }
  }

  private collideStatic(): void {
    const b = this.ball;
    for (let i = 0; i < this.staticSegs.length; i++) {
      const s = this.staticSegs[i];
      this.resolveCapsuleStatic(s.ax, s.ay, s.bx, s.by, s.r, s.e);
    }
    void b;
  }

  private resolveCapsuleStatic(ax: number, ay: number, bx: number, by: number, rad: number, rest: number): void {
    const b = this.ball;
    const abx = bx - ax;
    const aby = by - ay;
    const l2 = abx * abx + aby * aby || 1;
    let t = ((b.x - ax) * abx + (b.y - ay) * aby) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + abx * t;
    const qy = ay + aby * t;
    const dx = b.x - qx;
    const dy = b.y - qy;
    const R = rad + b.r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= R * R) return;
    let dist = Math.sqrt(d2);
    let nx: number;
    let ny: number;
    if (dist < 1e-6) {
      const len = Math.sqrt(l2) || 1;
      nx = -aby / len;
      ny = abx / len;
      if (nx * (b.x - (ax + bx) / 2) + ny * (b.y - (ay + by) / 2) > 0) {
        nx = -nx;
        ny = -ny;
      }
      dist = 0;
    } else {
      nx = dx / dist;
      ny = dy / dist;
    }
    const pen = R - dist;
    b.x += nx * pen;
    b.y += ny * pen;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) {
      const j = -(1 + rest) * vn;
      b.vx += j * nx;
      b.vy += j * ny;
      const tx = -ny;
      const ty = nx;
      const vt = b.vx * tx + b.vy * ty;
      const f = 0.012;
      b.vx -= vt * f * tx;
      b.vy -= vt * f * ty;
    }
  }

  private collideGate(): void {
    const b = this.ball;
    // One-way gate at the top of the shooter lane: only blocks a ball falling from above.
    if (b.vy <= 0 || b.x < 508 || b.y > this.gate.ay + 1) return;
    this.resolveCapsuleStatic(this.gate.ax, this.gate.ay, this.gate.bx, this.gate.by, this.gate.r, this.gate.e);
  }

  private collideSlingshots(): void {
    const b = this.ball;
    for (let si = 0; si < this.slingshots.length; si++) {
      const s = this.slingshots[si];
      const ex = s.b.x - s.a.x;
      const ey = s.b.y - s.a.y;
      const l2 = ex * ex + ey * ey || 1;
      let t = ((b.x - s.a.x) * ex + (b.y - s.a.y) * ey) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = s.a.x + ex * t;
      const qy = s.a.y + ey * t;
      const dx = b.x - qx;
      const dy = b.y - qy;
      const R = 4.5 + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= R * R) continue;
      let dist = Math.sqrt(d2);
      let nx: number;
      let ny: number;
      if (dist < 1e-6) {
        nx = s.nx;
        ny = s.ny;
        dist = 0;
      } else {
        nx = dx / dist;
        ny = dy / dist;
      }
      const pen = R - dist;
      b.x += nx * pen;
      b.y += ny * pen;
      const vn = b.vx * nx + b.vy * ny;
      const facing = nx * s.nx + ny * s.ny;
      if (vn < 0) {
        const e = this.physics.slingBounce;
        const j = -(1 + e) * vn;
        b.vx += j * nx;
        b.vy += j * ny;
      }
      if (facing > 0.25 && s.cooldown <= 0) {
        // Consecutive slingshot-only ping-pong loses energy so no deterministic orbit can trap the ball forever.
        if (this.time - this.slingLastTime > 1.15) this.slingChain = 0;
        this.slingChain += 1;
        this.slingLastTime = this.time;
        const fatigue = this.slingChain > 2 ? Math.max(0.42, 1 - 0.13 * (this.slingChain - 2)) : 1;
        const kickAngle = Math.atan2(s.ny, s.nx) + this.rng.range(-0.055, 0.055);
        b.vx += Math.cos(kickAngle) * s.kick * fatigue;
        b.vy += Math.sin(kickAngle) * s.kick * fatigue;
        s.cooldown = 0.12;
        s.flash = 1;
        s.hits += 1;
        this.award(s.points, {
          type: 'slingshot',
          text: 'SLINGSHOT',
          x: (s.a.x + s.b.x) / 2,
          y: (s.a.y + s.b.y) / 2,
          color: s.color,
        });
      }
    }
  }

  private collideDropTargets(): void {
    const b = this.ball;
    for (const t of this.dropTargets) {
      if (t.down) continue;
      const ax = t.x - t.dx * t.halfLen;
      const ay = t.y - t.dy * t.halfLen;
      const bx = t.x + t.dx * t.halfLen;
      const by = t.y + t.dy * t.halfLen;
      const abx = bx - ax;
      const aby = by - ay;
      const l2 = abx * abx + aby * aby || 1;
      let u = ((b.x - ax) * abx + (b.y - ay) * aby) / l2;
      u = u < 0 ? 0 : u > 1 ? 1 : u;
      const qx = ax + abx * u;
      const qy = ay + aby * u;
      const dx = b.x - qx;
      const dy = b.y - qy;
      const R = t.thickness / 2 + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= R * R) continue;
      let dist = Math.sqrt(d2);
      let nx: number;
      let ny: number;
      if (dist < 1e-6) {
        nx = t.nx;
        ny = t.ny;
        if (nx * (b.x - t.x) + ny * (b.y - t.y) < 0) {
          nx = -nx;
          ny = -ny;
        }
        dist = 0;
      } else {
        nx = dx / dist;
        ny = dy / dist;
      }
      const pen = R - dist;
      b.x += nx * pen;
      b.y += ny * pen;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const e = 0.55;
        const j = -(1 + e) * vn;
        b.vx += j * nx;
        b.vy += j * ny;
      }
      if (t.cooldown <= 0) {
        t.down = true;
        t.flash = 1;
        t.cooldown = 0.12;
        t.hits += 1;
        this.slingChain = 0;
        this.award(t.points, {
          type: 'dropTarget',
          text: `${t.label} DROP`,
          x: t.x,
          y: t.y,
          color: t.color,
          data: { bank: t.bank },
        });
        this.checkBank(t.bank);
      }
    }
  }

  private checkBank(name: string): void {
    const bank = this.banks.find((x) => x.name === name);
    if (!bank) return;
    if (bank.resetTimer > 0) return;
    if (bank.targets.every((t) => t.down)) {
      bank.resets += 1;
      bank.resetTimer = 1.6;
      this.bonus += 1;
      this.award(1500, {
        type: 'bankComplete',
        text: `${bank.name.toUpperCase()} BANK COMPLETE`,
        x: bank.targets[0]?.x ?? 268,
        y: bank.targets[0]?.y ?? 520,
        color: bank.color,
        data: { bank: bank.name },
      });
    }
  }

  private collideStandups(): void {
    const b = this.ball;
    for (const t of this.standups) {
      const ax = t.x - t.dx * t.halfLen;
      const ay = t.y - t.dy * t.halfLen;
      const bx = t.x + t.dx * t.halfLen;
      const by = t.y + t.dy * t.halfLen;
      const abx = bx - ax;
      const aby = by - ay;
      const l2 = abx * abx + aby * aby || 1;
      let u = ((b.x - ax) * abx + (b.y - ay) * aby) / l2;
      u = u < 0 ? 0 : u > 1 ? 1 : u;
      const qx = ax + abx * u;
      const qy = ay + aby * u;
      const dx = b.x - qx;
      const dy = b.y - qy;
      const R = t.thickness / 2 + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= R * R) continue;
      let dist = Math.sqrt(d2);
      let nx: number;
      let ny: number;
      if (dist < 1e-6) {
        nx = t.nx;
        ny = t.ny;
        if (nx * (b.x - t.x) + ny * (b.y - t.y) < 0) {
          nx = -nx;
          ny = -ny;
        }
        dist = 0;
      } else {
        nx = dx / dist;
        ny = dy / dist;
      }
      const pen = R - dist;
      b.x += nx * pen;
      b.y += ny * pen;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const e = 0.72;
        const j = -(1 + e) * vn;
        b.vx += j * nx;
        b.vy += j * ny;
      }
      if (t.cooldown <= 0) {
        t.flash = 1;
        t.cooldown = 0.22;
        t.hits += 1;
        this.slingChain = 0;
        this.award(t.points, {
          type: 'standup',
          text: `${t.label} HIT`,
          x: t.x,
          y: t.y,
          color: t.color,
        });
      }
    }
  }

  private collideCircles(): void {
    const b = this.ball;
    for (const p of this.posts) {
      const dx = b.x - p.x;
      const dy = b.y - p.y;
      const R = p.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= R * R) continue;
      let dist = Math.sqrt(d2);
      let nx: number;
      let ny: number;
      if (dist < 1e-6) {
        nx = 0;
        ny = -1;
        dist = 0;
      } else {
        nx = dx / dist;
        ny = dy / dist;
      }
      const pen = R - dist;
      b.x += nx * pen;
      b.y += ny * pen;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const j = -(1 + p.bounce) * vn;
        b.vx += j * nx;
        b.vy += j * ny;
      }
      p.flash = 1;
    }
    for (const bump of this.bumpers) {
      const dx = b.x - bump.x;
      const dy = b.y - bump.y;
      const R = bump.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= R * R) continue;
      let dist = Math.sqrt(d2);
      let nx: number;
      let ny: number;
      if (dist < 1e-6) {
        nx = 0;
        ny = -1;
        dist = 0;
      } else {
        nx = dx / dist;
        ny = dy / dist;
      }
      const pen = R - dist;
      b.x += nx * pen;
      b.y += ny * pen;
      const vn = b.vx * nx + b.vy * ny;
      if (bump.cooldown <= 0) {
        if (vn < 0) {
          const j = -(1 + bump.bounce) * vn;
          b.vx += j * nx;
          b.vy += j * ny;
        }
        b.vx += nx * bump.kick;
        b.vy += ny * bump.kick;
        bump.cooldown = 0.1;
        bump.flash = 1;
        bump.hits += 1;
        this.slingChain = 0;
        this.award(bump.points, {
          type: 'bumper',
          text: `${bump.label} BUMP`,
          x: bump.x,
          y: bump.y,
          color: bump.color,
        });
      } else if (vn < 0) {
        const j = -(1 + bump.bounce) * vn;
        b.vx += j * nx;
        b.vy += j * ny;
      }
    }
  }

  private collideFlippers(): void {
    const b = this.ball;
    for (const f of this.flippers) {
      const cos = Math.cos(f.angle);
      const sin = Math.sin(f.angle);
      const tx = f.px + f.length * cos;
      const ty = f.py + f.length * sin;
      const abx = tx - f.px;
      const aby = ty - f.py;
      const l2 = abx * abx + aby * aby;
      let t = ((b.x - f.px) * abx + (b.y - f.py) * aby) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = f.px + abx * t;
      const qy = f.py + aby * t;
      const dx = b.x - qx;
      const dy = b.y - qy;
      const R = f.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= R * R) continue;
      let dist = Math.sqrt(d2);
      let nx: number;
      let ny: number;
      if (dist < 1e-6) {
        nx = -sin;
        ny = cos;
        if (nx * (b.x - f.px) + ny * (b.y - f.py) < 0) {
          nx = -nx;
          ny = -ny;
        }
        dist = 0;
      } else {
        nx = dx / dist;
        ny = dy / dist;
      }
      const pen = R - dist;
      b.x += nx * pen;
      b.y += ny * pen;
      const rx = qx - f.px;
      const ry = qy - f.py;
      const svx = -f.omega * ry;
      const svy = f.omega * rx;
      const rvx = b.vx - svx;
      const rvy = b.vy - svy;
      const vn = rvx * nx + rvy * ny;
      this.slingChain = 0;
      if (vn < 0) {
        const e = this.physics.flipperBounce;
        const j = -(1 + e) * vn;
        b.vx += j * nx;
        b.vy += j * ny;
        const tanx = -ny;
        const tany = nx;
        const vt = (b.vx - svx) * tanx + (b.vy - svy) * tany;
        const mu = 0.14;
        b.vx -= vt * mu * tanx;
        b.vy -= vt * mu * tany;
        if (Math.abs(f.omega) > 1) f.flash = Math.max(f.flash, 0.45);
      }
    }
  }

  private updateSpinnerSensors(): void {
    const b = this.ball;
    for (const s of this.spinners) {
      const rx = b.x - s.x;
      const ry = b.y - s.y;
      const side = rx * s.nx + ry * s.ny;
      const along = rx * s.dirx + ry * s.diry;
      if (
        s.prevSide !== 0 &&
        side !== 0 &&
        Math.sign(side) !== Math.sign(s.prevSide) &&
        Math.abs(along) <= s.width / 2 &&
        s.cooldown <= 0
      ) {
        s.cooldown = 0.055;
        s.flash = 1;
        s.spins += 1;
        s.angleVel = Math.min(70, s.angleVel + 22);
        this.award(s.points, {
          type: 'spinner',
          text: `${s.label} SPIN`,
          x: s.x,
          y: s.y,
          color: s.color,
          data: { spins: s.spins },
        });
      }
      s.prevSide = side;
    }
  }

  private updateLaneSensors(): void {
    const b = this.ball;
    if (!this.lanes.length) return;
    for (const l of this.lanes) {
      if (l.lit || l.cooldown > 0) continue;
      const dx = b.x - l.x;
      const dy = b.y - l.y;
      const rr = l.r + b.r * 0.35;
      if (dx * dx + dy * dy <= rr * rr) {
        l.lit = true;
        l.flash = 1;
        l.cooldown = 0.5;
        this.award(l.points, {
          type: 'lane',
          text: `${l.label} LANE`,
          x: l.x,
          y: l.y,
          color: l.color,
          data: { order: l.order },
        });
        if (this.laneResetTimer <= 0 && this.lanes.every((x) => x.lit)) {
          this.laneCompletions += 1;
          this.bonus += 1;
          this.laneResetTimer = 1.15;
          this.award(3000, {
            type: 'lanesComplete',
            text: 'ALL LANES LIT',
            x: 268,
            y: 150,
            color: this.theme.colors.accent,
            data: { count: this.laneCompletions },
          });
        }
      }
    }
  }

  private checkSaucerCapture(): void {
    const b = this.ball;
    for (const s of this.saucers) {
      if (s.cooldown > 0 || s.held) continue;
      const dx = b.x - s.x;
      const dy = b.y - s.y;
      if (dx * dx + dy * dy <= s.r * s.r) {
        b.state = 'saucer';
        b.heldBy = s.id;
        b.vx = 0;
        b.vy = 0;
        b.x = s.x;
        b.y = s.y;
        s.held = true;
        s.holdTimer = s.hold;
        s.captures += 1;
        s.flash = 1;
        this.award(s.points, {
          type: 'saucer',
          text: `${s.label} CAPTURE`,
          x: s.x,
          y: s.y,
          color: s.color,
          data: { captures: s.captures },
        });
        if (s.jackpotEvery > 0 && s.captures % s.jackpotEvery === 0) {
          this.award(s.jackpot, {
            type: 'jackpot',
            text: 'JACKPOT!',
            x: s.x,
            y: s.y,
            color: this.theme.colors.accent,
            data: { captures: s.captures },
          });
        }
        return;
      }
    }
  }

  getSnapshot(): GameSnapshot {
    const b = this.ball;
    const phase: GameSnapshot['phase'] = this.gameOver
      ? 'gameOver'
      : b.state === 'ready'
        ? 'ready'
        : b.state === 'saucer'
          ? 'saucer'
          : b.state === 'drained'
            ? 'ballLost'
            : 'playing';
    return {
      tableId: this.table.id,
      tableName: this.table.name,
      seed: String(this.seedInput),
      time: this.time,
      score: this.score,
      combo: this.combo,
      multiplier: this.multiplier,
      comboTimer: this.comboTimer,
      bonus: this.bonus,
      bonusValue: this.bonus * 1000,
      maxCombo: this.maxCombo,
      drained: this.drained,
      escaped: this.escaped,
      resolved: this.resolved,
      ballsTotal: this.ballsTotal,
      ballNumber: Math.min(this.ballsTotal, this.ballNumber),
      ballState: b.state,
      phase,
      gameOver: this.gameOver,
      leftHeld: this.leftHeld,
      rightHeld: this.rightHeld,
      ballX: b.x,
      ballY: b.y,
      ballVX: b.vx,
      ballVY: b.vy,
      features: {
        bumpers: this.bumpers.map((x) => ({ id: x.id, label: x.label, color: x.color, points: x.points, flash: x.flash, hits: x.hits })),
        targets: [
          ...this.dropTargets.map((t) => ({
            id: t.id,
            label: t.label,
            color: t.color,
            bank: t.bank,
            down: t.down,
            points: t.points,
            kind: 'drop' as const,
          })),
          ...this.standups.map((t) => ({
            id: t.id,
            label: t.label,
            color: t.color,
            bank: '',
            down: false,
            points: t.points,
            kind: 'standup' as const,
          })),
        ],
        banks: this.banks.map((x) => ({
          name: x.name,
          color: x.color,
          down: x.targets.filter((t) => t.down).length,
          total: x.targets.length,
          resets: x.resets,
          timer: x.resetTimer,
        })),
        lanes: this.lanes.map((x) => ({ id: x.id, label: x.label, color: x.color, lit: x.lit, points: x.points })),
        spinners: this.spinners.map((x) => ({ label: x.label, color: x.color, spins: x.spins, points: x.points, speed: x.angleVel })),
        saucers: this.saucers.map((x) => ({
          id: x.id,
          label: x.label,
          color: x.color,
          captures: x.captures,
          every: x.jackpotEvery,
          held: x.held,
          points: x.points,
        })),
      },
    };
  }
}

export function tableBallsDefault(): number {
  return 3;
}
