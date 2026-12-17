import { World, Ball, v2, vadd, vsub, vmul, vdot, vlen, vnorm, Segment } from './physics';
import tableJson from './table.json';

export interface Table {
  id: string;
  width: number;
  height: number;
  gravity: [number, number];
  spawn: [number, number];
  launchSpeed: number;
  walls: Array<{ p1: [number, number]; p2: [number, number]; thickness: number; bounce: number; friction: number }>;
  flippers: Array<{ id: string; pivot: [number, number]; length: number; thickness: number; rest: number; flipped: number; speed: number; spring: number; damping: number; side: 'left' | 'right' }>;
  bumpers: Array<{ x: number; y: number; radius: number; bounce: number; score: number }>;
  slingshots: Array<{ p1: [number, number]; p2: [number, number]; kick: number }>;
  targets: Array<{ x: number; y: number; w: number; h: number; score: number }>;
  lanes: Array<{ p1: [number, number]; p2: [number, number]; score: number }>;
}

export type GameEvent =
  | { kind: 'launch' }
  | { kind: 'hit'; score: number; sound: 'bumper' | 'target' | 'slingshot' | 'wall' | 'lane' }
  | { kind: 'drain' }
  | { kind: 'flipper'; side: 'left' | 'right'; active: boolean };

export interface PlayResult { score: number; drained: number; escaped: number; seconds: number; }

export const DEFAULT_TABLE: Table = tableJson;

function seg(p1: [number, number], p2: [number, number], o: { thickness?: number; bounce?: number; friction?: number; score?: number; kind?: string; flipperId?: string; id?: string } = {}): Segment {
  const a = v2(p1[0], p1[1]);
  const b = v2(p2[0], p2[1]);
  const dir = vsub(b, a);
  const normal = vnorm({ x: -dir.y, y: dir.x });
  return {
    id: o.id ?? `${p1[0]},${p1[1]}-${p2[0]},${p2[1]}`,
    p1: a, p2: b, normal,
    thickness: o.thickness ?? 10,
    bounce: o.bounce ?? 0.4,
    friction: o.friction ?? 0.15,
    kind: (o.kind ?? 'wall') as any,
    score: o.score ?? 0,
    flipperId: o.flipperId,
  };
}

export function buildWorld(table: Table, seed: number): World {
  const world = new World({ gravity: v2(table.gravity[0], table.gravity[1]), width: table.width, height: table.height, substeps: 10, iterations: 4 }, seed);
  for (const w of table.walls) world.addSegment(seg(w.p1, w.p2, { thickness: w.thickness, bounce: w.bounce, friction: w.friction }));
  for (const s of table.slingshots) world.addSegment(seg(s.p1, s.p2, { thickness: 12, bounce: 0.5, friction: 0.1, kind: 'slingshot' }));
  for (const t of table.targets) {
    const { x, y, w, h } = t;
    const id = `target-${x},${y}`;
    world.addSegment(seg([x, y], [x + w, y], { thickness: 8, bounce: 0.6, kind: 'target', score: t.score, id }));
    world.addSegment(seg([x + w, y], [x + w, y + h], { thickness: 8, bounce: 0.6, kind: 'target', score: t.score, id }));
    world.addSegment(seg([x + w, y + h], [x, y + h], { thickness: 8, bounce: 0.6, kind: 'target', score: t.score, id }));
    world.addSegment(seg([x, y + h], [x, y], { thickness: 8, bounce: 0.6, kind: 'target', score: t.score, id }));
  }
  for (const bm of table.bumpers) world.addBumper({ id: `bumper-${bm.x},${bm.y}`, pos: v2(bm.x, bm.y), radius: bm.radius, bounce: bm.bounce, score: bm.score, lit: 0 });
  for (const f of table.flippers) {
    const a = v2(f.pivot[0], f.pivot[1]);
    const b = v2(f.pivot[0] + Math.cos(f.rest) * f.length, f.pivot[1] + Math.sin(f.rest) * f.length);
    const segment = seg([a.x, a.y], [b.x, b.y], { thickness: f.thickness, bounce: 0.5, friction: 0.2, kind: 'flipper', flipperId: f.id });
    world.addFlipper({
      id: f.id, pivot: a, angle: f.rest, target: f.rest, velocity: 0,
      length: f.length, thickness: f.thickness, rest: f.rest, flipped: f.flipped,
      speed: f.speed, spring: f.spring, damping: f.damping, side: f.side, active: false,
      segment,
    });
    world.addSegment(segment);
  }
  return world;
}

