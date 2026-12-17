// Ball vs capsule / circle collision helpers.  Fixed-timestep, deterministic.

export interface BallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export interface Capsule {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  radius: number;
  restitution: number;
  friction: number;
  kind: string;
  points: number;
  kick: number;
  oneWayUp: boolean;
  color: string;
  /** runtime cooldown so one contact does not score repeatedly */
  cd: number;
}

export interface Bumper {
  x: number;
  y: number;
  r: number;
  points: number;
  restitution: number;
  kick: number;
  color: string;
  ring: string;
  flash: number;
  cd: number;
}

export interface SurfaceVel {
  x: number;
  y: number;
}

export interface HitInfo {
  nx: number;
  ny: number;
  power: number;
}

const EPS = 1e-9;

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Resolve ball against a capsule (segment with radius).  Returns hit info on
 * a fresh impact (normalised normal + approach speed), otherwise null.
 * `cd` gates scoring so resting contact is cheap and silent.
 */
export function collideCapsule(
  ball: BallState,
  c: Capsule,
  sv: SurfaceVel | null,
  useCd: boolean,
): HitInfo | null {
  const dx = c.bx - c.ax;
  const dy = c.by - c.ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 > EPS ? ((ball.x - c.ax) * dx + (ball.y - c.ay) * dy) / len2 : 0;
  t = clamp(t, 0, 1);
  const cx = c.ax + t * dx;
  const cy = c.ay + t * dy;
  let nx = ball.x - cx;
  let ny = ball.y - cy;
  let dist = Math.sqrt(nx * nx + ny * ny);
  const minDist = ball.r + c.radius;
  if (dist >= minDist) return null;

  if (c.oneWayUp) {
    // one-way flap: rising balls pass through freely
    if (ball.vy < 0) return null;
  }

  if (dist < 1e-6) {
    const il = 1 / Math.sqrt(len2 > EPS ? len2 : 1);
    nx = -dy * il;
    ny = dx * il;
    dist = 0;
  } else {
    nx /= dist;
    ny /= dist;
  }
  const pen = minDist - dist;
  ball.x += nx * pen;
  ball.y += ny * pen;

  const svx = sv ? sv.x : 0;
  const svy = sv ? sv.y : 0;
  const rvx = ball.vx - svx;
  const rvy = ball.vy - svy;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return null;

  const tx = -ny;
  const ty = nx;
  const vt = rvx * tx + rvy * ty;
  const newVn = -c.restitution * vn;
  const newVt = vt * (1 - c.friction);
  ball.vx = svx + newVn * nx + newVt * tx;
  ball.vy = svy + newVn * ny + newVt * ty;

  if (c.kick > 0) {
    const sp = ball.vx * nx + ball.vy * ny;
    if (sp < c.kick) {
      ball.vx += nx * (c.kick - sp);
      ball.vy += ny * (c.kick - sp);
    }
  }

  const power = -vn;
  const fresh = !useCd || c.cd <= 0;
  if (fresh) c.cd = 0.12;
  return fresh ? { nx, ny, power } : null;
}

export function collideBumper(ball: BallState, b: Bumper): HitInfo | null {
  let nx = ball.x - b.x;
  let ny = ball.y - b.y;
  const dist = Math.sqrt(nx * nx + ny * ny);
  const minDist = ball.r + b.r;
  if (dist >= minDist) return null;
  if (dist < 1e-6) {
    nx = 0;
    ny = -1;
  } else {
    nx /= dist;
    ny /= dist;
  }
  ball.x += nx * (minDist - dist);
  ball.y += ny * (minDist - dist);
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn >= 0) return null;
  const e = b.restitution;
  ball.vx -= (1 + e) * vn * nx;
  ball.vy -= (1 + e) * vn * ny;
  const sp = ball.vx * nx + ball.vy * ny;
  if (sp < b.kick) {
    ball.vx += nx * (b.kick - sp);
    ball.vy += ny * (b.kick - sp);
  }
  return { nx, ny, power: -vn };
}

/** Point velocity of a rotating body (omega about z, screen y-down). */
export function surfaceVelAt(omega: number, px: number, py: number, cx: number, cy: number): SurfaceVel {
  return { x: -omega * (cy - py), y: omega * (cx - px) };
}
