import {
  type Ctx,
  type Paint,
  PI,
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
  glow,
  unglow,
  circle,
  sparkle,
  palm,
  sun,
  rng,
  layer,
} from './paint'
import { MID, SHOOTER, H, W, type Point } from './table'
import { type Field } from './physics'
import { skyline } from './scene'

export function screw(c: Ctx, x: number, y: number, r = 4.7) {
  c.save()
  c.translate(x, y)
  c.rotate((x + y) % 5)
  circle(c, 0, 1, r + 0.9, '#07031b')
  circle(c, 0, 0, r, lin(c, -r, -r, r, r, '#a9e1ff', '#faf4ff', '#434975', '#9d99c9', '#3c3763'))
  curve(c, 'M-2 0H2 M0 -2V2', '#171537', 1.5)
  c.restore()
}
export function bolt(c: Ctx, x: number, y: number, sz: number, color: Paint, stroke?: Paint) {
  c.save()
  c.translate(x, y)
  c.scale(sz / 40, sz / 40)
  path(c, 'M 3 -20 L 15 -20 L 3 -3 L 14 -3 L -13 22 L -4 4 L -15 4 Z', color, stroke, 2)
  c.restore()
}
export function light(c: Ctx, pts: Point[], color: string, thick = 4, blur = 9) {
  glow(c, color, blur)
  poly(c, pts, undefined, color, thick)
  unglow(c)
  poly(c, pts, undefined, '#ffffffc9', thick * 0.34)
}
export function arrow(c: Ctx, x: number, y: number, angle: number, color: string, sz = 1, lit = false) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(sz, sz)
  const d = 'M 0 -18 L 17 8 L 6 3 L 6 17 L -6 17 L -6 3 L -17 8 Z'
  path(c, d, '#160b32', '#020113', 6)
  path(c, d, lin(c, 0, -18, 0, 17, lit ? '#ffffde' : color + 'e3', lit ? color : color + '50'), color, 1.5)
  curve(c, 'M -13 4 L 0 -15 L 12 3', '#fff9fbaf', 1.6)
  if (lit) halo(c, 0, 0, 41, color, 0.53)
  c.restore()
}
export function insert(c: Ctx, x: number, y: number, r: number, color: string, on: boolean) {
  circle(c, x, y + 1, r + 2, '#080321', '#7873ad', 0.8)
  circle(
    c,
    x,
    y,
    r,
    rad(c, x, y, r * 1.15, on ? '#fffffc' : color + '65', on ? color : '#120830', on ? '#f3f4ff' : '#343058'),
    color,
    1,
  )
  if (on) halo(c, x, y, 3.7 * r, color, 0.6)
}
export function plaque(c: Ctx, s: string, x: number, y: number, w: number, size: number, color: string) {
  const h = size * 1.55
  box(c, x - w / 2, y - h / 2, w, h, h / 2, '#090720', color, 1.6)
  label(c, s, x, y + 0.8, size, color)
}

