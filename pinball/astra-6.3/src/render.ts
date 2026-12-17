import {
  type Ctx,
  PI,
  TAU,
  C,
  P,
  G,
  path,
  curve,
  poly,
  box,
  label,
  lin,
  rad,
  halo,
  circle,
  sparkle,
  layer,
  colors,
  rng,
} from './paint'
import { MID, SHOOTER, START, H, W, clamp, R, type Point, type Track } from './table'
import { HZ, type Game, type Field, type GameEvent, type Ball, type Flipper } from './physics'
import { arrow, apron, baseArt, screw, insert, light, bolt, plaque, shotGuides } from './playfield'

function bumper(c: Ctx, x: number, y: number, r: number, color: string) {
  c.save()
  c.translate(x, y)
  c.scale(r / 44, r / 44)
  halo(c, 0, 0, 105, color, 0.53)
  circle(c, 2, 10, 49, '#02021ce6')
  circle(c, 0, 5, 48, '#362358', '#070416', 3)
  circle(
    c,
    0,
    3,
    46,
    lin(c, -40, -40, 40, 40, '#211849', '#fffde8', '#564b8a', '#999cef', '#4c3377', '#231348'),
  )
  circle(c, 0, 1, 43, '#150928', '#121131', 2)
  for (let j = 0; j < 24; j++) {
    c.rotate(TAU / 24)
    box(c, -3.2, -45, 6.4, 7, 1.5, j % 2 ? '#fffdea' : color)
  }
  circle(c, 0, -2, 39, color, '#120635', 2.8)
  circle(c, 0, -4, 36, lin(c, 0, -40, 0, 30, '#fffefc', color, '#ffe5ff', '#502d84', color))
  circle(c, 0, -5, 32, '#141338', '#140731', 1)
  circle(c, 0, -5, 30, rad(c, 0, 1, 36, '#151232', color + '54', color), color, 2)
  circle(c, 0, -5, 25, '#140e35', color, 1.4)
  halo(c, 0, -3, 39, color, 0.57)
  bolt(c, 0, -5, 35, '#fffcec', color)
  path(c, 'M -25 -16 Q -3 -49 24 -17 Q 8 -26 -25 -16', '#ffffff70')
  sparkle(c, -23, -31, 6, '#f9edff')
  c.restore()
}

