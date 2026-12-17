import { car } from './car'
import { type Ctx, halo, lin, rng, circle, sparkle, sun, palm, poly, gradient } from './paint'
import { type Point, clamp } from './table'

export function skyline(c: Ctx, x: number, y: number, width: number, h: number, seed: number, power = 1) {
  const rand = rng(seed)
  c.save()
  c.translate(x, y)
  c.globalAlpha *= power
  for (let layer = 0; layer < 3; layer++) {
    for (let i = -width / 2; i < width / 2;) {
      const w = (0.045 + rand() * 0.18) * h,
        H = (0.1 + rand() ** 2 * 0.81) * h * (1 - layer * 0.27)
      const hue = layer === 0 ? '#53205e' : layer === 1 ? '#220f4a' : '#0d0829'
      c.fillStyle = hue
      c.fillRect(i, -H, w, H + 2)
      if (rand() > 0.45) {
        c.fillRect(i + w * 0.15, -H - w * 0.19, w * 0.7, w * 0.2)
        if (rand() > 0.5) {
          c.fillRect(i + w * 0.5, -H - w * 0.8, w * 0.04, w)
          circle(c, i + w * 0.51, -H - w * 0.8, 0.009 * h, '#ff68bc')
        }
      }
      c.fillStyle = rand() > 0.5 ? '#ff389c' : '#a76dff'
      c.fillRect(i, -H, 1, H)
      for (let k = i + 2; k < i + w - 2; k += h * 0.035)
        for (let j = -H + 4; j < 0; j += h * 0.043)
          if (rand() > 0.8) {
            c.fillStyle = rand() > 0.65 ? '#ffa190' : '#ce51bf'
            c.fillRect(k, j, h * 0.015, h * 0.011)
          }
      i += w + rand() * w * 0.42
    }
  }
  c.restore()
}

