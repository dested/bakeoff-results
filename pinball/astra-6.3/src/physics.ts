import { clamp, geometry, MID, R, SHOOTER, START, Track, W, type Table, type Point, type Kind } from './table'

export const HZ = 480,
  DT = 1 / HZ
const DEG = Math.PI / 180
type Material = Kind | 'pop' | 'target' | 'gate' | 'peg'
type Segment = {
  ax: number
  ay: number
  bx: number
  by: number
  dx: number
  dy: number
  inv: number
  radius: number
  kind: Material
  key: string
  index: number
}
export type GameEvent = {
  type: string
  x: number
  y: number
  value: number
  label: string
  key: string
  tick: number
}
export type Buttons = { left: boolean; right: boolean; launch: boolean }
export const idle = () => ({ left: false, right: false, launch: false })
export type Phase = 'ready' | 'play' | 'drain' | 'over'

export class Ball {
  x = SHOOTER
  y = START
  vx = 0
  vy = 0
  spin = 0
  served = true
  inLane = true
  ramp = -1
  distance = 0
  speed = 0
  scoop = -1
  release = 0
  lastX = 0
  lastY = 0
  stuck = 0
  // A switch must open before it can score again.
  contacts = new Set<string>()
}

export class Flipper {
  x: number
  y: number
  angle: number
  rest: number
  raised: number
  length: number
  pos = 0
  vx = 0
  vy = 0
  omega = 0
  down = false
  constructor(
    t: Table,
    public dir: number,
  ) {
    const f = t.flippers
    this.x = dir === 1 ? f.x : 2 * MID - f.x
    this.y = f.y
    this.rest = this.angle = f.rest * DEG
    this.raised = f.raised * DEG
    this.length = f.length
    this.update(false, 1)
  }
  update(pressed: boolean, time: number) {
    const old = this.angle
    this.down = pressed
    if (this.vx !== 0 && this.pos === (pressed ? 1 : 0)) {
      this.omega = 0
      return
    }
    this.pos = clamp(this.pos + ((pressed ? 1 : -0.65) * DT) / time, 0, 1)
    const p = this.pos
    const eased = p * (0.62 + p * (1.14 - 0.76 * p))
    this.angle = this.rest + (this.raised - this.rest) * eased
    this.omega = (this.angle - old) * this.dir * HZ
    this.vx = this.dir * Math.cos(this.angle)
    this.vy = Math.sin(this.angle)
  }
}

// Uniform grid. Static geometry is shared by test runs, shot prediction and live games.
export class Field {
  cells: Segment[][] = Array.from({ length: 240 }, () => [])
  sensorKeys: string[]
  sensorRows: Uint8Array = new Uint8Array(1142)
  tracks: Track[]
  rails: ReturnType<typeof geometry>
  constructor(public spec: Table) {
    this.tracks = spec.ramps.map((r) => new Track(r))
    this.rails = geometry(spec)
    this.sensorKeys = [...spec.lanes, ...spec.switches].map((_, i) => 'sensor' + i)
    const sensorBand = (y: number, h: number) =>
      this.sensorRows.fill(1, Math.max(0, Math.floor(y - h)), Math.ceil(y + h + 1))
    for (const s of [...spec.lanes, ...spec.switches]) sensorBand(s.y, 10)
    for (const s of spec.scoops) sensorBand(s.y, 21)
    for (const tr of this.tracks) sensorBand(tr.pts[0][1], 6)
    const add = (a: Point, b: Point, r: number, kind: Material, key: string, index: number) => {
      const [ax, ay] = a,
        [bx, by] = b,
        dx = bx - ax,
        dy = by - ay
      const seg = {
        ax,
        ay,
        bx,
        by,
        dx,
        dy,
        inv: 1 / (dx * dx + dy * dy || 1),
        kind,
        key,
        radius: r + R,
        index,
      }
      const pad = r + R + 2
      for (let x = Math.floor((Math.min(ax, bx) - pad) / 64); x <= (Math.max(ax, bx) + pad) / 64; x++) {
        for (let y = Math.floor((Math.min(ay, by) - pad) / 64); y <= (Math.max(ay, by) + pad) / 64; y++) {
          if (x >= 0 && x < 12) this.cells[x + y * 12]?.push(seg)
        }
      }
    }
    this.rails.forEach(({ pts, kind, radius }, i) => {
      for (let j = 1; j < pts.length; j++) add(pts[j - 1], pts[j], radius, kind, kind + i, j)
    })
    spec.bumpers.forEach(({ x, y, radius }, i) => add([x, y], [x, y], radius, 'pop', 'pop' + i, i))
    spec.posts.forEach((p, i) => add(p, p, 9, 'peg', 'peg' + i, i))
    spec.targets.forEach(({ a, b }, i) => add(a, b, 5, 'target', 'target' + i, i))
    const [x, y, u, v] = spec.gate
    add([x, y], [u, v], 3, 'gate', 'gate', 0)
  }
}
const speedLimit = (b: Ball) => {
  const v = b.vx * b.vx + b.vy * b.vy
  if (v > 2350 * 2350) {
    const scale = 2350 / Math.sqrt(v)
    b.vx *= scale
    b.vy *= scale
  }
}

