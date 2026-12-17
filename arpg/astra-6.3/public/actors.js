import { Batch, group, glow, stain, pi, tau, shade, surface } from './mesh.js'
import { tints, colors } from './shared.js'
const gold = 0xe9a953,
  light = 0xffe5a0,
  iron = 0x49546b,
  black = 0x151527,
  leather = 0x462639,
  ivory = 0xe3dbcd
const cloth = [0xb52839, 0x107862, 0x7541ac]
const steel = [0x9daec7, 0x35635e, 0x534578]
const side = [-1, 1]
function feather(b, c, a, x, y, z, s) {
  b.spike(c, x, y, z, 0.076 * s, 0.32 * s, 0.052 * s, [0, 0, a])
  b.beam(
    gold,
    [x + 0.22 * s * Math.sin(a), y - 0.22 * s * Math.cos(a), z + 0.048 * s],
    [x - 0.21 * s * Math.sin(a), y + 0.21 * s * Math.cos(a), z + 0.048 * s],
    0.013,
    0.004
  )
}
function helm(b, f, c, metal, tone, lit) {
  b.rock(black, 0, 1.79, 0.025, 0.346, 0.362, 0.32)
  if (!c) {
    b.rock(metal, 0, 1.85, -0.025, 0.403, 0.414, 0.367)
    b.rock(0x13101b, 0, 1.8, 0.2, 0.312, 0.23, 0.18)
    b.cyl(gold, 0, 1.927, 0, 0.398, 0.415, 0.07, 10)
    b.cyl(light, 0, 1.95, 0, 0.399, 0.408, 0.016, 10)
    b.spike(gold, 0, 1.85, 0.394, 0.063, 0.289, 0.062)
    b.spike(light, 0, 2, 0.367, 0.099, 0.18, 0.053)
    b.gem(gold, 0, 2.178, -0.115, 0.145, 0.124, 0.147)
    for (let i = 0; i < 6; i++)
      b.gem(
        i % 2 ? 0xa51a2a : 0xd53535,
        0,
        2.31 - 0.024 * i * i,
        -0.14 - i * 0.112,
        0.093,
        0.215,
        0.21,
        [-0.56, 0, 0]
      )
    for (let s of side) {
      b.gem(metal, s * 0.211, 1.664, 0.266, 0.152, 0.195, 0.113, [0, -s * 0.32, s * -0.24])
      b.beam(gold, [s * 0.083, 1.51, 0.328], [s * 0.29, 1.8, 0.295], 0.025)
      for (let i = 0; i < 3; i++)
        feather(
          b,
          i === 0 ? light : ivory,
          -s * (0.53 + i * 0.24),
          s * (0.411 + 0.045 * i),
          2.108 - i * 0.092,
          0.04 - i * 0.066,
          1 - i * 0.12
        )
      b.gem(gold, s * 0.367, 1.91, 0.092, 0.094, 0.099, 0.078)
    }
  } else {
    b.rock(tone, 0, 1.84, -0.06, 0.467, 0.486, 0.445)
    b.cyl(tone, 0, 2.066, -0.1, 0.125, 0.427, 0.315, 8, [-0.53, 0, 0])
    b.gem(black, 0, 1.768, 0.211, 0.346, 0.32, 0.212)
    for (let s of side) {
      b.beam(gold, [0, 2.062, 0.351], [s * 0.321, 1.84, 0.29], 0.032, 0.014)
      b.gem(tone, s * 0.323, 1.74, 0.211, 0.105, 0.313, 0.128, [0, 0, 0.32 * s])
      b.beam(gold, [s * 0.31, 1.83, 0.32], [s * 0.38, 1.56, 0.285], 0.016, 0.028)
      if (c === 1) {
        b.beam(0x673734, [s * 0.259, 1.99, -0.052], [s * 0.445, 2.206, -0.032], 0.081, 0.04)
        b.beam(gold, [s * 0.445, 2.206, -0.032], [s * 0.42, 2.486, -0.08], 0.046, 0)
        b.beam(light, [s * 0.395, 2.15, -0.045], [s * 0.625, 2.344, -0.045], 0.048, 0)
        for (let i = 0; i < 3; i++)
          feather(
            b,
            i === 1 ? 0x54cf9c : 0x278679,
            -s * 1.1,
            s * (0.39 + i * 0.037),
            1.9 - 0.09 * i,
            -0.08,
            0.8
          )
      } else {
        b.beam(gold, [s * 0.265, 1.922, 0.04], [s * 0.542, 2.202, -0.012], 0.08, 0.104)
        b.beam(light, [s * 0.542, 2.202, -0.012], [s * 0.496, 2.537, 0], 0.104, 0)
        b.spike(gold, s * 0.155, 2.056, 0.271, 0.081, 0.23, 0.07, [0, 0, -s * 0.41])
        b.ring(gold, s * 0.406, 1.663, 0.222, 0.074, 0.019, 12, [0, 0, 0])
        f.spike(lit, s * 0.406, 1.49, 0.222, 0.037, 0.091, 0.036)
      }
    }
    b.spike(gold, 0, 2.06, 0.361, 0.12, c === 1 ? 0.153 : 0.289, 0.078)
    f.spike(lit, 0, 2.065, 0.42, 0.037, 0.075, 0.032)
    if (c === 2) {
      b.ring(gold, 0, 1.982, -0.405, 0.618, 0.025, 36, [0, 0, 0])
      for (let i = -3; i <= 3; i++)
        b.spike(
          light,
          Math.sin(i * 0.4) * 0.647,
          1.982 + Math.cos(i * 0.4) * 0.647,
          -0.405,
          0.042,
          i ? 0.105 : 0.22,
          0.039,
          [0, 0, -i * 0.4]
        )
    } else b.gem(0x184b43, 0, 1.598, 0.296, 0.309, 0.149, 0.148)
  }
  for (let s of side)
    f.spike(lit, s * 0.144, 1.812, c ? 0.401 : 0.374, 0.087, 0.045, 0.027, [0, s * 0.37, s * 0.19])
}
function weapon(hand, c, lit, metal, rank) {
  const b = new Batch(),
    f = new Batch(),
    steel = rank >= 1 ? colors[rank] : metal
  if (!c) {
    b.cyl(leather, 0, 0.07, 0, 0.042, 0.042, 0.62)
    b.spike(gold, 0, -0.22, 0, 0.085, 0.163, 0.085)
    b.gem(gold, 0, 0.329, 0, 0.422, 0.07, 0.087)
    for (let s of side) b.beam(gold, [s * 0.246, 0.31, 0], [s * 0.381, 0.516, 0], 0.083, 0, 4)
    b.spike(light, 0, 0.416, 0, 0.188, 0.26, 0.094)
    b.spike(steel, 0, 0.985, 0, 0.172, 0.859, 0.079)
    b.spike(ivory, 0, 0.803, 0, 0.15, 0.609, 0.084)
    f.spike(lit, 0, 1.001, 0.072, 0.028, 0.647, 0.019)
    f.gem(lit, 0, 0.363, 0.086, 0.062, 0.068, 0.035)
    b.spike(steel, 0, 0.66, 0, 0.15, 0.339, 0.093)
    hand.rotation.z = -0.61
    hand.rotation.x = 0.4
  } else if (c === 1) {
    for (let s of side) {
      b.beam(gold, [0, 0, 0], [0.087, 0.351 * s, 0], 0.05, 0.075)
      b.beam(steel, [0.087, 0.351 * s, 0], [0.332, 0.677 * s, 0], 0.085, 0.05)
      b.beam(gold, [0.332, 0.677 * s, 0], [0.358, 1 * s, 0], 0.056, 0)
      b.beam(light, [0.3, 0.671 * s, 0], [0.54, 0.83 * s, 0], 0.043, 0)
      f.beam(lit, [0.355, 0.939 * s, 0], [0, 0, 0], 0.009)
      f.spike(lit, 0.123, 0.387 * s, 0.068, 0.046, 0.123, 0.042, [0, 0, -0.55 * s])
    }
    hand.rotation.z = -0.32
    hand.rotation.y = 0.09
    hand.position.x += 0.09
  } else {
    b.cyl(leather, 0, 0.19, 0, 0.04, 0.029, 2.38)
    b.spike(gold, 0, -0.946, 0, 0.061, 0.241, 0.065)
    b.spike(gold, 0, 1.132, 0, 0.092, 0.36, 0.092)
    b.ring(gold, 0, 1.518, 0, 0.293, 0.035, 24, [0, 0, 0])
    b.ring(steel, 0, 1.518, 0, 0.245, 0.022, 16, [0, 0.64, 0])
    for (let s of side) b.spike(gold, s * 0.248, 1.594, 0, 0.083, 0.38, 0.065, [0, 0, -0.4 * s])
    f.spike(lit, 0, 1.574, 0, 0.132, 0.281, 0.136)
    f.spike(0xfff8dd, 0, 1.574, 0.076, 0.077, 0.168, 0.066)
    glow(hand, lit, 0, 1.566, 0.115, 1.34)
    hand.rotation.z = -0.146
  }
  b.mesh(hand)
  f.mesh(hand, true)
  if (rank > 1) glow(hand, lit, 0, c === 2 ? 1.53 : 0.75, 0, 1)
}
function hero(o, c, look) {
  const b = new Batch(),
    f = new Batch(),
    clothColor = look[1] > 0 ? shade(colors[look[1]], 0.56) : cloth[c]
  const metal = look[2] > 0 ? colors[look[2]] : steel[c],
    lit = look[0] > 0 ? colors[look[0]] : tints[c]
  b.rock(leather, 0, 0.82, 0, 0.335, 0.295, 0.216)
  b.cyl(black, 0, 1.085, 0, 0.309, 0.242, 0.52)
  b.gem(metal, 0, 1.197, 0.045, 0.386, 0.364, 0.253)
  b.cyl(leather, 0, 0.886, 0, 0.312, 0.334, 0.153)
  b.cyl(gold, 0, 0.952, 0, 0.311, 0.315, 0.025)
  b.box(gold, 0, 0.895, 0.306, 0.176, 0.128, 0.038)
  b.box(leather, 0, 0.892, 0.334, 0.103, 0.071, 0.021)
  b.box(leather, 0.279, 0.863, 0.184, 0.134, 0.178, 0.163, [0, 0.46, 0])
  b.cyl(clothColor, 0, 0.699, 0, 0.302, c === 2 ? 0.494 : 0.41, c === 2 ? 0.735 : 0.326)
  for (let s of side) {
    b.beam(gold, [0, 1.057, 0.301], [s * 0.263, 1.264, 0.238], 0.022)
    b.beam(light, [s * 0.016, 1.187, 0.31], [s * 0.277, 1.341, 0.21], 0.018)
    b.beam(gold, [s * 0.144, 0.813, 0.281], [s * 0.158, 0.436, 0.396], 0.018)
  }
  b.quad(clothColor, [-0.142, 0.81, 0.29], [0.142, 0.81, 0.29], [0.16, 0.435, 0.401], [-0.16, 0.435, 0.401])
  b.spike(gold, 0, 0.604, 0.367, 0.048, 0.118, 0.039)
  b.cyl(clothColor, 0, 1.426, 0, 0.347, 0.407, 0.197, 10)
  b.ring(shade(clothColor, 1.5), 0, 1.457, 0, 0.345, 0.07, 10, [pi / 2, 0, 0.116])
  b.gem(gold, 0, 1.336, 0.38, 0.104, 0.126, 0.06)
  f.spike(lit, 0, 1.343, 0.434, 0.049, 0.08, 0.03)
  helm(b, f, c, metal, clothColor, lit)
  if (look[2] >= 3)
    for (let i = -2; i <= 2; i++) f.spike(lit, 0.166 * i, 2.42 - 0.024 * i * i, 0, 0.037, 0.17, 0.037)
  b.mesh(o.body, o.mat)
  f.mesh(o.body, true)
  glow(o.body, lit, 0, 1.803, 0.437, 0.7, 0.42)
  for (let s of side) {
    const leg = group(o.root, 0.166 * s, 0.826, 0),
      arm = group(o.body, 0.375 * s, 1.286, 0)
    b.cyl(black, 0, -0.253, 0, 0.131, 0.116, 0.473)
    b.box(leather, 0, -0.687, 0.066, 0.246, 0.231, 0.362)
    b.cyl(look[4] > 0 ? colors[look[4]] : metal, 0, -0.524, 0, 0.155, 0.118, 0.313, 7)
    b.cyl(gold, 0, -0.397, 0, 0.155, 0.159, 0.04)
    b.box(black, 0, -0.778, 0.073, 0.251, 0.073, 0.391)
    b.mesh(leg)
    o.legs.push(leg)
    b.rock(metal, s * 0.037, 0.009, 0, c ? 0.202 : 0.267, c ? 0.184 : 0.212, 0.236)
    b.cyl(gold, s * 0.044, -0.06, 0, c ? 0.205 : 0.249, c ? 0.223 : 0.278, 0.052)
    b.cyl(leather, s * 0.064, -0.256, 0.04, 0.123, 0.151, 0.324)
    b.cyl(metal, s * 0.079, -0.342, 0.068, 0.173, 0.122, 0.218)
    b.cyl(gold, s * 0.079, -0.415, 0.068, 0.145, 0.148, 0.041)
    b.rock(black, s * 0.081, -0.511, 0.146, 0.141, 0.149, 0.146)
    b.spike(gold, 0.058 * s, 0.039, 0.219, 0.039, 0.083, 0.033)
    if (s > 0) weapon(group(arm, 0.085, -0.513, 0.162), c, lit, metal, look[0])
    else if (!c) {
      const shield = group(arm, -0.168, -0.338, 0.334)
      shield.rotation.y = -0.56
      b.mesh(arm)
      b.cyl(gold, 0, 0, 0, 0.443, 0.448, 0.103, 7, [pi / 2, 0, 0])
      b.cyl(iron, 0, 0, 0.06, 0.381, 0.405, 0.052, 7, [pi / 2, 0, 0])
      b.ring(gold, 0, 0, 0.105, 0.26, 0.02, 12, [0, 0, 0])
      for (let j = 0; j < 8; j++)
        b.spike(
          light,
          Math.sin((j * pi) / 4) * 0.209,
          Math.cos((j * pi) / 4) * 0.209,
          0.119,
          0.05,
          0.149,
          0.035,
          [0, 0, (-j * pi) / 4]
        )
      b.gem(gold, 0, 0, 0.134, 0.126, 0.126, 0.116)
      b.mesh(shield)
    } else if (c === 2) {
      f.gem(lit, 0, -0.479, 0.37, 0.118)
      f.mesh(arm, true)
      glow(arm, lit, 0, -0.45, 0.37, 0.91)
    }
    if (b.p.length) b.mesh(arm)
    o.arms.push(arm)
  }
  const cape = (o.cape = group(o.body, 0, 1.473, -0.263))
  for (let j = -4; j < 4; j++) {
    const v = (i, q) => [
      i * (q ? 0.133 : 0.084),
      q ? -1.117 + 0.04 * Math.abs(i) : 0,
      -Math.abs(i) * -0.014 - (q ? 0.265 : 0.005) + 0.058 * (i % 2),
    ]
    b.quad(
      j === -4 || j === 3 ? gold : shade(clothColor, j % 2 ? 0.95 : 0.67),
      v(j, 0),
      v(j + 1, 0),
      v(j + 1, 1),
      v(j, 1)
    )
  }
  b.spike(gold, 0, -0.576, -0.187, 0.098, 0.341, 0.074, [0, 0, 0])
  b.mesh(cape)
  if (look[5]) {
    const rank = look[5],
      crown = rank >= 5 ? 0xff8141 : 0xffdf8a
    f.ring(crown, 0, 2.69, -0.045, 0.397, 0.018, 32)
    for (let j = 0; j < rank * 2; j++) {
      const a = (j * pi) / rank
      f.spike(crown, Math.sin(a) * 0.397, 2.68, Math.cos(a) * 0.397 - 0.045, 0.032, 0.099, 0.037)
    }
    f.mesh(o.body, true)
  }
}
const flesh = [
  0xa64824, 0x785637, 0x986134, 0x2a3459, 0x403945, 0x495270, 0x643e84, 0x483857, 0x563679, 0x453678,
  0x5c2823, 0x5c2330, 0x4a3133, 0x412131, 0x672426, 0x2b1825,
]
function beast(o, k) {
  const b = new Batch(),
    f = new Batch(),
    tone = flesh[k],
    boss = k === 15,
    lit = k < 5 ? 0xff6429 : k < 10 ? 0xea70ff : 0xff502e,
    mask = k < 5 ? 0xffc373 : k < 10 ? 0xccc7ed : 0xe39b76
  const bulk = k === 2 || k === 12,
    fly = [3, 6, 8, 11, 13, 14].includes(k),
    wolf = k === 0 || k === 10
  const scale = boss ? 2.24 : [4, 9, 14].includes(k) ? 1.41 : bulk ? 1.18 : k === 1 || k === 3 ? 0.78 : 0.94
  o.root.scale.setScalar(scale)
  o.fly = fly
  o.height = scale * (wolf ? 1.3 : k === 7 ? 1.2 : fly ? 2.32 : boss ? 2.92 : 2.19)
  if (wolf) {
    b.rock(tone, 0, 0.63, -0.1, 0.454, 0.44, 0.742)
    b.gem(tone, 0, 0.834, 0.336, 0.506, 0.545, 0.517)
    b.gem(mask, 0, 0.805, 0.724, 0.293, 0.256, 0.427)
    b.rock(black, 0, 0.854, 1.011, 0.122)
    for (let s of side) {
      b.spike(tone, 0.246 * s, 1.177, 0.436, 0.138, 0.328, 0.175, [-0.423, 0, -0.378 * s])
      b.spike(mask, 0.186 * s, 0.652, 0.927, 0.052, 0.142, 0.061)
      f.gem(lit, 0.225 * s, 0.978, 0.751, 0.101, 0.07, 0.112)
      for (let i = 0; i < 3; i++)
        b.spike(
          i === 0 ? gold : black,
          s * 0.318,
          1.163 - i * 0.112,
          0.135 - i * 0.252,
          0.125,
          0.391,
          0.171,
          [-0.728, 0, -s * 0.38]
        )
    }
    b.beam(tone, [0, 0.584, -0.63], [0, 1, -1.198], 0.174, 0.023)
  } else if (k === 7) {
    b.rock(tone, 0, 0.581, -0.278, 0.54, 0.545, 0.64)
    b.gem(black, 0, 0.54, 0.295, 0.435, 0.34, 0.43)
    for (let s of side)
      for (let i = 0; i < 4; i++) {
        const z = -0.73 + 0.39 * i,
          u = [s * (1 + Math.sin(i) * 0.16), 0.758, z]
        b.beam(tone, [0, 0.56, z * 0.59], u, 0.132, 0.077)
        b.beam(mask, u, [s * 1.4, 0, z * 1.27], 0.085, 0)
        f.gem(lit, s * (0.091 + i * 0.05), 0.547 + 0.046 * i, 0.682 - i * 0.036, 0.062)
      }
  } else {
    let w = bulk ? 0.69 : 0.478
    b.rock(tone, 0, 1, 0, w, 0.573, w * 0.78)
    if (fly || boss || k === 9) b.cyl(tone, 0, 0.61, 0, 0.277, 0.542, 0.819, 7)
    if (k === 8) {
      b.rock(ivory, 0, 1.35, 0, 0.556)
      b.rock(black, 0, 1.35, 0.359, 0.371)
      f.gem(lit, 0, 1.35, 0.625, 0.128, 0.246, 0.098)
    } else {
      b.rock(k === 1 ? tone : black, 0, 1.576, 0.086, 0.377, 0.427, 0.364)
      b.gem(mask, 0, 1.651, 0.219, 0.342, 0.376, 0.267)
      b.gem(black, 0, 1.55, 0.362, 0.311, 0.197, 0.193)
      b.spike(mask, 0, 1.419, 0.493, 0.121, 0.236, 0.094)
      for (let s of side) {
        f.spike(lit, s * 0.153, 1.58, 0.539, 0.092, 0.055, 0.055, [0, s * 0.38, s * 0.18])
        b.gem(bulk ? iron : tone, s * w, 1.253, 0, 0.256, 0.24, 0.296)
        b.spike(mask, s * (w + 0.09), 1.423, -0.08, 0.096, 0.26, 0.117, [-0.39, 0, -s * 0.44])
        if (k === 1 || k === 6) b.spike(tone, 0.375 * s, 1.68, 0.059, 0.265, 0.112, 0.087, [0, 0, s * 0.38])
        else {
          b.beam(mask, [s * 0.257, 1.696, 0.142], [s * 0.47, 1.968, 0.066], 0.108, 0.076)
          b.beam(mask, [s * 0.47, 1.968, 0.066], [s * 0.446, 2.253, -0.115], 0.08, 0)
          if (k === 4 || k === 9 || boss)
            b.beam(gold, [s * 0.47, 1.969, 0.066], [s * 0.758, 2.232, 0.004], 0.056, 0)
        }
      }
    }
    for (let i = 0; i < 3; i++)
      b.cyl(k >= 10 ? gold : iron, 0, 0.711 + i * 0.127, 0, w * 0.97, w * 0.987, 0.054)
    f.spike(lit, 0, 1.088, w * 0.785, 0.11, 0.238, 0.089)
    b.mesh(o.body, o.mat)
    f.mesh(o.body, true)
    for (let s of side) {
      let arm = group(o.body, w * s, 1.219, 0)
      if (k === 3 || k === 8 || k === 9 || boss) {
        for (let i = 0; i < 5; i++) {
          const h = 1.266 - i * 0.331
          b.spike(
            i % 2 ? tone : black,
            s * (0.63 + 0.07 * i),
            h * 0.45,
            -0.416,
            0.277,
            1.186 - i * 0.062,
            0.126,
            [0, 0, -s * (0.883 + i * 0.276)]
          )
          f.beam(lit, [s * 0.47, h * 0.41, -0.285], [s * 1.478, h * 0.78, -0.31], 0.044, 0)
        }
      } else {
        b.beam(tone, [0, 0, 0], [s * 0.163, -0.643, 0.233], bulk ? 0.267 : 0.18, 0.146)
        b.rock(metalColor(k), s * 0.164, -0.641, 0.224, bulk ? 0.301 : 0.192)
        for (let i = -1; i <= 1; i++)
          b.spike(ivory, s * 0.149 + 0.079 * i, -0.784, 0.366, 0.051, 0.184, 0.072, [-0.431, 0, 0])
        if (s === 1 && (k === 5 || k === 12 || k === 14 || k === 6)) {
          b.beam(leather, [0.209, -0.932, 0.261], [0.209, 0.742, 0.522], 0.054)
          if (k === 5 || k === 12) b.box(iron, 0.203, 0.546, 0.487, 0.576, 0.428, 0.326)
          else f.gem(lit, 0.203, 0.639, 0.509, 0.144, 0.324, 0.144)
        }
      }
      b.mesh(arm, o.mat)
      if (f.p.length) f.mesh(arm, true)
      o.arms.push(arm)
    }
  }
  if (boss) {
    for (let s of side) {
      b.gem(gold, s * 0.486, 1.25, 0.137, 0.27, 0.254, 0.24)
      b.beam(tone, [s * 0.412, 1.25, 0], [s * 0.78, 0.743, 0.436], 0.23, 0.16)
      b.gem(black, s * 0.782, 0.684, 0.46, 0.204)
      for (let i = -1; i <= 1; i++)
        b.spike(light, s * 0.783 + i * 0.111, 0.592, 0.63, 0.063, 0.207, 0.094, [-0.726, 0, 0])
      for (let i = 0; i < 3; i++) {
        b.spike(gold, s * (0.396 + i * 0.128), 1.481 - i * 0.059, 0.084, 0.085, 0.252, 0.082, [
          0,
          0,
          -s * (0.34 + i * 0.245),
        ])
      }
    }
    b.rock(0x45121e, 0, 1.746, -0.13, 0.441, 0.441, 0.369)
    b.cyl(gold, 0, 1.965, 0, 0.419, 0.367, 0.151)
    for (let j = 0; j < 9; j++) {
      let a = (j * tau) / 9
      b.spike(light, Math.sin(a) * 0.39, 2.078, Math.cos(a) * 0.39, 0.07, 0.249, 0.07)
    }
    f.ring(lit, 0, 1.133, 0.386, 0.203, 0.027, 20, [0, 0, 0])
    glow(o.body, 0xff480d, 0, 1.133, 0.411, 1.42)
  }
  if (boss || k === 4 || k === 9 || k === 14) {
    b.ring(gold, 0, 1.862, -0.376, 0.834, 0.054, 36, [0, 0, 0])
    for (let i = 0; i < 16; i++)
      b.spike(
        gold,
        Math.sin((i * pi) / 8) * 0.914,
        1.862 + Math.cos((i * pi) / 8) * 0.914,
        -0.376,
        0.07,
        i % 2 ? 0.18 : 0.305,
        0.05,
        [0, 0, (-i * pi) / 8]
      )
    f.ring(lit, 0, 1.862, -0.376, 0.741, 0.024, 36, [0, 0, 0])
    glow(o.body, lit, 0, 1.962, -0.48, 3)
  }
  if (b.p.length) b.mesh(o.body, o.mat)
  if (f.p.length) f.mesh(o.body, true)
  if (!fly && k !== 7)
    for (let s of side)
      for (let z of wolf ? [-0.414, 0.412] : [0]) {
        let leg = group(o.root, 0.231 * s, 0.641, z)
        b.beam(tone, [0, 0, 0], [0, -0.561, 0.083], 0.16, 0.112)
        b.rock(black, 0, -0.549, 0.163, 0.155, 0.122, 0.235)
        b.mesh(leg)
        o.legs.push(leg)
      }
  glow(o.body, lit, 0, wolf ? 0.992 : 1.54, wolf ? 0.846 : 0.523, 0.739, 0.54)
}
function metalColor(k) {
  return k < 5 ? 0x563022 : k < 10 ? 0x404059 : 0x382233
}
export function actor(parent, data) {
  const root = group(parent)
  const o = {
    root,
    body: group(root),
    arms: [],
    legs: [],
    mat: surface.clone(),
    height: 2.56,
    phase: Math.random() * tau,
    attack: 0,
    hit: 0,
    stride: 0,
  }
  if (data.k != null) beast(o, data.k)
  else hero(o, data.c, data.look)
  stain(root, 0x080413, 0, 0.081, 0, 2, 1.51, 0.75, true)
  o.pose = (t, dt, moving) => {
    let walk = Math.min(1, moving * 0.21)
    o.stride += dt * (8 + moving * 0.63)
    const cycle = Math.sin(o.stride),
      breath = Math.sin(t * 2.4 + o.phase)
    o.attack = Math.max(0, o.attack - dt * 3.34)
    o.hit = Math.max(0, o.hit - dt * 5.2)
    const swing = Math.sin(o.attack * pi),
      flinch = Math.sin(o.hit * pi)
    o.mat.emissive.setRGB(flinch * 0.53, flinch * 0.211, flinch * 0.14)
    o.body.position.y = (o.fly ? 0.379 + breath * 0.131 : 0.02 * breath) + Math.abs(cycle) * walk * 0.093
    o.body.rotation.x = 0.109 * walk + swing * 0.22 - flinch * 0.32
    o.body.rotation.y = cycle * walk * 0.116 + swing * 0.746
    o.legs.forEach((a, i) => (a.rotation.x = (i % 2 ? 1 : -1) * cycle * walk * 0.716))
    o.arms.forEach((a, i) => {
      a.rotation.x =
        (data.c === 1 && i ? -0.54 : -0.173) -
        0.051 * breath +
        (i % 2 ? -1 : 1) * cycle * walk * 0.4 -
        swing * (i || data.k != null ? 1.2 : 0.6)
      a.rotation.z = (!i && data.k == null ? -1 : 1) * (0.094 + 0.042 * breath) + (i ? swing * 0.85 : 0)
    })
    if (o.cape) o.cape.rotation.x = 0.159 + 0.512 * walk + breath * 0.087
  }
  return o
}
