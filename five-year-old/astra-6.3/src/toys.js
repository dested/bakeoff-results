import {
  T,
  group,
  ball,
  line,
  ring,
  cyl,
  curl,
  star,
  heart,
  bake,
  randGen,
  face,
  ink,
  sprinkles,
  palette,
  tau,
  pi,
  cos,
  sin,
} from './art.js'

const caramel = 0xe6782b,
  honey = 0xffbd24,
  lemon = 0xffdf28,
  cream = 0xfff5db,
  berry = 0xff3761,
  cherry = 0xe51a4e,
  green = 0x36c854,
  aqua = 0x33e5f6,
  pink = 0xff64b5,
  lilac = 0xb476fc,
  blue = 0x4d7aff
const rad = (g, c, r, h, z, n = 6, s = 0.13) => {
  for (let j = 0; j < n; j++) {
    let a = (j / n) * tau
    ball(g, c, cos(a) * r, sin(a) * r + h, z, s, s, s, 0.41)
  }
}
export function flower(g, x, y, z, c = cream, r = 0.5, inner = honey) {
  const p = group(g, x, y, z)
  rad(p, c, r * 0.6, 0, 0, 6, r * 0.384)
  ball(p, inner, 0, 0, r * 0.17, r * 0.454, r * 0.454, r * 0.34, 0.4)
  return p
}
function leaf(g, x, y, z, r, c = green, a = 0.75) {
  const l = group(g, x, y, z)
  l.rotation.z = a
  ball(l, c, 0, 0.28 * r, 0, 0.156 * r, 0.36 * r, 0.122 * r)
  return l
}
function spritz(g, r, y, z, count, seed = 12) {
  let rnd = randGen(seed)
  for (let i = 0; i < count; i++) {
    let a = ((i + rnd() * 0.5) / count) * tau
    let o = ball(g, sprinkles[i % 7], cos(a) * r, y + sin(a) * r, z, 0.047, 0.106, 0.053, 0.5)
    o.rotation.z = rnd() * pi
  }
}
function scoop(g, x, y, z, r, c) {
  ball(g, c, x, y, z, r, r, r, 0.31)
  for (let i = 0; i < 8; i++) {
    let a = (i * tau) / 8
    ball(g, c, x + cos(a) * r * 0.75, y - r * 0.44, z + sin(a) * r * 0.75, r * 0.32)
  }
}
function berryTop(g, y, r = 1) {
  for (let i = 0; i < 6; i++) {
    let p = group(g, 0, y, 0)
    p.rotation.y = (tau * i) / 6
    leaf(p, 0, 0, 0, 0.93 * r, i % 2 ? 0x87ed40 : green, 1.89)
  }
  leaf(g, 0, y, 0, 0.52 * r, green, -0.22)
}
export const foods = [
  'berry',
  'donut',
  'chilli',
  'ice',
  'banana',
  'melon',
  'soda',
  'corn',
  'cookie',
  'broccoli',
  'carrot',
  'lolly',
  'grapes',
  'apple',
  'cherries',
  'cupcake',
  'pineapple',
  'lemon',
]
export const hats = [
  'crown',
  'bow',
  'party',
  'flower',
  'pirate',
  'headphones',
  'beanie',
  'witch',
  'tophat',
  'sundae',
  'cactus',
  'halo',
  'propeller',
  'cowboy',
  'tiara',
  'snail',
]
export const pets = [
  'duck',
  'bee',
  'whale',
  'fish',
  'bunny',
  'kitty',
  'penguin',
  'seal',
  'chick',
  'bat',
  'frog',
  'bear',
  'octo',
  'chicklet',
  'pig',
  'panda',
]
export const kind = (k) =>
  foods.includes(k) ? 'food' : hats.includes(k) ? 'hat' : pets.includes(k) ? 'pet' : 'shape'
