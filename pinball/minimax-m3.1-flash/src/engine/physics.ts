import type { Vec } from './math';
import { clamp, closestOnSegment, polyArea } from './math';

/**
 * A small deterministic impulse-based 2D physics engine tuned for pinball.
 *
 * Everything is fixed-step and allocation-light so a given seed always produces
 * exactly the same result. Only floating point IEEE-754 ops are used (no Math.random,
 * no Date.now) inside the simulation.
 */

export interface StaticPoly {
  kind: 'poly';
  id: string;
  pts: Vec[];
  e: number;
  mu: number;
  /** When set, the collider only blocks motion coming from the -normal side. */
  oneWay?: Vec;
  /** Closed shapes (boxes, triangles) can trap the ball; open polylines cannot. */
  closed?: boolean;
  min: Vec;
  max: Vec;
  tag?: string;
}

export interface StaticCircle {
  kind: 'circle';
  id: string;
  c: Vec;
  r: number;
  e: number;
  mu: number;
  /** Ball is constrained inside the circle (concave cup) rather than outside. */
  inside?: boolean;
  min: Vec;
  max: Vec;
  tag?: string;
}

export type Collider = StaticPoly | StaticCircle;

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  m: number;
  /** Rolling spin, purely cosmetic + drives rolling resistance. */
  spin: number;
  alive: boolean;
  launched: boolean;
  /** Frames/seconds spent in the current launch ramp region. */
  trail: number[];
}

export interface Flipper {
  id: string;
  side: 'left' | 'right';
  px: number;
  py: number;
  len: number;
  rad: number;
  /** Angle (radians) of the resting flipper. */
  rest: number;
  /** Angle (radians) of the fully raised flipper. */
  active: number;
  angle: number;
  angVel: number;
  pressed: boolean;
  kick: number;
  maxAngVel: number;
}

export type WorldEvent =
  | { type: 'hit'; id: string; tag?: string; speed: number; x: number; y: number; nx: number; ny: number; ballId?: number }
  | { type: 'flip'; side: 'left' | 'right' }
  | { type: 'kick'; id: string; x: number; y: number };

export interface WorldOptions {
  gravity: number;
  /** Rolling resistance applied to the ball (units: 1/s). */
  drag: number;
  /** Spin decay per second. */
  spinDecay: number;
}

const DEFAULT_OPTIONS: WorldOptions = { gravity: 940, drag: 0.1, spinDecay: 2.2 };

export class World {
  colliders: Collider[] = [];
  flippers: Flipper[] = [];
  balls: Ball[] = [];
  events: WorldEvent[] = [];
  opts: WorldOptions;
  /** Extra per-ball acceleration zones (used for ramp slopes). */
  gravityZones: { min: Vec; max: Vec; g: Vec }[] = [];
  private nextBallId = 1;

  constructor(opts: Partial<WorldOptions> = {}) {
    this.opts = { ...DEFAULT_OPTIONS, ...opts };
  }

  addCollider(c: Collider): Collider {
    this.colliders.push(c);
    return c;
  }

  addFlipper(f: Flipper): Flipper {
    this.flippers.push(f);
    return f;
  }

  spawnBall(x: number, y: number, r = 13, vx = 0, vy = 0, m = 1): Ball {
    const b: Ball = {
      id: this.nextBallId++,
      x,
      y,
      vx,
      vy,
      r,
      m,
      spin: 0,
      alive: true,
      launched: false,
      trail: [],
    };
    this.balls.push(b);
    return b;
  }

  removeBall(b: Ball) {
    const i = this.balls.indexOf(b);
    if (i >= 0) this.balls.splice(i, 1);
  }

  clear() {
    this.colliders.length = 0;
    this.flippers.length = 0;
    this.balls.length = 0;
    this.events.length = 0;
    this.gravityZones.length = 0;
  }

  setFlipper(side: 'left' | 'right', pressed: boolean) {
    const f = this.flippers.find((x) => x.side === side);
    if (!f || f.pressed === pressed) return;
    f.pressed = pressed;
    const dir = Math.sign(f.active - f.rest);
    if (pressed) {
      f.angVel = dir * f.kick;
    } else {
      f.angVel = -dir * f.kick * 0.5;
    }
    this.events.push({ type: 'flip', side });
  }

  step(dt: number) {
    this.stepFlippers(dt);
    this.stepBalls(dt);
  }