export class Game {
  balls: Ball[] = [new Ball()]
  flippers: Flipper[]
  spec: Table
  seed: number
  tick = 0
  score = 0
  drained = 0
  escaped = 0
  multiplier = 1
  boost = 0
  skill = -1
  skillUntil = 0
  phase: Phase = 'ready'
  charge = 0
  charging = false
  next = 0
  tiltHeat = 0
  tilted = false
  saveUntil = 0
  multiball = false
  extra = 0
  serveAt = 0
  hits: Record<string, number> = {}
  lit = new Set<string>()
  events: ((event: GameEvent) => void) | null = null
  constructor(
    public field: Field,
    seed = 1,
    public lives = field.spec.balls,
  ) {
    this.seed = seed | 0
    this.spec = field.spec
    this.armSkill()
    this.flippers = [new Flipper(this.spec, 1), new Flipper(this.spec, -1)]
  }
  armSkill() {
    this.skill =
      this.spec.rules.skillShot && this.spec.lanes.length ? (this.drained + 1) % this.spec.lanes.length : -1
  }
  random() {
    let t = (this.seed = (this.seed + 0x6d2b79f5) | 0)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  emit(type: string, x: number, y: number, value = 0, label = '', key = '') {
    if (this.events) this.events({ type, x, y, value, label, key, tick: this.tick })
  }
  available(id: string, delay: number) {
    if (this.tick - (this.hits[id] ?? -1e6) < delay * HZ) return false
    this.hits[id] = this.tick
    return true
  }
  award(kind: string, key: string, b: Ball, value: number, fuel: number, label = '') {
    if (this.tilted) return
    const jackpot = this.multiball && (kind === 'ramp' || kind === 'scoop')
    if (jackpot) {
      value = this.spec.rules.jackpot
      label = 'JACKPOT'
    }
    const points = Math.round(value * this.multiplier)
    this.score += points
    this.emit(kind, b.x, b.y, points, label, key)
    if (!this.multiball) {
      this.boost += fuel
      if (this.boost >= this.spec.multiballAt) {
        this.boost = this.spec.multiballAt
        this.multiball = true
        this.extra = this.spec.rules.extraBalls
        this.serveAt = this.tick + HZ * 0.35
        this.emit('multi', MID, 540, 0, 'MULTIBALL')
      }
    }
  }
  switchBank(key: string, b: Ball, bank: string[]) {
    if (this.tilted) return
    this.lit.add(key)
    if (bank.every((s) => this.lit.has(s))) {
      for (const s of bank) this.lit.delete(s)
      this.multiplier = Math.min(5, this.multiplier + 1)
      this.award('bonus', '', b, this.spec.rules.bankBonus, 3, this.multiplier + '× BONUS')
    }
  }
  nudge(dir: number) {
    if (this.phase !== 'play' || this.tilted || !this.available('nudge', 0.22)) return
    this.tiltHeat += 1
    for (const b of this.balls) {
      if (!b.inLane && b.ramp < 0 && b.scoop < 0) {
        b.vx += dir * 242
        b.vy -= dir ? 102 : 236
      }
    }
    this.tilted = this.tiltHeat > 2.7
    this.emit('nudge', MID, 520, dir, this.tilted ? 'TILT' : this.tiltHeat > 1.7 ? 'DANGER' : '')
  }
  launch(b: Ball, power: number) {
    this.phase = 'play'
    this.charge = 0
    this.charging = false
    b.served = false
    b.vy = -this.spec.physics.launch * power * (0.98 + this.random() * 0.04)
    b.vx = (this.random() - 0.5) * 36
    this.emit('launch', b.x, b.y, power)
  }
  step(input: Buttons) {
    if (this.phase === 'over') return
    this.tick++
    this.tiltHeat = Math.max(0, this.tiltHeat - 0.4 * DT)
    for (const f of this.flippers) {
      const up = !this.tilted && (f.dir === 1 ? input.left : input.right)
      if (f.down !== up) this.emit(up ? 'flip' : 'release', f.x, f.y)
      f.update(up, this.spec.physics.flipperTime)
    }
    if (this.phase === 'drain') {
      if (this.tick >= this.next) {
        if (this.drained >= this.lives) {
          this.phase = 'over'
          this.emit('over', MID, 590)
        } else {
          this.balls.push(new Ball())
          this.phase = 'ready'
          this.multiplier = 1
          this.tiltHeat = 0
          this.tilted = false
          this.saveUntil = 0
          this.armSkill()
          this.emit('ready', SHOOTER, START)
        }
      }
      return
    }
    if (this.phase === 'ready') {
      if (input.launch) {
        if (!this.charging) this.emit('pull', SHOOTER, START)
        this.charging = true
        this.charge = Math.min(1, this.charge + DT * 1.35)
        this.balls[0].y = START + this.charge * 68
      } else if (this.charging) {
        this.launch(this.balls[0], 0.83 + 0.23 * this.charge)
        this.saveUntil = this.tick + HZ * this.spec.rules.saveSeconds
        this.skillUntil = this.tick + 3.5 * HZ
      }
      return
    }
    if (this.tick > this.skillUntil) this.skill = -1
    if (this.extra && this.tick >= this.serveAt && !this.balls.some((b) => b.inLane && b.y > 480)) {
      this.extra--
      const b = new Ball()
      this.balls.push(b)
      this.launch(b, 0.95 + this.random() * 0.1)
      this.serveAt = this.tick + 0.9 * HZ
    }
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i]
      this.move(b)
      for (let j = i + 1; j < this.balls.length; j++) this.pair(b, this.balls[j])
      // A drain below the ends of the return guides is the only valid exit.
      const lost =
        b.x < 32 ||
        b.x > W - 30 ||
        b.y < 36 ||
        (b.y < 251 && (b.x - clamp(b.x, 247, 475)) ** 2 + (b.y - 251) ** 2 > 215 ** 2) ||
        !Number.isFinite(b.x + b.y) ||
        (b.y > 1100 && (b.x < 220 || b.x > 451))
      if (lost) this.escaped++
      if (lost || b.y > 1100) {
        this.balls.splice(i, 1)
        this.emit('lost', b.x, b.y)
      }
    }
    if (this.multiball && !this.extra && this.balls.length < 2) {
      this.multiball = false
      this.boost = 0
      this.emit('single', MID, 590)
    }
    if (this.balls.length === 0 && !this.extra) {
      if (this.tick < this.saveUntil && !this.tilted) {
        this.emit('save', MID, 800, 0, 'BALL SAVED')
        this.extra = 1
        this.serveAt = this.tick + 0.65 * HZ
        this.saveUntil = 0
      } else {
        this.drained++
        this.phase = 'drain'
        this.next = this.tick + HZ * 1.2
        this.emit('drain', MID, 700, 0, 'BALL ' + this.drained + ' OUT')
      }
    }
  }
  move(b: Ball) {
    const { physics: p } = this.spec
    if (b.scoop >= 0) {
      if (this.tick >= b.release) {
        const s = this.spec.scoops[b.scoop]
        b.vx = s.vx + (this.random() - 0.5) * 210
        b.vy = s.vy
        b.scoop = -1
        b.y += 22
        this.emit('eject', b.x, b.y)
      }
      return
    }
    if (b.ramp >= 0) {
      const path = this.field.tracks[b.ramp]
      const [x, y] = path.at((b.distance += b.speed * DT))
      b.speed = clamp(b.speed + ((y - b.y) * p.gravity) / b.speed - 95 * DT, 480, 1450)
      b.vx = (x - b.x) * HZ
      b.vy = (y - b.y) * HZ
      b.x = x
      b.y = y
      if (b.distance >= path.length) {
        const [u, v] = path.at(path.length - 5)
        b.vx = ((x - u) * b.speed) / 5
        b.vy = ((y - v) * b.speed) / 5
        b.ramp = -1
        this.emit('eject', x, y)
      }
      return
    }
    b.vy += p.gravity * DT
    b.vx *= 1 - p.drag * DT
    b.vy *= 1 - p.drag * DT
    b.spin *= 1 - 1.75 * DT
    speedLimit(b)
    b.x += b.vx * DT
    b.y += b.vy * DT
    if (b.inLane) {
      if (b.x < 532) b.inLane = false
      else if (b.x > 638 && b.y > START && b.vy > 0) {
        b.y = START
        this.launch(b, 1)
      }
    }
    for (let i = 0; i < 3; i++) {
      let hit = false
      const segments = this.field.cells[Math.floor(b.x / 64) + 12 * Math.floor(b.y / 64)]
      if (segments)
        for (const s of segments) {
          if (s.kind === 'gate' && b.inLane) continue
          const u = clamp(((b.x - s.ax) * s.dx + (b.y - s.ay) * s.dy) * s.inv, 0, 1)
          const nx = b.x - s.ax - u * s.dx,
            ny = b.y - s.ay - u * s.dy
          const d2 = nx * nx + ny * ny
          if (d2 >= s.radius * s.radius) continue
          const len = Math.sqrt(d2) || 0.001
          this.wall(b, s, nx / len, ny / len, s.radius - len)
          hit = true
        }
      if (b.y > this.flippers[0].y - 160) for (const f of this.flippers) if (this.bat(b, f)) hit = true
      if (!hit) break
    }
    if (b.contacts.size || this.field.sensorRows[b.y | 0]) this.sensors(b)
    if (Math.abs(b.x - b.lastX) + Math.abs(b.y - b.lastY) > 22) {
      b.stuck = 0
      b.lastX = b.x
      b.lastY = b.y
    } else if (
      ++b.stuck > 2.5 * HZ &&
      !this.flippers.some((f) => f.down && Math.abs(f.x - b.x) < 122 && b.y > 820)
    ) {
      // Ball search pulse when the ball rests on a post.
      b.stuck = 0
      b.vx = (this.random() - 0.5) * 440
      b.vy = -360
      this.emit('search', b.x, b.y)
    }
  }
  sensors(b: Ball) {
    const t = this.spec
    for (let i = 0; i < t.lanes.length + t.switches.length; i++) {
      const lane = i < t.lanes.length
      const s = lane ? t.lanes[i] : t.switches[i - t.lanes.length]
      const key = this.field.sensorKeys[i]
      const dx = s.x - b.x,
        dy = s.y - b.y
      if (Math.abs(dy) < 10 && Math.abs(dx) < (lane ? 27 : 22)) {
        if (!b.contacts.has(key) && this.available(key, 0.26)) {
          b.contacts.add(key)
          const skill = this.skill === i
          this.skill = -1
          this.award(
            skill ? 'skill' : lane ? 'lane' : 'roll',
            key,
            b,
            skill ? t.rules.skillShot : s.points,
            lane ? 2 : s.label === 'ORBIT' ? 3 : 1,
            skill ? 'SKILL SHOT' : s.label,
          )
          if (lane)
            this.switchBank(
              key,
              b,
              t.lanes.map((_, j) => 'sensor' + j),
            )
        }
      } else if (b.contacts.size && Math.abs(dy) > 32) b.contacts.delete(key)
    }
    for (let i = 0; i < t.scoops.length; i++) {
      const s = t.scoops[i]
      if ((s.x - b.x) ** 2 + (s.y - b.y) ** 2 < 21 * 21 && this.available('scoop' + i, 1.1)) {
        b.scoop = i
        b.release = this.tick + 0.68 * HZ
        b.x = s.x
        b.y = s.y
        b.vx = b.vy = b.spin = 0
        this.award('scoop', 'scoop' + i, b, s.points, 5, s.label)
      }
    }
    for (let i = 0; i < this.field.tracks.length; i++) {
      const path = this.field.tracks[i],
        [x, y] = path.pts[0]
      if (
        Math.abs(x - b.x) < 32 &&
        Math.abs(y - b.y) < 6 &&
        b.vy < -450 &&
        b.vx > -100 &&
        this.available('ramp' + i, 0.38)
      ) {
        b.ramp = i
        b.distance = 0
        b.speed = clamp(Math.hypot(b.vx, b.vy) * 0.87, 610, 1450)
        this.award('ramp', 'ramp' + i, b, path.ramp.points, 5, path.ramp.label)
      }
    }
  }
  // Relative normal impulse, then Coulomb friction with I = 2/5 m r².
  impulse(
    b: Ball,
    nx: number,
    ny: number,
    depth: number,
    cvx: number,
    cvy: number,
    e: number,
    mu: number,
    power = 0,
  ) {
    b.x += nx * (depth + 0.001)
    b.y += ny * (depth + 0.001)
    const vx = b.vx - cvx,
      vy = b.vy - cvy
    const closing = -(vx * nx + vy * ny)
    if (closing <= 0) return 0
    const j = closing + Math.max(power, closing * (closing < 42 ? 0 : e))
    const jt = clamp((vx * ny - vy * nx + b.spin) / 3.5, -j * mu, j * mu)
    b.vx += j * nx - jt * ny
    b.vy += j * ny + jt * nx
    b.spin -= jt * 2.5
    return closing
  }
  wall(b: Ball, s: Segment, nx: number, ny: number, depth: number) {
    const { kind, key, index } = s,
      p = this.spec.physics
    const incoming = -b.vx * nx - b.vy * ny
    const metal = kind === 'outer' || kind === 'gate' || kind === 'return'
    const powered =
      !this.tilted &&
      incoming > 12 &&
      (kind === 'pop' || (kind === 'sling' && index === 1 && ny < 0)) &&
      this.available(key, 0.105)
    const power = powered ? (kind === 'pop' ? p.bumperPower : 805) * (0.96 + 0.08 * this.random()) : 0
    const e = metal ? 0.39 : kind === 'target' ? 0.58 : p.rubber
    const v = this.impulse(b, nx, ny, depth, 0, 0, e, metal ? 0.018 : 0.146, power)
    if (powered) {
      const scatter = (this.random() - 0.5) * 125
      b.vx -= ny * scatter
      b.vy += nx * scatter
      this.award(
        kind,
        key,
        b,
        kind === 'pop' ? this.spec.bumpers[index].points : this.spec.rules.sling,
        kind === 'pop' ? 1 : 0,
      )
    } else if (kind === 'target' && v > 55 && this.available(key, 0.16)) {
      const { points, color } = this.spec.targets[index]
      this.award('target', key, b, points, 2)
      this.switchBank(
        key,
        b,
        this.spec.targets.map((s, j) => (s.color === color ? 'target' + j : '')).filter(Boolean),
      )
    } else if (v > 150 && this.available('wall', 0.047)) {
      this.emit(metal ? 'metal' : 'rubber', b.x, b.y, v)
    }
  }
  bat(b: Ball, f: Flipper) {
    const dx = b.x - f.x,
      dy = b.y - f.y
    const along = dx * f.vx + dy * f.vy
    const taper = 6 / f.length
    const cross = dy * f.vx - dx * f.vy
    const u = clamp(along - (taper * Math.abs(cross)) / Math.sqrt(1 - taper * taper), 0, f.length)
    const x = dx - u * f.vx,
      y = dy - u * f.vy
    const r = R + 16 - taper * u
    const dd = x * x + y * y
    if (dd >= r * r) return false
    const d = Math.sqrt(dd) || 0.001
    const nx = x / d,
      ny = y / d
    const v = this.impulse(b, nx, ny, r - d, -f.omega * (dy - R * ny), f.omega * (dx - R * nx), 0.49, 0.42)
    if (v > 120 && this.available('bat', 0.04)) this.emit('bat', b.x, b.y, v)
    speedLimit(b)
    return true
  }
  pair(a: Ball, b: Ball) {
    if (a.ramp !== b.ramp || a.scoop >= 0 || b.scoop >= 0) return
    const x = a.x - b.x,
      y = a.y - b.y,
      d2 = x * x + y * y
    if (d2 >= 4 * R * R) return
    const d = Math.sqrt(d2) || 0.001,
      nx = x / d,
      ny = y / d
    const overlap = R - d / 2
    a.x += nx * overlap
    a.y += ny * overlap
    b.x -= nx * overlap
    b.y -= ny * overlap
    const speed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
    if (speed <= 0) return
    if (a.ramp >= 0) {
      const tmp = a.speed
      a.speed = b.speed
      b.speed = tmp
    }
    const force = speed * 0.954
    a.vx += force * nx
    a.vy += force * ny
    b.vx -= force * nx
    b.vy -= force * ny
    if (speed > 70) this.emit('clack', a.x, a.y, speed)
  }
}

export function flap(game: Game, input = idle()): Buttons {
  const tick = game.tick
  input.left = tick % 201 < 86
  input.right = (tick + 35) % 183 < 79
  input.launch = game.phase === 'ready' && game.charge < 0.82
  return input
}
export function simulate(field: Field, seed = 1, balls = 3) {
  if (!Number.isInteger(balls) || balls < 1) throw RangeError('Expected a positive ball count')
  const game = new Game(field, seed, balls)
  const input = idle()
  while (game.phase !== 'over') {
    // A broken user layout must not wedge the browser tab.
    if (game.tick > HZ * 1200 * (game.drained + 1))
      throw Error('Simulation stalled. Check the table for trapped balls.')
    game.step(flap(game, input))
  }
  return { score: game.score, drained: game.drained, escaped: game.escaped, seconds: game.tick / HZ }
}
