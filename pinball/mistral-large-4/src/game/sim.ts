import type { CompiledTable, Seg, Circ, ArcC } from './compile'
import { normAngle, TAU } from './compile'
import { RNG } from './rng'

export const STEP = 1 / 360

export interface SimEvent {
  type: 'bumper' | 'sling' | 'target' | 'targetUp' | 'sensor' | 'drain' | 'escape' | 'launch' | 'flip' | 'wall' | 'post'
  x: number
  y: number
  value?: number
  id?: string
}

export interface Ball {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  launched: boolean
}

export interface FlipState {
  angle: number
  angVel: number
  pressed: boolean
  prevAngle: number
}

export interface TargetState {
  down: boolean
  respawnAt: number
}

export interface SensorState {
  armed: boolean
  litUntil: number
}

export interface BumperState {
  flash: number
}

export interface SlingState {
  flash: number
}

export interface Inputs {
  left: boolean
  right: boolean
  plunger: boolean
}

export const NO_INPUT: Inputs = { left: false, right: false, plunger: false }

export class Sim {
  table: CompiledTable
  rng: RNG
  t = 0
  score = 0
  drained = 0
  escaped = 0
  ballsLeft: number
  state: 'ready' | 'play' | 'over' = 'ready'
  charge = 0
  ball: Ball
  flippers: FlipState[]
  targets: TargetState[]
  sensors: SensorState[]
  bumpers: BumperState[]
  slings: SlingState[]
  events: SimEvent[] = []
  inputs: Inputs = { left: false, right: false, plunger: false }
  readySince = 0
  lastScoreAt = 0
  lastLowAt = 0
  stallSince = 0
  private wasPlunger = false
  steps = 0

  constructor(table: CompiledTable, seed: number, balls?: number) {
    this.table = table
    this.rng = new RNG(seed)
    this.ballsLeft = balls ?? table.defaultBalls
    this.ball = { x: table.plunger.x, y: table.plunger.y, vx: 0, vy: 0, r: table.ballR, launched: false }
    this.flippers = table.flippers.map((f) => ({
      angle: f.rest, angVel: 0, pressed: false, prevAngle: f.rest,
    }))
    this.targets = table.targetPolys.map(() => ({ down: false, respawnAt: 0 }))
    this.sensors = table.sensorPolys.map(() => ({ armed: true, litUntil: 0 }))
    this.bumpers = table.circles.map((c) => ({ flash: c.kind === 'bumper' ? 0 : 0 }))
    this.slings = table.slingPolys.map(() => ({ flash: 0 }))
  }

  get ballAlive(): boolean {
    return this.state !== 'over'
  }

  emit(e: SimEvent) {
    this.events.push(e)
  }

  setInputs(inp: Inputs) {
    const prevLeft = this.inputs.left
    const prevRight = this.inputs.right
    this.inputs = inp
    if (inp.left && !prevLeft) this.emit({ type: 'flip', x: this.table.flippers[0]?.px ?? 0, y: this.table.flippers[0]?.py ?? 0 })
    if (inp.right && !prevRight) {
      const f = this.table.flippers[1]
      this.emit({ type: 'flip', x: f ? f.px : 0, y: f ? f.py : 0 })
    }
  }

