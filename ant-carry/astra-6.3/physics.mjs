import { sin, cos } from './math.mjs'
// All lengths in arena units. Positive angles run clockwise on the screen.
export const width = 1200,
  height = 510
export const span = 246,
  length = 202,
  thick = 46
export const gap = 176,
  wallWidth = 28
export const gates = [407, 783]
const h = height / 2,
  b = span / 2,
  t = thick / 2
const front = (span * t + ((length - thick) * (length + thick)) / 2) / (span + length - thick)
const back = front - length,
  stem = front - thick
export const outline = [
  [back, -t],
  [stem, -t],
  [stem, -b],
  [front, -b],
  [front, b],
  [stem, b],
  [stem, t],
  [back, t],
]
export const walls = [
  ...gates.flatMap((x) => [
    [x, 0, x + wallWidth, h - gap / 2],
    [x, h + gap / 2, x + wallWidth, height],
  ]),
  [-50, -50, 0, height + 50],
  [width, -50, width + 50, height + 50],
  [0, -50, width, 0],
  [0, height, width, height + 50],
]
// Part rectangles [center x (relative to center of mass), half width, half height].
const parts = [
  [front - t, t, b],
  [(back + stem) * 0.5, (stem - back) * 0.5, t],
]
const mass = 1
const inertia =
  (parts.reduce((sum, [cx, hx, hy]) => sum + 4 * hx * hy * ((hx * hx + hy * hy) / 3 + cx * cx), 0) *
    mass) /
  (thick * (length + span - thick))
const radius = Math.hypot(back, t) + 2
export const dt = 1 / 90

export class Body {
  constructor(x, y, angle) {
    this.x = x
    this.y = y
    this.a = angle
    this.c = cos(angle)
    this.s = sin(angle)
    this.vx = 0
    this.vy = 0
    this.w = 0
    this.fx = 0
    this.fy = 0
    this.tau = 0
    this.contacts = []
    this.count = 0
    this.impact = 0
  }
  left() {
    let min = Infinity
    for (const [x, y] of outline) min = Math.min(min, this.x + x * this.c - y * this.s)
    return min
  }
  apply(rx, ry, fx, fy) {
    this.fx += fx
    this.fy += fy
    this.tau += rx * fy - ry * fx
  }
  // Select the strongest separating axis for each nearby rectangle pair.
  // Keep ALL four opposite corners behind the chosen plane for the entire step.
  separate([offset, u, v], [l, top, r, bottom], reach) {
    const { x, y, c, s } = this
    const ax = x + c * offset,
      ay = y + s * offset
    const dx = ax - (l + r) * 0.5,
      dy = ay - (top + bottom) * 0.5
    const hx = (r - l) * 0.5,
      hy = (bottom - top) * 0.5,
      C = Math.abs(c),
      S = Math.abs(s)
    let gap = Math.abs(dx) - hx - u * C - v * S
    if (gap > reach) return
    let nx = Math.sign(dx),
      ny = 0,
      moving = false,
      extent = 0
    const gy = Math.abs(dy) - hy - u * S - v * C
    if (gy > reach) return
    if (gy > gap) {
      gap = gy
      nx = 0
      ny = Math.sign(dy)
    }
    const du = dx * c + dy * s,
      gu = Math.abs(du) - hx * C - hy * S - u
    if (gu > reach) return
    if (gu > gap) {
      gap = gu
      nx = c * Math.sign(du)
      ny = s * Math.sign(du)
      moving = true
      extent = u
    }
    const dv = dy * c - dx * s,
      gv = Math.abs(dv) - hx * S - hy * C - v
    if (gv > reach) return
    if (gv > gap) {
      nx = -s * Math.sign(dv)
      ny = c * Math.sign(dv)
      moving = true
      extent = v
    }
    // For a load axis the support plane rotates, so transform the
    // stationary wall vertices into its frame. For a world axis do
    // the reverse. The normal points from the wall toward the load.
    for (let i = -1; i <= 1; i += 2)
      for (let j = -1; j <= 1; j += 2) {
        let rx, ry, d
        if (moving) {
          rx = (i < 0 ? l : r) - x
          ry = (j < 0 ? top : bottom) - y
          d = (offset * c - rx) * nx + (offset * s - ry) * ny - extent
        } else {
          rx = (offset + i * u) * c - j * v * s
          ry = (offset + i * u) * s + j * v * c
          d =
            (dx + rx - offset * c) * nx +
            (dy + ry - offset * s) * ny -
            hx * Math.abs(nx) -
            hy * Math.abs(ny)
        }
        const dist = Math.sqrt(rx * rx + ry * ry)
        if (d > reach * (1 + dist / radius)) continue
        const lever = rx * ny - ry * nx
        let p = this.contacts[this.count]
        if (!p) this.contacts[this.count] = p = {}
        this.count++
        p.nx = nx
        p.ny = ny
        p.d = d
        p.lever = lever
        p.dist = dist
        p.moving = moving
        p.k = 1 / (1 / mass + (lever * lever) / inertia)
        p.lambda = 0
      }
  }
  step() {
    // Constant linear drag integrated over a step
    const drag = 8,
      k = 0.08505277126996902 // 1-exp(-drag * dt)
    let vx = this.vx + k * (this.fx / (drag * mass) - this.vx)
    let vy = this.vy + k * (this.fy / (drag * mass) - this.vy)
    let w = this.w + k * (this.tau / (drag * inertia) - this.w)
    this.fx = this.fy = this.tau = 0
    this.count = 0
    // Unilateral frictionless contacts can only reduce kinetic energy.
    const reach =
      dt *
        Math.sqrt(vx * vx + vy * vy + (w * w * inertia) / mass) *
        Math.sqrt(1 + (radius * radius * mass) / inertia) +
      0.12
    for (const wall of walls) for (const part of parts) this.separate(part, wall, reach)
    this.impact = 0
    if (this.count) {
      // Project free velocity onto the contact half spaces.
      for (let pass = 0; pass < 12; pass++) {
        let diff = 0
        for (let i = 0; i < this.count; i++) {
          const p = this.contacts[i]
          const speed = p.nx * vx + p.ny * vy + p.lever * w
          const impulse = Math.max(-p.lambda, (-speed - Math.max(0, p.d - 0.025) / dt) * p.k)
          p.lambda += impulse
          diff += Math.abs(impulse)
          vx += (p.nx * impulse) / mass
          vy += (p.ny * impulse) / mass
          w += (impulse * p.lever) / inertia
        }
        if (diff < 1e-7) break
      }
      // Include a conservative second order rotation bound, even if the
      // impulse iterations didn't converge. Scale motion down if necessary.
      const speed = Math.sqrt(vx * vx + vy * vy)
      let fraction = 1
      for (let i = 0; i < this.count; i++) {
        const p = this.contacts[i]
        this.impact += p.lambda
        const linear = dt * (p.nx * vx + p.ny * vy + p.lever * w)
        const err = dt * dt * (0.5 * p.dist * w * w + (p.moving ? speed * Math.abs(w) : 0))
        if (err - linear > p.d - 1e-7 && err > linear)
          fraction = Math.min(fraction, Math.max(0, (p.d - 1e-7) / (err - linear)))
      }
      vx *= fraction
      vy *= fraction
      w *= fraction
    }
    this.vx = vx
    this.vy = vy
    this.w = w
    this.x += vx * dt
    this.y += vy * dt
    this.a += w * dt
    this.c = cos(this.a)
    this.s = sin(this.a)
  }
}
