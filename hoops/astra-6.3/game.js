// Rim Riot | Sunset Circuit
// All play advances in 1/60 second steps, with no rendering or wall-clock dependencies.
const roster = [
  [
    'SURGE',
    'Breakwater',
    '#16f4e6',
    '#0559ad',
    '#071c43',
    [
      ['KIP', 7, '#a95737', 'fro', 0.99, 0.94, 10, 9, 6, 6],
      ['TANK', 44, '#693732', 'fade', 1.12, 1.19, 6, 5, 10, 10],
    ],
  ],
  [
    'FLARE',
    'Sol Valley',
    '#ff4934',
    '#b40844',
    '#ffe155',
    [
      ['JUNO', 3, '#dc8251', 'spike', 1.02, 1, 9, 10, 7, 5],
      ['BRICK', 25, '#82402a', 'hawk', 1.09, 1.15, 7, 5, 10, 9],
    ],
  ],
  [
    'FANG',
    'Copper Fen',
    '#bcff35',
    '#328948',
    '#171136',
    [
      ['ZIG', 12, '#8f4c36', 'braid', 0.96, 0.91, 10, 8, 7, 7],
      ['KNOX', 55, '#c98154', 'buzz', 1.16, 1.11, 5, 7, 9, 10],
    ],
  ],
  [
    'GHOST',
    'North Mist',
    '#ac78ff',
    '#5627b0',
    '#fefcff',
    [
      ['LEX', 8, '#60302a', 'bun', 1.04, 0.91, 8, 10, 6, 8],
      ['OZZY', 99, '#e7976b', 'mop', 1.08, 1.22, 7, 7, 9, 8],
    ],
  ],
]
export const teams = roster.map(([name, city, c, d, trim, pair], index) => ({
  name,
  city,
  c,
  d,
  trim,
  index,
  pair: pair.map(([name, num, skin, hair, h, w, speed, shot, power, def]) => ({
    name,
    num,
    skin,
    hair,
    h,
    w,
    speed,
    shot,
    power,
    def,
  })),
}))
export const dunks = [
  'TOMAHAWK',
  'WINDMILL',
  'DOUBLE CLUTCH',
  'ORBIT 360',
  'RIM HANGER',
  'THROUGH THE LEGS',
  'REVERSE',
]
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const dir = (t) => (t ? -1 : 1)
export const rim = (t) => dir(t) * 10
const len = (x, y) => Math.sqrt(x * x + y * y)
export const dist = (a, b) => len(a.x - b.x, a.z - b.z)
export const range = (p) => len(p.x - rim(p.t), p.z)
export const three = (p) => range(p) > 6.35 || Math.abs(p.z) > 5.85
export const takeoff = (p) => 2.65 + 0.19 * p.power + (p.fire > 0 ? 1 : 0)
export const dt = 1 / 60,
  goal = 3.3