  step(dt: number) {
    this.steps++
    this.t += dt
    const T = this.table

    // flippers
    for (let i = 0; i < T.flippers.length; i++) {
      const f = T.flippers[i]
      const st = this.flippers[i]
      const inp = f.side === 'left' ? this.inputs.left : this.inputs.right
      st.pressed = !!inp
      const target = st.pressed ? f.active : f.rest
      st.prevAngle = st.angle
      const diff = target - st.angle
      const maxStep = f.speed * dt
      if (Math.abs(diff) <= maxStep) st.angle = target
      else st.angle += Math.sign(diff) * maxStep
      st.angVel = dt > 0 ? (st.angle - st.prevAngle) / dt : 0
    }

    // plunger / ball state machine
    if (this.state === 'ready') {
      if (this.inputs.plunger) {
        this.charge = Math.min(1, this.charge + dt / 0.55)
        this.ball.x = T.plunger.x
        this.ball.y = Math.min(T.plunger.y + this.charge * T.plunger.max, T.h - 25)
        this.ball.vx = 0
        this.ball.vy = 0
      } else if (this.charge > 0 || this.wasPlunger) {
        const power = this.charge
        this.ball.launched = true
        this.ball.vy = -(T.plunger.minLaunch + (T.plunger.maxLaunch - T.plunger.minLaunch) * power)
        this.ball.vx = 0
        this.state = 'play'
        this.charge = 0
        this.emit({ type: 'launch', x: this.ball.x, y: this.ball.y, value: power })
      }
    }
    this.wasPlunger = this.inputs.plunger

    // integrate
    const b = this.ball
    if (b.launched && this.state !== 'over') {
      b.vy += T.gravity * dt
      const drag = 1 - 0.045 * dt
      b.vx *= drag
      b.vy *= drag
      // cap speed
      const sp2 = b.vx * b.vx + b.vy * b.vy
      const maxSp = 3200
      if (sp2 > maxSp * maxSp) {
        const s = maxSp / Math.sqrt(sp2)
        b.vx *= s
        b.vy *= s
      }
      b.x += b.vx * dt
      b.y += b.vy * dt

      // collision passes
      for (let pass = 0; pass < 3; pass++) {
        this.resolveBall(dt, pass === 0)
      }

      // sensors
      for (const s of T.segs) {
        if (s.kind !== 'sensor') continue
        const st = this.sensors[s.idx]
        const d = distToSeg(b.x, b.y, s)
        if (d < b.r + s.r + 3) {
          if (st.armed) {
            st.armed = false
            st.litUntil = this.t + 0.6
            this.score += s.score ?? 0
            this.lastScoreAt = this.t
            this.emit({ type: 'sensor', x: b.x, y: b.y, value: s.score, id: T.sensorPolys[s.idx].id })
          }
        } else if (d > b.r + s.r + 14) {
          if (T.sensorPolys[s.idx].repeat) st.armed = true
        }
      }

      // target respawns
      for (let i = 0; i < this.targets.length; i++) {
        const ts = this.targets[i]
        if (ts.down && this.t >= ts.respawnAt) {
          ts.down = false
          const tp = T.targetPolys[i]
          this.emit({ type: 'targetUp', x: (tp.ax + tp.bx) / 2, y: (tp.ay + tp.by) / 2 })
        }
      }

      // anti-stall: motionless ball drains; long non-scoring rattle gets a nudge
      const spd = Math.hypot(b.vx, b.vy)
      if (spd < 15) {
        if (this.stallSince === 0) this.stallSince = this.t
        if (this.t - this.stallSince > 3) {
          this.drained++
          this.emit({ type: 'drain', x: b.x, y: b.y })
          this.endBall()
        }
      } else {
        this.stallSince = 0
      }
      if (this.state === 'play') {
        if (b.y > T.h * 0.8) this.lastLowAt = this.t
        else if (this.t - this.lastLowAt > 8) {
          const a = this.rng.next() * TAU
          b.vx += Math.cos(a) * 450
          b.vy += Math.abs(Math.sin(a)) * 500 + 300
          this.lastLowAt = this.t
          this.lastScoreAt = this.t
          this.emit({ type: 'wall', x: b.x, y: b.y, value: 0 })
        }
      }

      // drain / escape
      if (this.state === 'play' && ((b.y > T.drainY && b.x <= 361) || (b.x > 361 && b.y > T.h - 30 && b.vy > -50))) {
        this.drained++
        this.emit({ type: 'drain', x: b.x, y: b.y })
        this.endBall()
      } else if (b.x < -70 || b.x > T.w + 70 || b.y < -70 || b.y > T.h + 70) {
        this.escaped++
        this.emit({ type: 'escape', x: b.x, y: b.y })
        this.endBall()
      }
    }

    // decay anims
    for (const bm of this.bumpers) bm.flash = Math.max(0, bm.flash - dt * 4)
    for (const sl of this.slings) sl.flash = Math.max(0, sl.flash - dt * 5)
  }

  private endBall() {
    this.wasPlunger = false
    this.readySince = this.t
    this.lastScoreAt = this.t
    this.lastLowAt = this.t
    this.stallSince = 0
    this.ballsLeft--
    if (this.ballsLeft > 0) {
      this.state = 'ready'
      this.charge = 0
      this.ball.x = this.table.plunger.x
      this.ball.y = this.table.plunger.y
      this.ball.vx = 0
      this.ball.vy = 0
      this.ball.launched = false
    } else {
      this.state = 'over'
    }
  }

