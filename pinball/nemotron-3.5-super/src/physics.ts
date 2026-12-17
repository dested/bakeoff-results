export interface Vec2 { x: number; y: number }

export function v2(x: number, y: number): Vec2 { return { x, y }; }
export function vadd(a: Vec2, b: Vec2): Vec2 { return { x: a.x + b.x, y: a.y + b.y }; }
export function vsub(a: Vec2, b: Vec2): Vec2 { return { x: a.x - b.x, y: a.y - b.y }; }
export function vmul(a: Vec2, s: number): Vec2 { return { x: a.x * s, y: a.y * s }; }
export function vdot(a: Vec2, b: Vec2): number { return a.x * b.x + a.y * b.y; }
export function vlen(a: Vec2): number { return Math.sqrt(a.x * a.x + a.y * a.y); }
export function vnorm(a: Vec2): Vec2 { const d = Math.sqrt(a.x * a.x + a.y * a.y); return { x: a.x / d || 0, y: a.y / d || 0 }; }
export function vperp(a: Vec2): Vec2 { return { x: -a.y, y: a.x }; }

export class PRNG {
  private s: number;
  constructor(seed: number) { this.s = (seed >>> 0) || 0x9e3779b9; }
  next(): number {
    let x = this.s;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.s = x >>> 0;
    return (this.s >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + this.next() * (b - a); }
}

export type SegmentKind = 'wall' | 'flipper' | 'slingshot' | 'lane' | 'target';

export interface Segment {
  id: string;
  p1: Vec2;
  p2: Vec2;
  normal: Vec2;
  thickness: number;
  bounce: number;
  friction: number;
  kind: SegmentKind;
  score: number;
  flipperId?: string;
  sensor?: boolean;
}

export interface Bumper {
  id: string;
  pos: Vec2;
  radius: number;
  bounce: number;
  score: number;
  lit: number;
}

export interface Flipper {
  id: string;
  pivot: Vec2;
  angle: number;
  target: number;
  velocity: number;
  length: number;
  thickness: number;
  rest: number;
  flipped: number;
  speed: number;
  spring: number;
  damping: number;
  side: 'left' | 'right';
  active: boolean;
  segment: Segment;
}

export interface Ball {
  id: number;
  pos: Vec2;
  vel: Vec2;
  prevPos?: Vec2;
  radius: number;
  bounce: number;
  active: boolean;
  drained: boolean;
  escaped: boolean;
  launched: boolean;
}

export interface WorldOpts {
  gravity: Vec2;
  substeps?: number;
  iterations?: number;
  width: number;
  height: number;
}

const POS_CORR = 0.6;
const DAMP = 0.9994;

export class World {
  gravity: Vec2;
  substeps: number;
  iterations: number;
  width: number;
  height: number;
  dt: number;
  balls: Ball[] = [];
  segments: Segment[] = [];
  bumpers: Bumper[] = [];
  flippers: Flipper[] = [];
  prng: PRNG;
  contacts: Array<{ ball: Ball; seg?: Segment; bumper?: Bumper }> = [];
  private time = 0;

  constructor(opts: WorldOpts, seed: number) {
    this.gravity = opts.gravity;
    this.substeps = opts.substeps ?? 10;
    this.iterations = opts.iterations ?? 4;
    this.width = opts.width;
    this.height = opts.height;
    this.dt = 1 / 60;
    this.prng = new PRNG(seed);
  }

  addBall(b: Ball) { this.balls.push(b); }
  addSegment(s: Segment) { this.segments.push(s); }
  addBumper(b: Bumper) { this.bumpers.push(b); }
  addFlipper(f: Flipper) { this.flippers.push(f); }