  private stepFlippers(dt: number) {
    for (const f of this.flippers) {
      const dir = Math.sign(f.active - f.rest);
      // Motor: while pressing and not yet at the stop, keep the bat moving.
      if (f.pressed) {
        const atLimit = dir > 0 ? f.angle >= f.active - 1e-4 : f.angle <= f.active + 1e-4;
        if (!atLimit && Math.sign(f.angVel) !== dir && Math.abs(f.angVel) < 0.5) {
          f.angVel = dir * f.kick;
        }
        f.angVel = clamp(f.angVel, -f.maxAngVel, f.maxAngVel);
      }
      f.angle += f.angVel * dt;
      if (f.angle > f.active) {
        f.angle = f.active;
        f.angVel = 0;
      } else if (f.angle < f.rest) {
        f.angle = f.rest;
        f.angVel = 0;
      }
    }
  }

  private stepBalls(dt: number) {
    const { gravity, drag, spinDecay } = this.opts;
    for (const b of this.balls) {
      if (!b.alive) continue;
      let gx = 0;
      let gy = gravity;
      for (const z of this.gravityZones) {
        if (b.x >= z.min.x && b.x <= z.max.x && b.y >= z.min.y && b.y <= z.max.y) {
          gx = z.g.x;
          gy = z.g.y;
          break;
        }
      }
      b.vx += gx * dt;
      b.vy += gy * dt;

      // Rolling resistance: proportional to speed, plus quadratic air drag.
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 1e-6) {
        const dec = (drag * 60 + 0.00006 * sp * sp) * dt;
        const k = Math.max(0, 1 - dec / Math.max(sp, 1e-6));
        b.vx *= k;
        b.vy *= k;
      }
      b.spin *= Math.max(0, 1 - spinDecay * dt);

      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }

    // Ball vs ball
    for (let i = 0; i < this.balls.length; i++) {
      for (let j = i + 1; j < this.balls.length; j++) {
        this.collideBalls(this.balls[i], this.balls[j]);
      }
    }

    // Ball vs colliders (iterative resolution)
    for (const b of this.balls) {
      if (!b.alive) continue;
      for (let iter = 0; iter < 4; iter++) {
        const contact = this.findDeepestContact(b);
        if (!contact) break;
        this.resolveContact(b, contact, iter === 0);
      }
    }
  }

  private collideBalls(a: Ball, b: Ball) {
    if (!a.alive || !b.alive) return;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    const minD = a.r + b.r;
    if (d >= minD || d < 1e-9) return;
    const n = { x: (b.x - a.x) / d, y: (b.y - a.y) / d };
    const pen = minD - d;
    a.x -= n.x * pen * 0.5;
    a.y -= n.y * pen * 0.5;
    b.x += n.x * pen * 0.5;
    b.y += n.y * pen * 0.5;
    const rvx = b.vx - a.vx;
    const rvy = b.vy - a.vy;
    const vn = rvx * n.x + rvy * n.y;
    if (vn > 0) return;
    const e = 0.35;
    const j = (-(1 + e) * vn) / (1 / a.m + 1 / b.m);
    a.vx -= (j * n.x) / a.m;
    a.vy -= (j * n.y) / a.m;
    b.vx += (j * n.x) / b.m;
    b.vy += (j * n.y) / b.m;
    this.events.push({ type: 'hit', id: 'ball', speed: Math.abs(vn), x: a.x, y: a.y, nx: n.x, ny: n.y });
  }

  /** Find the deepest penetration for a ball against all colliders. */
  private findDeepestContact(b: Ball): Contact | null {
    let best: Contact | null = null;
    for (const c of this.colliders) {
      if (c.min.x > b.x + b.r || c.max.x < b.x - b.r) continue;
      if (c.min.y > b.y + b.r || c.max.y < b.y - b.r) continue;
      const hit = c.kind === 'poly' ? contactPolyVsCircle(c, b) : contactCircleVsCircle(c, b);
      if (!hit) continue;
      if (hit.oneWaySkip) continue;
      if (!best || hit.depth > best.depth) best = hit;
    }
    // Flippers are dynamic surfaces; handled separately so their surface velocity is used.
    for (const f of this.flippers) {
      const hit = contactFlipperVsCircle(f, b);
      if (hit && (!best || hit.depth > best.depth)) best = hit;
    }
    return best;
  }

  private resolveContact(b: Ball, c: Contact, allowRestitution: boolean) {
    const n = c.n;
    // Positional correction (push the ball out along the normal).
    const slop = 0.02;
    const corr = Math.max(0, c.depth - slop) * 0.85;
    b.x += n.x * corr;
    b.y += n.y * corr;

    // Surface velocity at the contact point (flippers rotate).
    let svx = 0;
    let svy = 0;
    if (c.flipper) {
      const rx = c.x - c.flipper.px;
      const ry = c.y - c.flipper.py;
      svx = -c.flipper.angVel * ry;
      svy = c.flipper.angVel * rx;
    }
    const rvx = b.vx - svx;
    const rvy = b.vy - svy;
    const vn = rvx * n.x + rvy * n.y;
    if (vn > 0) return;

    const e = allowRestitution ? c.e : 0;
    // Only bounce above a minimum impact speed, otherwise micro-bounces jitter.
    const restThreshold = 60;
    const useE = Math.abs(vn) < restThreshold ? 0 : e;
    const j = (-(1 + useE) * vn * b.m) / (c.flipper ? 1 : 1);
    b.vx += (j * n.x) / b.m;
    b.vy += (j * n.y) / b.m;

    // Coulomb friction along the tangent.
    const tx = -n.y;
    const ty = n.x;
    const vt = rvx * tx + rvy * ty;
    let jt = (-vt * b.m) / (c.flipper ? 1 : 1);
    const maxF = c.mu * Math.abs(j);
    if (jt > maxF) jt = maxF;
    if (jt < -maxF) jt = -maxF;
    b.vx += (jt * tx) / b.m;
    b.vy += (jt * ty) / b.m;

    // Spin response (visual rolling).
    b.spin -= (vt / Math.max(b.r, 1)) * 0.35;

    if (c.id && Math.abs(vn) > 20) {
      this.events.push({
        type: 'hit',
        id: c.id,
        tag: c.tag,
        speed: Math.abs(vn),
        x: c.x,
        y: c.y,
        nx: n.x,
        ny: n.y,
        ballId: b.id,
      });
    }
  }
}

