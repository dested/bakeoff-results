import {
  pi,
  tau,
  cos,
  sin,
  clamp,
  abs,
  ball,
  ring,
  cyl,
  line,
  curl,
  star,
  heart,
  group,
  solid,
  ink,
} from './art.js'
import { scene, shadow } from './render.js'

export const coats = [
  [0xa3f8ef, 0x60d9ea, 0xffc5cc, 0x4299fd, 0x60eff8, 0x6253d9, 0x664cd3],
  [0xfff9ef, 0xffb7da, 0xffc8cc, 0xff478b, 0xff8dc6, 0xdb2b88, 0xff519e],
  [0xe8ccff, 0xc692f8, 0xffbadd, 0x9164f8, 0xf796fd, 0x6538b9, 0xb553ee],
]
const gold = 0xffbc24
function horn(g) {
  cyl(g, 0xffb820, 0, 0.519, 0, 0.044, 0.238, 1.051, 0.93)
  const points = [],
    widths = []
  for (let j = 0; j <= 60; j++) {
    const t = j / 60,
      a = t * tau * 3.72,
      r = 0.218 - 0.173 * t
    points.push([r * cos(a), t + 0.018, r * sin(a)])
    widths.push(0.064 - 0.033 * t)
  }
  curl(g, 0xffd43c, points, widths, 0.95, 1, 92)
  ball(g, 0xffdc51, 0, 1.039, 0, 0.064, 0.079, 0.064, 0.84)
  ring(g, 0xffde67, 0, 0.004, 0, 0.24, 0.054, 0.9).rotation.x = pi / 2
}
export function makePony(i) {
  let root = group(scene),
    pivot = group(root),
    squish = group(pivot),
    body = group(squish, 0, 1.03, 0)
  const [coat, hoof, snout, hair, shine, dark, mark] = coats[i]
  solid(body, 0, 0, 0, (g) => {
    ball(g, coat, 0, 0.03, 0, 0.945, 0.849, 1.21, 0.12)
    ball(g, coat, 0, 0.53, 0.53, 0.773, 0.88, 0.69, 0.12)
    for (let a of [-1, 1]) {
      const patch = group(g, a * 0.932, 0.09, -0.17)
      patch.rotation.y = a * pi * 0.53
      heart(patch, mark, 0, 0, 0, 0.19)
      star(patch, 0xffdc53, -0.25, 0.16, -0.045, 0.08, 4)
      star(patch, 0xffdf73, 0.23, -0.1, -0.04, 0.07, 4)
    }
    // Collar and bell
    const necklace = ring(g, mark, 0, 0.54, 0.51, 0.74, 0.069, 0.6)
    necklace.rotation.x = pi / 2 - 0.18
    necklace.scale.y = 0.97
    ball(g, gold, 0, 0.33, 1.209, 0.173, 0.18, 0.165, 0.81)
    ring(g, 0xffde5c, 0, 0.333, 1.204, 0.166, 0.018).rotation.x = pi / 2
    ball(g, 0x995129, 0, 0.268, 1.36, 0.035)
  })
  const feet = []
  for (let a of [-1, 1])
    for (let b of [-1, 1]) {
      let leg = solid(body, 0.5 * a, -0.19, 0.74 * b, (g) => {
        ball(g, coat, 0, -0.281, 0, 0.296, 0.464, 0.295, 0.18)
        ball(g, hoof, 0, -0.639, 0.027, 0.287, 0.23, 0.304, 0.36)
        ring(g, hoof, 0, -0.558, 0.03, 0.254, 0.027).rotation.x = pi / 2
      })
      leg.rotation.z = a * 0.085
      feet.push(leg)
    }
  const tail = solid(body, 0, 0.39, -0.98, (g) => {
    const lock = group(g)
    lock.rotation.y = pi / 2
    curl(
      lock,
      dark,
      [
        [0, 0, 0],
        [0.6, 0.46, 0],
        [1.24, 0.153, 0],
        [1.35, -0.43, 0],
        [1.92, -0.59, 0],
        [2.17, -0.29, 0],
      ],
      [0.22, 0.45, 0.483, 0.44, 0.24, 0.01],
      0.32,
      1,
      42,
      20
    )
    curl(
      lock,
      hair,
      [
        [0, 0.08, 0.06],
        [0.62, 0.62, 0.03],
        [1.24, 0.44, 0],
        [1.54, -0.05, 0],
        [2.02, -0.22, 0],
        [2.27, 0.13, 0],
      ],
      [0.25, 0.48, 0.53, 0.425, 0.21, 0],
      0.43,
      1,
      42,
      20
    )
    for (let a of [-1, 1]) {
      curl(
        lock,
        shine,
        [
          [0.02, 0.06, 0.212 * a],
          [0.62, 0.67, 0.421 * a],
          [1.22, 0.412, 0.403 * a],
          [1.54, -0.04, 0.32 * a],
          [2.02, -0.22, 0.148 * a],
          [2.27, 0.13, 0],
        ],
        [0.02, 0.155, 0.176, 0.122, 0.088, 0],
        0.45,
        1,
        36
      )
    }
  })
  const head = group(body, 0, 1.34, 0.71)
  solid(head, 0, 0, 0, (g) => {
    ball(g, coat, 0, 0, 0, 1.298, 1.174, 1.095, 0.17, 0, 46)
    // Velvet muzzle
    ball(g, snout, 0, -0.429, 0.925, 0.766, 0.507, 0.38, 0.12, 0, 36)
    for (let a of [-1, 1]) {
      ball(g, 0xaa547c, a * 0.239, -0.34, 1.283, 0.064, 0.043, 0.026, 0.14).rotation.z = a * 0.48
      let cheek = group(g, a * 0.927, -0.262, 0.737)
      cheek.rotation.y = a * 0.807
      cheek.rotation.x = 0.27
      ball(cheek, 0xff85ab, 0, 0, 0, 0.222, 0.129, 0.06, 0, 0.45)
      for (let j = -1; j <= 1; j += 2)
        ball(cheek, 0xffdfd5, j * 0.062, 0.008, 0.061, 0.021, 0.056, 0.015, 0.05, 0.8).rotation.z = -0.31
    }
    // Waterfall curls behind the ears
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.356
      curl(
        g,
        [shine, hair, dark][j],
        [
          [x, 0.85, -0.31],
          [x * 1.6, 0.325, -1.03],
          [x * 1.7, -0.454, -1.17],
          [x * 1.46, -1.06, -1.39],
          [x * 1.18, -0.86, -1.83],
        ],
        [0.24, 0.483, 0.488, 0.42, 0.005],
        0.29,
        1,
        30,
        15
      )
    }
    for (let a of [-1, 1]) {
      curl(
        g,
        a < 0 ? hair : dark,
        [
          [a * 0.48, 0.86, -0.22],
          [a * 1.12, 0.41, -0.39],
          [a * 1.29, -0.21, -0.384],
          [a * 1.37, -0.584, -0.397],
          [a * 1.59, -0.393, -0.37],
        ],
        [0.215, 0.325, 0.33, 0.208, 0.002],
        0.33
      )
    }
    // Swooping fringe
    curl(
      g,
      hair,
      [
        [-0.64, 0.9, 0.35],
        [-0.13, 1.136, 0.55],
        [0.638, 0.959, 0.565],
        [1.05, 0.645, 0.424],
        [1.295, 0.84, 0.174],
      ],
      [0.28, 0.473, 0.48, 0.321, 0.003],
      0.32,
      1,
      36,
      20
    )
    curl(
      g,
      hair,
      [
        [0.355, 1.109, 0.55],
        [-0.197, 1.045, 0.793],
        [-0.56, 0.899, 0.813],
        [-0.963, 0.664, 0.678],
        [-1.247, 0.849, 0.375],
      ],
      [0.29, 0.457, 0.42, 0.262, 0.002],
      0.36,
      1,
      38,
      20
    )
    curl(
      g,
      shine,
      [
        [0.384, 1.285, 0.666],
        [-0.069, 1.301, 1.06],
        [-0.452, 1.086, 1.153],
        [-0.975, 0.766, 0.844],
        [-1.199, 0.828, 0.452],
      ],
      [0.005, 0.126, 0.139, 0.093, 0.003],
      0.39,
      0.83,
      36
    )
    curl(
      g,
      shine,
      [
        [0.272, 1.37, 0.792],
        [0.613, 1.273, 0.85],
        [0.993, 0.946, 0.691],
        [1.241, 0.812, 0.422],
      ],
      [0.013, 0.12, 0.114, 0.001],
      0.35
    )
    curl(
      g,
      shine,
      [
        [0.271, 1.19, 0.913],
        [-0.092, 1.064, 1.238],
        [-0.462, 0.863, 1.222],
        [-0.86, 0.685, 1.014],
      ],
      [0.004, 0.062, 0.102, 0.012],
      0.31,
      0.69
    )
    curl(
      g,
      shine,
      [
        [0.305, 1.203, 1.028],
        [0.731, 1.015, 1.028],
        [0.963, 0.779, 0.852],
        [1.246, 0.646, 0.623],
      ],
      [0.002, 0.053, 0.087, 0.002],
      0.24,
      0.81
    )
    // Clip
    const clip = group(g, -0.822, 0.724, 1.03)
    clip.rotation.z = 0.24
    clip.rotation.y = -0.45
    if (i === 2) heart(clip, 0xff5291, 0, 0, 0, 0.225)
    else star(clip, 0xffce2e, 0, 0, 0, 0.242)
    ball(clip, 0xfff4a0, -0.044, 0.042, 0.085, 0.043, 0.042, 0.029, 0.88)
    let hornBase = group(g, 0, 1.137, 0.825)
    hornBase.rotation.x = 0.279
    horn(hornBase)
  })
  const ears = [],
    eyes = []
  for (let a of [-1, 1]) {
    let ear = solid(head, a * 0.841, 0.806, -0.137, (g) => {
      curl(
        g,
        coat,
        [
          [0, 0, 0],
          [0, 0.417, 0],
          [0, 0.925, 0],
        ],
        [0.24, 0.343, 0.302, 0.191, 0.048],
        0.16,
        0.71,
        28,
        16
      )
      ball(g, coat, 0, 0.92, 0, 0.054, 0.046, 0.033, 0.2)
      curl(
        g,
        0xff9abc,
        [
          [0, 0.18, 0.121],
          [0, 0.427, 0.152],
          [0, 0.778, 0.089],
        ],
        [0.055, 0.198, 0.173, 0.105, 0.016],
        0.14,
        0.585,
        22
      )
    })
    ears.push(ear)
    let eye = group(head, a * 0.673, 0.034, 0.921)
    eye.rotation.y = a * 0.469
    let open = solid(eye, 0, 0, 0, (g) => {
      ball(g, ink, 0, 0, 0, 0.202, 0.269, 0.081, 0.025, 0.45, 32)
      ball(g, 0x84416a, 0, -0.102, 0.019, 0.156, 0.139, 0.058, 0.02, 0.8)
      ball(g, ink, 0, 0.029, 0.021, 0.17, 0.194, 0.065, 0.02, 0.7)
      for (let j of [0, 1]) {
        let x = 0.166 - j * 0.038,
          y = 0.124 + j * 0.073
        curl(
          g,
          ink,
          [
            [a * x, y, 0.009],
            [a * (x + 0.063), y + 0.019, 0.013],
            [a * (x + 0.12), y + 0.095, 0.009],
          ],
          [0.041, 0.035, 0.004],
          0,
          1,
          10,
          8
        )
      }
    })
    let glint = solid(eye, 0, 0, 0, (g) => {
      ball(g, 0xffffff, -0.055, 0.102, 0.092, 0.071, 0.083, 0.021, 0, 1)
      ball(g, 0xffffff, 0.071, -0.069, 0.095, 0.035, 0.038, 0.015, 0, 1)
      ball(g, 0xffd390, -0.045, -0.166, 0.075, 0.041, 0.017, 0.01, 0, 1)
    })
    let closed = solid(eye, 0, 0, 0, (g) => {
      line(
        g,
        ink,
        [
          [-0.171, -0.009, 0],
          [0, 0.107, 0.039],
          [0.174, -0.009, 0],
        ],
        0.046
      )
      line(
        g,
        ink,
        [
          [a * 0.143, 0.025, 0.016],
          [a * 0.242, 0.046, 0.015],
        ],
        0.033
      )
    })
    eyes.push({ eye, open, glint, closed })
  }
  const smile = solid(head, 0, -0.585, 1.289, (g) => {
    line(
      g,
      ink,
      [
        [-0.186, 0.051, -0.019],
        [0, -0.029, 0],
        [0.186, 0.051, -0.019],
      ],
      0.026
    )
  })
  const mouth = solid(head, 0, -0.62, 1.282, (g) => {
    ball(g, ink, 0, 0, 0, 0.179, 0.15, 0.029, 0.0, 0.3)
    ball(g, 0xff536c, 0, -0.067, 0.016, 0.132, 0.069, 0.019, 0.16, 0.2)
  })
  const hat = group(head, 0, 1.28, 0)
  const wings = group(body, 0, 0.39, -0.077)
  const shade = shadow(scene)
  return { root, pivot, body, head, squish, feet, tail, ears, eyes, smile, mouth, shade, hat, wings }
}