  private resolveBall(dt: number, firstPass: boolean) {
    const T = this.table
    const b = this.ball
    const br = b.r
    const pad = br + 26

    // segments
    for (const s of T.segs) {
      if (b.x < s.minX - pad || b.x > s.maxX + pad || b.y < s.minY - pad || b.y > s.maxY + pad) continue
      if (s.kind === 'sensor') continue
      if (s.kind === 'target' && this.targets[s.idx].down) continue
      if (s.kind === 'gate') {
        const along = b.vx * (s.allowX ?? 0) + b.vy * (s.allowY ?? 0)
        if (along >= -25) continue // allowed direction (or resting) passes through
      }
      const hit = collideSeg(b, s, dt, this, firstPass)
      void hit
    }

    // circles
    for (const c of T.circles) {
      if (b.x < c.minX - pad || b.x > c.maxX + pad || b.y < c.minY - pad || b.y > c.maxY + pad) continue
      if (c.kind === 'bumper') this.collideBumper(b, c)
      else collideCircle(b, c.cx, c.cy, c.r, c.e, dt)
    }

    // arcs
    for (const a of T.arcs) {
      if (b.x < a.minX - pad || b.x > a.maxX + pad || b.y < a.minY - pad || b.y > a.maxY + pad) continue
      this.collideArc(b, a, dt)
    }

    // flippers (swept: prev / mid / current tip)
    for (let i = 0; i < T.flippers.length; i++) {
      const f = T.flippers[i]
      const st = this.flippers[i]
      const samples = 3
      for (let k = 0; k < samples; k++) {
        const a0 = st.prevAngle + ((st.angle - st.prevAngle) * k) / samples
        const a1 = st.prevAngle + ((st.angle - st.prevAngle) * (k + 1)) / samples
        const mx = f.px + Math.cos((a0 + a1) / 2) * f.len
        const my = f.py + Math.sin((a0 + a1) / 2) * f.len
        collideFlipper(b, f.px, f.py, mx, my, f.r, st.angVel, dt)
      }
    }
  }

  private collideBumper(b: Ball, c: Circ) {
    const rr = b.r + c.r
    let dx = b.x - c.cx
    let dy = b.y - c.cy
    const d2 = dx * dx + dy * dy
    if (d2 >= rr * rr) return
    const d = Math.sqrt(d2) || 0.0001
    const nx = dx / d
    const ny = dy / d
    b.x = c.cx + nx * rr
    b.y = c.cy + ny * rr
    const jitter = (this.rng.next() - 0.5) * 0.35
    const ca = Math.cos(jitter)
    const sa = Math.sin(jitter)
    const jx = nx * ca - ny * sa
    const jy = nx * sa + ny * ca
    // keep a bit of tangential velocity
    const tx = -ny
    const ty = nx
    const vt = b.vx * tx + b.vy * ty
    b.vx = jx * c.kick + tx * vt * 0.25
    b.vy = jy * c.kick + ty * vt * 0.25
    this.bumpers[c.idx].flash = 1
    this.score += c.score
    this.lastScoreAt = this.t
    this.emit({ type: 'bumper', x: c.cx, y: c.cy, value: c.score })
  }

  private collideArc(b: Ball, a: ArcC, dt: number) {
    const dx = b.x - a.cx
    const dy = b.y - a.cy
    const d = Math.sqrt(dx * dx + dy * dy) || 0.0001
    const ang = normAngle(Math.atan2(dy, dx))
    let rel = ang - a.a0
    if (rel < 0) rel += TAU
    if (rel > a.span) return
    if (a.inner) {
      const lim = a.r - b.r
      if (d > lim) {
        const nx = -dx / d
        const ny = -dy / d
        b.x += nx * (d - lim)
        b.y += ny * (d - lim)
        const vn = b.vx * nx + b.vy * ny
        if (vn < 0) {
          b.vx -= (1 + a.e) * vn * nx
          b.vy -= (1 + a.e) * vn * ny
          applyFriction(b, nx, ny, dt)
        }
      }
    } else {
      const lim = a.r + b.r
      if (d < lim) {
        const nx = dx / d
        const ny = dy / d
        b.x += nx * (lim - d)
        b.y += ny * (lim - d)
        const vn = b.vx * nx + b.vy * ny
        if (vn < 0) {
          b.vx -= (1 + a.e) * vn * nx
          b.vy -= (1 + a.e) * vn * ny
          applyFriction(b, nx, ny, dt)
        }
      }
    }
  }
}

function distToSeg(px: number, py: number, s: Seg): number {
  const abx = s.bx - s.ax
  const aby = s.by - s.ay
  const len2 = abx * abx + aby * aby
  let t = len2 > 0 ? ((px - s.ax) * abx + (py - s.ay) * aby) / len2 : 0
  t = t < 0 ? 0 : t > 1 ? 1 : t
  const qx = s.ax + abx * t
  const qy = s.ay + aby * t
  return Math.hypot(px - qx, py - qy)
}

function applyFriction(b: Ball, nx: number, ny: number, dt: number) {
  const tx = -ny
  const ty = nx
  const vt = b.vx * tx + b.vy * ty
  const f = Math.max(0, 1 - 1.6 * dt)
  b.vx -= vt * (1 - f) * tx
  b.vy -= vt * (1 - f) * ty
}