export const period = (q) => (q <= 4 ? 'Q' + q : 'OT' + (q - 4))
export const clockText = (c) => Math.floor(Math.ceil(c) / 60) + ':' + ('0' + (Math.ceil(c) % 60)).slice(-2)
export function rng(seed) {
  let n = 2166136261
  for (let c of String(seed)) n = Math.imul(n ^ c.charCodeAt(0), 16777619)
  return () => {
    n = (n + 0x6d2b79f5) | 0
    let a = Math.imul(n ^ (n >>> 15), 1 | n)
    a ^= a + Math.imul(a ^ (a >>> 7), 61 | a)
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296
  }
}
export class Match {
  constructor(seed = 1, { home = 0, away = 1, humans = 0, level = 1, event = () => {} } = {}) {
    this.rand = rng(seed)
    this.event = event
    this.teams = [teams[home], teams[away]]
    this.humans = humans
    this.level = level
    this.quarter = 1
    this.clock = 120
    this.shotClock = 14
    this.seconds = 0
    this.elapsed = 0
    this.phase = 'tip'
    this.done = false
    this.score = [0, 0]
    this.results = []
    this.dunks = 0
    this.lastDunk = -1
    this.pos = -1
    this.offTime = 0
    this.players = this.teams.flatMap((team, t) =>
      team.pair.map((d, j) => ({
        ...d,
        t,
        id: t * 2 + j,
        j,
        x: -dir(t) * (j ? 3 : 0.63),
        z: j ? (t ? -3 : 3) : 0,
        y: 0,
        vx: 0,
        vz: 0,
        angle: (Math.PI / 2) * dir(t),
        stride: 0,
        action: '',
        a: 0,
        len: 0,
        cool: 0,
        protect: 0,
        hold: 0,
        tired: false,
        turbo: false,
        energy: 1,
        fire: 0,
        hot: 0,
        think: 0,
        guard: 0,
        run: 0,
        lane: 0,
        plan: 0,
        lean: 0,
        aim: 0,
        impact: 0,
        sx: 0,
        sz: 0,
        endX: 0,
        endZ: 0,
        kind: 0,
        oop: false,
        release: 0,
        lift: 0,
        hit: false,
        target: 0,
        pts: 0,
        reb: 0,
        ast: 0,
        blk: 0,
        stl: 0,
        fg: 0,
        att: 0,
        slams: 0,
      })),
    )
    this.control = [0, 2]
    this.time = humans ? -1.6 : 0
    this.ball = { x: 0, y: 1, z: 0, mode: 'tip', owner: -1 }
    this.tipJumps = [-1, -1]
    this.tipAI = [0.71 + 0.38 * this.rand(), 0.71 + 0.38 * this.rand()]
    this.assist = -1
    this.passed = 0
    this.lastO = 0
    this.lastTouch = 0
  }
  get owner() {
    return this.players[this.ball.owner]
  }
  emit(type, msg = '', p = null, extra = {}) {
    this.event({ type, msg, id: p?.id, t: p?.t, ...extra })
  }
  setPhase(phase) {
    this.phase = phase
    this.time = 0
  }
  act(p, action, len) {
    p.action = action
    p.a = 0
    p.len = len
    p.y = 0
    p.hit = false
  }
  jump(p) {
    this.act(p, 'block', 0.66)
    p.cool = 0.78
    this.emit('jump', '', p)
  }
  face(p, x, z) {
    if (Math.abs(p.x - x) + Math.abs(p.z - z) > 0.04) p.angle = Math.atan2(x - p.x, z - p.z)
  }
  give(p, reset = false) {
    if (this.pos !== p.t || reset) {
      this.pos = p.t
      this.shotClock = 14
      this.offTime = 0
      this.passed = 0
      this.assist = -1
      for (let q of this.players) {
        q.think = 0
        q.guard = 0
        q.lane = q.z >= 0 ? 1 : -1
      }
    }
    this.lastTouch = p.t
    this.lastO = p.id
    this.control[p.t] = p.id
    this.ball = { mode: 'held', owner: p.id, x: p.x, y: p.y + 1.1, z: p.z }
    p.protect = 0.23
    p.hold = 0
    p.think = 0.13
    p.plan = this.rand()
    p.lean = this.rand() < 0.5 ? -1 : 1
    if (p.action === 'block') {
      this.act(p, 'land', 0.24)
      p.lift = 0.56
    }
  }
  pass(p, oop) {
    const q = this.players[p.id ^ 1]
    if (q.action === 'hurt') return
    const b = this.ball
    this.face(p, q.x, q.z)
    const lob = oop && range(q) < takeoff(q) + 1.25 && range(p) < 11.5 && q.y === 0
    this.act(p, 'pass', 0.32)
    this.passed++
    this.assist = p.id
    this.assistTime = this.seconds
    this.ball = {
      mode: lob ? 'lob' : 'pass',
      owner: -1,
      from: p.id,
      to: q.id,
      x: p.x,
      y: 1.65,
      z: p.z,
      sx: p.x,
      sz: p.z,
      u: 0,
      dur: lob ? 0.58 : clamp(dist(p, q) / 20, 0.16, 0.76),
    }
    this.control[p.t] = q.id
    this.emit(lob ? 'lob' : 'pass', lob ? 'UP TOP!' : '', p)
    if (lob) this.drive(q, true, true)
  }
  drive(p, dunk, oop = false) {
    const d = range(p),
      r = dir(p.t)
    this.act(p, dunk ? 'dunk' : 'lay', dunk ? 1.24 : 0.86)
    p.sx = p.x
    p.sz = p.z
    p.endX = rim(p.t) - r * (dunk ? 0.56 : 0.97)
    p.endZ = clamp(p.z * (dunk ? 0.07 : 0.21), -0.63, 0.63)
    p.angle = Math.atan2(rim(p.t) - p.endX, -p.endZ)
    p.oop = oop
    p.release = 0
    let kind = Math.floor(this.rand() * 7)
    if (kind === this.lastDunk) kind = (kind + 1) % 7
    p.kind = kind
    p.impact = dunk ? 0.79 : 0.43
    p.att++
    if (dunk) this.lastDunk = kind
    this.emit(dunk ? 'launch' : 'jump', '', p)
  }
  shoot(p, turbo) {
    const d = range(p)
    if ((turbo || p.fire > 0) && d <= takeoff(p)) this.drive(p, true)
    else if (d < 2.65) this.drive(p, false)
    else {
      this.act(p, 'shoot', 0.79)
      this.face(p, rim(p.t), 0)
      p.release = 0
      p.att++
      this.emit('jump', '', p)
    }
  }
  pressure(p) {
    let c = 0
    for (const q of this.players)
      if (q.t !== p.t && q.action !== 'hurt') {
        const close = clamp((2.45 - dist(p, q)) / 1.7, 0, 1)
        const front = (q.x - p.x) * (rim(p.t) - p.x) - (q.z - p.z) * p.z
        c = Math.max(c, close * (front < -0.7 ? 0.38 : 1) * (0.12 + q.def * 0.011 + q.y * 0.26))
      }
    return c
  }
  release(p) {
    const lay = p.action === 'lay',
      d = range(p),
      press = this.pressure(p),
      error = Math.abs(p.a - 0.38),
      perfect = error <= 0.067
    const points = three(p) && !lay ? 3 : 2
    let chance = lay
      ? 0.79 + p.shot * 0.012
      : 0.83 + p.shot * 0.026 - d * 0.049 - error * 1.52 + (perfect ? 0.11 : 0) - Math.max(0, d - 7.4) * 0.093
    chance = clamp(chance - press + (p.fire > 0 ? 0.23 : 0), 0.025, 0.965)
    if (!lay && perfect && d < 7.64 && press < 0.085) chance = 1
    const make = this.rand() < chance
    const timing = lay ? 'LAYUP' : perfect ? 'PERFECT' : error < 0.135 ? 'GOOD' : p.a < 0.38 ? 'EARLY' : 'LATE'
    const look = d > 8.2 ? 'DEEP' : press > 0.29 ? 'SMOTHERED' : press > 0.11 ? 'CONTESTED' : 'OPEN'
    const reason = timing + ' / ' + look
    const sx = p.x + Math.sin(p.angle) * 0.41,
      sz = p.z + Math.cos(p.angle) * 0.41
    this.ball = {
      mode: 'shot',
      owner: -1,
      x: sx,
      y: p.y + 2.12 * p.h,
      z: sz,
      sx,
      sy: p.y + 2.12 * p.h,
      sz,
      tx: rim(p.t) + (make ? 0 : (this.rand() - 0.5) * 0.52),
      tz: make ? 0 : (this.rand() < 0.5 ? 1 : -1) * 0.26,
      u: 0,
      arc: lay ? 0.64 : 1.05 + d * 0.114,
      dur: lay ? 0.53 : 0.53 + d * 0.056,
      from: p.id,
      make,
      points,
      reason,
      chance,
    }
    p.release = p.a
    this.emit('shot', reason, p, { chance, perfect: perfect && !lay })
  }
  scoreIt(p, n, what, detail = '') {
    this.score[p.t] += n
    p.pts += n
    p.fg++
    if (this.assist >= 0 && this.assist !== p.id && this.seconds - this.assistTime < 3.6)
      this.players[this.assist].ast++
    let hot = false
    for (const q of this.players) if (q.t === p.t && q !== p) q.hot = 0
    p.hot++
    if (p.hot === 3) {
      p.fire = 23
      hot = true
      p.hot = 0
    }
    if (what === 'dunk') {
      this.dunks++
      p.slams++
    }
    this.setPhase('basket')
    this.nextIn = (1 - p.t) * 2 + Math.floor(this.rand() * 2)
    this.ball = { mode: 'net', owner: -1, from: p.id, x: rim(p.t), y: goal, z: 0 }
    this.emit('score', detail || (n === 3 ? 'FROM DEEP!' : 'BUCKET!'), p, { points: n, what, hot })
  }
  loose(x, y, z, vx, vy, vz, touch, reb = false) {
    this.ball = { mode: 'loose', owner: -1, x, y, z, vx, vy, vz, u: 0, reb }
    this.lastTouch = touch
    this.assist = -1
  }
  hit(q, p, shove) {
    if (!p || p.t === q.t || p.action === 'hurt' || p.protect > 0 || p.y > 0.32) return
    if (dist(q, p) > (shove ? 1.63 : 1.5)) return
    this.face(q, p.x, p.z)
    if (
      this.rand() >
      (shove ? 0.78 + (q.power - p.power) * 0.046 : 0.46 + q.def * 0.025 - (p.turbo ? 0.13 : 0)) -
        (p.fire > 0 ? 0.22 : 0)
    )
      return
    if (shove) {
      this.act(p, 'hurt', 0.8)
      p.vx = Math.sin(q.angle) * 7
      p.vz = Math.cos(q.angle) * 7
      if (p === this.owner) this.loose(p.x, 1, p.z, p.vx * 0.68, 3, p.vz * 0.68, q.t)
      this.emit('shove', 'LIGHTS OUT!', q)
    } else {
      this.act(p, 'stumble', 0.38)
      q.stl++
      this.give(q)
      this.emit('steal', 'PICKED CLEAN!', q)
    }
  }
  block(q, p) {
    if (p.action === 'dunk' || p.action === 'lay' || p.action === 'shoot') {
      this.act(p, 'land', 0.36)
      p.lift = 0.86
    }
    this.loose(q.x, q.y + 1.65, q.z, dir(q.t) * 5, -1.4, this.rand() * 7 - 3.5, q.t)
    this.shotClock = Math.max(0.1, this.shotClock)
    q.blk++
    q.hit = true
    this.emit('block', 'SENT BACK!', q)
  }
  ai(p) {
    const b = this.ball,
      o = this.owner,
      m = this.players[p.id ^ 1],
      r = dir(p.t),
      d = range(p)
    const lvl = this.humans === 1 && p.t === 1 ? this.level : 1
    let x = p.x,
      z = p.z,
      turbo = false,
      shoot = false,
      pass = false,
      steal = false,
      block = false
    if (p.action === 'shoot') return { shoot: p.a < p.aim }
    if (b.mode === 'loose' || b.mode === 'shot') {
      const loose = b.mode === 'loose'
      x = loose ? b.x + b.vx * 0.27 : b.tx + r * (p.j ? 1.1 : -1.4)
      z = loose ? b.z + b.vz * 0.27 : p.j ? -0.84 : 1.03
      turbo = loose && dist(p, b) > 1.4
      if (loose && b.y > 1.65 && b.y < 3.6 && b.vy < 0 && dist(p, b) < 2) block = true
      if (!loose && p.t !== this.pos && b.u < 0.32 && dist(p, b) < 1.5 && p.guard > 0.5) block = true
    } else if (this.pos === p.t) {
      if (o === p) {
        const c = this.pressure(p),
          lane = p.lean
        const must = this.shotClock < 1.2 || this.clock < 1.1
        x = rim(p.t)
        z = 0
        if (d > 5) {
          z = (p.lane || lane) * (d > 9 ? 3.6 : 2.65)
          if (c > 0.09) z += lane * 2.6
        }
        turbo = d > 8 || d < 5 || c > 0.1
        if (p.think <= 0 && !p.action) {
          p.think = 0.14 + this.rand() * 0.21
          const dish = this.passed < 2 && p.hold > 0.61 && dist(p, m) > 2.4 && m.action !== 'hurt'
          const better = range(m) < d - 0.8 || this.pressure(m) < c - 0.09
          const look3 = d > 6.38 && d < 7.86 && p.plan < 0.19 + (p.shot - 5) * 0.134
          if (must || d < 2.1 || (look3 && (c < 0.22 || p.plan < 0.26)) || (p.hold > 4.2 && d < 8)) {
            shoot = true
            turbo = d < 2.1 && p.energy > 0.12 && p.plan > 0.47
          } else if (dish && ((better && this.rand() < 0.63) || this.rand() < 0.108 || (range(m) < 3.7 && d < 9))) {
            pass = true
            turbo = range(m) < 4.6 && d < 10 && this.rand() < 0.68
          } else if (d <= takeoff(p) - 0.18 && (p.plan > 0.49 || (c > 0.21 && p.plan > 0.31)) && p.energy > 0.07) {
            shoot = true
            turbo = true
          } else if (d < 5.9 && p.plan < 0.49 && c < 0.17) {
            shoot = true
            turbo = false
          }
          if (shoot) p.aim = 0.372 + (this.rand() - 0.5) * (0.57 - lvl * 0.181)
        }
      } else {
        const cut = this.offTime > 1.6 || range(m) < 9
        x = rim(p.t) - r * (cut ? 1.45 : 3.3)
        z = (m.z > 0 ? -1 : 1) * (cut ? 2.15 : 4.35)
        if (range(m) < 3.5 && this.passed) {
          z = p.z > 0 ? 5 : -5
          x = rim(p.t) - r * 4.7
        }
        turbo = d > 7
      }
    } else {
      let opp = this.players[(1 - p.t) * 2 + p.j]
      if (this.control[p.t] === m.id && p.t < this.humans && o) {
        opp = dist(m, o) < dist(p, o) + 0.45 ? this.players[o.id ^ 1] : o
      }
      const to = range(opp),
        gap = dist(p, opp),
        isBall = o === opp
      x = opp.x - r * (isBall ? 1.04 : 1.48)
      z = opp.z * (isBall ? 0.92 : 0.7)
      if (to < 3.2) x = opp.x - r * 0.45
      if (isBall && opp.action === 'dunk') {
        x = opp.endX
        z = opp.endZ
      }
      // Against a human, the weak-side defender can rotate over to stop a drive.
      if (this.humans === 1 && p.t === 1 && o && o.t !== p.t && lvl > 0) {
        if (!isBall && range(o) < (lvl === 2 ? 7.5 : 5.4) && !(o.action === 'dunk' && o.oop)) {
          x = rim(o.t) + r * 0.45
          z = o.z * 0.32
          if (o.action === 'dunk' && o.a > 0.265 && dist(p, o) < 2.1 && !p.action && p.cool <= 0) {
            block = lvl === 2 || Math.sin(o.sx * 3 + o.sz) > 0.11
          }
        } else if (
          isBall &&
          lvl === 2 &&
          to > 4 &&
          gap < 2 &&
          opp.hold > 0.33 &&
          !p.action &&
          p.cool <= 0 &&
          p.think <= 0
        ) {
          if (this.rand() < 0.22) {
            steal = true
            turbo = p.power >= opp.power
          }
          p.think = 0.215
        }
      }
      turbo = gap > 3.2 || to > 8
      if (isBall && !p.action && p.cool <= 0) {
        const air = ['dunk', 'lay', 'shoot'].includes(opp.action)
        if (air && p.guard === 0) {
          p.guard = this.rand() < 0.135 + 0.226 * lvl + p.def * 0.023 ? 1 : -1
        }
        if (air && p.guard > 0 && (opp.action === 'dunk' ? opp.a > 0.27 : opp.a > 0.095) && gap < 2.25) block = true
        if (!air) {
          p.guard = 0
          if (gap < 1.48 && p.think <= 0) {
            p.think = 0.47 + this.rand() * 0.4
            if (this.rand() < 0.056 + 0.103 * lvl) {
              steal = true
              turbo = this.rand() < 0.44
            }
          }
        }
      }
    }
    let dx = x - p.x,
      dz = z - p.z,
      l = len(dx, dz)
    const v = (0.81 + 0.085 * lvl) / Math.max(0.45, l)
    return { x: dx * v, z: dz * v, turbo, shoot, pass, steal, block }
  }
  player(p, input) {
    p.cool -= dt
    p.think -= dt
    p.protect -= dt
    p.fire = Math.max(0, p.fire - dt)
    let o = this.owner === p
    if (o) p.hold += dt
    const human = p.t < this.humans && this.control[p.t] === p.id
    const k = human ? input[p.t] || {} : this.ai(p)
    if (p.energy < 0.014) p.tired = true
    if (p.energy > 0.245 || p.fire > 0) p.tired = false
    let turbo = k.turbo && !p.tired
    if (!p.action) {
      if (o) {
        if (k.pass) this.pass(p, turbo)
        else if (k.shoot) this.shoot(p, turbo)
      } else if (p.cool <= 0 && this.pos !== p.t && k.steal && this.owner) {
        const shove = !!turbo
        this.act(p, shove ? 'shove' : 'steal', shove ? 0.46 : 0.31)
        p.cool = shove ? 0.95 : 0.64
        let target = this.owner
        if (shove && dist(p, target) > 1.62 && dist(p, this.players[target.id ^ 1]) < dist(p, target))
          target = this.players[target.id ^ 1]
        if (shove) p.energy = Math.max(0, p.energy - 0.14)
        this.face(p, target.x, target.z)
        p.target = target.id
        p.vx = Math.sin(p.angle) * 5
        p.vz = Math.cos(p.angle) * 5
        this.emit('swipe', '', p)
      } else if (
        (k.block || (human && k.pressed)) &&
        p.cool <= 0 &&
        (this.pos !== p.t || this.ball.mode === 'loose' || this.ball.mode === 'shot')
      )
        this.jump(p)
    }
    if (human && p.action === 'block' && this.owner && this.pos !== p.t && p.a < 0.29) {
      const target = this.owner
      const dx = (target.action === 'dunk' ? target.endX : target.x) - p.x
      const dz = (target.action === 'dunk' ? target.endZ : target.z) - p.z
      const d = len(dx, dz)
      if (d < 3.2) {
        this.face(p, target.x, target.z)
        if (!k.x && !k.z) {
          k.x = dx / Math.max(0.7, d)
          k.z = dz / Math.max(0.7, d)
        }
      }
    }
    let a = p.action
    p.a += dt
    const u = clamp(p.a / p.len, 0, 1)
    if (a === 'shoot') {
      p.y = 0.84 * 4 * u * (1 - u)
      if (o && !p.release && p.a >= 0.13 && (!k.shoot || p.a > 0.675)) this.release(p)
    }
    if (a === 'dunk' || a === 'lay') {
      const v = Math.min(1, p.a / p.impact)
      const f = 1 - Math.pow(1 - v, 1.45)
      p.x = p.sx + (p.endX - p.sx) * f
      p.z = p.sz + (p.endZ - p.sz) * f
      const peak = goal - 2.02 * p.h
      p.y =
        a === 'dunk'
          ? v < 1
            ? peak * f + 1.05 * Math.sin(v * Math.PI)
            : peak * Math.max(0, 1 - ((p.a - 0.79) / 0.45) ** 2)
          : Math.sin(u * Math.PI) * 1.12
      if (o && v === 1) {
        if (a === 'lay') this.release(p)
        else this.scoreIt(p, 2, 'dunk', (p.oop ? 'ALLEY-OOP' : dunks[p.kind]) + '!')
      }
    }
    if (a === 'block') p.y = (0.94 + 0.037 * p.def) * 4 * u * (1 - u)
    if (a === 'land') p.y = p.lift * (1 - u)
    if ((a === 'steal' || a === 'shove') && !p.hit && p.a > 0.075) {
      p.hit = true
      const target = this.players[p.target]
      if (a === 'shove' || target === this.owner) this.hit(p, target, a === 'shove')
    }
    const free = !a || a === 'pass' || a === 'block'
    let speed = (3.76 + p.speed * 0.194) * (turbo ? 1.49 : 1) * (a === 'block' ? 0.58 : 1)
    p.turbo = !!(free && turbo && (k.x || k.z))
    p.energy = clamp(p.energy + dt * (p.fire > 0 ? 0.82 : p.turbo ? -0.226 : 0.205), 0, 1)
    if (free) {
      p.vx += ((k.x || 0) * speed - p.vx) * 0.36
      p.vz += ((k.z || 0) * speed - p.vz) * 0.36
      if (!a && Math.abs(p.vx) + Math.abs(p.vz) > 0.2) {
        const want = Math.atan2(p.vx, p.vz)
        p.angle += clamp(Math.atan2(Math.sin(want - p.angle), Math.cos(want - p.angle)), -0.44, 0.44)
      }
      if (!a && len(p.vx, p.vz) < 0.23 && this.owner && this.pos !== p.t) this.face(p, this.owner.x, this.owner.z)
    } else {
      p.vx *= a === 'hurt' ? 0.91 : a === 'steal' || a === 'shove' ? 0.84 : 0.56
      p.vz *= a === 'hurt' ? 0.91 : a === 'steal' || a === 'shove' ? 0.84 : 0.56
    }
    if (a !== 'lay' && a !== 'dunk') {
      p.x += p.vx * dt
      p.z += p.vz * dt
    }
    p.run = free ? len(p.vx, p.vz) : 0
    p.stride += p.run * dt * 2.35
    if (u >= 1 && a) {
      p.action = ''
      p.y = 0
    }
  }
  collide() {
    for (const p of this.players) {
      for (const q of this.players) {
        if (p.id >= q.id || p.y > 0.32 || q.y > 0.32 || p.action === 'hurt' || q.action === 'hurt') continue
        let d = dist(p, q)
        if (d < 0.95 && d > 0.001) {
          const f = ((0.95 - d) * 0.5) / d,
            dx = (p.x - q.x) * f,
            dz = (p.z - q.z) * f
          p.x += dx
          p.z += dz
          q.x -= dx
          q.z -= dz
        }
      }
    }
    for (const p of this.players) {
      p.x = clamp(p.x, -11.44, 11.44)
      p.z = clamp(p.z, -6.14, 6.14)
    }
  }
  playBall() {
    const b = this.ball,
      p = this.players[b.from],
      o = this.owner
    if (o) {
      b.x = o.x
      b.z = o.z
      b.y = o.y + 1.15
      if (o.action === 'dunk' || o.action === 'lay' || o.action === 'shoot') {
        for (const q of this.players)
          if (q.t !== o.t && q.action === 'block' && !q.hit && q.y > 0.63 && dist(q, o) < 1.42) {
            q.hit = true
            const manual = q.t < this.humans && q.id === this.control[q.t]
            const challenge = manual ? 0.55 : this.humans === 1 && q.t === 1 ? 0.19 + 0.215 * this.level : 0.16
            const chance =
              o.action === 'dunk'
                ? challenge + 0.034 * (q.def - o.power) - (o.oop ? 0.12 : 0)
                : 0.32 + 0.032 * q.def
            if (this.rand() < chance - (o.fire > 0 ? 0.21 : 0)) {
              this.block(q, o)
              return
            }
          }
      }
    } else if (b.mode === 'pass' || b.mode === 'lob') {
      const lob = b.mode === 'lob',
        q = this.players[b.to],
        u = (b.u = Math.min(1, b.u + dt / b.dur))
      b.x = b.sx + (q.x - b.sx) * u
      b.z = b.sz + (q.z - b.sz) * u
      b.y = 1.65 + (lob ? 2.66 * u : 0) + (lob ? 3.9 : 1.4) * u * (1 - u)
      if (!lob)
        for (const a of this.players)
          if (
            a.t !== this.pos &&
            dist(a, b) < 0.62 &&
            u < 0.86 &&
            u > 0.14 &&
            (!a.action || a.action === 'block') &&
            this.rand() < 0.066
          ) {
            this.give(a)
            a.stl++
            this.emit('steal', 'INTERCEPTED!', a)
            return
          }
      if (u === 1) this.give(q)
    } else if (b.mode === 'shot') {
      const u = (b.u = Math.min(1, b.u + dt / b.dur))
      b.x = b.sx + (b.tx - b.sx) * u
      b.z = b.sz + (b.tz - b.sz) * u
      b.y = b.sy + (goal - b.sy) * u + 4 * b.arc * u * (1 - u)
      for (const q of this.players)
        if (
          q.t !== p.t &&
          q.action === 'block' &&
          !q.hit &&
          q.y > 0.5 &&
          dist(q, b) < 1.02 &&
          b.y < q.y + (u > 0.53 ? 2.71 : 2.43) * q.h
        ) {
          if (u > 0.53) this.scoreIt(p, b.points, 'goal', 'GOALTENDING!')
          else this.block(q, p)
          return
        }
      if (u === 1) {
        if (b.make)
          this.scoreIt(
            p,
            b.points,
            'shot',
            b.points === 3 ? 'SPLASH!' : b.reason.startsWith('LAY') ? 'SOFT TOUCH!' : '',
          )
        else {
          this.emit('miss', 'OFF THE IRON', p, { reason: b.reason })
          this.shotClock = 14
          this.loose(
            b.x,
            goal,
            b.z,
            -dir(p.t) * (1.5 + this.rand() * 4),
            2.6 + this.rand() * 1.55,
            (this.rand() - 0.5) * 8,
            p.t,
            true,
          )
        }
      }
    } else if (b.mode === 'loose') {
      b.u += dt
      b.vy -= 16 * dt
      b.y += b.vy * dt
      b.x += b.vx * dt
      b.z += b.vz * dt
      if (b.y < 0.22) {
        b.y = 0.22
        b.vy = Math.abs(b.vy) * 0.59
        b.vx *= 0.72
        b.vz *= 0.72
        if (b.vy > 1.2) this.emit('bounce')
      }
      if (Math.abs(b.x) > 11.8) {
        b.x = clamp(b.x, -11.8, 11.8)
        b.vx *= -0.55
      }
      if (Math.abs(b.z) > 6.4) {
        b.z = clamp(b.z, -6.4, 6.4)
        b.vz *= -0.55
      }
      if (b.u < 0.16) return
      let best = null,
        bd = 100
      for (const q of this.players) {
        const d = dist(q, b) - q.y * 0.43
        if ((!q.action || q.action === 'block') && b.y < 1.82 * q.h + q.y && d < bd && d < 1.14) {
          bd = d
          best = q
        }
      }
      if (best) {
        this.give(best, b.reb)
        if (b.reb) {
          best.reb++
          this.emit('rebound', '', best)
        } else this.emit('pickup', '', best)
      }
    }
  }
  formation(p, t, receiver) {
    const same = p.t === t
    return [
      dir(t) * (same ? (p.id === receiver ? -10.8 : -6.35) : p.j ? -1.15 : -3.8),
      same ? (p.id === receiver ? 1.6 : -3.5) : p.j ? -2.3 : 2.15,
    ]
  }
  inbound(t) {
    const q = this.players[this.phase === 'basket' ? this.nextIn : t * 2 + Math.floor(this.rand() * 2)]
    this.setPhase('live')
    for (const p of this.players) {
      this.act(p, '', 0)
      p.cool = 0
      p.vx = p.vz = 0
      p.angle = (dir(p.t) * Math.PI) / 2
      const [x, z] = this.formation(p, t, q.id)
      p.x = x
      p.z = z
      p.run = 0
      p.energy = Math.min(1, p.energy + 0.13)
    }
    this.give(q, true)
  }
  endPeriod() {
    this.results.push([...this.score])
    this.done = this.quarter >= 4 && this.score[0] !== this.score[1]
    this.setPhase(this.done ? 'final' : 'break')
    this.emit('horn', this.done ? 'FINAL' : period(this.quarter) + ' COMPLETE')
  }
  tick(input = []) {
    if (this.done) return
    this.time += dt
    this.elapsed += dt
    if (this.phase === 'break') {
      if (this.time >= 3.5) {
        this.quarter++
        this.clock = this.quarter <= 4 ? 120 : 60
        for (const p of this.players) {
          p.energy = 1
          p.fire = 0
          p.hot = 0
        }
        this.inbound((this.first + [0, 1, 1, 0][(this.quarter - 1) % 4]) % 2)
      }
      return
    }
    if (this.phase === 'tip') {
      const b = this.ball,
        t = this.time
      if (t < 0) return
      b.y = 1.45 + 2.34 * Math.sin(Math.PI * clamp((t - 0.18) / 1.32, 0, 1))
      for (let i = 0; i < 2; i++) {
        const p = this.players[2 * i]
        if (this.tipJumps[i] < 0 && (i < this.humans ? input[i]?.pressed : t >= this.tipAI[i])) {
          this.tipJumps[i] = t
          this.jump(p)
        }
        if (p.action) {
          p.a += dt
          p.y = 1.28 * Math.sin(Math.PI * Math.min(1, p.a / 0.66))
        }
      }
      if (t >= 1.16) {
        this.first = this.players[0].y > this.players[2].y ? 0 : 1
        this.give(this.players[2 * this.first])
        this.setPhase('live')
        this.emit('tip', '', this.owner)
      }
      return
    }
    if (this.phase === 'basket' || this.phase === 'violation') {
      const b = this.ball,
        t = this.time
      if (this.phase === 'basket') {
        b.y = Math.max(0.22, goal - 5 * t - 6 * t * t)
        if (t > 0.44) b.y = 0.22 + 1.06 * Math.sin(Math.min(Math.PI, (t - 0.44) * 5))
        b.x = rim(this.pos) - dir(this.pos) * t * 1.3
        for (const p of this.players)
          if (p.action) {
            p.a += dt
            p.y = Math.max(0, p.y * (1 - dt / Math.max(dt, p.len - p.a)))
            if (p.a >= p.len) {
              p.action = ''
              p.y = 0
            }
          }
        // Recover and clear the lane for a quick inbound.
        if (t > 0.47) {
          for (const p of this.players) {
            const [x, z] = this.formation(p, 1 - this.pos, this.nextIn)
            const dx = x - p.x,
              dz = z - p.z,
              d = len(dx, dz)
            const f = Math.min(1, dt / Math.max(dt, 1.16 - t))
            if (d > 0.1) this.face(p, x, z)
            p.run = Math.min(8, (d * f) / dt)
            p.stride += dt * p.run * 2.19
            p.x += dx * f
            p.z += dz * f
          }
          const q = this.players[this.nextIn]
          const f = clamp((t - 0.47) / 0.67, 0, 1)
          b.x += (q.x - b.x) * f
          b.z = q.z * f
          b.y += (0.46 - b.y) * f
        }
      }
      if (t >= 1.16) {
        if (this.clock <= 0) this.endPeriod()
        else this.inbound(1 - this.pos)
      }
      return
    }
    this.seconds += Math.min(dt, this.clock)
    this.clock = Math.max(0, this.clock - dt)
    this.offTime += dt
    if (this.clock < 0.00001) this.clock = 0
    if (this.ball.mode !== 'shot') {
      const prev = Math.ceil(this.shotClock)
      this.shotClock -= dt
      if (prev <= 4 && Math.ceil(this.shotClock) < prev) this.emit('count')
    }
    if (this.clock === 0 && this.ball.mode !== 'shot') {
      this.endPeriod()
      return
    }
    if (this.shotClock <= 0 && this.ball.mode !== 'shot') {
      this.setPhase('violation')
      this.emit('violation', 'SHOT CLOCK!')
      return
    }
    for (let t = 0; t < this.humans; t++) if (input[t]?.pass && this.pos !== t) this.control[t] ^= 1
    for (const p of this.players) this.player(p, input)
    this.collide()
    if (this.phase === 'live') this.playBall()
  }
}
export function sim(seed) {
  const m = new Match(seed)
  while (!m.done) m.tick()
  return { score: m.score, quarters: m.quarter, dunks: m.dunks, seconds: Math.round(m.seconds) }
}