function sportsCar(c: Ctx) {
  // A low, front-facing coupe printed in the centre of the playfield.
  const rose = lin(c, 0, -53, 0, 42, '#fff78a', '#fa317b', '#a30965', '#430b57', '#180742')
  const edge = '#fc498b'
  c.save()
  c.translate(MID, 671)
  halo(c, 0, 23, 165, '#fa0065', 0.45, 0.31)
  path(
    c,
    'M -105 24 L -98 -5 L -70 -19 L -50 -44 Q -43 -50 0 -50 Q 43 -50 50 -44 L 70 -19 L 98 -5 L 105 24 Q 105 37 50 39 L -74 39 Q -110 38 -105 24',
    rose,
    edge,
    2,
  )
  path(
    c,
    'M-67 -18 L-48 -43 Q 0 -50 48 -43 L67 -18Z',
    lin(c, 0, -44, 0, -17, '#fdf195', '#69104c', '#130731'),
    '#ff9875',
    2,
  )
  path(c, 'M-59 -20 L-47 -41 L12 -42 L-29 -21Z', '#221040')
  path(c, 'M-98 -2 Q 0 9 98 -2 L104 15 Q 0 27 -104 15Z', '#18082c', edge, 2)
  path(c, 'M-93 25 Q 0 34 93 25 L77 34 H-77Z', '#0c0528')
  for (const d of [-1, 1]) {
    c.save()
    c.scale(d, 1)
    path(c, 'M 50 -17 L 36 0 L 90 -5 L 74 -16 Z', '#f32a73', '#fe9a87', 1.7)
    path(c, 'M 4 -10 L 33 -10 L 28 -5 L 6 -5 Z', '#400737')
    path(c, 'M 72 -14 L 73 -23 L 88 -24 L 87 -19Z', edge, '#ffa852')
    path(c, 'M 44 6 L 96 1 L 93 11 L 43 14 Z', '#ffffce', '#ff7a41', 1.8)
    path(c, 'M 35 6 L 4 7 L 5 15 L 30 14 Z', '#07011d', '#e23986')
    curve(c, 'M 80 2 L 78 12 M 61 5 L 60 13', '#ed8f81')
    curve(c, 'M 8 25 L 99 19 M 88 37 L 103 34', '#f72779', 2.4)
    halo(c, 71, 9, 83, '#fb6322', 0.84, 0.34)
    halo(c, 68, 8, 103, '#ffeda6', 0.91, 0.034)
    c.restore()
  }
  c.restore()
}