interface Contact {
  depth: number;
  n: Vec;
  x: number;
  y: number;
  e: number;
  mu: number;
  id?: string;
  tag?: string;
  flipper?: Flipper;
  oneWaySkip?: boolean;
}

function contactCircleVsCircle(c: StaticCircle, b: Ball): Contact | null {
  const dx = b.x - c.c.x;
  const dy = b.y - c.c.y;
  const d = Math.hypot(dx, dy);
  if (c.inside) {
    const depth = b.r + c.r - d;
    if (depth <= 0) return null;
    const n = d < 1e-9 ? { x: 0, y: -1 } : { x: -dx / d, y: -dy / d };
    return { depth, n, x: c.c.x + n.x * c.r, y: c.c.y + n.y * c.r, e: c.e, mu: c.mu, id: c.id, tag: c.tag };
  }
  const depth = b.r + c.r - d;
  if (depth <= 0) return null;
  const n = d < 1e-9 ? { x: 0, y: -1 } : { x: dx / d, y: dy / d };
  return { depth, n, x: c.c.x + n.x * c.r, y: c.c.y + n.y * c.r, e: c.e, mu: c.mu, id: c.id, tag: c.tag };
}

function contactPolyVsCircle(c: StaticPoly, b: Ball): Contact | null {
  const pts = c.pts;
  const n = pts.length;
  if (n < 2) return null;

  let contact: Contact | null = null;

  if (n >= 3 && c.closed) {
    // Determine whether the ball centre is inside the polygon.
    let inside = true;
    let bestEdge = 0;
    let bestDist = Infinity;
    let bestSign = 1;
    const ccw = polyArea(pts) > 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const q = pts[(i + 1) % n];
      const ex = q.x - a.x;
      const ey = q.y - a.y;
      const el = Math.hypot(ex, ey);
      if (el < 1e-9) continue;
      const nx = ey / el;
      const ny = -ex / el;
      const sign = ccw ? 1 : -1;
      const d = (b.x - a.x) * nx * sign + (b.y - a.y) * ny * sign;
      if (d > 0) inside = false;
      if (Math.abs(d) < bestDist) {
        bestDist = Math.abs(d);
        bestEdge = i;
        bestSign = sign;
      }
    }

    if (inside) {
      // Push out through the nearest face.
      const a = pts[bestEdge];
      const q = pts[(bestEdge + 1) % n];
      const ex = q.x - a.x;
      const ey = q.y - a.y;
      const el = Math.hypot(ex, ey) || 1;
      const nx = (ey / el) * bestSign;
      const ny = (-ex / el) * bestSign;
      const depth = b.r + bestDist;
      const px = b.x - nx * bestDist;
      const py = b.y - ny * bestDist;
      contact = { depth, n: { x: nx, y: ny }, x: px, y: py, e: c.e, mu: c.mu, id: c.id, tag: c.tag };
    }
  }

  if (!contact) {
    // Outside: closest point on the boundary.
    let bestD = Infinity;
    let bestP: Vec = pts[0];
    let bestI = 0;
    const edges = c.closed ? n : n - 1;
    for (let i = 0; i < edges; i++) {
      const a = pts[i];
      const q = pts[(i + 1) % n];
      const r = closestOnSegment(b, a, q);
      if (r.d < bestD) {
        bestD = r.d;
        bestP = r.point;
        bestI = i;
      }
    }
    const depth = b.r - bestD;
    if (depth <= 0) return null;
    let nx = b.x - bestP.x;
    let ny = b.y - bestP.y;
    const l = Math.hypot(nx, ny);
    if (l < 1e-9) {
      const a = pts[bestI];
      const q = pts[(bestI + 1) % n];
      const ex = q.x - a.x;
      const ey = q.y - a.y;
      const el = Math.hypot(ex, ey) || 1;
      nx = ey / el;
      ny = -ex / el;
    } else {
      nx /= l;
      ny /= l;
    }
    contact = {
      depth,
      n: { x: nx, y: ny },
      x: bestP.x,
      y: bestP.y,
      e: c.e,
      mu: c.mu,
      id: c.id,
      tag: c.tag,
    };
  }

  if (c.oneWay) {
    // The collider only blocks motion against the one-way normal.
    const along = b.vx * c.oneWay.x + b.vy * c.oneWay.y;
    if (along > 0) contact.oneWaySkip = true;
  }
  return contact;
}