function segIntersect(p1: { x: number; y: number }, p2: { x: number; y: number }, q1: { x: number; y: number }, q2: { x: number; y: number }): boolean {
  const r = vsub(p2, p1), s = vsub(q2, q1);
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-9) return false;
  const qp = vsub(q1, p1);
  const t = (qp.x * s.y - qp.y * s.x) / den;
  const u = (qp.x * r.y - qp.y * r.x) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

export class PinballGame {
  readonly table: Table;
  readonly world: World;
  readonly seed: number;
  readonly headless: boolean;
  score = 0;
  ballsTotal = 3;
  ballsRemaining = 3;
  drained = 0;
  escaped = 0;
  ball: Ball | null = null;
  private events: GameEvent[] = [];
  input = { left: false, right: false };
  auto = false;
  over = false;
  launchCharge = 0;
  charging = false;
  private ballsPlayed = 0;
  private readySpawn = false;
  private laneCooldown: { [key: string]: number } = {};
  private targetHit = new Set<string>();
  private wallCooldown = new Map<string, number>();
  private simTime = 0;
  private readonly maxSimTimePerBall = 240;
  private frame = 0;
  private stillSteps = 0;

  constructor(table: Table, seed: number, opts: { headless?: boolean; balls?: number } = {}) {
    this.table = table;
    this.seed = seed;
    this.headless = opts.headless ?? false;
    if (opts.balls) this.ballsTotal = this.ballsRemaining = opts.balls;
    this.world = buildWorld(table, seed);
  }

  get flippers() { return this.world.flippers; }

  setFlipper(side: 'left' | 'right', active: boolean) {
    this.input[side] = active;
    const flip = this.world.flippers.find(f => f.side === side);
    if (flip) { flip.active = active; flip.target = active ? flip.flipped : flip.rest; }
  }

  beginCharge() { if (this.ball && !this.ball.launched && !this.over) this.charging = true; }
  releaseCharge() { this.charging = false; if (this.ball && !this.ball.launched) this.launchBall(); }

  private spawnBall(): Ball {
    const b: Ball = {
      id: this.ballsPlayed,
      pos: v2(this.table.spawn[0], this.table.spawn[1]),
      vel: v2(0, 0),
      radius: 7,
      bounce: 0.5,
      active: true,
      drained: false,
      escaped: false,
      launched: false,
    };
    this.world.addBall(b);
    this.ball = b;
    this.readySpawn = false;
    return b;
  }

  private launchBall() {
    const b = this.ball!;
    const prng = this.world.prng;
    const charge = this.headless ? 0.92 + prng.range(-0.08, 0.08) : this.launchCharge;
    const side = prng.next() < 0.5 ? -1 : 1;
    const jitter = side * prng.range(260, 420) * charge;
    const speed = this.table.launchSpeed * charge;
    b.vel = v2(jitter, -speed);
    b.launched = true;
    this.launchCharge = 0;
    this.charging = false;
    this.pushEvent({ kind: 'launch' });
  }

  private pushEvent(e: GameEvent) { if (!this.headless) this.events.push(e); }

  private addScore(points: number, sound: GameEvent['hit']['sound']) {
    this.score += points;
    this.pushEvent({ kind: 'hit', score: points, sound });
  }

  private processContacts() {
    const cx = this.table.width / 2;
    this.frame++;
    for (const [k, v] of this.wallCooldown) { if (v <= 1) this.wallCooldown.delete(k); else this.wallCooldown.set(k, v - 1); }
    for (const c of this.world.contacts) {
      if (!c.ball.active) continue;
      if (c.seg) {
        if (c.seg.kind === 'slingshot') {
          const dir = vsub(c.seg.p2, c.seg.p1);
          let kickDir = vnorm({ x: -dir.y, y: dir.x });
          if (kickDir.y > 0) kickDir = vmul(kickDir, -1);
          const kick = (c.seg as any).kick ?? 900;
          c.ball.vel = vadd(c.ball.vel, vmul(kickDir, kick));
          this.addScore(50, 'slingshot');
        } else if (c.seg.kind === 'target') {
          if (!this.targetHit.has(c.seg.id)) {
            this.targetHit.add(c.seg.id);
            this.addScore(c.seg.score, 'target');
          }
        } else if (c.seg.kind === 'wall') {
          const cd = this.wallCooldown.get(c.seg.id) ?? 0;
          if (cd <= 0) {
            this.wallCooldown.set(c.seg.id, 6);
            this.addScore(2, 'wall');
            if (!this.headless) {
              const relN = vdot(c.ball.vel, c.seg.normal);
              if (relN < -100) this.pushEvent({ kind: 'hit', score: 5, sound: 'wall' });
            }
          }
        }
      }
      if (c.bumper) this.addScore(c.bumper.score, 'bumper');
    }
  }