export function shotGuides(c: Ctx, f: Field, tick?: number, bright = false) {
  for (let j = 0; j < 3; j++) {
    const still = tick === undefined
    if (still || bright || (tick + j) % 4 === 0)
      for (const s of f.spec.scoops) arrow(c, s.x + 11 + j * 6, s.y + 63 + j * 38, -0.14, G, 0.85, !still)
    if (still || bright || (tick + j + 1) % 4 === 0)
      for (const r of f.tracks) {
        const [x, y] = r.pts[0]
        arrow(c, x - 13 - j * 12, y + 45 + j * 36, 0.36, C, 0.76, !still)
      }
  }
}
function print(c: Ctx, f: Field) {
  const rand = rng(819)
  c.fillStyle = lin(
    c,
    0,
    0,
    0,
    H,
    '#131139',
    '#16113f',
    '#1d1053',
    '#090d3e',
    '#261043',
    '#0b0b33',
    '#140a30',
  )
  c.fillRect(0, 0, W, H)
  halo(c, MID, 262, 315, '#6c20da', 0.26)
  halo(c, MID, 598, 302, '#e11b71', 0.49)
  for (let i = 0; i < 650; i++)
    circle(c, rand() * W, rand() * H, 0.25 + rand() * 0.8, i % 3 ? '#dcbcff6f' : '#beb2ef77')
  for (let i = 0; i < 15; i++) sparkle(c, rand() * 640, rand() * 760, 2 + rand() * 2, '#9a6cff')
  // Screen printed speed lines and concentric orbit markings.
  for (let j = 0; j < 7; j++) {
    const y = 68 - j * 3
    curve(
      c,
      'M 52 358 Q 52 ' + y + ' 226 ' + y + ' H 484 Q 660 ' + y + ' 660 340',
      j % 2 ? '#423483' : '#795499',
      1.3,
    )
  }
  for (const dir of [1, -1]) {
    c.save()
    c.translate(MID, 0)
    c.scale(dir, 1)
    for (let i = 0; i < 4; i++) {
      c.translate(-8, 0)
      path(c, 'M 35 150 L 234 449 L 229 452 L 0 178', i % 2 ? '#783e9e60' : '#8bc9f93c')
      path(
        c,
        'M 240 434 L 269 451 L 126 669 L 260 781 L 220 778 L 105 652 Z',
        i % 2 ? '#f43f9160' : '#9128d066',
      )
      path(c, 'M 41 665 L 284 991 L 216 1017 L 53 731Z', i % 2 ? '#f02c9929' : '#5922975e')
    }
    c.restore()
  }
  for (const d of [1, -1]) {
    halo(c, MID + 232 * d, 464, 102, d > 0 ? C : P, 0.23, 1.5)
    halo(c, MID + 147 * d, 770, 112, d > 0 ? C : P, 0.21, 1.7)
  }
  // The road is printed under the ball, inserts and toys.
  const horizon = 630
  c.save()
  c.beginPath()
  c.rect(56, horizon, 560, 355)
  c.clip()
  c.fillStyle = lin(c, 0, horizon, 0, 1000, '#f32180', '#480d66', '#141344', '#0e082a')
  c.fillRect(0, horizon, W, 410)
  for (let i = -13; i <= 13; i++) {
    poly(
      c,
      [
        [MID + i * 5, horizon],
        [MID + i * 131, 979],
      ],
      undefined,
      i % 2 ? '#d94bad83' : '#b249ffae',
      1.6,
    )
  }
  for (let j = 1; j < 16; j++) {
    const y = horizon + Math.pow(1.35, j) * 5
    poly(
      c,
      [
        [0, y],
        [W, y],
      ],
      undefined,
      '#bc3eaeae',
      1.8,
    )
  }
  c.restore()
  halo(c, MID, 591, 172, '#ff1568', 0.6)
  sun(c, MID, 578, 88)
  for (const d of [1, -1]) {
    c.save()
    c.translate(MID, 0)
    c.scale(d, 1)
    path(
      c,
      'M 0 631 L 73 585 L 98 596 L 148 555 L 164 567 L 226 531 L 263 612 L 212 630 Z',
      '#601166',
      '#ff41b7',
      1.6,
    )
    path(
      c,
      'M 55 630 L 125 590 L 144 603 L 201 561 L 230 587 L 276 571 L 277 630 Z',
      '#220839',
      '#f23799',
      1.4,
    )
    c.restore()
  }
  skyline(c, MID, 632, 352, 55, 50)
  for (const d of [1, -1]) {
    palm(c, MID + d * 135, 641, 0.38, d * -45, d + 39)
    palm(c, MID + d * 103, 636, 0.24, d * 21, d + 328)
  }
  halo(c, MID, 632, 245, '#ff1a77', 0.55, 0.09)
  sportsCar(c)
  for (const d of [1, -1]) {
    c.save()
    c.translate(MID, 0)
    c.scale(d, 1)
    for (let i = 0; i < 3; i++) {
      const u = i * 10
      poly(
        c,
        [
          [116 + u, 661],
          [124 + u, 661],
          [175 + u * 1.3, 780],
          [165 + u * 1.3, 772],
        ],
        i === 1 ? '#ff376a' : '#ffb758',
      )
    }
    for (let i = 0; i < 5; i++) {
      const y = 602 + i * 19
      const x = 207 + Math.sin(i * 0.33) * 21
      poly(
        c,
        [
          [x - 7, y],
          [x + 5, y - 8],
          [x + 10, y - 6],
          [x - 8, y + 6],
        ],
        undefined,
        '#f0b4f9a0',
        1.8,
      )
    }
    c.restore()
  }
  for (let j = 1; j < 3; j++) {
    const y = 468 - j * 58
    for (const d of [1, -1]) arrow(c, MID + d * (68 - j * 2), y, d * 0.19, j % 2 ? P : C, 0.55)
  }
  shotGuides(c, f)
  for (const s of f.spec.scoops) {
    halo(c, s.x, s.y, 80, '#fe5b19', 0.52)
    circle(c, s.x, s.y, 28, '#18113c', G, 2)
    circle(c, s.x, s.y, 24, lin(c, 0, s.y - 24, 0, s.y + 24, '#2b092d', '#f49643', '#5c123d', '#ffcef1'))
    circle(c, s.x, s.y, 21, rad(c, s.x, s.y + 7, 26, '#010214', '#070219', '#7e1745'))
    bolt(c, s.x, s.y, 24, '#fd873e')
    plaque(c, s.label, s.x, s.y + 33, 62, 12, '#ffd372')
  }
  for (const [i, s] of f.spec.switches.entries()) {
    c.save()
    c.translate(s.x, s.y)
    for (const j of [-1, 1]) {
      curve(c, 'M ' + j * 9 + ' -27 V27', '#03021e', 2.7)
    }
    box(c, -3, -18, 6, 36, 3, '#07021e', '#9962c4')
    box(c, -1.5, -15, 3, 23, 1.5, lin(c, 0, -15, 0, 8, '#f9e3ff', '#a073c9', '#322345'))
    for (let k = 0; k < 3; k++) curve(c, 'M -10 ' + (-46 - k * 12) + ' l 10 5 l 10 -5', i % 2 ? C : P, 3)
    c.restore()
  }
  for (const x of [57, 614]) {
    for (let i = 0; i < 4; i++) insert(c, x, 799 + 20 * i, 4.5, P, false)
  }
  // Large etched speedometer motif around the multiplier gauges.
  c.save()
  c.translate(MID, 916)
  for (let i = -22; i <= 22; i++) {
    c.save()
    c.rotate((i * PI) / 95)
    poly(
      c,
      [
        [0, -118],
        [0, -(i % 4 === 0 ? 137 : 129)],
      ],
      undefined,
      i < 10 ? '#b682e9' : '#fc327a',
      i % 4 === 0 ? 3 : 1.2,
    )
    c.restore()
  }
  for (const r of [113, 140]) {
    c.beginPath()
    c.arc(0, 0, r, -2.36, -0.78)
    c.strokeStyle = '#f5319a'
    c.lineWidth = 1.5
    c.stroke()
  }
  c.restore()
  plaque(c, 'MULTIPLIER', MID, 821, 115, 13, '#f1aeec')
  for (let i = 0; i < 4; i++) {
    const x = MID + (i - 1.5) * 48
    const y = 746 + Math.abs(i - 1.5) * 11
    circle(c, x, y, 20, '#11052e', '#755399', 2)
    circle(c, x, y, 17, '#331147', G, 1.3)
    label(c, i + 2 + '×', x, y + 1, 16, '#ffb84d')
  }
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      insert(c, MID + dir * (166 + i * 16), 922 - i * 8, 3.7, dir < 0 ? P : C, false)
    }
  }
  const { x, y } = f.spec.flippers
  for (const X of [x, 2 * MID - x]) {
    circle(c, X, y, 30, '#140e36', '#a83696', 3)
    circle(c, X, y, 22, '#030121', '#716199', 2)
  }
  for (let i = 0; i < 3; i++) {
    const y = 849 + i * 21
    poly(
      c,
      [
        [296, y],
        [335, y + 15],
        [375, y],
      ],
      undefined,
      i === 0 ? '#ff9a3c' : '#f1227d',
      5,
    )
  }
  plaque(c, 'BALL SAVE', MID, 924, 103, 13, '#fb7895')
}