export function pose(model, i, t, p) {
  let { root, pivot, body, head, squish, feet, tail, ears, eyes, smile, mouth, shade } = model
  let {
    x,
    y,
    baseY,
    scale,
    turn,
    tilt,
    nod,
    lean,
    stretch,
    puff,
    kick,
    joy,
    gaze,
    lookY,
    open,
    sleep,
    flip,
  } = p
  let b = t * 2.85 + i * 2.2,
    breath = sin(b),
    d = i === 2 ? -1 : 1
  root.position.set(x, y, i === 1 ? 1 : -0.25)
  root.rotation.x = 0.12
  root.scale.setScalar(scale)
  pivot.position.y = 1.48
  pivot.rotation.set(flip, turn, tilt, 'ZXY')
  squish.position.y = -1.48
  squish.scale.set(
    (1 - stretch * 0.49) * (1 + puff * 0.11),
    1 + stretch + breath * 0.016,
    1 + puff * 0.19
  )
  body.position.y = 1.03 + breath * 0.022
  body.rotation.x = lean
  body.rotation.z = 0.021 * sin(b * 0.5)
  head.rotation.set(
    nod + breath * 0.034 - lookY * 0.11,
    0.168 * gaze - Math.sin(turn) * 0.675,
    0.055 * sin(0.59 * b) + 0.054 * d * breath + 0.035 * d,
    'YXZ'
  )
  tail.rotation.set(
    0.18 * sin(b * 1.42) - 0.068 - 0.36 * kick,
    0.24 * d + 0.276 * sin(b * 0.77) + d * 0.16,
    0.21 * sin(b)
  )
  const blink = (t * 0.299 + i * 0.36 + 0.115) % 1
  let shut = joy || sleep || blink < 0.034
  for (let j = 0; j < 2; j++) {
    ears[j].rotation.set(
      -0.165 + 0.15 * sin(b * 1.4 + j) + kick * 0.28,
      0,
      (1 - j * 2) * (0.481 + 0.064 * sin(b + j) + sleep * 0.44)
    )
    let { open, glint, closed } = eyes[j]
    open.visible = glint.visible = !shut
    closed.visible = !!shut
    closed.scale.y = sleep ? -1 : 1
    glint.position.set(gaze * 0.038, lookY * 0.035, 0)
  }
  smile.visible = open < 0.13
  mouth.visible = !smile.visible
  mouth.scale.set(0.84 + open * 0.42, open, 1)
  tail.scale.setScalar(1 + puff * 0.08)
  for (let j = 0; j < 4; j++) {
    const leg = feet[j],
      d = j % 2 ? 1 : -1
    leg.visible = sleep < 0.574
    leg.rotation.x =
      -d * (0.1 + kick * (0.752 + 0.33 * cos(t * 16 + j * 2))) + 0.23 * abs(tilt) * cos(b * 3 + j)
    leg.rotation.z = (j < 2 ? -1 : 1) * (0.11 + kick * 0.28)
  }
  shade.position.set(x, baseY - 0.119, i === 1 ? -0.53 : -1.81)
  let s = scale / (1 + clamp(y - baseY, 0, 4) * 0.17)
  shade.scale.set(s * 1.83, s * 0.493, 1)
  shade.u.amount.value = (0.38 * s) / scale
}

