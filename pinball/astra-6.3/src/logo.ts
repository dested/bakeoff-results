import { type Ctx, glow, unglow, label, lin, path, curve, halo, PI, C, sparkle, poly } from './paint'

const drive = [
  'M 0 0 H 78 L 94 15 V 75 L 75 92 H 0 Z M 30 24 V 68 H 57 L 63 62 V 29 L 57 24 Z',
  'M 102 0 H 182 L 196 13 V 48 L 180 61 L 205 92 H 167 L 143 62 H 133 V 92 H 102 Z M 133 21 V 41 H 161 L 166 37 V 25 L 162 21 Z',
  'M 208 0 H 240 V 92 H 208 Z',
  'M 244 0 H 277 L 299 60 L 323 0 H 355 L 315 92 H 279 Z',
  'M 360 0 H 445 V 23 H 391 V 35 H 439 V 55 H 391 V 69 H 445 V 92 H 360 Z',
].join(' ')
export function wordmark(c: Ctx, x: number, y: number, size: number) {
  c.save()
  c.translate(x, y)
  c.scale(size / 480, size / 480)
  c.transform(1, 0, -0.22, 1, -212, -46)
  for (const [off, stroke, w] of [
    [7, '#06031a', 11],
    [7, '#7316cb', 6],
    [5, '#201154', 5],
    [0, '#14062f', 9],
    [0, '#ff35ab', 5.2],
  ] as const) {
    c.save()
    c.translate(0, off)
    path(c, drive, '#110320', stroke, w)
    c.restore()
  }
  const silver = lin(
    c,
    0,
    0,
    0,
    93,
    '#ffffff',
    [0.06, '#a9f7ff'],
    [0.24, '#83b5ff'],
    [0.455, '#eeeeff'],
    [0.47, '#fffaff'],
    [0.49, '#43339a'],
    [0.58, '#6944bb'],
    [0.79, '#f675df'],
    [0.97, '#ffcaed'],
    '#fff5fb',
  )
  c.fillStyle = silver
  c.fill(new Path2D(drive), 'evenodd')
  curve(c, drive, '#fbf5ff', 2.6)
  for (const [u, v] of [
    [2, 0],
    [154, 47],
    [326, 3],
    [440, 87],
  ])
    sparkle(c, u, v, 12, '#d4eaff')
  c.restore()
}
export function script(c: Ctx, x: number, y: number, size: number) {
  c.save()
  c.translate(x, y)
  c.rotate(-PI * 0.054)
  c.transform(1, 0, -0.09, 1, 0, 0)
  c.scale(size / 320, size / 320)
  const swash = 'M -168 75 Q -57 33 187 39 Q 124 42 100 52 Q -34 51 -168 75'
  glow(c, '#ff0062', 25)
  label(c, 'Night', 0, 4, 143, '#f06', 'Yellowtail', 400, '#f06', 8)
  unglow(c)
  label(c, 'Night', 0, 5, 143, '#c30056', 'Yellowtail', 400, '#390933', 9)
  path(c, swash, '#ff217f', '#7c0b54', 5)
  label(
    c,
    'Night',
    0,
    0,
    143,
    lin(c, 0, -64, 0, 53, '#ffb4f4', '#ff358f', '#fb0678'),
    'Yellowtail',
    400,
    '#ff268a',
    5,
  )
  path(c, swash, '#ff2287', '#ff479b', 1)
  curve(c, 'M -93 56 Q 27 34 187 39', '#ffeafe', 1.5)
  label(
    c,
    'Night',
    0,
    -1,
    143,
    lin(c, 0, -64, 0, 54, '#ffbee9', '#ff3487', '#ff0570'),
    'Yellowtail',
    400,
    '#ffefef',
    2.35,
  )
  sparkle(c, 64, -55, 12, '#ffcddf')
  c.restore()
}
export function title(el: HTMLCanvasElement) {
  el.width = 1240
  el.height = 872
  const c = el.getContext('2d')!
  c.scale(2, 2)
  c.lineJoin = c.lineCap = 'round'
  halo(c, 309, 198, 300, '#e70087', 0.25, 0.7)
  c.save()
  c.translate(304, 195)
  const shape = 'M -219 -109 L 219 -109 L -33 195 Z'
  glow(c, '#612dff', 15)
  path(c, shape, '#160941a9', '#7e38ff', 4)
  unglow(c)
  curve(c, shape, '#e3b9ff', 1)
  for (let i = 1; i < 12; i++)
    poly(
      c,
      [
        [-210 + i * 5, -105 + i * 8],
        [211 - i * 7, -105 + i * 8],
      ],
      undefined,
      '#d936ff5a',
      3,
    )
  c.restore()
  wordmark(c, 310, 245, 498)
  script(c, 318, 127, 348)
  for (let i = 0; i < 3; i++) {
    const y = 343 + i * 6
    for (const dir of [-1, 1])
      poly(
        c,
        [
          [310 + dir * 120, y],
          [310 + dir * (203 - i * 19), y],
        ],
        undefined,
        C,
        2.4,
      )
  }
  glow(c, '#279fff', 10)
  c.letterSpacing = '9px'
  label(c, 'PINBALL', 316, 350, 26, '#7bffff', 'Orbitron', 900, '#130947', 6)
  c.letterSpacing = '0px'
  unglow(c)
  sparkle(c, 102, 86, 10, '#6c65ff')
  sparkle(c, 516, 136, 7, '#f853c8')
}