function railArt(c: Ctx, field: Field) {
  const rails = field.rails
  const metal = lin(
    c,
    0,
    0,
    0,
    1120,
    '#a8cfff',
    '#9686d2',
    '#e1ddfe',
    '#6047a7',
    '#bbeaff',
    '#c0b7ff',
    '#445093',
  )
  // Drops and side walls.
  for (const { kind, pts, radius } of rails) {
    const w = radius * 2
    glow(c, '#02010c', 8)
    c.save()
    c.translate(2, 8)
    poly(
      c,
      pts,
      kind === 'island' || kind === 'sling' || kind === 'bank' ? '#06031c' : undefined,
      '#020116',
      w + 5,
    )
    c.restore()
    unglow(c)
    c.save()
    c.translate(0, 5)
    poly(c, pts, undefined, '#403776', w + 1)
    c.restore()
    poly(c, pts, undefined, '#070318', w + 4)
  }
  for (const { kind, mirror, pts, radius } of rails) {
    const w = radius * 2
    const hue = mirror ? C : P
    const solid = kind === 'island' || kind === 'bank' || kind === 'sling'
    const bright = kind === 'post' || kind === 'sling' || kind === 'island' || kind === 'rubber'
    poly(c, pts, solid ? '#110e39' : undefined, metal, w + 1)
    poly(c, pts, undefined, bright ? '#511651' : '#333061', w - 2)
    poly(c, pts, undefined, bright ? '#f6267a' : '#8f8ac2', w - 4)
    poly(c, pts, undefined, bright ? '#641955' : '#231c4c', w - 6)
    if (kind === 'outer') {
      light(c, pts, pts[0][0] > 500 ? C : '#ad5bff', 3.2, 8)
    } else if (kind === 'return') {
      light(c, pts, hue, 3.5, 9)
      screw(c, ...pts[0], 5)
    } else if (kind === 'post' || kind === 'rubber') {
      light(c, pts, pts[0][0] > MID ? C : P, 5, 10)
      screw(c, ...pts[0], 4)
      screw(c, ...pts[pts.length - 1], 4)
    } else if (kind === 'sling' || kind === 'island') {
      light(c, pts, hue, kind === 'sling' ? 6 : 4, 10)
      c.save()
      if (mirror) {
        c.translate(MID * 2, 0)
        c.scale(-1, 1)
      }
      if (kind === 'sling') {
        path(c, 'M 150 739 L 217 816 L 150 783 Z', lin(c, 149, 764, 210, 799, hue + '85', '#180943'), hue, 1)
        c.save()
        c.translate(171, 782)
        c.rotate(1.45)
        bolt(c, 0, 0, 48, '#fcf5ff', hue)
        c.restore()
        for (const [x, y] of [
          [139, 705],
          [242, 840],
          [140, 784],
        ])
          stud(c, x, y, hue)
      } else {
        for (let i = 0; i < 8; i++) {
          const y = 185 + i * 21
          const x = 113 + Math.max(0, 247 - y) * 0.33
          poly(
            c,
            [
              [x - 12, y],
              [x, y - 6],
              [x + 8, y],
            ],
            undefined,
            hue,
            2.6,
          )
        }
        stud(c, 176, 117, hue)
        stud(c, 101, 361, hue)
        screw(c, 112, 209)
      }
      c.restore()
    } else if (kind === 'bank') {
      light(c, pts, hue, 2.7, 4)
      screw(c, ...pts[1])
    }
  }
  for (const [x, y] of field.spec.posts) stud(c, x, y, '#f5a2ff')
  // Shooter channel.
  box(c, 645, 276, 37, 769, 3, lin(c, 645, 0, 682, 0, '#04031d', '#282257', '#17153b', '#05051b'))
  for (let i = 0; i < 22; i++) {
    const y = 279 + i * 34
    for (const [x, d] of [
      [648, 1],
      [679, -1],
    ]) {
      poly(
        c,
        [
          [x, y],
          [x + d * 4, y + 5],
        ],
        undefined,
        '#b991fe',
        1.5,
      )
    }
  }
  c.save()
  c.translate(SHOOTER, 626)
  c.rotate(-PI / 2)
  c.letterSpacing = '4px'
  label(c, 'L A U N C H', 0, 0, 14, '#be9ce6')
  c.restore()
  for (let i = 0; i < 3; i++) arrow(c, SHOOTER, 363 + i * 56, 0, C, 0.67)
  for (let i = 0; i < 4; i++) arrow(c, SHOOTER, 741 + i * 45, 0, P, 0.67)
}