// A plump eiderdown with little stitched stars and two hooves on the fold.
function bedroll(i) {
  const coat = coats[i]
  let g = solid(scene, 0, 0, 0, (b) => {
    let c = [0x4acfe4, 0xff70a3, 0x9064e3][i]
    ball(b, 0xfff2ee, 0, -0.264, 0, 1.858, 0.526, 0.693, 0.08)
    ball(b, c, 0, -0.082, 0.315, 1.72, 0.68, 0.591, 0.136, 0, 40)
    curl(
      b,
      0xfff9ee,
      [
        [-1.715, -0.127, 0.224],
        [-1.382, 0.38, 0.45],
        [0, 0.527, 0.541],
        [1.33, 0.38, 0.45],
        [1.715, -0.127, 0.224],
      ],
      [0.052, 0.166, 0.211, 0.157, 0.042],
      0.141,
      1,
      37,
      14
    )
    for (let j = -3; j <= 3; j++) {
      let a = abs(j)
      let st = star(
        b,
        j % 2 === 0 ? 0xffeb78 : 0xfff9ee,
        j * 0.444,
        0.041 - 0.106 * (j % 2) ** 2 - 0.035 * a,
        0.906 - 0.0181 * j * j,
        j % 2 === 0 ? 0.147 : 0.087,
        4
      )
      st.rotation.z = sin(j) * 0.31
      st.rotation.y = j * 0.163
    }
    for (let a of [-1, 1]) {
      ball(b, coat[0], a * 0.573, 0.518, 0.669, 0.262, 0.28, 0.208, 0.125)
      ball(b, coat[1], a * 0.573, 0.414, 0.792, 0.245, 0.237, 0.19, 0.269)
    }
  })
  return g
}
export function rest(model, i, p, t) {
  const d = [1, -1, -1][i]
  if (!model.bed) model.bed = bedroll(i)
  if (!p.sleep) {
    model.bed.visible = false
    return
  }
  let b = model.bed
  b.visible = true
  let s = p.sleep
  b.position.set(
    p.x + 0.254 * d,
    p.baseY - 0.035 + 0.032 * sin(t * 1.74 + i) - 1.142 * (1 - s),
    4.873 - i * 0.163
  )
  b.scale.set(p.scale * s, p.scale * s, p.scale)
  model.head.rotation.z = 0.072 * d + 0.031 * sin(t * 1.441 + i)
  model.head.rotation.x = 0.14 + 0.055 * cos(t * 1.656 + i)
}
export function flutter(model, i, t, p) {
  const on = (p.wing > 0 || p.hat === 'halo') && !p.sleep
  model.wings.visible = on
  if (!on) return
  const [, , , hair, shine] = coats[i]
  if (model.wings.children.length === 0) {
    for (let a of [-1, 1]) {
      solid(model.wings, 0.61 * a, 0.035, -0.039, (g) => {
        for (let j = 0; j < 3; j++) {
          const k = group(g)
          k.rotation.z = -a * (0.749 + 0.314 * j)
          ball(k, j % 2 ? 0xffebf0 : 0xfff8ff, 0, 0.898, 0, 0.284, 0.984 - j * 0.158, 0.193, 0.146)
          ball(k, j % 2 ? shine : hair, 0, 0.461, 0.116, 0.196, 0.563 - j * 0.083, 0.144, 0.22)
        }
        star(g, 0xffc743, a * 0.326, 0.164, 0.304, 0.223)
      })
    }
  }
  let f = p.hat === 'halo' ? Math.max(0.786, p.wing || 0) : p.wing
  model.wings.scale.setScalar(f)
  for (let j = 0; j < 2; j++) {
    let w = model.wings.children[j]
    w.rotation.y = (j ? 1 : -1) * (0.122 + sin(t * 9.566) * 0.64)
    w.rotation.z = (j ? 1 : -1) * (0.189 + 0.217 * sin(t * 9.566))
  }
}