  private checkLanes() {
    const b = this.ball;
    if (!b || !b.launched) return;
    for (const ln of this.table.lanes) {
      const key = `${ln.p1[0]},${ln.p1[1]}`;
      if ((this.laneCooldown[key] ?? 0) > 0) continue;
      if (segIntersect(b.prevPos ?? b.pos, b.pos, v2(ln.p1[0], ln.p1[1]), v2(ln.p2[0], ln.p2[1]))) {
        this.addScore(ln.score, 'lane');
        this.laneCooldown[key] = 120;
      }
    }
  }

  private updateAI() {
    const b = this.ball;
    if (!b || !b.launched) return;
    for (const flip of this.world.flippers) {
      const zone = flip.side === 'left' ? { x0: 60, x1: 360, y0: 700, y1: 1010 } : { x0: 240, x1: 540, y0: 700, y1: 1010 };
      const inZone = b.pos.x >= zone.x0 && b.pos.x <= zone.x1 && b.pos.y >= zone.y0 && b.pos.y <= zone.y1;
      const toward = vdot(b.vel, vnorm(vsub(flip.pivot, b.pos))) > 40;
      const close = vlen(vsub(b.pos, flip.pivot)) < 185;
      const flipIt = inZone && (toward || close);
      flip.target = flipIt ? flip.flipped : flip.rest;
      flip.active = flipIt;
    }
    if (b.vel && (Math.abs(b.vel.x) < 0.5 && Math.abs(b.vel.y) < 0.5)) {
      this.stillSteps = (this.stillSteps ?? 0) + 1;
    } else {
      this.stillSteps = 0;
    }
    if ((this.stillSteps ?? 0) > 300 && b.active && b.launched) {
      b.active = false;
      b.drained = true;
    }
  }

  step() {
    if (this.over) return;
    if (this.auto) {
      this.updateAI();
      if (this.ball && !this.ball.launched && this.ball.active) this.launchBall();
    } else {
      for (const f of this.world.flippers) {
        f.target = f.active ? f.flipped : f.rest;
      }
      if (this.ball && !this.ball.launched && this.ball.active && this.charging) {
        this.launchCharge = Math.min(1, this.launchCharge + 0.014);
      }
    }

    if (this.ball) this.ball.prevPos = v2(this.ball.pos.x, this.ball.pos.y);
    this.world.step();
    this.processContacts();
    this.checkLanes();
    for (const k of Object.keys(this.laneCooldown)) { const v = (this.laneCooldown[k] ?? 0) - 1; if (v <= 0) delete this.laneCooldown[k]; else this.laneCooldown[k] = v; }

    const b = this.ball;
    if (b && b.active && b.launched) {
      this.simTime += this.world.dt;
      if (this.simTime > this.maxSimTimePerBall) { b.active = false; b.drained = true; }
    }
    if (b && !b.active) {
      if (b.drained) this.drained++; if (b.escaped) this.escaped++;
      this.pushEvent({ kind: 'drain' });
      this.ball = null;
      this.ballsPlayed++;
      this.simTime = 0;
      this.targetHit.clear();
      if (this.ballsPlayed < this.ballsTotal) this.readySpawn = true;
      else this.over = true;
    }
  }

  takeEvents(): GameEvent[] { const e = this.events; this.events = []; return e; }

  runHeadless(): PlayResult {
    const t0 = performance.now();
    this.spawnBall();
    while (this.ballsPlayed < this.ballsTotal && !this.over) {
      if (this.ball && !this.ball.launched) { this.step(); continue; }
      let guard = 0;
      while (this.ball && this.ball.active && !this.over && guard < 4000) { this.step(); guard++; }
      if (this.readySpawn) this.spawnBall();
    }
    const t1 = performance.now();
    return { score: this.score, drained: this.drained, escaped: this.escaped, seconds: (t1 - t0) / 1000 };
  }
}

export function newGame(seed: number) { return { ok: true, seed, table: DEFAULT_TABLE.id }; }

export function play(seed: number, balls = 3): PlayResult {
  const g = new PinballGame(DEFAULT_TABLE, seed, { headless: true, balls });
  return g.runHeadless();
}

if (typeof window !== 'undefined') {
  (window as any).__pinball = { newGame, play };
}