export function stud(c: Ctx, x: number, y: number, color: string) {
  circle(c, x, y + 2, 12, '#05041c', '#8f7cd0')
  circle(c, x, y, 10, rad(c, x - 3, y - 5, 15, '#fff', color, '#240d52'), color, 1.6)
  circle(c, x, y, 7, '#281638')
  screw(c, x, y, 5.9)
}

function surround(c: Ctx) {
  const color = lin(
    c,
    5,
    0,
    714,
    0,
    '#171036',
    '#7359a4',
    '#201741',
    '#322251',
    '#201642',
    '#4e549d',
    '#1c0f34',
  )
  const side =
    'M 259 1093 L 33 930 L 33 643 L 72 570 L 33 488 L 33 235 Q 33 41 234 37 L 470 37 Q 688 39 688 251 L 688 1093 Z'
  const cut = 'M 15 20 H 705 V 1124 H 15 Z ' + side
  c.fillStyle = color
  c.fill(new Path2D(cut), 'evenodd')
  for (const d of [1, -1]) {
    c.save()
    if (d === -1) {
      c.translate(W, 0)
      c.scale(-1, 1)
    }
    const hue = d === 1 ? P : C
    for (let i = 0; i < 9; i++) {
      const u = 25 + i * 13
      poly(
        c,
        [
          [u, 34],
          [28, u],
        ],
        undefined,
        hue + 'b3',
        4,
      )
    }
    for (const [x, y] of [
      [43, 44],
      [64, 95],
      [113, 51],
    ])
      screw(c, x, y, 6)
    c.restore()
  }
  // Cast metal bezel, outer and inner bevels.
  const metal = lin(
    c,
    0,
    0,
    0,
    1140,
    '#d6c1ff',
    '#513b81',
    '#1d2555',
    '#754992',
    '#23254c',
    '#a062aa',
    '#2a1f51',
    '#474585',
    '#a784df',
  )
  box(c, 13, 14, 694, 1112, 25, undefined, '#040217', 25)
  box(c, 14, 14, 692, 1112, 23, undefined, metal, 19)
  box(c, 14, 14, 692, 1112, 23, undefined, '#0e0b2a', 14)
  box(c, 14, 14, 692, 1112, 23, undefined, '#493967', 9)
  box(c, 14, 14, 692, 1112, 23, undefined, '#070722', 7)
  for (const d of [1, -1]) {
    c.save()
    if (d === -1) {
      c.translate(W, 0)
      c.scale(-1, 1)
    }
    const hue = d === 1 ? P : C
    light(
      c,
      [
        [14, 1100],
        [14, 37],
        [35, 14],
        [360, 14],
      ],
      hue,
      3.6,
      8,
    )
    for (const y of [37, 213, 543, 876, 1100]) {
      box(c, 6, y - 12, 16, 24, 3, metal, '#100623', 2)
      screw(c, 14, y, 5.7)
    }
    c.restore()
  }
}

