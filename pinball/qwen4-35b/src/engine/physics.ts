import { Vec, closestPointOnSeg } from './vec';

export interface Ball {
  p: Vec;
  v: Vec;
  r: number;
  alive: boolean;
  /** true while the ball is still in the plunger lane */
  inLane: boolean;
}

export type PrimKind = 'seg' | 'circ';

export interface Prim {
  kind: PrimKind;
  /** seg: endpoint a; circ: center a */
  a: Vec;
  /** seg only: endpoint b */
  b?: Vec;
  /** seg: capsule thickness radius; circ: radius */
  r: number;
  rest: number;
  fric: number;
  /** minimum outward ejection speed applied on hit (bumper/sling) */
  kick?: number;
  score?: number;
  tag: string; // wall | bumper | post | sling | flipper | target
  id?: string;
  /** reference to the source definition (for mutable state like lit targets) */
  ref?: unknown;
  /** contact-point velocity source (flippers) */
  motion?: { pivot: Vec; omega: number };
  /** one-way gate: ball may pass in this direction, blocked otherwise */
  oneWay?: { dx: number; dy: number };
}

export interface Hit {
  prim: Prim;
  point: Vec;
  normal: Vec;
  /** magnitude of the normal approach speed before resolution */
  speed: number;
}

export interface PhysParams {
  gravity: number;
  drag: number;
  maxSpeed: number;
  restThreshold: number;
}

export function integrate(ball: Ball, dt: number, params: PhysParams): void {
  ball.v.y += params.gravity * dt;
  const dragF = Math.max(0, 1 - params.drag * dt);
  ball.v.x *= dragF;
  ball.v.y *= dragF;
  const sp = Math.hypot(ball.v.x, ball.v.y);
  if (sp > params.maxSpeed && sp > 1e-9) {
    const s = params.maxSpeed / sp;
    ball.v.x *= s;
    ball.v.y *= s;
  }
  ball.p.x += ball.v.x * dt;
  ball.p.y += ball.v.y * dt;
}

function applyKick(ball: Ball, nx: number, ny: number, kick: number): void {
  const outward = ball.v.x * nx + ball.v.y * ny;
  if (outward < kick) {
    const add = kick - outward;
    ball.v.x += nx * add;
    ball.v.y += ny * add;
  }
}

function resolveCircle(ball: Ball, prim: Prim, params: PhysParams): Hit | null {
  const dx = ball.p.x - prim.a.x;
  const dy = ball.p.y - prim.a.y;
  let d = Math.hypot(dx, dy);
  const minD = ball.r + prim.r;
  if (d >= minD) return null;
  if (prim.oneWay) {
    const dot = ball.v.x * prim.oneWay.dx + ball.v.y * prim.oneWay.dy;
    if (dot > 0) return null;
  }
  let nx: number, ny: number;
  if (d < 1e-6) {
    nx = 0;
    ny = -1;
    d = 0;
  } else {
    nx = dx / d;
    ny = dy / d;
  }
  const pen = minD - d;
  ball.p.x += nx * pen;
  ball.p.y += ny * pen;

  const rvx = ball.v.x;
  const rvy = ball.v.y;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return null;
  const rest = Math.abs(vn) < params.restThreshold ? 0 : prim.rest;
  const jn = -(1 + rest) * vn;
  ball.v.x += nx * jn;
  ball.v.y += ny * jn;

  const tvx = rvx - nx * vn;
  const tvy = rvy - ny * vn;
  const vt = Math.hypot(tvx, tvy);
  if (vt > 1e-6) {
    // Coulomb friction: tangential impulse capped by fric * normal impulse
    const fImp = Math.min(prim.fric * Math.abs(jn), vt);
    ball.v.x -= (tvx / vt) * fImp;
    ball.v.y -= (tvy / vt) * fImp;
  }
  if (prim.kick) applyKick(ball, nx, ny, prim.kick);

  return {
    prim,
    point: { x: ball.p.x - nx * ball.r, y: ball.p.y - ny * ball.r },
    normal: { x: nx, y: ny },
    speed: -vn,
  };
}

function resolveSegment(ball: Ball, prim: Prim, params: PhysParams): Hit | null {
  const a = prim.a;
  const b = prim.b as Vec;
  const { point: q } = closestPointOnSeg(ball.p, a, b);
  let dx = ball.p.x - q.x;
  let dy = ball.p.y - q.y;
  let d = Math.hypot(dx, dy);
  const minD = ball.r + prim.r;
  if (d >= minD) return null;
  if (prim.oneWay) {
    const dot = ball.v.x * prim.oneWay.dx + ball.v.y * prim.oneWay.dy;
    if (dot > 0) return null;
  }
  let nx: number, ny: number;
  if (d < 1e-6) {
    const sx = b.x - a.x;
    const sy = b.y - a.y;
    const sl = Math.hypot(sx, sy) || 1;
    nx = -sy / sl;
    ny = sx / sl;
    // push toward the side the ball is approaching from (use velocity)
    if (ball.v.x * nx + ball.v.y * ny > 0) {
      nx = -nx;
      ny = -ny;
    }
    d = 0;
  } else {
    nx = dx / d;
    ny = dy / d;
  }
  const pen = minD - d;
  ball.p.x += nx * pen;
  ball.p.y += ny * pen;

  let cvx = 0;
  let cvy = 0;
  if (prim.motion) {
    const rx = q.x - prim.motion.pivot.x;
    const ry = q.y - prim.motion.pivot.y;
    cvx = -prim.motion.omega * ry;
    cvy = prim.motion.omega * rx;
  }
  const rvx = ball.v.x - cvx;
  const rvy = ball.v.y - cvy;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return null;
  const rest = Math.abs(vn) < params.restThreshold ? 0 : prim.rest;
  const jn = -(1 + rest) * vn;
  ball.v.x += nx * jn;
  ball.v.y += ny * jn;

  const tvx = rvx - nx * vn;
  const tvy = rvy - ny * vn;
  const vt = Math.hypot(tvx, tvy);
  if (vt > 1e-6) {
    // Coulomb friction: tangential impulse capped by fric * normal impulse
    const fImp = Math.min(prim.fric * Math.abs(jn), vt);
    ball.v.x -= (tvx / vt) * fImp;
    ball.v.y -= (tvy / vt) * fImp;
  }
  if (prim.kick) applyKick(ball, nx, ny, prim.kick);

  return { prim, point: q, normal: { x: nx, y: ny }, speed: -vn };
}

/**
 * Resolve all collisions for the ball this step. Runs a few relaxation
 * iterations so multi-contact situations settle. Returns the list of impacts
 * (may contain duplicates for the same prim across iterations).
 */
export function collide(ball: Ball, prims: Prim[], params: PhysParams): Hit[] {
  const hits: Hit[] = [];
  for (let iter = 0; iter < 5; iter++) {
    let any = false;
    for (let i = 0; i < prims.length; i++) {
      const prim = prims[i];
      const hit =
        prim.kind === 'circ'
          ? resolveCircle(ball, prim, params)
          : resolveSegment(ball, prim, params);
      if (hit) {
        hits.push(hit);
        any = true;
      }
    }
    if (!any) break;
  }
  return hits;
}