function contactFlipperVsCircle(f: Flipper, b: Ball): Contact | null {
  const ang = f.angle;
  const tip = { x: f.px + Math.cos(ang) * f.len, y: f.py + Math.sin(ang) * f.len };
  const r = closestOnSegment(b, { x: f.px, y: f.py }, tip);
  const depth = b.r + f.rad - r.d;
  if (depth <= 0) return null;
  let nx = b.x - r.point.x;
  let ny = b.y - r.point.y;
  const l = Math.hypot(nx, ny);
  if (l < 1e-9) {
    nx = -Math.sin(ang);
    ny = Math.cos(ang);
  } else {
    nx /= l;
    ny /= l;
  }
  return { depth, n: { x: nx, y: ny }, x: r.point.x, y: r.point.y, e: 0.28, mu: 0.16, flipper: f };
}

export { contactPolyVsCircle, contactCircleVsCircle };

/** Build an AABB-fitted static poly collider. */
export function makePoly(
  id: string,
  pts: Vec[],
  opts: { e?: number; mu?: number; oneWay?: Vec; tag?: string; closed?: boolean } = {},
): StaticPoly {
  let minx = Infinity;
  let miny = Infinity;
  let maxx = -Infinity;
  let maxy = -Infinity;
  for (const p of pts) {
    if (p.x < minx) minx = p.x;
    if (p.y < miny) miny = p.y;
    if (p.x > maxx) maxx = p.x;
    if (p.y > maxy) maxy = p.y;
  }
  return {
    kind: 'poly',
    id,
    pts,
    e: opts.e ?? 0.24,
    mu: opts.mu ?? 0.06,
    oneWay: opts.oneWay,
    closed: opts.closed,
    min: { x: minx, y: miny },
    max: { x: maxx, y: maxy },
    tag: opts.tag,
  };
}

export function makeCircle(
  id: string,
  x: number,
  y: number,
  r: number,
  opts: { e?: number; mu?: number; inside?: boolean; tag?: string } = {},
): StaticCircle {
  return {
    kind: 'circle',
    id,
    c: { x, y },
    r,
    e: opts.e ?? 0.3,
    mu: opts.mu ?? 0.05,
    inside: opts.inside,
    min: { x: x - r, y: y - r },
    max: { x: x + r, y: y + r },
    tag: opts.tag,
  };
}

/** Sample points along an arc (screen space, angles in radians). */
export function arcPoints(cx: number, cy: number, r: number, a0: number, a1: number, step = 0.12): Vec[] {
  const out: Vec[] = [];
  const total = a1 - a0;
  const count = Math.max(2, Math.ceil(Math.abs(total) / step));
  for (let i = 0; i <= count; i++) {
    const a = a0 + (total * i) / count;
    out.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return out;
}