function collideSeg(b: Ball, s: Seg, dt: number, sim: Sim, firstPass: boolean) {
  const abx = s.bx - s.ax
  const aby = s.by - s.ay
  const len2 = abx * abx + aby * aby
  let t = len2 > 0 ? ((b.x - s.ax) * abx + (b.y - s.ay) * aby) / len2 : 0
  t = t < 0 ? 0 : t > 1 ? 1 : t
  const qx = s.ax + abx * t
  const qy = s.ay + aby * t
  let dx = b.x - qx
  let dy = b.y - qy
  const rr = b.r + s.r
  const d2 = dx * dx + dy * dy
  if (d2 >= rr * rr) return false
  let d = Math.sqrt(d2)
  let nx: number, ny: number
  if (d < 1e-6) {
    const il = 1 / (Math.sqrt(len2) || 1)
    nx = -aby * il
    ny = abx * il
    if (nx * b.vx + ny * b.vy > 0) {
      nx = -nx
      ny = -ny
    }
    d = 0.0001
  } else {
    nx = dx / d
    ny = dy / d
  }
  const pen = rr - d
  b.x += nx * pen
  b.y += ny * pen
  const vn = b.vx * nx + b.vy * ny
  if (vn < 0) {
    b.vx -= (1 + s.e) * vn * nx
    b.vy -= (1 + s.e) * vn * ny
    applyFriction(b, nx, ny, dt)
    if (s.kind === 'sling' && vn < -60 && firstPass) {
      b.vx += nx * (s.kick ?? 620)
      b.vy += ny * (s.kick ?? 620)
      sim.slings[s.idx].flash = 1
      sim.score += s.score ?? 0
      sim.lastScoreAt = sim.t
      sim.emit({ type: 'sling', x: qx, y: qy, value: s.score })
    }
    if (s.kind === 'target' && Math.abs(vn) > (s.hp ?? 300) && firstPass) {
      const ts = sim.targets[s.idx]
      if (!ts.down) {
        ts.down = true
        ts.respawnAt = sim.t + (sim.table.def.targets?.[s.idx]?.respawn ?? 8)
        sim.score += s.score ?? 0
        sim.lastScoreAt = sim.t
        sim.emit({ type: 'target', x: qx, y: qy, value: s.score })
      }
    }
    if (s.kind === 'wall' && vn < -420 && firstPass) {
      sim.emit({ type: 'wall', x: qx, y: qy, value: -vn })
    }
  }
  return true
}

function collideCircle(b: Ball, cx: number, cy: number, r: number, e: number, dt: number) {
  const rr = b.r + r
  let dx = b.x - cx
  let dy = b.y - cy
  const d2 = dx * dx + dy * dy
  if (d2 >= rr * rr) return
  const d = Math.sqrt(d2) || 0.0001
  const nx = dx / d
  const ny = dy / d
  b.x += nx * (rr - d)
  b.y += ny * (rr - d)
  const vn = b.vx * nx + b.vy * ny
  if (vn < 0) {
    b.vx -= (1 + e) * vn * nx
    b.vy -= (1 + e) * vn * ny
    applyFriction(b, nx, ny, dt)
  }
}

function collideFlipper(
  b: Ball,
  px: number,
  py: number,
  tx: number,
  ty: number,
  r: number,
  angVel: number,
  dt: number,
) {
  const abx = tx - px
  const aby = ty - py
  const len2 = abx * abx + aby * aby
  let t = len2 > 0 ? ((b.x - px) * abx + (b.y - py) * aby) / len2 : 0
  t = t < 0 ? 0 : t > 1 ? 1 : t
  const qx = px + abx * t
  const qy = py + aby * t
  let dx = b.x - qx
  let dy = b.y - qy
  const rr = b.r + r
  const d2 = dx * dx + dy * dy
  if (d2 >= rr * rr) return
  const d = Math.sqrt(d2) || 0.0001
  const nx = dx / d
  const ny = dy / d
  b.x += nx * (rr - d)
  b.y += ny * (rr - d)
  // surface velocity of the flipper at contact point
  const rx = qx - px
  const ry = qy - py
  const svx = -angVel * ry
  const svy = angVel * rx
  let rvx = b.vx - svx
  let rvy = b.vy - svy
  const vn = rvx * nx + rvy * ny
  if (vn < 0) {
    const e = 0.32
    rvx -= (1 + e) * vn * nx
    rvy -= (1 + e) * vn * ny
    // tangential friction on relative velocity
    const tx2 = -ny
    const ty2 = nx
    const vt = rvx * tx2 + rvy * ty2
    const f = Math.max(0, 1 - 1.2 * dt)
    rvx -= vt * (1 - f) * tx2
    rvy -= vt * (1 - f) * ty2
    b.vx = svx + rvx
    b.vy = svy + rvy
  }
}