export function apron(c: Ctx, name: string) {
  const silver = lin(c, 0, 990, 0, 1121, '#cdc4ee', '#604b96', '#21163d', '#4c4074')
  const d = 'M 26 946 L 257 1060 Q 335 1088 414 1060 L 630 948 V1114 H26Z'
  path(c, d, lin(c, 0, 945, 0, 1112, '#3f337e', '#201143', '#0c0829'), silver, 5)
  for (const dir of [1, -1]) {
    c.save()
    if (dir === -1) {
      c.translate(2 * MID, 0)
      c.scale(-1, 1)
    }
    const col = dir === 1 ? P : C
    path(c, 'M 35 965 L 220 1058 L 193 1094 L 35 1094 Z', '#08071f', col, 2.3)
    for (let i = 0; i < 12; i++) {
      poly(
        c,
        [
          [49 + 11 * i, 1081],
          [49 + 11 * i, 995 + 5.6 * i],
        ],
        undefined,
        '#373061',
        6,
      )
      poly(
        c,
        [
          [49 + 11 * i, 1079],
          [49 + 11 * i, 995 + 5.6 * i],
        ],
        undefined,
        '#020214',
        4.6,
      )
    }
    for (let i = 0; i < 4; i++) {
      const x = 217 + i * 13
      poly(
        c,
        [
          [x, 1081],
          [x + 4, 1089],
          [x, 1097],
        ],
        undefined,
        col,
        4,
      )
    }
    screw(c, 39, 1104)
    screw(c, 42, 972)
    c.restore()
  }
  plaque(c, name.toUpperCase().slice(0, 18), MID, 1090, 135, Math.min(15, 177 / name.length), '#e8d4ff')
  box(c, 644, 1044, 39, 68, 4, '#131036', silver, 2)
  screw(c, SHOOTER, 1099, 5.5)
}
export function baseArt(f: Field, res: number) {
  const c = layer(W, H, res)
  box(c, 2, 2, W - 4, H - 4, 32, '#050319')
  c.clip()
  print(c, f)
  surround(c)
  railArt(c, f)
  return c.canvas
}
