import {
  c,
  tau,
  ink,
  start,
  stop,
  alpha,
  shape,
  poly,
  oval,
  dot,
  arc,
  box,
  grad,
  glow,
  print,
  star,
  surface,
} from './draw.mjs'
import { byId, radius, pos, end, rng } from './sim.mjs'
import { terrain } from './sea.mjs'
import { creature, tower, snowflake } from './actors.mjs'
let landscape
const rand = rng(1872)
const ripples = Array.from({ length: 240 }, () => ({
  d: rand() * (end - 160) + 50,
  y: (rand() - 0.5) * 105,
  s: rand() + 0.25,
  t: rand() * tau,
}))
export function sea(time, dusk) {
  if (!landscape) landscape = surface(1280, 900, 1.6, terrain)
  c.drawImage(landscape, 0, 0, 1280, 900)
  for (const r of ripples) {
    let t = (r.t + time * 0.9) % tau,
      delta = Math.sin(t),
      p = pos(r.d + delta * 7),
      q = pos(r.d + delta * 7 + 4)
    let a = Math.atan2(q.y - p.y, q.x - p.x)
    const x = p.x - r.y * Math.sin(a),
      y = p.y + r.y * Math.cos(a)
    start(x, y, r.s)
    alpha((1 + delta) * 0.27)
    if (Math.abs(r.y) > 35) {
      shape('M-10 0 q6 -4 10 -1 t11 0', null, '#e1ffff', 1.8)
    } else if (r.t > 4.9) {
      star(0, 0, 4, '#ffffff', null, 0, 4, 0.25)
    } else oval(0, 0, 6, 1.3, '#90ffff')
    stop()
  }
  for (let i = 0; i < 3; i++) {
    let p = pos(end - ((time * 37 + i * 1090) % end))
    const f = pos(end - ((time * 37 + i * 1090) % end) - 12)
    start(p.x, p.y, 0.88, Math.atan2(f.y - p.y, f.x - p.x))
    alpha(0.29)
    for (let j = 0; j < 6; j++) {
      start(18 * Math.sin(2 * j) + Math.sin(time * 4 + j) * 4, 14 * Math.cos(j * 3.4) + j * 3, 0.5 + j * 0.1)
      oval(0, 0, 9, 3, '#005487')
      poly([-6, 0, -14, -4, -14, 4], '#005487')
      stop()
    }
    stop()
  }
  // Dusk closes in on the final approach.
  if (dusk) {
    start()
    alpha(dusk)
    box(0, 0, 1280, 900, 0, grad(0, 0, 1020, 960, '#ff934434', '#56279839', '#10167459'))
    const shade = c.createRadialGradient(619, 415, 322, 619, 415, 795)
    shade.addColorStop(0, '#38125a00')
    shade.addColorStop(1, '#1d0a505d')
    box(0, 0, 1280, 900, 0, shade)
    glow(1211, 597, 162, '#ffe04780')
    stop()
  }
  // Rotating light and two marker buoys at the harbor mouth.
  start(1211, 597)
  c.rotate(time * 0.72)
  if (dusk) {
    start()
    alpha(dusk)
    shape('M0 0 L-655 -91 -655 91Z', grad(0, 0, -655, 0, '#fff8aaad', '#ffffb300'))
    stop()
  }
  shape('M0 0 L-260 -48 -260 48Z', grad(0, 0, -260, 0, '#fffaafa0', '#fffc9000'))
  stop()
  glow(1211, 597, 47, '#ffef73cc')
  for (let s of [-1, 1]) {
    start(110, 223 + s * 48 + Math.sin(time * 3 + s) * 2, 1, Math.sin(time * 2 + s) * 0.08)
    oval(0, 2, 13, 6, null, '#d1fff899')
    oval(0, 0, 9, 4, '#b33435', ink)
    box(-5, -14, 10, 14, 3, '#ff5140', ink)
    box(-5, -9, 10, 4, 0, 'white')
    dot(0, -15, 4, '#ffa422', ink, 1.5)
    if (Math.sin(time * 5) > 0) glow(0, -15, 13, '#fffa89')
    stop()
  }
}
export function range(t, preview, g, time) {
  const r = radius(t),
    col = byId[t.id].color
  start(t.x, t.y)
  dot(0, 0, r, col + '38', ink + '77', 4)
  c.setLineDash([8, 6])
  dot(0, 0, r, null, '#fff7da', 2.5)
  stop()
  // Highlight covered parts of the route and nearby fire-rate links.
  for (let d = 50; d < end; d += 17) {
    const q = pos(d)
    if ((t.x - q.x) ** 2 + (t.y - q.y) ** 2 <= r * r) dot(q.x, q.y, 3.4, '#ffeb58', '#664222ad', 1)
  }
  for (const n of g.towers) {
    if (n === t) continue
    const d = (n.x - t.x) ** 2 + (n.y - t.y) ** 2
    if (
      (t.id === 'sonar' && t.path !== 1 && d <= r * r) ||
      (n.id === 'sonar' && n.path === 0 && d <= radius(n) ** 2)
    ) {
      start()
      c.setLineDash([5, 7])
      c.lineDashOffset = -time * 23
      poly([t.x, t.y - 5, n.x, n.y - 5], null, '#fff0f7', 3)
      oval(n.x, n.y - 4, 41, 27, null, '#ff7bc6', 4)
      stop()
    }
  }
  if (preview) {
    start()
    alpha(0.78)
    tower(t, t.x, t.y, 1, -0.65)
    stop()
  }
}
export function defenses(g, time, ui) {
  for (const t of g.towers) {
    const { x, y } = t,
      actual = byId[t.id]
    if (ui.selected?.x === x && ui.selected.y === y) oval(x, y - 4, 43, 32, '#fff69499', '#ffed55', 4)
    if (t.boost) arc(x, y - 2, 38, time * 3, time * 3 + 2, '#ffd0e5', 4)
    const dt = g.clock - t.last
    const recoil = dt <= 4 ? (1 - dt / 5) * 6 : 0
    const bounce = Math.max(0, (ui.bounce[x + ',' + y] || 0) - time)
    tower(t, x, y, 1 + Math.sin(bounce * 10) * 0.16, t.angle, time, recoil)
    if (g.running && t.cd > 4 && actual.delay > 10) {
      box(x - 14, y + 20, 28, 4, 2, ink)
      box(x - 13, y + 21, 26 * (1 - Math.min(1, t.cd / actual.delay)), 2, 1, actual.color)
    }
  }
}
// Lane offsets affect only the illustration. Ranges and area effects use channel center.
export function enemyPos(e, time, subtick = 0) {
  const f = e.id === 'r',
    boss = e.id === 'k'
  const i = e.num,
    offset = boss ? 0 : (((i * 5) % 7) - 3) * 8
  const d = e.d + (e.freeze ? 0 : (e.speed * (e.slow ? (boss ? 0.84 : 0.64) : 1) * subtick) / 30)
  const a = pos(d + 13),
    b = pos(d - 13),
    p = pos(d)
  const angle = Math.atan2(a.y - b.y, a.x - b.x)
  const s = boss ? 1.1 : e.id === 'f' ? 0.52 : e.id === 'd' ? 0.75 : e.id === 'b' ? 0.94 : 0.87
  const x = p.x - Math.sin(angle) * offset
  const y = p.y + Math.cos(angle) * offset - (boss ? 12 : f ? 15 : 7) + Math.sin(time * 5 + i) * 2
  return { x, y, s, angle }
}
export function swarm(g, time, subtick) {
  const bars = []
  const ordered = g.enemies.map((e) => ({ e, ...enemyPos(e, time, subtick) })).sort((a, b) => a.y - b.y)
  for (const { e, x, y, s, angle } of ordered) {
    const boss = e.id === 'k',
      r = boss ? 50 : 21,
      danger = e.d > end - 480
    start(x, y, s)
    if (e.id !== 'r') {
      start(0, 8, 1, angle)
      for (let j of [-1, 1]) {
        start(-r * 0.68, 0, 1, 0, j)
        shape('M15 11 Q2 23 -26 20 Q-6 19 15 11', '#dbffffc9')
        dot(-22 - Math.sin(e.age * 0.17) * 5, 14, 2.3, '#ffffffe0')
        stop()
      }
      stop()
    }
    oval(2, e.id === 'r' ? 28 : 10, r + 1, r * 0.62, '#023f7366')
    if (e.mark) {
      oval(0, 6, r + 5, r * 0.83, null, '#ff97d0', 2.5)
      if (!boss) poly([-6, -31, 0, -26, 6, -31], null, '#ffaddb', 3)
    }
    if (e.hide) {
      oval(0, 5, r, r * 0.63, null, '#5ff8ff', 1.4)
      alpha(0.42)
    }
    if (e.freeze) {
      star(0, 0, r * 1.6, '#97fcffbc', '#dfffff', 2, 8, 0.7)
    }
    if (e.slow) oval(0, 6, r + 2, r * 0.64, '#77f5ffa8', '#d8fcff', 1.5)
    if (e.poison) {
      for (let i = 0; i < 3; i++) {
        let t = (time + i * 0.4) % 1
        dot(i * 20 - 20, -t * 27, 4 - t * 3, '#bcff3a', '#76b735', 1)
      }
    }
    creature(e.id, 0, 0, 1, Math.cos(angle) < 0, e.freeze ? 0 : time + e.num)
    if (g.clock - e.flash < 2) glow(0, 0, r, '#fff5b793')
    if (e.bleed) shape('M16 3 Q6 15 16 16 Q24 14 16 3Z', '#fa3e3d', white, 1)
    if (e.slow) snowflake(-r + 1, -11, 6, white)
    stop()
    if ((e.hp < e.max || danger || boss) && (!e.hide || danger))
      bars.push({ e, x, y: y - (boss ? 73 : e.id === 'b' ? 31 : 25) * s, boss, danger })
  }
  for (const { e, x, y, boss, danger } of bars) {
    let w = boss ? 92 : e.id === 'f' ? 16 : 26,
      h = boss ? 9 : 4,
      v = e.hp / e.max
    box(x - w / 2 - 1, y - 1, w + 2, h + 2, 4, ink, danger ? '#ff5842' : null, 2)
    box(
      x - w / 2,
      y,
      w * v,
      h,
      3,
      e.poison ? '#cbff35' : v > 0.55 ? '#5af67b' : v > 0.23 ? '#ffbd2e' : '#fe584e',
    )
    if (danger && Math.sin(time * 10) > -0.3) print('!', x + w / 2 + 7, y, 18, '#ff5535', ink, 3)
  }
}
const white = '#ffffff'
export function zones(g, time) {
  for (const z of g.zones) {
    start(z.x, z.y)
    alpha(Math.min(1, z.age / 15))
    glow(0, 0, 75, '#ff5d1a92', '#ff5b0010')
    for (let i = 0; i < 13; i++) {
      let t = (time * 1.8 + i * 0.18) % 1
      start(
        Math.sin(i * 17.1) * 48 + Math.sin(time * 9 + i) * 8,
        Math.cos(i * 12.7) * 48 - t * 20,
        0.36 + 0.56 * (1 - t),
      )
      shape('M0 0 Q-10 -5 0 -19 Q0 -12 6 -9 L7 -13 Q12 0 0 0', '#ff7c26', '#ffb32d', 1)
      oval(0, -4, 2.7, 5, '#fff88a')
      stop()
    }
    stop()
  }
}
export function puff(effects, kind, t, e, n, time) {
  const origin = t ? { x: t.x, y: t.y - 30 } : null
  const p = e?.num != null ? enemyPos(e, time) : e
  const x = p.x,
    y = p.y
  let duration = {
    arc: 0.23,
    bolt: 0.13,
    boom: 0.36,
    snow: 0.32,
    dart: 0.19,
    pop: 0.38,
    heal: 0.65,
    leak: 1.35,
    pulse: 0.68,
    burst: 0.42,
    spark: 0.29,
    build: 0.6,
  }[kind]
  if (kind === 'pop' && e.id === 'k') {
    effects.push({ kind: 'treasure', origin, x, y, data: 26, time, duration: 1.12 })
  }
  let data = kind === 'arc' ? n.map((q) => enemyPos(q, time)) : n
  effects.push({ kind, origin, x, y, data, time, duration })
}
export function drawFx(effects, time) {
  for (const fx of effects) {
    const { kind, origin: o, x, y, data: n, time: t, duration } = fx
    const u = (time - t) / duration
    if (u >= 1) continue
    start()
    alpha(1 - u * u)
    if (kind === 'arc') {
      let p = o
      for (const q of n) {
        let pts = [p.x, p.y]
        for (let i = 1; i < 6; i++) {
          pts.push(
            p.x + ((q.x - p.x) * i) / 6 + Math.sin(i * 37 + t * 11 + Math.floor(u * 3) * 6.9) * 11,
            p.y + ((q.y - p.y) * i) / 6 + Math.cos(i * 23 + t * 47 + Math.floor(u * 3) * 2.7) * 11,
          )
        }
        pts.push(q.x, q.y)
        poly(pts, null, '#872dff70', 12)
        poly(pts, null, '#d892ff', 6)
        poly(pts, null, '#fdf4ff', 2.7)
        glow(q.x, q.y, 25, '#ed70ff')
        p = q
      }
    }
    if (kind === 'bolt' || kind === 'dart' || kind === 'boom' || kind === 'snow') {
      let color =
        kind === 'bolt' ? '#ffb019' : kind === 'snow' ? '#7bfaff' : kind === 'dart' ? '#8dff40' : '#ff623c'
      let v = Math.min(1, u * 2 + 0.16)
      const ax = o.x + (x - o.x) * v,
        ay = o.y + (y - o.y) * v
      let m = kind === 'snow' || kind === 'dart' ? 0 : Math.min(1, u * 1.4)
      let pts = [o.x + (x - o.x) * m, o.y + (y - o.y) * m, ax, ay]
      if (kind !== 'boom' || u < 0.48) {
        poly(pts, null, color + '77', 8)
        poly(pts, null, '#ffffdb', 2.5)
        dot(ax, ay, kind === 'boom' ? 7 : 4, kind === 'boom' ? ink : color, white, 1.8)
        glow(x, y, 34 * (1 - u), color)
      }
      if (kind === 'bolt' || kind === 'boom') {
        star(
          o.x + (x - o.x) * 0.23,
          o.y + (y - o.y) * 0.23,
          16 * (1 - u),
          '#ffe131',
          '#fff195',
          1,
          7,
          0.54,
          u,
        )
      }
    }
    start(x, y)
    if (kind === 'pulse') {
      const r = n * (1 - (1 - u) ** 2)
      oval(0, 20, r, r, '#ff79c518', '#ff92dace', 3)
      dot(0, 20, r * 0.84, null, '#ffdeec9a', 1.8)
    }
    if (kind === 'treasure') {
      print('+26', 0, -43 - u * 50, 31, '#ffe45e', ink, 5)
      for (let j = 0; j < 15; j++) {
        const a = (j * tau) / 15 + t,
          r = 123 * u
        let xx = r * Math.cos(a),
          yy = r * 0.65 * Math.sin(a) - 180 * u * (1 - u)
        star(xx, yy, 11 - u * 5, '#fcda38', '#fffb94', 1.5, 5, 0.6, u * 4)
      }
    }
    if (kind === 'leak') print('−' + n + ' ♥', -20, -55 - u * 50, 32, '#ff5147', '#401126', 5)
    if (kind === 'heal') {
      dot(0, 0, u * 130, '#9fff7722', '#5be882', 3)
      for (let i = 0; i < 6; i++)
        print('+', Math.sin(i * 4) * 45, Math.cos(i * 4) * 45 - u * 35, 26, '#bfff79', '#147257', 3)
    }
    if (kind === 'snow' || kind === 'burst' || (kind === 'dart' && n)) {
      let r = kind === 'burst' ? 84 : 60,
        ic = kind === 'snow' || (kind === 'burst' && n)
      dot(0, 0, r * u, ic ? '#80deff55' : '#97ff4a55', ic ? '#d4ffff' : '#abfa51', 2)
      for (let i = 0; i < 6; i++) {
        let a = (i * tau) / 6 + t
        if (ic) snowflake(Math.sin(a) * r * u, Math.cos(a) * r * u, n ? 10 : 5, white)
        else dot(Math.sin(a) * r * u, Math.cos(a) * r * u, 5, '#a6ff38')
      }
    }
    if (kind === 'boom' || kind === 'spark') {
      let r = n || 41
      if (kind === 'boom') {
        dot(0, 0, r * u, '#ffa12929', '#ffdc79', 3)
        star(0, 0, r * 0.6 * (1 - u), '#ff6f1d', '#fff172', 3, 10, 0.56, t)
        dot(0, 0, r * 0.28 * (1 - u), '#fffbad')
      }
      for (let i = 0; i < 8; i++) {
        let a = (i * tau) / 8 + t,
          v = r * u * (0.8 + 0.18 * Math.cos(i * 12))
        oval(Math.sin(a) * v, Math.cos(a) * v, 4, 9, '#ffcc41', '#ff7736', 1.4, -a)
      }
    }
    if (kind === 'pop' || kind === 'build') {
      for (let i = 0; i < 8; i++) {
        let a = (i * tau) / 8 + t,
          r = u * (kind === 'build' ? 59 : 35)
        let x = Math.sin(a) * r,
          y = Math.cos(a) * r - u * (1 - u) * 100
        if (i % 3 === 0 || kind === 'build')
          star(x, y, 8 * (1 - u) + 3, '#fff569', '#ff9c18', 1.3, 4, 0.42, u)
        else dot(x, y, 3 * (1 - u) + 1.5, '#88e9ff', '#ffffff', 1.3)
      }
    }
    stop()
    stop()
  }
}