function mountains(c: Ctx, x: number, y: number, color: string, stroke: string, seed: number, h: number) {
  const rand = rng(seed)
  const points: Point[] = []
  for (let j = 0; j <= 100; j++) {
    const i = -600 + j * 12,
      scale = 0.3 + clamp(Math.abs(i) / 330, 0, 1)
    const peak =
      h * scale * (0.6 + 0.17 * Math.sin(i * 0.045 + seed) + 0.18 * Math.cos(i * 0.022) + rand() * 0.12)
    points.push([x + i, y - peak])
  }
  poly(c, [...points, [x + 600, y], [x - 600, y]], color)
  poly(c, points, undefined, stroke, 1.7)
  for (let j = 0; j < 99; j++) {
    const [u, v] = points[j]
    poly(
      c,
      [[u, v], points[j + 1], [u + (x - u) * rand() * 0.32, v + (y - v) * 0.63]],
      lin(c, u, v, u, y, stroke + '44', color + '00'),
    )
  }
}
function drawScene(c: Ctx, w: number, left: number, right: number) {
  const rand = rng(732)
  const vx = left + 34,
    vy = 755
  c.fillStyle = lin(
    c,
    0,
    0,
    0,
    1080,
    '#05051c',
    [0.32, '#130b3d'],
    [0.59, '#32115f'],
    [0.75, '#130a30'],
    '#07041f',
  )
  c.fillRect(0, 0, w, 1080)
  halo(c, vx, 657, 665, '#6c1fff', 0.46)
  halo(c, right + 227, 640, 680, '#371178', 0.6)
  halo(c, vx, 723, 620, '#fe1460', 0.88, 0.58)
  for (let i = 0; i < w * 0.55; i++) {
    const x = rand() * w,
      y = rand() * 715
    c.globalAlpha = rand() * 0.83
    circle(c, x, y, 0.33 + rand() ** 4 * 1.04, ['#ffccea', '#9becff', '#d7b6ff'][i % 3])
    if (i % 40 === 0) sparkle(c, x, y, 1 + rand() * 3, '#b672ee')
  }
  c.globalAlpha = 1
  halo(c, vx, 604, 330, '#ff5525', 0.77)
  sun(c, vx, 624, 160)
  halo(c, vx, 572, 216, '#ff7b11', 0.32)
  for (let j = 0; j < 190; j++) {
    const x = rand() * 900 - 150,
      y = rand() * 232 + 484
    c.fillStyle = lin(c, x - 120, y, x + 120, y, '#dd377500', '#ff607641', '#fe953e00')
    c.fillRect(x - 120, y, 140 + rand() * 130, rand() * 2.7)
  }
  mountains(c, vx, vy, '#801862', '#ff79aa', 44, 163)
  mountains(c, vx, vy, '#461258', '#e43b97', 61, 129)
  mountains(c, vx, vy, '#220e47', '#a93aaf', 54, 94)
  skyline(c, vx, vy, 1024, 119, 204)
  skyline(c, right, 850, 1280, 181, 149, 0.7)
  halo(c, vx, vy, 480, '#ff156a', 0.6, 0.075)
  halo(c, vx, vy, 180, '#ffa65b', 1, 0.36)
  c.fillStyle = lin(c, 0, vy, 0, 1080, '#590e62', '#250b50', '#0c0626', '#040215')
  c.fillRect(-1, vy, Math.min(w, left + 612), 330)
  c.fillStyle = lin(c, 0, 850, 0, 1080, '#230949', '#0b0425', '#050317')
  c.fillRect(w / 2, 850, w / 2, 232)
  for (const [u, v] of [
    [vx, vy],
    [right + 180, 850],
  ]) {
    c.save()
    c.beginPath()
    c.rect(u - 575, v, 1200, 440)
    c.clip()
    halo(c, u, v, 599, u === vx ? '#ff0a75' : '#a21bff', 0.52, 0.25)
    const col = u === vx ? '#ff40bc' : '#6c43df'
    for (let i = -17; i <= 17; i++) {
      poly(
        c,
        [
          [u, v],
          [u + i * 210, 1120],
        ],
        undefined,
        col + '7c',
        1.6,
      )
    }
    for (let i = 0; i < 15; i++) {
      const t = Math.pow(1.35, i) * 5
      poly(
        c,
        [
          [u - 700, v + t],
          [u + 800, v + t],
        ],
        undefined,
        col + '83',
        1.5,
      )
    }
    c.restore()
  }
  poly(
    c,
    [
      [vx - 40, vy],
      [vx + 40, vy],
      [vx + 574, 1090],
      [vx - 1020, 1090],
    ],
    lin(c, 0, vy, 0, 1080, '#c61668', '#370d4c', '#241043', '#07051b'),
  )
  for (let i = 0; i < 640; i++) {
    const y = rand() * 320
    const x = vx + rand() * (80 + y * 3.5) - 40 - y * 2
    c.fillStyle = rand() > 0.5 ? '#e1397b26' : '#1a133e4f'
    c.fillRect(x, vy + y, rand() * 140, rand() * 1.4)
  }
  for (const j of [-3.17, -2.85, -1.5, 0.65, 1.45, 1.58]) {
    const color = Math.abs(j) < 1.55 ? '#e45dbf' : '#ff0b9c'
    const X = vx + 16 * j
    poly(
      c,
      [
        [X, vy],
        [X + j * 320, 1075],
        [X + j * 320 + 16, 1075],
      ],
      lin(c, 0, vy, 0, 1080, '#ffbfac', color, color + '00'),
    )
  }
  for (const [x, h, d] of [
    [-327, 1.44, 53],
    [-230, 0.65, -29],
    [-175, 0.4, -17],
    [307, 1.02, -48],
    [237, 0.48, 20],
    [165, 0.33, 0],
  ]) {
    palm(c, vx + x, vy + 9, h, d, Math.round(x))
  }
  halo(c, vx, vy + 2, 390, '#ff1851', 0.92, 0.017)
  halo(c, vx, vy + 2, 172, '#ff9747', 1, 0.031)
  c.save()
  const carScale = clamp(left / 288, 0.66, 1)
  c.translate(left - 230 * carScale, 738)
  c.scale(0.81 * carScale, 0.81 * carScale)
  for (const x of [65, 266]) {
    halo(c, x, 229, 58, '#fe1143', 0.51, 2.1)
    for (let i = 0; i < 120; i++) {
      c.fillStyle = i % 2 ? '#f91c535f' : '#ff32723e'
      c.fillRect(x + rand() * 56 - 22, 190 + rand() ** 2 * 133, rand() * 54, rand() * 3)
    }
  }
  car(c)
  c.restore()
  // Fade the scenery behind the score glass.
  c.fillStyle = gradient(c.createRadialGradient(right, 420, 0, right, 451, 645), [
    '#06031dfc',
    '#080526ec',
    '#0d052588',
    '#09032100',
  ])
  c.fillRect(w / 2, 0, w / 2, 1080)
  c.fillStyle = lin(c, 0, 910, 0, 1080, '#05021a00', '#0402188a')
  c.fillRect(0, 910, w, 172)
}
export function background(base: HTMLCanvasElement) {
  const resize = () => {
    const res = clamp(window.devicePixelRatio, 1, 2)
    base.width = Math.round(window.innerWidth * res)
    base.height = Math.round(window.innerHeight * res)
    const s = base.height / 1080,
      w = base.width / s
    const left = (w - 674) / 4,
      right = w - left
    const b = base.getContext('2d')!
    b.scale(s, s)
    b.lineCap = b.lineJoin = 'round'
    drawScene(b, w, left, right)
  }
  resize()
  return { resize }
}