  private resolveBallSegment(ball: Ball, seg: Segment): boolean {
    const { p1, p2 } = seg;
    const ab = vsub(p2, p1);
    const ab2 = vdot(ab, ab);
    let t = ab2 > 0 ? vdot(vsub(ball.pos, p1), ab) / ab2 : 0;
    if (t < 0) t = 0; if (t > 1) t = 1;
    const closest = vadd(p1, vmul(ab, t));
    const diff = vsub(ball.pos, closest);
    const dist2 = vdot(diff, diff);
    const reach = ball.radius + seg.thickness;
    if (dist2 >= reach * reach || dist2 === 0) return false;
    const dist = Math.sqrt(dist2);
    const normal = { x: diff.x / dist, y: diff.y / dist };
    const penetration = reach - dist;
    ball.pos = vadd(ball.pos, vmul(normal, penetration * POS_CORR));

    let surfVel = { x: 0, y: 0 };
    const flip = seg.flipperId ? this.flippers.find(f => f.id === seg.flipperId) : undefined;
    if (flip) {
      const r = vsub(closest, flip.pivot);
      surfVel = { x: -flip.velocity * r.y, y: flip.velocity * r.x };
    }
    const relVel = vsub(ball.vel, surfVel);
    const velN = vdot(relVel, normal);
    const bounce = ball.bounce < seg.bounce ? ball.bounce : seg.bounce;
    const approach = -velN;
    if (approach > 0) {
      let j: number;
      if (penetration > 4) j = approach;
      else if (approach < 10 && penetration < 1.5) j = 0;
      else j = (1 + bounce) * approach;
      if (j > 0) ball.vel = vadd(ball.vel, vmul(normal, j));
    }
    const tan = vsub(relVel, vmul(normal, vdot(relVel, normal)));
    const tLen = vlen(tan);
    if (tLen > 0) {
      const tUnit = vmul(tan, 1 / tLen);
      const friction = seg.friction;
      let jt = -vdot(relVel, tUnit) * friction;
      const maxJt = Math.max(0, -(1 + bounce) * velN) * friction;
      if (jt > maxJt) jt = maxJt; if (jt < -maxJt) jt = -maxJt;
      ball.vel = vadd(ball.vel, vmul(tUnit, jt));
    }
    ball.vel = vadd(ball.vel, surfVel);
    this.contacts.push({ ball, seg });
    return true;
  }

  private resolveBallBumper(ball: Ball, b: Bumper): boolean {
    const diff = vsub(ball.pos, b.pos);
    const dist2 = vdot(diff, diff);
    const reach = ball.radius + b.radius;
    if (dist2 >= reach * reach || dist2 === 0) return false;
    const dist = Math.sqrt(dist2);
    const normal = { x: diff.x / dist, y: diff.y / dist };
    const penetration = reach - dist;
    ball.pos = vadd(ball.pos, vmul(normal, penetration * 0.8));
    const velN = vdot(ball.vel, normal);
    if (velN < 0) {
      const j = -(1 + b.bounce) * velN;
      ball.vel = vadd(ball.vel, vmul(normal, j));
    }
    b.lit = 6;
    this.contacts.push({ ball, bumper: b });
    return true;
  }

  step() {
    this.contacts = [];
    const subDt = this.dt / this.substeps;
    for (let s = 0; s < this.substeps; s++) {
      for (const flip of this.flippers) {
        let diff = flip.target - flip.angle;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        const accel = diff * flip.spring - flip.velocity * flip.damping;
        flip.velocity += accel * subDt;
        const sp = flip.speed;
        if (flip.velocity > sp) flip.velocity = sp;
        if (flip.velocity < -sp) flip.velocity = -sp;
        flip.angle += flip.velocity * subDt;
        const c = Math.cos(flip.angle), si = Math.sin(flip.angle);
        flip.segment.p2 = { x: flip.pivot.x + c * flip.length, y: flip.pivot.y + si * flip.length };
        flip.segment.normal = vnorm(vperp(vsub(flip.segment.p2, flip.pivot)));
      }
      for (const ball of this.balls) {
        if (!ball.active || !ball.launched) continue;
        ball.vel = vadd(ball.vel, vmul(this.gravity, subDt));
        ball.pos = vadd(ball.pos, vmul(ball.vel, subDt));
        ball.vel = vmul(ball.vel, DAMP);
        const s = vlen(ball.vel);
        if (s > 2200) ball.vel = vmul(ball.vel, 2200 / s);
      }
      for (let it = 0; it < this.iterations; it++) {
        for (const ball of this.balls) {
          if (!ball.active || !ball.launched) continue;
          for (const seg of this.segments) this.resolveBallSegment(ball, seg);
          for (const b of this.bumpers) this.resolveBallBumper(ball, b);
        }
      }
      for (const ball of this.balls) {
        if (!ball.active || !ball.launched) continue;
        if (ball.pos.y > this.height + 20 || ball.pos.x < -40 || ball.pos.x > this.width + 40) {
          ball.active = false; ball.escaped = true;
        } else if (ball.pos.y > this.height + 2 && ball.vel.y > 0) {
          ball.active = false; ball.drained = true;
        }
      }
    }
    this.time += this.dt;
  }
}
