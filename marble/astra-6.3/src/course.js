// All coordinates in pond units. A row crosses the marble once per beat.
// The only input, for human and machine alike, is a desired lateral position.
export const BEAT = 0.6,
  SPACE = 3.95,
  R = 0.425,
  LIMIT = 3.72,
  STEPS = 72
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export const lerp = (a, b, t) => a + (b - a) * t
export function smooth(a, b, x) {
  let t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export function random(seed) {
  return () => {
    let x = (seed = (seed + 0x6d2b79f5) | 0)
    x = Math.imul(x ^ (x >>> 15), 1 | x)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

const contours = [
  [0, 0.48, 1, 0.8, 0.23, -0.45, -1, -0.67],
  [0.5, 0.95, 0.38, -0.33, -0.89, -0.48, 0.15, 0.59],
  [-0.75, -0.11, 0.52, 1, 0.45, -0.14, -0.7, -1],
  [0.3, 0.95, 0.9, 0.18, -0.05, 0.48, -0.22, -0.79],
  [-0.64, 0.17, 0.88, 0.06, -0.75, 0.12, 0.85, 0.21],
  [0, 0.82, 0.05, -0.8, -0.1, -0.96, -0.24, 0.66],
  [-0.32, 0.33, -0.37, 0.55, 1, 0.11, 0.86, 0.02],
  [-0.33, 0.57, -0.31, 0.64, -0.21, 0.79, -0.1, -1],
  [0.88, 0.03, -0.95, -0.09, 0.79, 0.04, -1, -0.35],
  [0.5, -0.55, 0.51, -0.5, 0.45, -0.52, 0.58, -0.5],
  [-1, 0.03, -0.93, 0.06, 0.96, -0.04, 0.98, 0.08]
]
const openings = [
  [0, 0, 0.29, 0.99, 1.95, 1.39, 0.1, -1.24, -2.08, -1.05, 0.45, 1.68, 1.04, -0.61, -1.75, -0.9],
  [0, 0, 0.32, 1.12, 1.91, 0.89, -0.39, -1.62, -0.97, 0.21, 1.6, 2.04, 0.71, -0.46, -1.85, -1.63],
  [0, 0, 0.23, 0.96, 1.92, 1.02, -0.19, -1.31, -0.45, -1.78, -1.45, -0.07, 1.21, 1.96, 0.38, -1.02],
  [0, 0, 0.37, 1.18, 2.05, 1.77, 0.62, -0.87, -2.25, -1.93, -0.39, 0.05, 1.73, 0.43, 1.31, 0.06]
]
// Introduce individual challenges on predictable beats. Within each
// phrase the path, plate sizes and direction come from the course seed.
const introductions = {
  0: 'intro',
  8: 'intro',
  16: 'teeth',
  32: 'fork',
  40: 'slide',
  56: 'slalom',
  64: 'twins',
  80: 'current',
  88: 'weave',
  112: 'wheels'
}
const choices = [
  'plain',
  'fork',
  'teeth',
  'slide',
  'slalom',
  'teeth',
  'slide',
  'twins',
  'needle',
  'current',
  'weave',
  'tide',
  'reef'
]
export class Course {
  constructor(seed) {
    this.seed = seed | 0
    this.rng = random(this.seed)
    this.i = -1
    this.opening = openings[(this.seed >>> 0) % openings.length]
    this.x = 0
    this.flip = this.rng() < 0.5 ? -1 : 1
    this.scale = 0.94 + this.rng() * 0.17
  }
  next() {
    let n = ++this.i,
      k = n % 8,
      rng = this.rng,
      range = (a, b) => lerp(a, b, rng())
    // Phrases of 8. New gestures arrive in the last half of a passage.
    let tier = Math.floor(n / 24)
    if (!k) {
      const rest = n % 24 === 0 && tier > 0
      const accent = n % 24 === 16
      let heat = clamp(0.2 + 0.55 * (1 - Math.exp(-n / 135)) + range(-0.11, 0.12) + (accent ? 0.25 : 0), 0, 1)
      if (rest) heat *= 0.4
      this.heat = heat
      const count = Math.min(contours.length, 4 + tier + Number(accent))
      this.motif = contours[Math.floor(rng() * count)]
      this.sign = this.x === 0 ? this.flip : Math.sign(this.x) * (this.motif[0] < 0 ? -1 : 1)
      this.width = range(1.77, 2.46)
      this.form = rng()
      let index = Math.floor(rng() * Math.min(choices.length, 3 + tier))
      this.move = rest ? 'plain' : (introductions[n] ?? choices[index])
      if (n > 140 && !rest && rng() < 0.18) this.move = 'wheels'
      if (n >= 360 && !rest && rng() < 0.25) this.move = 'reef'
      if (n >= 640 && accent && rng() < 0.46) this.move = 'cascade'
      if (n >= 1000 && accent && rng() < 0.45) this.move = 'whirlpool'
    }
    const heat = this.heat,
      move = this.move
    let target =
      n < 16
        ? this.opening[n] * this.flip * this.scale
        : this.motif[k] * this.sign * this.width + range(-0.21, 0.21)
    if (move === 'slalom') target = (k % 4 < 2 ? 1 : -1) * (1.14 + heat * 0.95)
    if (move === 'cascade') target = this.sign * (k % 2 ? 0.97 : -1.03) * range(0.78, 1.22)
    if (move === 'whirlpool') target = 2.31 * Math.sin(k * 1.05 + this.form * 6.28)
    const step = 1.56 + heat * 0.88
    const x = (this.x = clamp(this.x + clamp(target - this.x, -step, step), -2.5, 2.5))
    let rx = clamp(1.69 - heat * 0.81 + range(-0.13, 0.17), 0.82, 1.85)
    if (n < 7) rx = [2.16, 2.02, 1.92, 1.7, 1.6, 1.5, 1.45][n]
    if (k === 0 && n % 24 === 0 && n > 0) rx = 2.06
    if (move === 'needle' && k > 0) rx = 0.78 + range(0, 0.19)
    let shape =
      n < 6
        ? 0
        : Math.floor(
            this.form *
              (n < 32 ? 3 : n < 80 ? 5 : n < 176 ? 6 : n < 350 ? 7 : n < 760 ? 8 : n < 1000 ? 9 : 11)
          )
    if (n >= 6 && n <= 11) shape = 1
    if (k === 0 && n % 24 === 0) shape = 0
    let rz = Math.min(1.57, rx * range(0.93, 1.13))
    const active = k > 0 && k < 7
    let thorn =
      (move === 'teeth' && [2, 4, 5].includes(k)) ||
      (move === 'slalom' && k % 2 === 1) ||
      (['twins', 'weave', 'reef', 'cascade', 'whirlpool', 'wheels'].includes(move) && active && k % 3 !== 0)
    let double = thorn && ['twins', 'reef', 'whirlpool', 'wheels'].includes(move) && k % 3 === 1
    let fork = ['fork', 'weave'].includes(move) && Math.abs(x) > 0.9 && !thorn
    let slide =
      active &&
      (['slide', 'current', 'tide', 'reef', 'whirlpool'].includes(move) || (move === 'cascade' && !thorn))
    let amplitude = slide ? (0.41 + heat * 0.46) * (move === 'current' ? 1 : k % 2 ? 1 : -1) : 0
    let omega = move === 'tide' || move === 'whirlpool' ? 1.82 : 1.22
    // Contact positions are fixed points of each slider. Spines are placed
    // to the sides of the coin. The coin route is always unobstructed.
    let dir = x > 0 ? -1 : 1,
      dx = thorn && !double ? dir * 0.54 : 0
    if (thorn) {
      rx = double ? 2.12 : 1.65
      rz = 1.36
      shape = 1
    }
    if (fork) {
      rx = Math.min(rx, 1.25)
      rz = Math.min(rz, 1.25)
    }
    const wheel = thorn && ['wheels', 'twins', 'reef', 'whirlpool'].includes(move)
    // The wheels roll inward from the outer edge and reach their
    // closest approach on the beat. Allow the marble to graze the tips.
    if (wheel) {
      rx = double ? 2.32 : 1.87
      if (!double) dx = dir * 0.74
    }
    const separation = wheel ? 1.61 - heat * 0.156 : 1.52 - heat * 0.21
    let spines = !thorn ? [] : double ? [x - separation, x + separation] : [x + dir * separation]
    let pads = [{ x: x + dx, rx, rz, shape }]
    if (fork) pads.push({ x: x + dir * 2.96, rx: 1.04, rz: 1.05, shape })
    return {
      n,
      x,
      pads,
      spines,
      wheel,
      clearance: wheel ? 0.78 : 0.675,
      amplitude,
      omega,
      move,
      noise: rng() * 2 - 1
    }
  }
}

// A slider travels through the coin route on its beat.
export const offset = (row, beat) => row.amplitude * Math.sin(row.omega * (beat - row.n))

export function spineX(row, x, beat) {
  if (!row.wheel) return x
  const open = 0.5 - 0.5 * Math.cos((beat - row.n) * Math.PI)
  return x + Math.sign(x - row.x) * open * 0.461
}
export function contact(row, x) {
  for (const sx of row.spines)
    if (Math.abs(sx - x) < row.clearance) return { reason: 'thorn', side: Math.sign(x - sx) || 1 }
  let margin = -Infinity
  for (const pad of row.pads) margin = Math.max(margin, pad.rx - Math.abs(x - pad.x))
  if (margin < -0.09) return { reason: 'water' }
  const coin = Math.abs(x - row.x) < 0.56
  return {
    coin,
    edge: margin < 0.2 || row.spines.some((s) => Math.abs(s - x) < row.clearance + 0.205),
    margin
  }
}

export function player() {
  return { x: 0, vx: 0 }
}
export function steer(p, goal) {
  // Proportional control at small distances, capped speed and acceleration.
  const dt = BEAT / STEPS
  const desired = clamp((clamp(goal, -LIMIT, LIMIT) - p.x) * 22, -8.2, 8.2)
  p.vx += clamp(desired - p.vx, -dt * 77, dt * 77)
  p.x = clamp(p.x + p.vx * dt, -LIMIT, LIMIT)
}
// The pilot drags along a smooth path, occasionally skimming an outside rim.
export function pilot(a, b, t) {
  const aim = (r) => {
    if (r.n > 10 && r.noise > 0.88 && !r.spines.length && !r.amplitude && Math.abs(r.x) > 0.3) {
      return r.x + Math.sign(r.x) * Math.min(3.48 - Math.abs(r.x), r.pads[0].rx - 0.135)
    }
    return r.x + 0.24 * r.noise
  }
  return lerp(aim(a), aim(b), smooth(0.025, 0.763, t))
}
export function solve(seed, bounces) {
  const count = Math.max(0, Math.floor(Number(bounces)))
  if (!Number.isSafeInteger(count)) return { survived: false, bounces: 0, reason: 'invalid count' }
  const c = new Course(seed),
    p = player()
  let a = c.next()
  for (let i = 0; i < count; i++) {
    let b = c.next()
    for (let j = 1; j <= STEPS; j++) steer(p, pilot(a, b, j / STEPS))
    let hit = contact(b, p.x)
    if (hit.reason) return { survived: false, bounces: i, reason: hit.reason }
    a = b
  }
  return { survived: true, bounces: count, reason: null }
}