function drawRubber(c: Ctx, f: Flipper) {
  c.save()
  c.translate(f.x, f.y)
  c.scale(f.dir, 1)
  c.rotate(f.angle)
  const col = f.dir === 1 ? P : C
  const d = 'M 0 -16 L ' + f.length + ' -10 A 10 10 0 1 1 ' + f.length + ' 10 L 0 16 A 16 16 0 1 1 0 -16 Z'
  c.save()
  c.translate(0, 8)
  path(c, d, '#040217', '#09061d', 5)
  c.restore()
  c.save()
  c.translate(0, 4)
  path(c, d, '#552967', col, 2)
  c.restore()
  path(c, d, lin(c, 0, -15, 0, 17, '#ffeaff', col, col, '#290b55'), col, 1.8)
  c.scale(0.963, 0.7)
  path(c, d, lin(c, 0, -15, 0, 16, '#fffcff', '#dee7ff', '#fcfdff', '#ab9ad9'), '#45244f', 2)
  curve(c, d, '#fffeff', 1.1)
  screw(c, 0, 0, 7.2)
  path(c, 'M 20 -4 L 93 0 L 20 4 L 26 0 Z', col)
  c.restore()
}
function rails(track: Track, offset: number) {
  return track.pts.map(([x, y], i, pts): Point => {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(i + 1, pts.length - 1)]
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      len = Math.hypot(dx, dy) || 1
    return [x - (dy * offset) / len, y + (dx * offset) / len]
  })
}
function wireform(c: Ctx, track: Track) {
  const grad = lin(
    c,
    500,
    230,
    588,
    790,
    '#7585ca',
    '#effcff',
    '#70518a',
    '#bda7e8',
    '#b3ffff',
    '#5368b3',
    '#e2fafc',
    '#8367c0',
  )
  const outs = rails(track, 20),
    ins = rails(track, -20)
  c.save()
  c.translate(5, 12)
  poly(c, track.pts, undefined, '#02031677', 52)
  c.restore()
  poly(c, track.pts, undefined, '#1811427a', 39)
  for (let s = 20; s < track.length; s += 40) {
    const [x, y] = track.at(s),
      [a, b] = track.at(s + 1)
    c.save()
    c.translate(x, y)
    c.rotate(Math.atan2(b - y, a - x))
    box(c, -2.5, -22, 5, 44, 2, '#151333', '#797ab2', 0.9)
    box(c, -2.5, -22, 1.5, 44, 0.5, '#f9ddfa')
    c.restore()
  }
  for (const k of [-7, 7]) {
    const pts = rails(track, k)
    poly(c, pts, undefined, '#0d0932', 4)
    poly(c, pts, undefined, grad, 1.9)
  }
  for (const pts of [outs, ins]) {
    poly(c, pts, undefined, '#0b0323', 9)
    poly(c, pts, undefined, grad, 7)
    poly(c, pts, undefined, '#27205b', 4)
    light(c, pts, C, 2, 4)
    screw(c, ...pts[0], 5)
    screw(c, ...pts[pts.length - 1], 5)
  }
}
export function orb(c: Ctx, x: number, y: number, r: number) {
  c.save()
  c.translate(x, y)
  c.scale(r / 14, r / 14)
  circle(
    c,
    0,
    0,
    14,
    rad(c, -4, -7, 22, '#fbffff', '#edfdff', '#738bd5', '#101546', '#38205a', '#827ed6', '#e3edff'),
    '#ffffff',
    0.8,
  )
  circle(c, 0, 1, 12, lin(c, 0, -9, 0, 14, '#faffff', '#8be2ff', '#243365', '#090528', '#af4492', '#ffffff'))
  path(c, 'M -11 3 Q -7 -3 -1 0 Q 3 2 11 -3 Q 10 6 6 8 Q -2 14 -11 3', '#080d34')
  path(c, 'M -10 5 L -4 -1 L -1 2 L -5 10 Z', '#819eea')
  path(c, 'M 7 8 L 12 -2 Q 12 7 7 8', '#24fcff')
  curve(c, 'M -10 4 Q -6 12 5 9', '#ff61b7', 1.2)
  c.rotate(-0.54)
  box(c, -5, -11, 11, 5, 2, '#fff')
  circle(c, 8, -7, 1.5, '#fff')
  halo(c, 0, -7, 12, '#edffff', 0.55)
  c.restore()
}
function plunger(c: Ctx, g: Game) {
  const y = START + g.charge * 68
  const metal = lin(c, 649, 0, 678, 0, '#49446e', '#f0dcfc', '#aeb6d1', '#303467', '#fff4fb', '#1a1530')
  box(c, SHOOTER - 6, y + 17, 12, 1085 - y, 4, metal)
  for (let i = 0; i < 11; i++) {
    const Y = y + 19 + (i * (1058 - y)) / 11
    poly(
      c,
      [
        [650, Y],
        [677, Y + 4],
      ],
      undefined,
      '#15122f',
      5,
    )
    poly(
      c,
      [
        [650, Y],
        [677, Y + 4],
      ],
      undefined,
      metal,
      3.6,
    )
  }
  box(c, 649, y + 11, 29, 10, 3, metal, '#130926', 1.5)
  box(c, 650, y + 10, 27, 4, 1, '#f45b92')
  box(
    c,
    647,
    1050 + g.charge * 32,
    33,
    22,
    5,
    lin(c, 647, 0, 680, 0, '#8e184c', P, '#ffc1ac', P, '#690e5a'),
    '#190e30',
    2,
  )
}
type FX = GameEvent & { born: number }
export class Renderer {
  c: Ctx
  gate = 0
  previous = 0
  upper: HTMLCanvasElement
  effects: FX[] = []
  tails = new Map<Ball, [number, number, number][]>()
  ball: HTMLCanvasElement
  constructor(
    el: HTMLCanvasElement,
    public field: Field,
    res: number,
    background: HTMLCanvasElement,
  ) {
    el.width = Math.round(W * res)
    el.height = Math.round(H * res)
    this.c = el.getContext('2d')!
    this.c.scale(el.width / W, el.height / H)
    this.c.lineCap = this.c.lineJoin = 'round'
    const art = baseArt(field, 2)
    background.width = art.width
    background.height = art.height
    const base = background.getContext('2d')!
    base.drawImage(art, 0, 0)
    const b = layer(W, H, 2)
    field.spec.bumpers.forEach((s) => bumper(b, s.x, s.y, s.radius, colors[s.color]))
    for (const track of field.tracks) {
      wireform(b, track)
      const [x, y] = track.pts[0]
      b.save()
      b.translate(x - 6, y + 14)
      b.rotate(0.39)
      plaque(b, track.ramp.label, 0, 0, 65, 12, '#8affff')
      b.restore()
    }
    apron(b, field.spec.name)
    base.drawImage(b.canvas, 0, 0)
    this.upper = b.canvas
    const ball = layer(42, 42, 3)
    orb(ball, 21, 21, R)
    this.ball = ball.canvas
  }
  event(e: GameEvent, t: number) {
    if (
      [
        'flip',
        'release',
        'metal',
        'rubber',
        'nudge',
        'pull',
        'roll',
        'ready',
        'lost',
        'single',
        'over',
        'search',
      ].includes(e.type)
    )
      return
    this.effects.push({ ...e, born: t })
  }
  draw(g: Game, t: number) {
    const c = this.c,
      f = this.field
    c.clearRect(0, 0, W, H)

    const age = (key: string) => (g.tick - (g.hits[key] ?? -1e6)) / HZ
    const tick = Math.floor(t * 7)
    const attract = g.phase === 'ready'
    const bright = g.multiball
    const beat = 0.5 + 0.5 * Math.sin(t * 5)
    f.spec.lanes.forEach(({ x, y, label: l }, i) => {
      const key = 'sensor' + i
      const skill = i === g.skill,
        color = skill ? G : C
      const on = g.lit.has(key) || age(key) < 0.3 || skill
      halo(c, x, y, 50, color, skill ? 0.4 + 0.7 * beat : on ? 0.6 : 0.17)
      box(c, x - 21, y - 28, 42, 56, 20, '#120d38', color, 2)
      box(c, x - 17, y - 24, 34, 48, 18, on ? color : '#211346', skill ? '#fff799' : '#166d9e')
      label(c, l, x, y + 2, 26, on ? '#1f1151' : '#9aeaff')
      if (skill) sparkle(c, x + 11, y - 21, 3 + beat * 4, '#ffce4d')
    })
    f.spec.targets.forEach(({ a, b, color }, i) => {
      const key = 'target' + i,
        col = colors[color]
      const on = g.lit.has(key) || age(key) < 0.24 || (attract && tick % 3 === i % 3)
      const x = (a[0] + b[0]) / 2,
        y = (a[1] + b[1]) / 2
      c.save()
      c.translate(x, y)
      c.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]))
      const d = x < MID ? -1 : 1
      insert(c, 0, d * 22, 6, col, on)
      box(c, -16, -7, 32, 15, 4, '#040323', '#ac84cd', 1.5)
      box(c, -14, -5, 28, 10, 3, on ? col : col + '85', col, 1.3)
      box(c, -12, 2 * d - 1.5, 24, 3, 1, on ? '#ffffde' : col)
      if (on) halo(c, 0, 0, 35, col, 0.8)
      c.restore()
    })
    for (let j = 0; j < 4; j++) {
      if (g.multiplier < j + 2 && !(attract && Math.floor(t * 2) % 6 === j)) continue
      const x = MID + (j - 1.5) * 48,
        y = 746 + Math.abs(j - 1.5) * 11
      insert(c, x, y, 18, G, true)
      label(c, j + 2 + '×', x, y + 1, 16, '#4d0932')
    }
    shotGuides(c, f, tick, bright)
    this.lamps(g, t)
    const [x, y, u, v] = f.spec.gate
    const open = g.balls.some((b) => b.inLane && b.y < 181 && b.x > x - 45)
    this.gate = clamp(this.gate + (open ? 1 : -1) * (t - this.previous) * 13, 0, 1)
    this.previous = t
    c.save()
    c.translate(x, y)
    c.rotate(-this.gate * 1.38)
    const gate: Point[] = [
      [0, 0],
      [u - x, v - y],
    ]
    poly(c, gate, undefined, '#181133', 8)
    poly(c, gate, undefined, '#9ba7dd', 4)
    poly(c, gate, undefined, '#ffedff', 1)
    screw(c, 0, 0, 7)
    c.restore()
    for (const { kind, mirror, pts } of f.rails)
      if (kind === 'sling') {
        const id = f.rails.findIndex((a) => a.pts === pts)
        const power = Math.max(0, 1 - age(kind + id) * 5)
        halo(c, mirror ? 497 : 174, 783, 104, mirror ? C : P, 0.18 + power * 0.97 + beat * 0.08)
      }
    if (g.saveUntil > g.tick && !g.tilted) halo(c, MID, 924, 90, P, 0.61 + 0.33 * beat, 0.38)
    if (bright) {
      halo(c, MID, 550, 360, '#ff065e', 0.17 + beat * 0.14)
      halo(c, MID, 87, 294, '#00c6ff', 0.14 + beat * 0.13)
    }
    plunger(c, g)
    if (attract) {
      for (let j = 0; j < 4; j++)
        if ((tick + j) % 4 === 0 || g.charge > 0.2 * (4 - j))
          arrow(c, SHOOTER, 741 + j * 45, 0, P, 0.67, true)
      halo(c, SHOOTER, START + g.charge * 68, 69, G, 0.45 + beat * 0.4)
    }
    for (const flap of g.flippers) drawRubber(c, flap)
    for (const b of this.tails.keys()) if (!g.balls.includes(b)) this.tails.delete(b)
    const ball = (b: Ball) => {
      const x = b.x,
        y = b.y,
        tail = this.tails.get(b) ?? [],
        speed = Math.hypot(b.vx, b.vy)
      if (b.scoop >= 0 && b.release - g.tick > 0.12 * HZ) {
        tail.length = 0
        return
      }
      tail.push([x, y, t])
      while (tail.length > 2 && tail[0][2] < t - 0.103) tail.shift()
      this.tails.set(b, tail)
      if (!b.served && speed > 200) {
        c.save()
        c.globalCompositeOperation = 'lighter'
        for (let j = 1; j < tail.length; j++) {
          const k = j / tail.length
          c.globalAlpha = k * k * 0.47
          c.beginPath()
          c.moveTo(tail[j - 1][0], tail[j - 1][1])
          c.lineTo(tail[j][0], tail[j][1])
          c.strokeStyle = bright ? '#ff7249' : C
          c.lineWidth = k * 22
          c.stroke()
          c.strokeStyle = '#eefaff'
          c.lineWidth = k * 9
          c.stroke()
        }
        c.restore()
      }
      circle(c, x + 3, y + 7, 14, '#02021699')
      halo(c, x, y, 34, bright ? '#ff4f11' : '#7aeaff', 0.47)
      c.drawImage(this.ball, x - 21, y - 21, 42, 42)
      if (speed > 50) {
        const shine = (Math.sin((x + y) * 0.023) + 1) * 0.5
        sparkle(c, x - 4 + 6 * shine, y - 8, 2 + shine * 3, '#efffff')
      }
    }
    for (const b of g.balls) if (b.ramp < 0) ball(b)
    // Repaint only the hardware that occludes the ball on the lower deck.
    for (const b of g.balls) {
      if (b.ramp >= 0) continue
      const sx = Math.max(0, Math.floor(b.x) - 17),
        sy = Math.max(0, Math.floor(b.y) - 17)
      if (b.y > 950 && b.x < 635) {
        c.drawImage(this.upper, 0, 1880, 1276, 400, 0, 940, 638, 200)
      } else if (!b.inLane) {
        c.save()
        c.globalAlpha = 0.67
        c.drawImage(this.upper, sx * 2, sy * 2, 68, 68, sx, sy, 34, 34)
        c.restore()
      }
    }
    for (const b of g.balls) if (b.ramp >= 0) ball(b)
    // A ball below the wireform catches the light through the wires.
    for (const b of g.balls)
      if (b.ramp < 0 && b.x > 435 && b.x < 632 && b.y > 233 && b.y < 780)
        halo(c, b.x, b.y, 23, '#f8feff', 0.46)
    f.spec.bumpers.forEach(({ x, y, radius: r, color }, i) => {
      const col = colors[color],
        a = age('pop' + i)
      halo(c, x, y - 4, r * 1.65, col, 0.15 + Math.sin(t * 4 + 2 * i) * 0.1 + 1.2 * clamp(1 - a * 5, 0, 1))
      for (let j = 0; j < 3; j++) {
        const angle = (j * TAU) / 3 + t * 1.7 + i
        circle(c, x + Math.cos(angle) * (r - 2), y + 1 + Math.sin(angle) * (r - 2), 2.3, '#fff')
      }
    })
    for (const track of f.tracks) {
      for (let j = 0; j < 3; j++) {
        const s = track.length * ((t * 0.68 + j / 3) % 1)
        const [x, y] = track.at(s),
          [a, b] = track.at(s - 2)
        if (s > 3) {
          const ang = Math.atan2(y - b, x - a) + PI / 2
          for (const d of [1, -1]) sparkle(c, x + Math.cos(ang) * d * 20, y + Math.sin(ang) * d * 20, 3.3, C)
        }
      }
    }
    for (const [i, x] of [27, 694].entries()) {
      for (let j = 0; j < 5; j++) {
        const y = 220 + j * 172
        halo(c, x, y, 70, i ? C : P, 0.14 + 0.07 * Math.sin(j * 2 + t * 4), 1.4)
      }
    }
    this.effects = this.effects.filter((e) => t - e.born < 1)
    for (const e of this.effects) this.effect(c, g, e, t - e.born)
  }
  lamps(g: Game, t: number) {
    const c = this.c,
      flash = g.multiball
    for (const dir of [-1, 1]) {
      const col = dir < 0 ? P : C
      const x = dir < 0 ? 14 : 706
      const y = 58 + 1020 * ((t * (flash ? 0.95 : 0.42) + (dir + 1) * 0.25) % 1)
      const a = Math.max(40, y - 92),
        b = Math.min(1100, y + 92)
      c.fillStyle = lin(c, x, a, x, b, col + '00', col, '#ffffff', col, col + '00')
      c.fillRect(x - 2, a, 4, b - a)
      halo(c, x, y, 27, col, flash ? 0.91 : 0.59, 2.4)
      for (let i = 0; i < 6; i++) {
        if (flash || (i + Math.floor(t * 10)) % 7 < 2)
          insert(c, MID + dir * (166 + i * 16), 922 - i * 8, 3.7, col, true)
      }
    }
    if (flash) {
      const wave = (t * 1.3) % 1
      for (const dir of [-1, 1]) {
        halo(c, MID + dir * 215, 952 - wave * 865, 108, dir === 1 ? C : P, 0.45, 1.8)
      }
      for (const X of [MID + 69, MID - 69]) halo(c, X, 680, 90, '#ffe394', 0.83, 0.065)
    }
    if (g.phase === 'play' && g.saveUntil > g.tick && !g.tilted) {
      for (const dir of [-1, 1]) insert(c, MID + dir * 65, 924, 6, G, Math.sin(12 * t) > -0.65)
    }
  }
  effect(c: Ctx, g: Game, e: FX, a: number) {
    const { type, x, y, key } = e
    const col =
      type === 'pop'
        ? colors[g.spec.bumpers[+key.slice(3)].color]
        : type === 'sling'
          ? P
          : type === 'bat'
            ? C
            : G
    c.save()
    if (
      type === 'multi' ||
      type === 'bonus' ||
      e.label === 'JACKPOT' ||
      type === 'skill' ||
      type === 'save'
    ) {
      // Sweep the light strings from the apron to the orbit on special awards.
      for (let i = 0; i < 24; i++) {
        const y = 950 - a * 1100 + (190 * i) / 24
        if (y < 37 || y > 1068) continue
        const x = y < 250 ? 247 - Math.sqrt(Math.max(0, 214 ** 2 - (250 - y) ** 2)) : 33
        const col = i % 2 === 0 ? G : '#fff7ad'
        for (const u of [x, 722 - x]) {
          circle(c, u, y, 3.8, col)
          if (i % 4 === 0) halo(c, u, y, 53, G, 0.6)
        }
      }
    }
    if (type === 'bat' && a < 0.19) halo(c, x, y, 70, x < MID ? P : C, 1 - a / 0.19)
    if (
      [
        'skill',
        'pop',
        'target',
        'sling',
        'ramp',
        'scoop',
        'bat',
        'clack',
        'launch',
        'lane',
        'eject',
      ].includes(type)
    ) {
      const rand = rng(e.tick)
      const n = type === 'bat' || type === 'clack' ? 6 : 14
      if (a < 0.39) {
        c.globalAlpha = (1 - a / 0.39) ** 1.5
        c.globalCompositeOperation = 'lighter'
        for (let j = 0; j < n; j++) {
          const u = rand() * TAU,
            v = rand() * 280 + 123,
            dist = 7 + v * a
          const pt = (d: number): Point => [x + Math.cos(u) * d, y + Math.sin(u) * d + 150 * a * a]
          poly(c, [pt(dist), pt(dist + v * 0.037)], undefined, j % 2 ? col : '#fff9df', rand() * 2 + 1)
        }
        if (n > 6) circle(c, x, y, 8 + 143 * a, undefined, col, 2.6)
      }
    }
    c.restore()
    if (['skill', 'pop', 'ramp', 'scoop', 'target', 'lane', 'bonus'].includes(type)) {
      c.save()
      c.globalAlpha = clamp(1.8 - 2.45 * a, 0, 1)
      const txt = e.value.toLocaleString('en-US')
      const big = e.value >= 4000
      label(
        c,
        '+' + txt,
        x,
        y - 26 - 84 * a,
        big ? 24 : 18,
        big ? '#fff179' : '#ffffff',
        'Russo One',
        400,
        '#1b063b',
        4,
      )
      c.restore()
    }
  }
}
