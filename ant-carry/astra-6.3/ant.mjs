import { sin, cos, atan2 } from './math.mjs'
// One worker's controller. All vector components use the same basis.
// Only its private memory and the explicit local signals below come in.
export const behavior = { persistence: 1.25, bias: 0.09, align: 0.18, effort: 42, peel: 0.21 }
export function createAnt(random) {
  const angle = random() * 2 * Math.PI
  return {
    dx: cos(angle),
    dy: sin(angle),
    ax: 0,
    ay: 0,
    fx: 0,
    fy: 0,
    left: random() * behavior.persistence,
    speed: 83 + random() * 36,
    strength: 0.7 + 0.6 * random(),
    walk: angle,
    turn: 0,
    rest: 0,
    side: random() < 0.5 ? 1 : -1,
  }
}
export function letGo(a, random, nx, ny) {
  a.walk = atan2(ny, nx)
  a.dx = nx
  a.dy = ny
  a.rest = 0.2 + 0.47 * random()
  a.side = random() < 0.5 ? 1 : -1
}
export function bite(a, random) {
  // A new brace, in an independent direction.
  const angle = random() * 2 * Math.PI
  a.dx = cos(angle)
  a.dy = sin(angle)
  a.ax = a.ay = 0
  a.fx = a.dx * a.strength * behavior.effort
  a.fy = a.dy * a.strength * behavior.effort
}
export function haul(a, dt, random, vx, vy, sx, sy) {
  // Keep an independent bearing for a short bout.
  a.left -= dt
  if (a.left <= 0) {
    a.left = behavior.persistence * (0.5 + random())
    const angle = random() * Math.PI * 2
    a.dx = cos(angle)
    a.dy = sin(angle)
  }
  // Follow motion felt in the mandibles, saturating at walking speed.
  const q = behavior.align / Math.sqrt(18 * 18 + vx * vx + vy * vy)
  a.ax += (q * vx - a.ax) * dt * 6
  a.ay += (q * vy - a.ay) * dt * 6
  const f = a.strength * behavior.effort
  a.fx = f * (a.dx + a.ax + behavior.bias * sx)
  a.fy = f * (a.dy + a.ay + behavior.bias * sy)
  return random() < dt * behavior.peel
}

export function search(a, dt, random, sx, sy, wx, wy, repelX, repelY, edge, free) {
  a.rest -= dt
  a.turn += -a.turn * 4 * dt + (random() - 0.5) * 24 * Math.sqrt(dt)
  let x, y
  if (edge) {
    // Walk around a crowded edge until a free bit is in reach.
    if (free && a.rest <= 0) {
      x = free.x
      y = free.y
    } else {
      const k = edge.d < 21 && a.rest > 0 ? -0.8 : 0.75
      x = k * edge.x - a.side * edge.y
      y = k * edge.y + a.side * edge.x
    }
    a.walk = atan2(y, x) + a.turn * 0.045
  } else {
    a.walk += dt * (a.turn + 0.72 * (cos(a.walk) * sy - sin(a.walk) * sx))
  }
  x = cos(a.walk) + wx * 1.6 + repelX * 1.6
  y = sin(a.walk) + wy * 1.6 + repelY * 1.6
  a.walk = atan2(y, x)
  a.dx = cos(a.walk)
  a.dy = sin(a.walk)
  return free && a.rest <= 0 && free.d < 11.5
}