function food(g, id) {
  switch (id) {
    case 'berry':
      ball(g, berry, 0, 0.052, 0, 0.704, 0.635, 0.66, 0.45)
      curl(
        g,
        berry,
        [
          [0, 0.18, 0],
          [0, -0.39, 0],
          [0, -0.823, 0],
        ],
        [0.625, 0.645, 0.54, 0.34, 0.04],
        0.37,
        1,
        20,
        32
      )
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 9; i++) {
          let a = ((i + 0.5 * (j % 2)) * tau) / 9,
            r = [0.624, 0.646, 0.532, 0.322][j]
          ball(g, 0xffdc72, cos(a) * r, 0.269 - 0.287 * j, sin(a) * r, 0.049, 0.083, 0.05, 0.32)
        }
      berryTop(g, 0.625)
      break
    case 'donut':
      ring(g, caramel, 0, -0.04, -0.054, 0.55, 0.294)
      ring(g, 0xff56b1, 0, 0.04, 0.09, 0.551, 0.276, 0.56)
      spritz(g, 0.54, 0.037, 0.362, 16)
      break
    case 'chilli':
      curl(
        g,
        0xff3829,
        [
          [-0.212, 0.55, 0],
          [-0.217, -0.043, 0],
          [0.18, -0.566, 0],
          [0.775, -0.57, 0],
        ],
        [0.26, 0.411, 0.336, 0.198, 0.004],
        0.64,
        1,
        40,
        20
      )
      ball(g, green, -0.231, 0.56, 0, 0.347, 0.159, 0.32)
      line(
        g,
        green,
        [
          [-0.23, 0.5, 0],
          [-0.24, 0.764, 0],
          [0.021, 0.918, 0],
        ],
        0.091
      )
      break
    case 'ice':
      cyl(g, 0xffa441, 0, -0.389, 0, 0.442, 0.081, 1.136)
      for (let j = 0; j < 4; j++)
        ring(g, 0xffc974, 0, -0.773 + j * 0.205, 0, 0.144 + j * 0.064, 0.029).rotation.x = pi / 2
      scoop(g, 0, 0.244, 0, 0.552, pink)
      scoop(g, 0.014, 0.611, 0, 0.403, 0x69ffe8)
      ball(g, cherry, 0, 1, 0.01, 0.171, 0.16, 0.17, 0.63)
      break
    case 'banana':
      for (let j = 0; j < 2; j++) {
        const l = group(g, 0.083 * j, 0.118 * j, -0.328 * j)
        l.rotation.z = j * 0.36
        curl(
          l,
          lemon,
          [
            [-0.69, 0.676, 0],
            [-0.533, -0.083, 0],
            [0.026, -0.506, 0],
            [0.755, -0.441, 0],
          ],
          [0.076, 0.19, 0.316, 0.307, 0.233, 0.025],
          0.33,
          1,
          32,
          20
        )
        ball(l, 0x85483b, 0.73, -0.444, 0, 0.061)
      }
      line(
        g,
        0x98c620,
        [
          [-0.69, 0.561, 0],
          [-0.73, 0.814, 0],
        ],
        0.097
      )
      break
    case 'melon':
      for (let i = 0; i < 3; i++) {
        let r = 0.861 - 0.089 * i
        let geo = new T.CylinderGeometry(r, r, 0.43 + i * 0.019, 40, 1, false, pi / 2, pi)
        let m = ball(g, [0x14b967, 0xeaff83, berry][i], 0, 0.387, 0, 1)
        m.geometry = geo
        m.rotation.x = -pi / 2
      }
      for (let i = -2; i <= 2; i++)
        ball(g, ink, i * 0.23, 0.019 + i * i * 0.057, 0.25, 0.039, 0.078, 0.024).rotation.z = i * 0.387
      break
    case 'soda':
      cyl(g, 0x26c4ff, 0, -0.152, 0, 0.576, 0.411, 1.116)
      cyl(g, 0xf7fffc, 0, 0.399, 0, 0.58, 0.65, 0.191)
      ring(g, cream, 0, 0.332, 0, 0.607, 0.067).rotation.x = pi * 0.5
      star(g, lemon, 0, -0.108, 0.509, 0.334)
      line(
        g,
        pink,
        [
          [0.073, 0.491, 0],
          [0.21, 0.87, 0],
          [0.578, 1.02, 0],
        ],
        0.087
      )
      break
    case 'corn':
      for (let j = 0; j < 7; j++)
        for (let k = 0; k < 8; k++) {
          let r = 0.351 - j * j * 0.003,
            a = (k * tau) / 8
          ball(
            g,
            (j + k) % 3 ? lemon : honey,
            cos(a) * r,
            -0.51 + j * 0.201,
            sin(a) * r,
            0.16,
            0.146,
            0.168
          )
        }
      for (let a of [-1, 1])
        curl(
          g,
          green,
          [
            [0, -0.85, 0.1],
            [a * 0.333, -0.555, 0.19],
            [a * 0.605, 0.176, 0.07],
          ],
          [0.036, 0.299, 0.278, 0.153, 0.005],
          0.22,
          0.78
        )
      break
    case 'cookie':
      ball(g, 0xffaf51, 0, 0, 0, 0.81, 0.81, 0.276, 0.1)
      for (let i = 0; i < 12; i++) {
        let a = i * 2.4,
          r = Math.sqrt((i + 0.2) / 12) * 0.717
        ball(g, 0x663149, cos(a) * r, sin(a) * r, 0.274 - r * r * 0.232, 0.107, 0.094, 0.066, 0.25)
      }
      break
    case 'broccoli':
      for (let i = -1; i <= 1; i++) {
        line(
          g,
          0x84d834,
          [
            [i * 0.07, -0.741, 0],
            [i * 0.128, -0.281, 0],
            [i * 0.452, 0.302, 0],
          ],
          0.132
        )
        scoop(g, i * 0.438, i === 0 ? 0.49 : 0.17, 0, 0.376, i === 0 ? green : 0x22af4f)
      }
      break
    case 'carrot':
      curl(
        g,
        0xff721a,
        [
          [0, 0.469, 0],
          [0, -0.161, 0],
          [0, -0.99, 0],
        ],
        [0.31, 0.473, 0.391, 0.293, 0.16, 0.03],
        0.38,
        1,
        27,
        24
      )
      for (let j = -1; j <= 1; j++) leaf(g, 0, 0.392, 0, 0.96, j === 0 ? green : 0x75e73b, j * 0.716)
      for (let j = 0; j < 3; j++)
        ball(
          g,
          0xe65226,
          j % 2 ? 0.136 : -0.152,
          0.224 - 0.323 * j,
          0.416 - j * 0.073,
          0.123,
          0.034,
          0.033,
          0.05
        )
      break
    case 'lolly': {
      line(
        g,
        cream,
        [
          [0, -1, 0],
          [0, 0, 0],
        ],
        0.074
      )
      ball(g, 0xff4481, 0, 0.291, 0, 0.658, 0.658, 0.233, 0.55)
      let points = []
      for (let i = 0; i <= 96; i++) {
        let r = (i / 96) * 0.589,
          a = i * 0.131
        points.push([r * cos(a), 0.291 + r * sin(a), 0.241 - 0.303 * r * r])
      }
      curl(g, 0xffeb82, points, 0.076, 0.4, 1, 84)
      break
    }
    case 'grapes':
      for (let j = 0; j < 3; j++)
        for (let k = 0; k < 3 - j; k++)
          ball(
            g,
            (k + j) % 2 ? 0x8732f2 : 0xb242f8,
            (k - (2 - j) * 0.5) * 0.473,
            0.297 - 0.441 * j,
            0,
            0.31,
            0.33,
            0.314,
            0.57
          )
      leaf(g, 0, 0.517, 0, 1)
      leaf(g, 0, 0.611, 0, 0.904, 0x9eef24, -1.07)
      break
    case 'apple':
      for (let a of [-1, 1]) ball(g, 0xf91a39, a * 0.219, -0.127, 0, 0.511, 0.65, 0.609, 0.51)
      line(
        g,
        0x813a19,
        [
          [0, 0.29, 0],
          [0.105, 0.839, 0],
        ],
        0.062
      )
      leaf(g, 0, 0.571, 0, 0.981, green, 1.02)
      break
    case 'cherries':
      for (let a of [-1, 1]) {
        line(
          g,
          green,
          [
            [0.08, 0.76, 0],
            [a * 0.28, 0.35, 0],
            [a * 0.392, -0.26, 0],
          ],
          0.044
        )
        ball(g, cherry, a * 0.414, -0.309, a * 0.104, 0.438, 0.428, 0.429, 0.75)
      }
      leaf(g, 0.053, 0.633, 0, 1, 0x7ce833, -1.49)
      break
    case 'cupcake':
      cyl(g, 0xe7409b, 0, -0.402, 0, 0.613, 0.464, 0.709)
      for (let i = 0; i < 15; i++) {
        let a = (tau * i) / 15
        line(
          g,
          0xff76c2,
          [
            [cos(a) * 0.46, -0.713, sin(a) * 0.46],
            [cos(a) * 0.568, -0.125, sin(a) * 0.568],
          ],
          0.065
        )
      }
      for (let i = 0; i < 4; i++)
        ball(
          g,
          i % 2 ? cream : 0xffd5cc,
          0,
          0.049 + i * 0.19,
          0,
          0.71 - i * 0.14,
          0.238,
          0.71 - i * 0.14,
          0.25
        )
      ball(g, berry, 0.044, 0.841, 0, 0.186)
      break
    case 'pineapple':
      ball(g, honey, 0, -0.17, 0, 0.61, 0.711, 0.604)
      for (let j = -2; j < 3; j++) leaf(g, 0, 0.36, 0, 1, j % 2 ? green : 0x68f32c, j * 0.556)
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 3; k++)
          ball(
            g,
            0xff792e,
            (k - 1) * 0.29,
            -0.6 + j * 0.275,
            0.596 - (k - 1) ** 2 * 0.078 - (j - 1.5) ** 2 * 0.058,
            0.058,
            0.083,
            0.05
          )
      break
    case 'lemon':
      ball(g, lemon, 0, 0, 0, 0.83, 0.634, 0.634, 0.38)
      leaf(g, -0.591, 0.263, 0, 0.827, green, -0.661)
      ball(g, honey, 0.806, 0, 0, 0.088)
  }
}
function hat(g, id) {
  switch (id) {
    case 'crown':
    case 'tiara': {
      let c = id === 'tiara' ? 0xe8f1ff : honey
      for (let j = -2; j < 3; j++) {
        let p = group(g, j * 0.24, -0.204, -j * j * 0.052)
        p.rotation.z = -j * 0.148
        let h = j === 0 ? 0.826 : j % 2 ? 0.53 : 0.67
        cyl(p, c, 0, h * 0.5, 0, 0.02, 0.213, h, 0.7)
        ball(p, c, 0, h, 0, 0.094, 0.095, 0.092, 0.68)
      }
      ball(g, c, 0, -0.219, -0.09, 0.739, 0.222, 0.57, 0.62)
      for (let j = -1; j <= 1; j++)
        heart(
          g,
          j === 0 ? 0xff3171 : aqua,
          j * 0.424,
          -0.162,
          0.481 - 0.12 * j * j,
          j === 0 ? 0.178 : 0.112
        )
      break
    }
    case 'bow':
      for (let a of [-1, 1]) {
        ball(g, 0xff2871, a * 0.433, 0.109, 0, 0.44, 0.471, 0.224, 0.45).rotation.z = a * 0.47
        ball(g, 0xff86b9, a * 0.421, 0.111, 0.197, 0.27, 0.125, 0.081).rotation.z = a * 0.16
        for (let j of [-1, 1]) ball(g, 0xffccd2, a * 0.6, 0.08 + j * 0.266, 0.161, 0.058)
      }
      ball(g, berry, 0, 0.057, 0.211, 0.282, 0.296, 0.161, 0.55)
      break
    case 'party':
      for (let j = 0; j < 6; j++) {
        let r = 0.67 - j * 0.105
        cyl(g, palette[j], 0, -0.315 + j * 0.227, 0, r - 0.105, r, 0.244)
      }
      ball(g, lemon, 0, 1, 0, 0.197)
      break
    case 'flower':
      for (let j = -1; j <= 1; j++)
        flower(
          g,
          j * 0.569,
          0.041 - j * j * 0.19,
          -j * j * 0.212,
          j === 0 ? cream : pink,
          j === 0 ? 0.524 : 0.369
        )
      break
    case 'pirate':
      for (let a of [-1, 1]) ball(g, 0x361750, a * 0.355, 0, 0, 0.59, 0.35, 0.45).rotation.z = a * 0.4
      ball(g, 0x361750, 0, 0.11, 0.07, 0.601, 0.51, 0.442)
      ball(g, cream, 0, 0.21, 0.485, 0.26, 0.206, 0.109)
      for (let a of [-1, 1]) {
        ball(g, ink, a * 0.109, 0.238, 0.591, 0.057)
        line(
          g,
          cream,
          [
            [-0.261 * a, -0.009, 0.507],
            [0.26 * a, -0.217, 0.507],
          ],
          0.044
        )
      }
      break
    case 'headphones': {
      let arc = []
      for (let i = 0; i <= 20; i++)
        arc.push([0.782 * cos((i * pi) / 20), 0.926 * sin((i * pi) / 20) - 0.297, 0])
      curl(g, lilac, arc, 0.125)
      for (let a of [-1, 1]) {
        ball(g, blue, 0.756 * a, -0.211, 0, 0.215, 0.417, 0.312)
        ball(g, aqua, 0.86 * a, -0.211, 0, 0.196, 0.342, 0.269)
        star(g, lemon, 0.864 * a, -0.216, 0.254, 0.142)
      }
      break
    }
    case 'beanie':
      ball(g, 0xff3059, 0, 0, 0, 0.726, 0.672, 0.65)
      ball(g, cream, 0, -0.202, 0, 0.821, 0.209, 0.693)
      ball(g, cream, 0.096, 0.677, 0, 0.239)
      star(g, lemon, 0, 0.198, 0.622, 0.18)
      break
    case 'witch':
      ball(g, 0x47216e, 0, -0.267, 0, 0.977, 0.16, 0.828)
      curl(
        g,
        0x482074,
        [
          [0, -0.316, 0],
          [0, 0.228, 0],
          [-0.16, 0.687, 0],
          [-0.557, 0.818, 0],
        ],
        [0.656, 0.473, 0.308, 0.155, 0.008],
        0.28,
        1,
        24,
        24
      )
      ring(g, 0xb744f8, 0, -0.095, 0, 0.511, 0.104).rotation.x = pi / 2
      star(g, honey, 0.017, 0.053, 0.582, 0.239)
      break
    case 'tophat':
      ball(g, 0x391652, 0, -0.321, 0, 0.983, 0.123, 0.778)
      cyl(g, 0x431861, 0, 0.226, 0, 0.674, 0.506, 1.125)
      cyl(g, berry, 0, -0.07, 0, 0.566, 0.533, 0.247)
      heart(g, lemon, 0, -0.066, 0.559, 0.149)
      break
    case 'sundae':
      for (let j = 0; j < 4; j++)
        ball(
          g,
          0xab4c2b,
          -0.04 * j,
          -0.227 + j * 0.212,
          0,
          0.791 - 0.136 * j,
          0.239,
          0.632 - j * 0.111,
          0.57
        )
      curl(
        g,
        0xab4c2b,
        [
          [-0.101, 0.3, 0],
          [-0.23, 0.622, 0],
          [-0.022, 0.873, 0],
        ],
        [0.33, 0.159, 0],
        0.4
      )
      face(g, 0, 0.04, 0.592, 0.48)
      break
    case 'cactus':
      ball(g, green, 0, 0.253, 0, 0.365, 0.612, 0.341)
      for (let a of [-1, 1])
        line(
          g,
          green,
          [
            [a * 0.14, -0.031, 0],
            [a * 0.542, 0.033, 0],
            [a * 0.651, a === 1 ? 0.239 : 0.445, 0],
          ],
          0.161
        )
      face(g, 0, 0.289, 0.337, 0.35)
      flower(g, 0.176, 0.794, 0.187, pink, 0.218)
      break
    case 'halo':
      ring(g, 0xffdd34, 0, 0.519, 0, 0.783, 0.099, 0.88).rotation.x = pi * 0.42
      for (let a of [-1, 1])
        for (let j = 0; j < 3; j++)
          ball(
            g,
            cream,
            a * (0.563 - j * 0.044),
            -0.001 - 0.119 * j,
            0,
            0.17,
            0.412 - j * 0.043,
            0.157
          ).rotation.z = a * (-0.785 - 0.45 * j)
      break
    case 'propeller':
      ball(g, blue, 0, -0.154, 0, 0.751, 0.537, 0.6)
      cyl(g, lemon, 0, 0.437, 0, 0.054, 0.054, 0.425)
      for (let a of [-1, 1]) ball(g, berry, 0.407 * a, 0.628, 0, 0.449, 0.096, 0.178).rotation.z = 0.126
      ball(g, honey, 0, 0.631, 0, 0.124)
      break
    case 'cowboy':
      ball(g, caramel, 0, 0.032, 0, 0.611, 0.578, 0.585)
      for (let a of [-1, 1])
        ball(g, 0xffab36, a * 0.448, -0.154, 0, 0.581, 0.129, 0.671).rotation.z = a * 0.224
      ring(g, 0x7c3634, 0, -0.046, 0, 0.552, 0.08).rotation.x = pi / 2
      star(g, lemon, 0, 0.02, 0.599, 0.253)
      break
    case 'snail':
      ball(g, pink, 0.056, 0.166, 0, 0.558, 0.559, 0.465)
      ring(g, lilac, 0.012, 0.197, 0.402, 0.245, 0.083)
      ball(g, lemon, 0, -0.299, 0, 0.844, 0.184, 0.24)
      ball(g, lemon, -0.604, -0.1, 0.216, 0.347, 0.394, 0.328)
      for (let a of [-1, 1]) {
        line(
          g,
          honey,
          [
            [-0.582 + a * 0.14, 0.039, 0.347],
            [-0.604 + a * 0.201, 0.349, 0.347],
          ],
          0.034
        )
        ball(g, ink, -0.604 + a * 0.201, 0.349, 0.347, 0.077)
      }
  }
}
const fur = [
  lemon,
  lemon,
  0x55d9ff,
  0xff7f43,
  0xffedf4,
  0xffb842,
  0x335291,
  0xcff4ff,
  lemon,
  0x8c62d7,
  0x7beb64,
  0xe48b57,
  0xff7992,
  0x54ffc2,
  0xff8ca4,
  0xfffcf8,
]
function pet(g, id) {
  const c = fur[pets.indexOf(id)]
  const bird = ['duck', 'penguin', 'chick', 'chicklet'].includes(id)
  const swim = ['whale', 'fish', 'seal'].includes(id)
  ball(g, c, 0, 0, 0, 0.712, 0.64, 0.613, 0.34)
  if (bird || swim || id === 'bee') ball(g, cream, 0, -0.251, 0.187, 0.592, 0.412, 0.477, 0.16)
  for (let a of [-1, 1]) {
    if (bird || id === 'bee' || swim) {
      let o = ball(
        g,
        id === 'bee' ? cream : c,
        a * 0.685,
        id === 'bee' ? 0.173 : -0.153,
        -0.07,
        0.233,
        0.377,
        0.196
      )
      o.rotation.z = a * (id === 'bee' ? -0.668 : 1.07)
      if (bird) ball(g, 0xff8729, a * 0.248, -0.597, 0.149, 0.163, 0.092, 0.202)
    } else if (id !== 'octo' && id !== 'bat') ball(g, c, a * 0.313, -0.441, 0.223, 0.217, 0.21, 0.229)
    if (['kitty', 'bat', 'pig'].includes(id)) {
      let p = group(g, a * 0.453, 0.47, 0)
      p.rotation.z = -a * 0.497
      curl(
        p,
        c,
        [
          [0, -0.109, 0],
          [0, 0.399, 0],
        ],
        [0.285, 0.251, 0.066]
      )
      ball(p, pink, 0, 0.129, 0.154, 0.118, 0.182, 0.082)
      if (id === 'bat')
        for (let j = 0; j < 3; j++)
          ball(
            g,
            0x6033ae,
            a * (0.67 + j * 0.131),
            0.078 + j * 0.081,
            -0.033,
            0.154,
            0.272 - 0.037 * j,
            0.121
          ).rotation.z = -a * 0.443
    }
    if (['bear', 'panda', 'bunny', 'frog'].includes(id)) {
      let color = id === 'panda' ? ink : c
      let e = group(g, a * 0.393, 0.471, -0.008)
      e.rotation.z = -a * 0.324
      if (id === 'bunny') {
        ball(e, c, 0, 0.202, 0, 0.201, 0.447, 0.18)
        ball(e, 0xff92b1, 0, 0.211, 0.124, 0.108, 0.337, 0.071)
      } else {
        ball(e, color, 0, 0, 0, 0.231)
        if (id === 'bear') ball(e, 0xff96a5, 0, 0, 0.159, 0.134)
        if (id === 'panda') ball(g, ink, a * 0.265, 0.097, 0.524, 0.162, 0.197, 0.088)
      }
    }
    if (id === 'frog') ball(g, 0xfffa85, 0, -0.354, 0.266, 0.477, 0.309, 0.316)
    if (id === 'whale')
      ball(g, 0x48cfff, a * 0.178, 0.695, -0.21, 0.152, 0.269, 0.113).rotation.z = -a * 0.783
    if (id === 'fish') ball(g, berry, 0.035 * a, 0.613, -0.062, 0.172, 0.292, 0.18).rotation.z = a * 0.881
    if (id === 'kitty' || id === 'seal')
      for (let j = 0; j < 2; j++)
        line(
          g,
          ink,
          [
            [a * 0.479, -0.084 - j * 0.11, 0.472],
            [a * 0.733, -0.03 - j * 0.196, 0.441],
          ],
          0.013
        )
    if (id === 'bee') {
      line(
        g,
        ink,
        [
          [a * 0.138, 0.481, 0],
          [a * 0.29, 0.816, 0],
        ],
        0.029
      )
      ball(g, ink, a * 0.29, 0.821, 0, 0.08)
      ball(g, ink, 0, -0.12 + a * 0.123, -0.084, 0.705, 0.084, 0.532)
    }
  }
  if (id === 'chick' || id === 'chicklet') leaf(g, 0, 0.539, 0, 0.544, id === 'chick' ? honey : green)
  if (id === 'octo')
    for (let j = -2; j <= 2; j++) ball(g, c, j * 0.296, -0.516 + j * j * 0.024, 0.235, 0.194, 0.24, 0.186)
  if (id === 'chicklet') flower(g, -0.438, 0.401, 0.34, cream, 0.218)
  face(g, 0, 0.057, 0.597, 0.656, id === 'chick' || id === 'seal')
  if (id === 'pig') {
    ball(g, 0xff4984, 0, -0.089, 0.642, 0.244, 0.151, 0.074)
    for (let a of [-1, 1]) ball(g, ink, a * 0.09, -0.083, 0.718, 0.031, 0.056, 0.014)
  }
  if (bird) ball(g, 0xff831c, 0, -0.04, 0.685, 0.214, 0.087, 0.128, 0.4)
}
const models = {}
export function toy(id) {
  if (!models[id]) {
    let g = group()
    switch (kind(id)) {
      case 'food':
        food(g, id)
        break
      case 'pet':
        pet(g, id)
        break
      case 'hat':
        hat(g, id)
        break
      default:
        switch (id) {
          case 'butterfly':
            butterfly(g)
            break
          case 'lamb':
            lamb(g)
            break
          case 'balloon':
            floatie(g)
            break
          case 'heart':
            heart(g, berry, 0, 0, 0, 0.783)
            break
          case 'daisy':
            flower(g, 0, 0, 0, cream, 0.767)
            break
          case 'star':
            star(g, lemon, 0, 0, 0, 0.819)
            face(g, 0, 0, 0.251, 0.527)
            break
          case 'poof':
            for (let j = 0; j < 5; j++)
              ball(
                g,
                0xfff6ff,
                0.454 * cos((j * tau) / 5),
                0.45 * sin((j * tau) / 5),
                0,
                0.43,
                0.43,
                0.453,
                0.14
              )
            ball(g, 0xfff6ff, 0, 0, 0.273, 0.584)
            break
          case 'note':
            ball(g, pink, -0.223, -0.347, 0, 0.369, 0.249, 0.28)
            line(
              g,
              pink,
              [
                [0.067, -0.315, 0],
                [0.067, 0.645, 0],
                [0.514, 0.412, 0],
              ],
              0.102
            )
            break
          case 'snow':
            for (let i = 0; i < 6; i++) {
              let p = group(g)
              p.rotation.z = (i * pi) / 3
              line(
                p,
                0xffffff,
                [
                  [0, 0, 0],
                  [0, 0.727, 0],
                ],
                0.069
              )
              for (let a of [-1, 1])
                line(
                  p,
                  0xffffff,
                  [
                    [0, 0.365, 0],
                    [a * 0.206, 0.536, 0],
                  ],
                  0.05
                )
            }
            break
          case 'drop':
            ball(g, aqua, 0, 0, 0, 0.633, 0.711, 0.62, 0.6)
            face(g, 0, 0, 0.62, 0.54)
            break
        }
    }
    models[id] = bake(g).children[0]
  }
  return models[id].clone()
}
function butterfly(g) {
  for (let a of [-1, 1]) {
    let l = group(g)
    l.rotation.z = -a * 0.613
    ball(l, 0xff50a9, a * 0.126, 0.477, 0, 0.375, 0.546, 0.231)
    ball(l, 0xffeb55, a * 0.146, 0.53, 0.181, 0.206, 0.298, 0.082)
    ball(l, 0xbb61ff, a * 0.47, -0.105, -0.01, 0.367, 0.32, 0.174)
    ball(l, 0x45f3ff, a * 0.537, -0.142, 0.114, 0.165, 0.164, 0.082)
    line(
      g,
      ink,
      [
        [0, 0.276, 0],
        [a * 0.134, 0.547, 0],
      ],
      0.026
    )
    ball(g, ink, a * 0.141, 0.567, 0, 0.061)
  }
  ball(g, 0xfa9f34, 0, -0.134, 0.197, 0.178, 0.447, 0.162)
  ball(g, 0xffda3b, 0, 0.181, 0.234, 0.29, 0.242, 0.244)
  face(g, 0, 0.181, 0.465, 0.288)
}
function lamb(g) {
  rad(g, whiteWool, 0.52, 0.062, 0, 10, 0.272)
  ball(g, whiteWool, 0, 0, 0, 0.722, 0.704, 0.587)
  ball(g, 0xf9ab8a, 0, 0, 0.472, 0.542, 0.506, 0.357)
  for (let a of [-1, 1]) {
    ball(g, 0xe58c7e, a * 0.612, 0.087, 0.44, 0.258, 0.142, 0.127).rotation.z = a * -0.454
    ball(g, 0x8d5370, a * 0.3, -0.681, 0, 0.138, 0.162, 0.156)
  }
  face(g, 0, -0.062, 0.811, 0.551, true)
  for (let j = -1; j <= 1; j++) ball(g, whiteWool, j * 0.244, 0.421, 0.641, 0.198)
  star(g, lemon, 0.452, 0.539, 0.624, 0.152)
}
const whiteWool = 0xfff8ef
function floatie(g) {
  heart(g, 0xff3988, 0, 0.254, 0, 0.756)
  face(g, 0, 0.267, 0.295, 0.603)
  cyl(g, 0xed3e7c, 0, -0.536, 0, 0.054, 0.119, 0.202)
  curl(
    g,
    0xffe3a1,
    [
      [0, -0.581, 0],
      [0.034, -0.895, 0],
      [-0.055, -1.299, 0],
      [0.129, -1.518, 0],
    ],
    0.027
  )
}
