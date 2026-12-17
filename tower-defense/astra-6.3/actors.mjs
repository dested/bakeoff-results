import { c, tau, ink, start, stop, shape, poly, oval, dot, arc, box, vert, star, surface } from './draw.mjs'
import { byId } from './sim.mjs'
const white = '#fffde4',
  dark = '#17263c'
function bolt(x, y, r = 3) {
  dot(x, y, r, '#92afbb', ink, 1.5)
  dot(x - 1, y - 1, r * 0.43, white)
}
export function skullIcon(x, y, s) {
  start(x, y, s)
  shape('M-7 7 L-8 3 Q-13 1 -11 -6 Q-10 -12 0 -12 Q10 -12 11 -6 Q13 1 8 3 L7 7Z', white, ink, 1.6)
  oval(-5, -3, 3.5, 2.8, ink, null, 0, 0.45)
  oval(5, -3, 3.5, 2.8, ink, null, 0, -0.45)
  box(-3, 4, 2, 4, 1, ink)
  box(1, 4, 2, 4, 1, ink)
  stop()
}
function base(color, l, b) {
  const rim = ['#a25c30', '#85c7d8', '#ffbd21'][l - 1]
  oval(3, 2, 43, 25, '#55242255')
  oval(0, -4, 37, 24, '#28384c', ink, 3)
  for (let i of [-27, -15, 15, 27]) {
    box(i - 4, 2 - i * i * 0.01, 8, 14, 2, rim, ink, 2)
  }
  oval(0, -10, 37, 23, rim, ink, 3)
  oval(0, -13, 32, 20, '#354858', ink, 2)
  oval(0, -13, 28, 16, color, ink, 2)
  for (let i of [-1, 1]) {
    if (l >= 2) {
      start(i * 25, -14, i, 0, 1)
      shape('M-5 6 L3 4 13 -18 13 1 7 10 -4 12Z', rim, ink, 2.5)
      if (l === 3) shape('M-2 4 L6 -16 8 -7 4 3Z', '#fff494', ink, 2)
      stop()
    }
    bolt(i * 24, 2, 2.6)
  }
  box(-13, 6, 26, 12, 5, '#1a3344', ink, 2)
  for (let i = 0; i < l; i++)
    star((i - (l - 1) / 2) * 8, 12, 4.6, b ? '#8ffeff' : '#fff039', null, 0, b ? 4 : 5, 0.55, b ? 0.78 : 0)
}
function barrel(x, y, len, w, color, cannon, l, b) {
  start(x, y)
  let metal = vert(-w, 2 * w, '#76a2ba', '#404e62', '#18253b')
  const rim = l === 3 ? '#ffbe21' : '#a8ccd5'
  box(-4, -w, len + 4, w * 2, 4, metal, ink, 3)
  box(3, -w + 3, len - 4, w * 0.27, 3, '#e4ffff99')
  for (let i of [len * 0.35, len * 0.6]) {
    box(i - 3, -w - 1, 5, w * 2 + 2, 2, cannon ? rim : color, ink, 1.6)
  }
  box(len - 6, -w - 3, 11, w * 2 + 6, 3, cannon ? rim : '#42536b', ink, 2.5)
  box(len - 5, -w, 8, 3, 1, white)
  oval(len + 4, 0, w * 0.54 + 1, w + 3, rim, ink, 2.5)
  oval(len + 5, 0, w * 0.4, w - 1, dark, ink, 1.5)
  if (!cannon) oval(len + 5, 0, w * 0.24, w * 0.5, b ? '#77f5fa' : '#ffae26')
  stop()
}
function gun(color, l, b, a, recoil, cannon) {
  const left = Math.cos(a) < 0
  const angle = left ? Math.atan2(Math.sin(a), -Math.cos(a)) : a
  const lit = cannon ? '#ff6634' : '#ffde35',
    shadow = cannon ? '#a12437' : '#eb7d19'
  start(-Math.cos(a) * recoil, -26 - Math.sin(a) * recoil, left ? -1 : 1, 0, 1)
  const up = angle < 0
  const length = 29 + 8 * Math.abs(Math.cos(a))
  const tube = () => {
    start(0, -3, 1, angle * 0.85)
    if (!cannon && l > 1 && !b) barrel(0, -9, length - 2, 5, color, false, l, b)
    barrel(0, !cannon && l > 1 && !b ? 5 : 0, length, cannon ? 14 : 8, color, cannon, l, b)
    if (l >= 2 && b) poly([14, -13, 27, -25, 25, -10], cannon ? '#e13428' : '#7eebf8', ink, 2)
    stop()
  }
  box(-29, -14, 14, 28, 5, vert(-14, 28, '#c3eff4', '#45667d', '#2e3c51'), ink, 3)
  for (let j of [-7, 0, 7]) box(-31, j - 2, 9, 4, 1, ink)
  if (up) tube()
  oval(0, -2, 24, 22, vert(-22, 42, lit, color, shadow), ink, 3)
  arc(-2, -4, 16, -2.85, -1.4, white, 3)
  if (l === 3) {
    box(-22, -23, 25, 8, 3, '#ffc22b', ink, 2.4)
    for (let i = -16; i <= 0; i += 7) dot(i, -20, 1.4, white)
  }
  if (!up) tube()
  if (cannon) {
    dot(-7, 2, 14, '#302f42', ink, 2)
    skullIcon(-7, 4, 0.92)
  } else {
    box(-21, -6, 26, 20, 5, '#f9b224', ink, 2)
    for (let i = -17; i <= -3; i += 7) poly([i, -3, i + 4, -3, i + 1, 11, i - 3, 11], '#313141')
    bolt(-12, -11)
  }
  stop()
}
export function snowflake(x, y, r, col, w = 2) {
  start(x, y, r / 10)
  for (let i = 0; i < 6; i++) {
    poly([0, 0, 0, -10], null, col, w)
    poly([3, -7, 0, -5, -3, -7], null, col, w * 0.8)
    c.rotate(tau / 6)
  }
  stop()
}
function crystal(x, y, s, r, b) {
  start(x, y, s, r)
  shape(
    'M0 0 L-13 -14 -10 -33 0 -48 12 -28 13 -12Z',
    vert(-48, 48, '#f2ffff', '#40e8ff', '#2162bc'),
    ink,
    2.8,
  )
  poly([0, -3, -10, -14, -8, -31, -1, -43, -4, -20], '#b5fbff')
  poly([0, -4, 10, -13, 9, -27, 3, -22], b ? '#7d90ff' : '#188bd3')
  poly([-8, -31, -3, -22, 8, -28, 0, -41], '#e3ffff')
  stop()
}
function frost(l, b, time, recoil) {
  oval(0, -17, 24, 14, '#245c9c', ink, 3)
  for (let i of [-1, 1]) {
    if (l > 1) crystal(i * 15, -21, 0.57, i * 0.32, b)
    crystal(i * 10, -12, 0.75, i * 0.78, b)
  }
  crystal(0, -14 - recoil * 0.6 + Math.sin(time * 3) * 2, 1.06, 0, b)
  dot(0, -17, 12, '#258ac8', ink, 2)
  snowflake(0, -17, 9, white)
  star(-7, -45, 4 + Math.sin(time * 5) * 2, white, null, 0, 4, 0.28)
}
function tesla(l, b, time, recoil) {
  const trim = l === 3 ? '#ffe331' : '#ef8540'
  box(-11, -46, 22, 34, 4, '#5b3d85', ink, 3)
  for (let i = 0; i < 3; i++) {
    oval(0, -19 - i * 8, 21 - i * 2, 6, vert(-25 - i * 8, 11, trim, '#be522f'), ink, 2.4)
    oval(-9, -20 - i * 8, 5, 1.4, white)
  }
  for (let s of [-1, 1]) {
    if (l > 1) {
      poly([s * 19, -16, s * 26, -25, s * 25, -40], null, ink, 7)
      poly([s * 19, -16, s * 26, -25, s * 25, -40], null, trim, 3)
      dot(s * 25, -42, 5, '#dd92ff', ink, 2)
    }
    poly([s * 8, -50, s * 21, -52 + Math.sin(time * 19) * 3, s * 17, -46, s * 28, -43], null, '#f5baff', 2)
  }
  start(0, -48, 1 + recoil * 0.015)
  dot(0, 0, 17, vert(-16, 32, '#ebbdff', '#a43aff', '#5825b7'), ink, 3)
  arc(0, 0, 13, 0.7, 2.3, '#8737f3', 2)
  poly([2, -12, -8, 2, -1, 2, -4, 12, 8, -3, 2, -3], white)
  oval(-8, -8, 4, 2.6, '#ffffff', null, 0, -0.6)
  stop()
}
function venom(l, b, time, recoil) {
  for (let s of [-1, 1]) {
    let p = [s * 7, -18, s * 23, -17, s * 28, -25, s * 28, -35]
    poly(p, null, ink, 10)
    poly(p, null, '#46935a', 5)
    box(s * 28 - 5, -39, 10, 6, 2, '#ede137', ink)
    dot(s * 28, -44 - 5 * Math.sin(time * 4 + s * 2), 3, '#ccfd54', '#34682e', 1.5)
  }
  shape(
    'M-20 -27 Q-21 -42 -10 -45 L-10 -55 10 -55 10 -45 Q22 -40 20 -26 L18 -16 Q0 -6 -18 -16Z',
    '#b7fff0',
    ink,
    3,
  )
  shape(
    'M-17 -32 Q-10 -37 1 -32 T17 -32 L16 -18 Q0 -10 -16 -18Z',
    vert(-35, 24, '#cff93c', '#43c124', '#159759'),
  )
  box(-14, -59, 28, 10, 3, l > 1 ? '#ffbd28' : '#678da0', ink, 3)
  box(-10, -56, 14, 3, 1, '#fffccc')
  oval(-12, -34, 3, 7, '#fdfff2')
  for (let i = 0; i < 3; i++) dot(4 + i * 4, -21 - ((time * 13 + i * 7) % 18), 2, '#ffffa6')
  box(-22, -22, 44, 12, 5, '#295859', ink, 2)
  dot(0, -22, 12, '#274047', ink)
  skullIcon(0, -21, 0.87)
  if (l > 1) for (let i of [-17, 17]) bolt(i, -16)
}
function dish(l, b, a, recoil) {
  oval(0, -17, 21, 13, '#da477a', ink, 3)
  box(-9, -37, 18, 24, 4, '#526b80', ink, 3)
  dot(0, -20, 6, '#fada59', ink, 2)
  start(0, -37, Math.cos(a) < 0 ? -1 : 1, 0, 1)
  start(0, recoil * 0.5, 1, 0.74)
  shape('M-28 -2 Q-26 24 0 24 Q29 22 28 -2Z', vert(0, 25, '#fcbad1', '#f64c8f', '#992e6d'), ink, 3)
  oval(0, -2, 29, 12, '#ffe8ca', ink, 3)
  oval(0, -2, 23, 8, l === 3 ? '#ffbf29' : '#ed679f', '#ad3264', 1.6)
  poly([0, 2, 0, -20], null, ink, 7)
  poly([0, 2, 0, -20], null, '#c8ffff', 3)
  dot(0, -19, 6, '#ffa62a', ink, 2)
  dot(-1, -21, 2, white)
  for (let i = 0; i < (l > 1 ? 2 : 1); i++) {
    arc(0, -17, 12 + i * 6, -2.4, -0.8, ink, 4)
    arc(0, -17, 12 + i * 6, -2.4, -0.8, '#ffbaca', 2.4)
  }
  stop()
  stop()
}
export function tower(t, x, y, s, a, time = 0, recoil = 0) {
  const { id, level: l = 1, path: b } = t,
    color = byId[id].color
  start(x, y, s)
  base(color, l, b)
  if (id === 'rivet' || id === 'powder') gun(color, l, b, a, recoil, id === 'powder')
  if (id === 'frost') frost(l, b, time, recoil)
  if (id === 'tesla') tesla(l, b, time, recoil)
  if (id === 'venom') venom(l, b, time, recoil)
  if (id === 'sonar') dish(l, b, a, recoil)
  stop()
}
function eyes(x, y, s, mean = true) {
  start(x, y, s)
  for (let i of [-1, 1]) {
    oval(i * 6, 0, 5.9, 6.5, white, dark, 1.7)
    oval(i * 4.5 + 1, 1.2, 2.8, 4, dark)
    dot(i * 4.5 + 2, 0, 1, 'white')
    if (mean) poly([i * 0.8, -4, i * 12, -8], null, dark, 3.3)
  }
  stop()
}
function crab(f, armor) {
  for (let i of [-1, 1]) {
    start(0, 0, i, 0, 1)
    for (let j = 0; j < 3; j++) {
      const p = [10, 3 + j * 3, 20 + j + f * 2, -1 + j * 5, 23 + f * 3, 3 + j * 6]
      poly(p, null, ink, 5)
      poly(p, null, '#ff6946', 2.5)
    }
    start(20, -7 + f * i * 3)
    shape('M-4 5 Q-12 -7 -1 -13 L2 -5 10 -12 Q17 3 6 6Z', armor ? '#7299b2' : '#ff4835', ink, 2.2)
    poly([-5, -3, -4, -8, -2, -4], '#ffe47f')
    stop()
    stop()
  }
  oval(0, 0, 19, 15, vert(-14, 29, '#ffad4c', '#ff4932', '#c92121'), ink, 2.5)
  oval(0, 10, 10, 4, '#ffbe74')
  eyes(0, -3, 1)
  if (armor) {
    shape(
      'M-23 -3 Q-26 -21 0 -24 Q21 -24 23 -3 L0 -7Z',
      vert(-24, 20, '#dae9df', '#80a4b7', '#486581'),
      ink,
      2.6,
    )
    box(-4, -25, 8, 18, 2, '#94b6c0', ink, 1.8)
    for (let j of [-16, -9, 9, 16]) bolt(j, -10, 2.3)
    poly([-12, 10, 0, 5, 12, 10, 0, 22], '#708a9d', ink, 2)
    poly([-7, 10, 0, 8, 0, 18], '#d4e6e5')
  }
}
function fish(f, puff) {
  start(-17, 0, 1, 0.4 * f)
  shape('M3 0 Q-7 -12 -15 -11 L-11 0 -15 10 Q-8 12 3 0', puff ? '#e46641' : '#ef8c24', ink, 2)
  stop()
  if (puff) {
    star(0, 0, 28, '#ffdc66', ink, 2, 11, 0.67, 0.1 + f * 0.12)
    dot(0, 0, 20, vert(-20, 40, '#ffdb53', '#f68142', '#ffc593'), ink, 2)
    for (let j of [-11, 0, 11]) dot(j - 2, -12 + Math.abs(j) * 0.3, 2, '#d65925')
  } else {
    poly([-11, -4, -13, -18, 3, -9], '#ff8a24', ink)
    oval(0, 0, 19, 12, vert(-11, 22, '#fff850', '#ffb500', '#fff293'), ink, 2.2)
    poly([-8, -9, -4, 0, -10, 8], null, '#ee762d', 3)
  }
  eyes(puff ? 3 : 8, -1, 0.83)
  if (puff) oval(8, 9, 4, 4, dark, '#ffeb9a', 2)
}
function ray(f) {
  for (let i of [-1, 1]) {
    start(0, 0, 1, 0, i)
    shape('M-12 7 Q-15 20 -29 26 Q5 27 15 4', vert(6, 18, '#2081b1', '#46dbea'), ink, 2.4)
    poly([-10, 16, -18, 23, 4, 12], '#baffff')
    stop()
  }
  shape('M-16 0 Q-25 -4 -37 4', null, ink, 3)
  oval(0, 0, 21, 13, vert(-12, 26, '#70ebff', '#399ade', '#1c598e'), ink, 2.4)
  eyes(8, -2, 0.88)
  for (let i of [-1, 1]) dot(-10, i * 5, 2, '#ceffef')
}
function jelly(f, inkling) {
  for (let i = -2; i <= 2; i++) {
    const p = [i * 6, 1, i * 7 + f * 3, 10, i * 6 - f * 2, 15 + ((i + 1) % 2) * 4, i * 6 + f * 3, 20]
    poly(p, null, ink, 5)
    poly(p, null, inkling ? '#b077ff' : '#ff76d8', 2.6)
  }
  if (inkling) {
    shape('M-17 5 Q-18 -7 0 -25 Q18 -9 17 5Z', vert(-25, 30, '#de97ff', '#6948db'), ink, 2.5)
    eyes(0, 0, 0.93)
  } else {
    shape(
      'M-21 3 Q-20 -21 0 -21 Q20 -20 21 3 Q15 9 10 5 Q5 10 0 5 Q-7 9 -11 5 Q-15 8 -21 3Z',
      vert(-21, 26, '#ffbbff', '#fa56b4', '#ca3483'),
      ink,
      2.3,
    )
    eyes(0, -2, 0.77, false)
    poly([1, -25, -6, -15, -1, -15, -3, -8, 7, -19, 2, -19], '#fff14d', ink, 1.3)
  }
}
function turtle(f) {
  for (let i of [-1, 1])
    for (let j of [-1, 1]) oval(i * 13, j * 14, 9, 5, '#93cc40', ink, 2, (0.8 + f * 0.4) * i * j)
  oval(18, 1, 11, 10, '#bbef51', ink, 2)
  eyes(21, 1, 0.65, false)
  oval(-4, 0, 21, 19, '#ffd963', ink, 2.5)
  oval(-5, -1, 18, 16, vert(-17, 32, '#6aef81', '#278c65'), ink, 2)
  box(-9, -13, 8, 23, 1, '#feffdc')
  box(-16, -6, 22, 8, 1, '#feffdc')
}
function chomp(f) {
  start(0, -10, 1, 0.035 * f)
  shape('M-31 -10 Q-45 -32 -33 -48 L-17 -30 -15 -6Z', '#4185ad', ink, 3)
  shape('M-22 11 Q-34 -25 -7 -30 Q22 -40 30 -12 L28 10Z', '#4795bc', ink, 3)
  shape('M-18 -24 L-28 -36 -16 -37 Q-3 -64 19 -39 L35 -42 26 -25Z', '#253345', ink, 3)
  poly([-17, -25, 7, -30, 25, -26], null, '#ffba23', 4)
  skullIcon(2, -37, 0.82)
  eyes(10, -15, 1.4)
  shape('M-6 -4 L31 -8 Q22 20 -6 -4Z', '#852838', ink, 2)
  for (let i = 0; i < 4; i++) poly([i * 7, -4 - i, i * 7 + 5, -4 - i, i * 7 + 4, 2 - i], white)
  for (let i of [-1, 1]) {
    oval(i * 38, 17, 14, 9, '#cd6d33', ink, 3)
    dot(i * 40, 14, 8, '#698699', ink, 2)
    dot(i * 40, 14, 4, dark)
  }
  shape('M-44 4 Q-19 14 43 2 L34 29 Q7 40 -32 32Z', '#9a4830', ink, 3)
  shape('M-43 5 Q-11 15 43 3 L40 11 Q-3 22 -40 12Z', '#ffc42c', ink, 2)
  poly([-33, 22, -4, 25, 33, 21], null, '#5a3029', 3)
  dot(5, 20, 12, '#2d3145', '#ffab25', 2)
  skullIcon(5, 22, 0.82)
  stop()
}
function paintCreature(id, x, y, scale, flip, time) {
  start(x, y, flip ? -scale : scale, 0, scale)
  const f = Math.sin(time * 9)
  if (id === 'c' || id === 'b') crab(f, id === 'b')
  if (id === 'p' || id === 'd' || id === 'f') fish(f, id === 'p')
  if (id === 's' || id === 'j') jelly(f, id === 's')
  if (id === 't') turtle(f)
  if (id === 'r') {
    c.scale(1, 0.9 + f * 0.18)
    ray(f)
  }
  if (id === 'k') chomp(f)
  stop()
}

// The limbs and fins have a sinusoidal stroke. Reuse frames across a pack.
const frames = new Map()
export function creature(id, x, y, scale, flip, time) {
  const index = Math.round(Math.sin(time * 9) * 7)
  let canvas = frames.get(id + index)
  const w = id === 'k' ? 120 : 80,
    h = id === 'k' ? 148 : 70
  if (!canvas) {
    canvas = surface(w, h, 1.8, () => paintCreature(id, w / 2, h / 2, 1, false, Math.asin(index / 7) / 9))
    frames.set(id + index, canvas)
  }
  start(x, y, flip ? -scale : scale, 0, scale)
  c.drawImage(canvas, -w / 2, -h / 2, w, h)
  stop()
}
