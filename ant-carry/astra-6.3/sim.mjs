import { Body, dt, width, height, walls, gates, wallWidth, outline, thick } from './physics.mjs'
import { createAnt, haul, search, letGo, bite } from './ant.mjs'
export const defaultCount = 72,
  maxCount = 120

function worker(random) {
  return { mind: createAnt(random), phase: random() * Math.PI * 2, g: null, x: 0, y: 0 }
}

function sockets() {
  const grips = []
  for (let i = 0; i < outline.length; i++) {
    const [x, y] = outline[i],
      [ex, ey] = outline[(i + 1) % 8]
    const len = Math.hypot(ex - x, ey - y),
      nx = (ey - y) / len,
      ny = (x - ex) / len
    const steps = Math.round(len / 10)
    for (let j = 0; j < steps; j++) {
      const t = (j + 0.5) / steps
      const u = x + (ex - x) * t,
        v = y + (ey - y) * t
      if (u > outline[1][0] - 10 && u <= outline[1][0] && Math.abs(v) < thick / 2 + 10) continue
      grips.push({ u, v, nx, ny, ant: null })
    }
  }
  return grips
}
function clamp(x, min, max) {
  return x < min ? min : x > max ? max : x
}
function clearPath(x, y, dx, dy) {
  for (let i = 0; i < 4; i++) {
    const [l, t, r, b] = walls[i]
    if (
      (x < l && x + dx < l) ||
      (x > r && x + dx > r) ||
      (y < t && y + dy < t) ||
      (y > b && y + dy > b)
    )
      continue
    const x0 = (l - x) / dx,
      x1 = (r - x) / dx,
      y0 = (t - y) / dy,
      y1 = (b - y) / dy
    if (Math.min(x0, x1) <= Math.max(y0, y1) && Math.min(y0, y1) <= Math.max(x0, x1)) return false
  }
  return true
}
// Geometry of the searcher's small circular footprint against a solid box.
function exclude(p, l, t, r, b, m) {
  const x = p.x,
    y = p.y
  if (x <= l - m || x >= r + m || y <= t - m || y >= b + m) return
  const dx = x - clamp(x, l, r),
    dy = y - clamp(y, t, b)
  const d2 = dx * dx + dy * dy
  if (d2 > 0) {
    if (d2 < m * m) {
      const k = m / Math.sqrt(d2) - 1
      p.x += k * dx
      p.y += k * dy
    }
  } else {
    const d = Math.min(x - l, r - x, y - t, b - y)
    if (d === x - l) p.x = l - m
    else if (d === r - x) p.x = r + m
    else if (d === y - t) p.y = t - m
    else p.y = b + m
  }
}
function outside(p, B) {
  let dx = p.x - B.x,
    dy = p.y - B.y
  const { c, s } = B
  if (dx * dx + dy * dy < 165 * 165) {
    p.x = c * dx + s * dy
    p.y = c * dy - s * dx
    exclude(p, outline[0][0], -thick / 2, outline[3][0], thick / 2, 6)
    exclude(p, outline[2][0], outline[2][1], outline[3][0], outline[4][1], 6)
    dx = p.x
    dy = p.y
    p.x = B.x + c * dx - s * dy
    p.y = B.y + s * dx + c * dy
  }
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i]
    exclude(p, w[0], w[1], w[2], w[3], 5)
  }
}
function feelWall(a, radius) {
  a.wx = 0
  a.wy = 0
  a.squeeze = false
  for (let i = 0; i < walls.length; i++) {
    const w = walls[i],
      x = a.x,
      y = a.y
    if (x < w[0] - radius || x > w[2] + radius || y < w[1] - radius || y > w[3] + radius) continue
    const dx = x - clamp(x, w[0], w[2]),
      dy = y - clamp(y, w[1], w[3])
    const d = Math.sqrt(dx * dx + dy * dy)
    if (d < 5.2) a.squeeze = true
    if (d >= radius || d === 0) continue
    const k = 1 / d - 1 / radius
    a.wx += dx * k
    a.wy += dy * k
  }
}
function pose(a, g) {
  a.x = g.x + g.ox * 8
  a.y = g.y + g.oy * 8
}
function latch(a, g, random) {
  bite(a.mind, random)
  a.g = g
  g.ant = a
  pose(a, g)
}
function release(a, random) {
  letGo(a.mind, random, a.g.ox, a.g.oy)
  a.g.ant = null
  a.g = null
}
export class Colony {
  constructor(seed, count = defaultCount) {
    let state = seed | 0
    this.random = () => {
      let z = (state = (state + 0x6d2b79f5) | 0)
      z = Math.imul(z ^ (z >>> 15), z | 1)
      z ^= z + Math.imul(z ^ (z >>> 7), z | 61)
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296
    }
    this.seed = seed
    this.ants = []
    this.grips = sockets()
    this.body = new Body(211, height / 2, -0.24)
    this.steps = this.through = 0
    this.done = false
    this.times = []
    this.updateGrips()
    const mix = this.grips.slice()
    for (let i = 0; i < count; i++) {
      const a = worker(this.random)
      const g = mix.splice(Math.floor(this.random() * mix.length), 1)[0]
      if (g && i < count * 0.78) latch(a, g, this.random)
      else {
        const h = g || this.grips[i % this.grips.length]
        const d = 18 + this.random() * 88
        a.x = h.x + h.ox * d
        a.y = h.y + h.oy * d
        a.g = null
        outside(a, this.body)
      }
      this.ants.push(a)
    }
  }
  get time() {
    return this.steps * dt
  }
  add(x, y) {
    if (this.ants.length >= maxCount) return
    const a = worker(this.random)
    if (x == null) {
      const h = this.grips[Math.floor(this.random() * this.grips.length)]
      x = h.x + h.ox * 25
      y = h.y + h.oy * 25
    }
    a.x = x
    a.y = y
    a.g = null
    outside(a, this.body)
    this.ants.push(a)
  }
  remove(x, y) {
    if (!this.ants.length) return
    let index = this.ants.length - 1
    if (x != null) {
      let best = 25 * 25
      index = -1
      for (let i = 0; i < this.ants.length; i++) {
        const a = this.ants[i],
          d = (a.x - x) ** 2 + (a.y - y) ** 2
        if (d < best) {
          index = i
          best = d
        }
      }
      if (index < 0) return
    }
    const a = this.ants.splice(index, 1)[0]
    if (a.g) a.g.ant = null
  }
  updateGrips() {
    const { x, y, c, s } = this.body
    for (const g of this.grips) {
      g.rx = c * g.u - s * g.v
      g.ry = s * g.u + c * g.v
      g.x = x + g.rx
      g.y = y + g.ry
      g.ox = c * g.nx - s * g.ny
      g.oy = s * g.nx + c * g.ny
      if (g.ant) pose(g.ant, g)
    }
  }
  walk(a, sx, sy) {
    // Only visible surface samples inside a disk of three body lengths.
    let eg = null,
      fg = null,
      ed = 51 * 51,
      fd = ed
    const x = a.x,
      y = a.y
    for (const g of this.grips) {
      const dx = g.x - x,
        dy = g.y - y,
        d2 = dx * dx + dy * dy
      if ((d2 >= ed && d2 >= fd) || dx * g.ox + dy * g.oy > 0) continue
      if (!clearPath(x, y, dx, dy)) continue
      if (d2 < ed) {
        eg = g
        ed = d2
      }
      if (!g.ant && d2 < fd) {
        fg = g
        fd = d2
      }
    }
    const edge = eg && { x: eg.x - x, y: eg.y - y, d: Math.sqrt(ed) }
    const free = fg && { x: fg.x - x, y: fg.y - y, d: Math.sqrt(fd) }
    feelWall(a, 15)
    let rx = 0,
      ry = 0
    for (const other of this.ants) {
      const dx = x - other.x,
        dy = y - other.y
      const d2 = dx * dx + dy * dy
      if (d2 > 15 * 15 || d2 === 0) continue
      const k = 1 / Math.sqrt(d2) - 1 / 15
      rx += dx * k
      ry += dy * k
    }
    if (search(a.mind, dt * 3, this.random, sx, sy, a.wx, a.wy, rx, ry, edge, free)) {
      latch(a, fg, this.random)
    }
  }
  step() {
    const B = this.body
    for (const a of this.ants) {
      // Local gradient of a radial odour field, independent of obstacles
      const dx = width - 49 - a.x,
        dy = height * 0.5 - a.y
      const d = Math.sqrt(dx * dx + dy * dy + 1)
      if (a.g) {
        const g = a.g
        feelWall(a, 5.2)
        if (
          a.squeeze ||
          haul(a.mind, dt, this.random, B.vx - g.ry * B.w, B.vy + g.rx * B.w, dx / d, dy / d)
        ) {
          release(a, this.random)
        } else {
          B.apply(g.rx, g.ry, a.mind.fx, a.mind.fy)
        }
      } else {
        if (this.steps % 3 === 0) this.walk(a, dx / d, dy / d)
        if (!a.g) {
          a.x += a.mind.dx * dt * a.mind.speed
          a.y += a.mind.dy * dt * a.mind.speed
          outside(a, B)
        }
      }
    }
    B.step()
    this.updateGrips()
    this.steps++
    if (!this.done && B.left() > gates[this.through] + wallWidth) {
      this.through++
      this.times.push(this.time)
      this.done = this.through === 2
    }
  }
}
