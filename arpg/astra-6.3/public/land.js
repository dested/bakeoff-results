import { T, C, shade, group, Batch, glow, stain, pi, surface } from './mesh.js'
import { rng, road, zone, vigils } from './shared.js'
const R = rng(7516),
  sides = [-1, 1],
  range = (a, b) => a + (b - a) * R(),
  pick = (a) => a[Math.floor(a.length * R())]
const rock = 0x46526a,
  stone = 0x768399,
  ink = 0x252436,
  oak = 0x512b2c,
  wood = 0x86513c,
  gold = 0xd29451,
  sun = 0xffc868,
  ruby = 0x952539
const b = new Batch(),
  f = new Batch()
const at = (x, z, yaw = 0, s = 1, y = 0) => {
  for (let v of [b, f]) v.at(x, y, z, yaw, s)
}
const reset = () => at(0, 0)
const pal = [
  [0x334948, 0x4e6665, 0x42515b, 0x778087, 0x457163, 0x8d995c],
  [0x344647, 0x76723e, 0x74523a, 0xa47f52, 0x4f8748, 0xd0b54e],
  [0x2c2945, 0x504776, 0x483b5b, 0x73688b, 0x9353af, 0x5d6dae],
  [0x37222a, 0x73342c, 0x553638, 0x9b5843, 0xb34332, 0x91453a],
  [0x282030, 0x50303e, 0x573641, 0x764a4d, 0x942831, 0xec763e],
]
function ground(parent, x0) {
  let m = new Batch()
  const z0 = -34,
    z1 = 35,
    step = 0.69,
    nx = Math.round(12 / step),
    nz = Math.round((z1 - z0) / step)
  let grid = []
  for (let i = 0; i <= nx; i++) {
    grid[i] = []
    for (let j = 0; j <= nz; j++) {
      let x = x0 + ((i + (i === 0 || i === nx ? 0 : range(-0.33, 0.33))) * 12) / nx,
        z = z0 + ((j + range(-0.23, 0.23)) * (z1 - z0)) / nz
      if (i === 0 || i === nx) z = z0 + (j * (z1 - z0)) / nz
      grid[i][j] = [x, range(-0.044, 0), z]
    }
  }
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const a = grid[i][j],
        [x, , z] = a,
        k = zone(x + range(-1.55, 1.55)),
        p = pal[k],
        d = Math.abs(z - road(x))
      const noise =
        0.47 +
        0.19 * Math.sin(x * 1.3 + z) * Math.cos(z * 1.6) +
        0.24 * Math.sin(x * 0.66 - z * 0.38) +
        0.18 * Math.cos(z * 2.7 + x * 0.86)
      let color = C(p[0]).lerp(C(p[1]), noise)
      let lane = d + noise * 1.4 < 2.91 || (k && Math.abs(Math.abs(z) - 12) + noise < 1.51)
      if (lane || (k === 4 && Math.hypot(x - 112, z) < 8)) color = C(p[2]).lerp(C(p[3]), noise * 0.48)
      if (k === 0 && x > -8 && z > -9 && z < 10) color = C(ink)
      if (Math.abs(z) > 22 || x < -8 || x > 122) color.multiplyScalar(0.51)
      m.tri(shade(color, range(0.85, 1.09)), a, grid[i][j + 1], grid[i + 1][j])
      m.tri(shade(color, range(0.88, 1.12)), grid[i + 1][j], grid[i][j + 1], grid[i + 1][j + 1])
      if (k === 0 && x < 9.95 && x > -10 && z > -13 && z < 13) continue
      if ((lane && R() < 0.52) || (k === 4 && R() < 0.6)) {
        const w = range(0.19, 0.53)
        m.cyl(shade(p[3], range(0.61, 1.24)), x, 0.001, z, w, w * 1.11, range(0.017, 0.068), 6, [
          0,
          range(0, 2),
          0,
        ])
      }
      if (R() < 0.34) {
        let size = range(0.023, 0.131)
        m.gem(shade(pick([p[3], p[1], p[0]]), range(0.83, 1.51)), x, 0.022, z, size, size * 0.61, size * 0.81)
      }
      if (!lane && k !== 4 && R() < 0.66) {
        let c = shade(pick([p[4], p[5]]), range(0.52, 1.41)),
          s = range(0.084, 0.265)
        for (let h = 0; h < 5; h++) {
          let u = x + range(-0.27, 0.27),
            v = z + range(-0.24, 0.24)
          m.tri(
            c,
            [u - 0.045, 0, v],
            [u + 0.045, 0, v + 0.034],
            [u + range(-0.13, 0.18), s * range(0.61, 1.72), v + range(-0.076, 0.076)]
          )
        }
        if (R() < 0.105)
          for (let h = 0; h < 3; h++)
            m.spike(
              pick(k === 2 ? [0xf1a7ff, 0x8672ff] : [0xffcc64, 0xfff4c4, 0xed764b]),
              x + R() * 0.366,
              s,
              z + R() * 0.36,
              0.049,
              0.085,
              0.046
            )
      }
    }
  if (x0 < 12 && x0 >= -12) {
    for (let i = 0; i < 15; i++)
      for (let j = -17; j <= 17; j++) {
        let x = x0 + i * 0.8 + (j % 2) * 0.4,
          z = j * 0.69
        if (x > 9.86 || x < -9.1) continue
        let border = j % 7 === 0 || i % 7 === 0
        m.box(
          shade(border ? 0x686578 : 0x555972, range(0.72, 1.22)),
          x,
          0.001,
          z,
          0.78,
          0.05 + R() * 0.018,
          0.668
        )
        for (let n = 0; n < 3; n++)
          if (R() < 0.41)
            m.spike(
              pick([gold, 0x974330, 0xea9741]),
              x + range(-0.34, 0.34),
              0.043,
              z + range(-0.27, 0.27),
              0.064,
              0.009,
              0.037,
              [0, R() * 3, 0]
            )
      }
  }
  m.mesh(parent, surface, false)
}
export function pillar(x, z, h, w, trim = false) {
  b.cyl(rock, x, h * 0.5, z, w * 0.79, w * 0.96, h, 8)
  for (const [y, r, d, c] of [
    [0.17, 1.42, 0.34, rock],
    [0.42, 1.15, 0.21, stone],
    [0.61, 1, 0.09, gold],
    [h - 0.24, 1, 0.13, stone],
    [h - 0.11, 1.09, 0.09, gold],
    [h, 1.26, 0.16, rock],
    [h + 0.162, 1.38, 0.176, stone],
  ]) {
    b.cyl(c, x, y, z, w * r, w * r, d, 8)
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * pi) / 4
    b.beam(
      stone,
      [x + Math.sin(a) * w * 0.886, 0.6, z + Math.cos(a) * w * 0.886],
      [x + Math.sin(a) * w * 0.747, h - 0.33, z + Math.cos(a) * w * 0.747],
      w * 0.1,
      w * 0.072
    )
  }
  if (trim) b.spike(gold, x, h + 0.52, z, w * 0.497, 0.82, w * 0.497)
}
function fire(parent, x, y, z, size = 1, c = sun) {
  at(x, z, 0, size, y)
  b.cyl(ink, 0, 0.005, 0, 0.288, 0.145, 0.256, 8)
  b.cyl(gold, 0, 0.13, 0, 0.298, 0.296, 0.061)
  for (let j = 0; j < 6; j++) {
    const a = (j * pi) / 3
    b.spike(ink, 0.293 * Math.sin(a), 0.219, 0.293 * Math.cos(a), 0.039, 0.173, 0.039)
  }
  f.gem(c, 0, 0.268, 0, 0.235, 0.264, 0.235)
  f.spike(c === sun ? 0xff852b : c, 0.032, 0.482, 0, 0.134, 0.391, 0.131, [0.082, 0, -0.175])
  f.spike(0xfff8bf, 0, 0.32, 0.101, 0.127, 0.251, 0.134)
  glow(parent, c === sun ? 0xff8024 : c, x, y + 0.437 * size, z, 2.91 * size, 0.92)
  glow(parent, 0xffe89c, x, y + 0.36 * size, z + 0.12, 1.042 * size, 0.9)
  stain(parent, c === sun ? 0xff8226 : c, x, 0.078, z, size * 5, size * 5, 0.56)
  reset()
}
function banner(x, z, w, y, h, c = ruby) {
  b.box(gold, x, y, z, w * 1.32, 0.063, 0.067)
  for (let s of sides) b.gem(gold, x + s * w * 0.67, y, z, 0.074)
  for (let i = 0; i < 8; i++) {
    const v = (i, u) => [
      x + (i / 8 - 0.5) * w,
      y - u * (h - Math.abs(4 - i) * 0.092),
      z + 0.026 * Math.cos(i * 1.93) + u * 0.085,
    ]
    b.quad(
      i === 0 || i === 7 ? gold : shade(c, 0.87 + 0.18 * (i % 2)),
      v(i, 0),
      v(i + 1, 0),
      v(i + 1, 1),
      v(i, 1)
    )
  }
  b.spike(gold, x, y - h * 0.478, z + 0.111, w * 0.208, 0.48, 0.032)
  b.spike(c, x, y - h * 0.486, z + 0.146, w * 0.124, 0.35, 0.022)
  b.ring(gold, x, y - h * 0.491, z + 0.139, w * 0.222, 0.023, 24, [0, 0, 0])
}
function tree(x, z, h, type, k) {
  at(x, z, R() * 6, h / 4)
  const bark = k > 1 ? 0x362333 : 0x4e3030
  b.beam(bark, [0, -0.2, 0], [0.182, 2.782, 0], 0.328, 0.151, 7)
  for (let j = 0; j < 5; j++) {
    let a = j * 1.257,
      u = Math.sin(a),
      v = Math.cos(a)
    b.beam(bark, [0, 0.852, 0], [u * 0.853, 0.025, v * 0.853], 0.202, 0.073)
    if (type !== 1) {
      b.beam(bark, [0.114, 1 + 0.2 * j, 0], [u * 1.117, 2.347 + 0.2 * j, v], 0.129, 0.065)
      b.beam(bark, [u * 1.117, 2.347 + 0.2 * j, v], [u * 0.955, 3.3 + j * 0.17, v * 1.246], 0.072, 0.007)
      if (type === 2) {
        b.beam(bark, [u * 0.735, 2 + j * 0.2, v * 0.7], [u * 1.73, 2.62 + j * 0.235, v * 1.453], 0.096, 0)
        continue
      }
      let c = pick(k === 2 ? [0x795183, 0x644376, 0xb96081] : [0x9f341c, 0xd8591c, 0xef7d22, 0xe3a12d])
      for (let i = 0; i < 4; i++)
        b.gem(
          shade(c, 0.66 + i * 0.21),
          u * 1.057 + range(-0.521, 0.531),
          2.575 + j * 0.24 + range(-0.377, 0.471),
          v * 1.138 + range(-0.451, 0.427),
          range(0.683, 1.27),
          range(0.53, 1.126),
          range(0.69, 1.191),
          [R(), R(), R()]
        )
    }
  }
  if (type === 1)
    for (let j = 0; j < 5; j++) {
      let c = shade(k === 2 ? 0x374467 : 0x215054, 0.66 + j * 0.13),
        w = 1.556 - 0.246 * j
      b.cyl(c, 0.098, 1.577 + j * 0.617, 0, 0, w, 1.783, 8, [0.035, j * 0.592, 0.09])
      for (let i = 0; i < 8; i++)
        b.spike(
          shade(c, 0.88 + R() * 0.35),
          Math.sin((i * pi) / 4) * w * 0.783,
          1.225 + j * 0.609,
          Math.cos((i * pi) / 4) * w * 0.786,
          0.283,
          0.49,
          0.282,
          [0.05, (i * pi) / 4, 0.374]
        )
    }
  reset()
}
function crystals(parent, x, z, h, k) {
  const c = k === 2 ? 0xb159fa : 0xff4929
  for (let i = -2; i <= 2; i++) {
    let y = (h * range(0.62, 1.178)) / (1 + Math.abs(i) * 0.48)
    b.spike(
      shade(c, range(0.42, 1.197)),
      x + i * h * 0.196,
      y * 0.384,
      z + 0.208 * Math.sin(i * 2),
      h * 0.156,
      y * 0.792,
      h * 0.161,
      [0.135, i * 0.413, -i * 0.296]
    )
  }
  f.spike(k === 2 ? 0xf3caff : 0xffb82e, x, h * 0.817, z + h * 0.068, h * 0.068, h * 0.363, h * 0.047)
  glow(parent, c, x, h * 0.696, z, 2.092 * h, 0.7)
  stain(parent, c, x, 0.08, z, 4 * h, 4 * h, 0.53)
}
function rubble(x, z, s, k) {
  const c = k < 2 ? 0x495967 : k === 2 ? 0x544562 : 0x4c3443
  for (let j = 0; j < 6; j++) {
    let w = s * range(0.28, 0.89)
    b.rock(
      shade(c, range(0.66, 1.265)),
      x + range(-0.75, 0.75) * s,
      0,
      z + range(-0.72, 0.72) * s,
      w,
      w * range(0.5, 1.633),
      w * range(0.816, 1.25),
      [R(), R(), R()]
    )
  }
}
function arch(x, z, r, y) {
  for (let i = 0; i < 17; i++) {
    let a = ((i - 8) * pi) / 17
    b.box(
      i === 8 ? gold : shade(stone, range(0.7, 1)),
      x + Math.sin(a) * r,
      y + Math.cos(a) * r,
      z,
      r * 0.187,
      i === 8 ? 0.695 : 0.48,
      0.675,
      [0, 0, -a]
    )
  }
}
function house(parent, x, z, s, yaw) {
  at(x, z, yaw, s)
  b.box(rock, 0, 0.455, 0, 4.79, 0.915, 3.83)
  b.box(0x935245, 0, 1.835, 0, 4.476, 2.366, 3.545)
  for (let i = 0; i < 6; i++) b.box(oak, i * 0.88 - 2.205, 1.933, 1.831, 0.113, 2.694, 0.152)
  for (let h of [0.89, 2.692, 3.044]) b.box(wood, 0, h, 1.784, 4.726, 0.173, 0.236)
  for (let a of sides) {
    const x = a * 1.441
    b.box(ink, x, 1.871, 1.896, 0.927, 1.288, 0.224)
    f.box(sun, x, 1.847, 2.014, 0.739, 0.969, 0.021)
    for (let v of [-1, 0, 1]) b.box(oak, x + v * 0.33, 1.828, 2.044, 0.061, 1.117, 0.058)
    b.box(oak, x, 1.975, 2.046, 0.793, 0.081, 0.064)
    b.box(wood, x, 1.251, 2.024, 1.064, 0.119, 0.414)
    glow(
      parent,
      0xff8633,
      x * s * Math.cos(yaw) + 2.1 * s * Math.sin(yaw) + parent.userData.hx,
      1.776 * s,
      z + 2.15 * s * Math.cos(yaw) - x * s * Math.sin(yaw),
      2.83 * s,
      0.61
    )
  }
  b.box(oak, 0, 1.164, 1.823, 1.235, 2.27, 0.234)
  for (let i = -2; i <= 2; i++) b.box(wood, i * 0.199, 1.125, 1.954, 0.179, 2.131, 0.033)
  for (let y of [0.525, 1.741]) b.box(ink, 0, y, 2, 1.052, 0.126, 0.07)
  b.ring(gold, 0.331, 1.141, 2.044, 0.093, 0.025, 12, [0, 0, 0])
  for (let i = 0; i < 3; i++)
    b.box(stone, 0, 0.092 + i * 0.117, 2.676 - i * 0.29, 1.966 - i * 0.151, 0.167, 0.825)
  for (let a of sides) {
    b.box(ink, 0, 4.144, a * 1.237, 5.307, 0.23, 3.732, [a * 0.795, 0, 0])
    for (let j = 0; j < 7; j++)
      for (let i = 0; i < 11; i++) {
        let color = shade(0x34345d, range(0.71, 1.69))
        b.box(
          color,
          -2.437 + i * 0.483 + (j % 2) * 0.101,
          2.979 + j * 0.423,
          a * (2.553 - 0.403 * j),
          0.481,
          0.157,
          0.704,
          [a * 0.719, 0, 0]
        )
      }
    b.tri(oak, [a * 2.2, 2.947, -2.31], [a * 2.2, 2.947, 2.31], [a * 2.2, 5.437, 0])
  }
  b.box(gold, 0, 5.637, 0, 5.511, 0.192, 0.282)
  b.box(rock, 1.625, 4.907, -0.73, 0.675, 2.578, 0.684)
  b.box(ink, 1.625, 6.174, -0.73, 0.825, 0.244, 0.825)
  for (let i of sides) b.spike(gold, i * 2.638, 5.749, 0, 0.112, 0.54, 0.133)
  reset()
}
function bell(parent, x, z, h, s) {
  at(x, z, 0, s, h)
  for (const [y, r, base, l] of [
    [0, 0.61, 0.669, 0.796],
    [-0.538, 0.666, 0.89, 0.342],
    [0.497, 0.384, 0.611, 0.226],
    [-0.735, 0.912, 0.92, 0.087],
    [0.15, 0.63, 0.63, 0.063],
    [-0.453, 0.751, 0.751, 0.061],
  ])
    b.cyl(l < 0.15 ? sun : gold, 0, y, 0, r, base, l, 16)
  for (let j = 0; j < 12; j++)
    b.spike(
      lightGold,
      Math.sin((j * pi) / 6) * 0.658,
      -0.122,
      Math.cos((j * pi) / 6) * 0.658,
      0.051,
      0.192,
      0.044
    )
  b.ring(gold, 0, 0.668, 0, 0.199, 0.057, 16, [0, 0, 0])
  b.gem(ink, 0, -0.836, 0, 0.227)
  f.cyl(sun, 0, -0.799, 0, 0.832, 0.799, 0.025, 16)
  reset()
  glow(parent, sun, x, h - 0.892 * s, z, 2.45 * s)
}
const lightGold = 0xf9d380
const focusPoint = new T.Vector3()
const foliage = surface.clone()
foliage.onBeforeCompile = (shader) => {
  shader.uniforms.focusPoint = { value: focusPoint }
  shader.vertexShader =
    'varying vec3 rel; uniform vec3 focusPoint;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      `
   #include <project_vertex>
   rel=mvPosition.xyz-(viewMatrix*vec4(focusPoint,1.)).xyz;
 `
    )
  shader.fragmentShader =
    'varying vec3 rel;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
   #include <color_fragment>
   float fade = (1.-smoothstep(1.45,3.8,length(rel.xy)))*smoothstep(.01,1.,rel.z);
   if(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))) < fade*.91)discard;
 `
    )
}
function finish(parent, material = foliage) {
  if (b.p.length) b.mesh(parent, material)
  if (f.p.length) f.mesh(parent, true)
}
function stall(parent, x, z, yaw) {
  at(x, z, yaw)
  b.box(oak, 0, 0.424, 0, 2.59, 0.844, 0.972)
  for (let j = -4; j <= 4; j++) {
    b.box(shade(wood, j % 2 ? 0.82 : 1.15), j * 0.268, 0.424, 0.513, 0.241, 0.805, 0.082)
    b.box(shade(wood, 1.16), j * 0.287, 0.906, 0, 0.274, 0.13, 1.118)
    const u = j * 0.285,
      c = j % 2 ? 0xf0bc7a : ruby
    b.box(c, u, 2.37, 0, 0.289, 0.058, 1.68, [0.27, 0, 0])
    b.box(c, u, 2.063, 0.797, 0.286, 0.26, 0.06)
    b.tri(c, [u - 0.143, 1.941, 0.831], [u + 0.143, 1.941, 0.831], [u, 1.809, 0.836])
  }
  for (let s of sides) {
    b.cyl(oak, s * 1.25, 1.265, -0.29, 0.058, 0.078, 2.523)
    b.spike(gold, s * 1.25, 2.59, -0.29, 0.084, 0.221, 0.092)
    b.box(gold, s * 1.158, 0.415, 0.594, 0.061, 0.789, 0.084)
  }
  b.box(gold, 0, 0.773, 0.593, 2.421, 0.056, 0.089)
  b.box(gold, 0, 0.11, 0.593, 2.421, 0.056, 0.089)
  for (let j = -2; j <= 2; j++) {
    const u = 0.355 * j,
      h = 1.063 + (j % 2) * 0.04
    b.rock([0xd12138, 0x5c8cff, 0x33927a, 0xcb4399, 0xd12d41][j + 2], u, h, 0.134, 0.159, 0.156, 0.161)
    b.cyl(gold, u, h + 0.146, 0.134, 0.049, 0.074, 0.135)
  }
  b.box(ink, 0.944, 1.038, 0.031, 0.535, 0.119, 0.488)
  b.cyl(gold, 0.928, 1.145, 0, 0.161, 0.161, 0.14)
  f.gem(sun, -1.238, 1.71, 0.334, 0.133, 0.249, 0.141)
  b.beam(gold, [-1.238, 1.722, 0.334], [-1.238, 2.318, 0.334], 0.02)
  reset()
  glow(parent, sun, x - 1.154, 1.779, z + 0.559, 1.47)
}
function town(parent) {
  for (let [x, z, s, a] of [
    [-5, -7, 1.24, 0.29],
    [5, -8, 1.29, -0.258],
    [-10, 1, 1.158, 1.28],
    [-6, -14, 1, 0],
    [1, -15, 1.44, 0.3],
    [7, -16, 1, 0],
  ]) {
    parent.userData.hx = x
    house(parent, x, z, s, a)
  }
  stall(parent, -5.84, -2.13, 0.39)
  at(5.32, -3.81, -0.415)
  b.cyl(wood, 0, 0.354, 0, 0.478, 0.561, 0.698)
  b.cyl(ink, 0, 0.589, 0, 0.517, 0.512, 0.098)
  b.box(ink, 0, 0.752, 0, 0.895, 0.114, 0.491)
  b.box(0x333047, 0, 0.893, 0, 0.536, 0.233, 0.393)
  b.box(rock, 0, 1.091, 0, 1.159, 0.211, 0.479)
  b.beam(stone, [-0.476, 1.113, 0], [-0.976, 1.156, 0], 0.163, 0.005)
  b.beam(wood, [0.283, 1.294, 0], [1.073, 1.714, 0], 0.05)
  b.box(0x333047, 0.274, 1.317, 0.001, 0.211, 0.252, 0.514, [0.32, 0, 0.227])
  for (let i = 0; i < 3; i++) {
    b.box(gold, 1.143, 0.112 + i * 0.18, 0.104, 0.777 - 0.12 * i, 0.166, 0.336)
    b.box(stone, -1.073, 0.121 + i * 0.19, -0.336, 0.594, 0.143, 0.291)
  }
  reset()
  for (let j = 0; j < 3; j++)
    b.cyl(j === 1 ? gold : rock, 0, 0.068 + j * 0.097, -4.829, 2.251 - 0.32 * j, 2.43 - 0.32 * j, 0.132, 12)
  for (let s of sides) pillar(1.333 * s, -4.91, 3.619, 0.317)
  arch(0, -4.91, 1.333, 3.717)
  bell(parent, 0, -4.91, 2.708, 1.1)
  b.beam(ink, [0, 3.4, -4.91], [0, 4.991, -4.91], 0.065)
  for (let i = 0; i < 2; i++) b.ring(gold, 0, 0.052, 0, 2.966 + 0.138 * i, 0.025, 64)
  for (let j = 0; j < 16; j++)
    b.spike(
      gold,
      Math.sin((j * pi) / 8) * 2.683,
      0.058,
      Math.cos((j * pi) / 8) * 2.683,
      0.101,
      0.022,
      j % 2 ? 0.18 : 0.341,
      [0, (j * pi) / 8, 0]
    )
  for (let s of sides) {
    for (let j = 0; j < 5; j++) {
      let z = road(10) + (4.766 + j * 3.016) * s,
        h = 2.578
      for (let row = 0; row < 6; row++)
        for (let i = 0; i < 3; i++)
          b.box(
            shade(rock, range(0.76, 1.161)),
            10,
            0.223 + row * 0.421,
            z + i - 1 + (row % 2) * 0.228,
            0.954,
            0.399,
            0.973
          )
      b.box(stone, 10, h, z, 1.17, 0.215, 3.073)
      for (let i = -1; i <= 1; i++) b.box(rock, 10, h + 0.311, z + i, 1.124, 0.625, 0.598)
    }
    for (let x of [9.79]) {
      let z = road(10) + s * 3.353
      pillar(x, z, 4.21, 0.711)
      b.cyl(ink, x, 4.723, z, 0.75, 1.142, 0.621, 8)
      b.cyl(0x41345c, x, 5.976, z, 0.028, 0.948, 2.198)
      b.spike(gold, x, 7.132, z, 0.102, 0.509, 0.12)
      banner(x, z + 0.813, 1.059, 4.032, 2.388)
    }
    for (let [x, z] of [
      [1.99 * s, -3.638],
      [8.15, road(10) + s * 2.616],
      [-4.68 * s, 4.77],
    ]) {
      pillar(x, z, 1.126, 0.322)
      fire(parent, x, 1.461, z, 1.274)
    }
    for (let i = 0; i < 7; i++) {
      const x = s * range(2.9, 8.15),
        z = range(6.2, 10.7)
      rubble(x, z, range(0.51, 1.22), 0)
    }
  }
  finish(parent)
}
function woods(parent, x0) {
  for (let x = x0 + 0.61; x < x0 + 12; x += range(1.42, 2.568)) {
    const k = zone(x)
    for (let s of sides) {
      for (let z of [range(24, 27), range(28, 32)]) {
        rubble(x, z * s, range(1, 2.1), k)
        if (k < 3) tree(x, z * s, range(3, 7), R() < 0.67 ? 1 : 0, k)
        else if (R() < 0.46) pillar(x, z * s, range(2.26, 7.78), range(0.445, 1.117), true)
      }
      if (k === 0) {
        if (x < -8 || (s < 0 && x < 8))
          tree(x, s * range(9.11, 12.77), range(3.12, 6.74), R() < 0.43 ? 1 : 0, 0)
        continue
      }
      for (let z of [road(x) + s * range(5.35, 7.585), s * range(16.63, 20.695)]) {
        if (
          (k === 4 && Math.hypot(x - 112, z) < 10.3) ||
          x < 11 ||
          vigils.some(([u, v]) => Math.hypot(x - u, z - v) < 5.2)
        )
          continue
        const size = range(0.44, 1.045)
        rubble(x, z, size, k)
        if (k === 1 && R() < 0.807)
          tree(x, z, range(2.347, 5.435) * (s > 0 && z < 14 ? 0.58 : 1), R() < 0.424 ? 1 : 0, k)
        else if (k === 2 && R() < 0.528) crystals(parent, x, z, range(0.83, 2.831), k)
        else if (k > 1 && R() < 0.383) tree(x, z, range(2.087, 4.128), 2, k)
        else if (k >= 3 && R() < 0.6) crystals(parent, x, z, range(0.651, 1.854), k)
        else if (k > 1) pillar(x, z, range(1, 3.465), range(0.238, 0.713))
      }
    }
  }
  if (x0 <= 112 && x0 + 12 > 112) {
    for (let i = 0; i < 3; i++) b.ring(gold, 112, 0.053, 0, 7.116 + i * 0.252, 0.041, 64)
    for (let i = 0; i < 24; i++) {
      let a = (i * pi) / 12
      b.spike(
        gold,
        112 + Math.sin(a) * 6.549,
        0.053,
        Math.cos(a) * 6.549,
        0.215,
        0.017,
        i % 2 ? 0.358 : 0.726,
        [0, a, 0]
      )
      if (i > 6 && i < 19 && i % 2 === 0) {
        let x = 112 + Math.sin(a) * 9.56,
          z = 9.56 * Math.cos(a)
        pillar(x, z, 5, 0.667, true)
        banner(x, z + 0.637, 1.266, 4.745, 3.364)
        fire(parent, x, 5.27, z, 1.654)
      }
    }
    arch(112, -9.32, 4.73, 5.43)
    bell(parent, 112, -9.32, 6.958, 2.363)
  }
  finish(parent)
}
function lamps(parent) {
  for (let x = 14; x < 103; x += 8) {
    let k = zone(x),
      s = x % 16 === 14 ? -1 : 1,
      z = road(x) + s * 3.956
    if (k === 1) {
      b.beam(oak, [x, 0, z], [x, 2.85, z], 0.122, 0.092)
      b.beam(wood, [x - 0.691, 2.592, z], [x + 0.255, 2.592, z], 0.082)
      b.beam(oak, [x, 2.028, z], [x - 0.54, 2.592, z], 0.053)
      b.beam(ink, [x - 0.527, 2.592, z], [x - 0.527, 2.093, z], 0.025)
      f.box(sun, x - 0.527, 1.861, z, 0.328, 0.488, 0.334)
      b.cyl(ink, x - 0.527, 2.175, z, 0.072, 0.386, 0.217, 4)
      b.cyl(gold, x - 0.527, 1.609, z, 0.244, 0.167, 0.115, 4)
      glow(parent, 0xff972f, x - 0.527, 1.913, z, 2.6)
      stain(parent, 0xff922c, x, 0.077, z, 4, 4, 0.6)
    } else {
      pillar(x, z, 1.75, 0.354)
      fire(parent, x, 2.078, z, 1.14, k === 2 ? 0xc58aff : sun)
      if (k === 2) {
        for (let j = 0; j < 4; j++) {
          let u = x + range(-2, 2),
            v = z + s * range(0.51, 1.645)
          b.box(rock, u, 0.48, v, 0.636, 1.06, 0.346, [0, 0.137, 0.09])
          b.cyl(stone, u, 0.976, v, 0.376, 0.411, 0.235)
          f.spike(0xde9dff, u, 0.657, v + 0.183, 0.053, 0.239, 0.038)
        }
      }
    }
  }
  finish(parent)
}
export function landscape(scene) {
  let root = group(scene),
    townGroup = group(root)
  town(townGroup)
  let chunks = []
  for (let x = -24; x <= 132; x += 12) {
    let floor = group(root),
      obj = group(root)
    chunks.push({ floor, obj, x: x + 6 })
    ground(floor, x)
    woods(obj, x)
  }
  lamps(root)
  const towers = vigils.map(([x, z]) => {
    const torch = group(root, x, 0, z)
    for (let i = 0; i < 3; i++)
      b.cyl(i === 1 ? gold : rock, 0, 0.084 + 0.138 * i, 0, 0.972 - i * 0.179, 1.05 - i * 0.179, 0.166, 8)
    for (let j = 0; j < 8; j++) {
      let a = (j * pi) / 4
      b.spike(gold, 0.557 * Math.sin(a), 0.644, 0.557 * Math.cos(a), 0.093, 0.57, 0.112)
    }
    b.ring(gold, 0, 0.078, 0, 2.17, 0.036, 48)
    b.ring(gold, 0, 0.078, 0, 2.35, 0.016, 48)
    b.ring(stone, 0, 0.078, 0, 6.65, 0.034, 64)
    finish(torch)
    const lantern = group(torch)
    f.spike(0xffebae, 0, 0, 0, 0.253, 0.564, 0.254)
    for (let i of [-1, 1]) b.ring(gold, 0, 0, 0, 0.629, 0.042, 24, [0, i * 0.76, 0.31])
    b.mesh(lantern)
    f.mesh(lantern, true)
    glow(lantern, 0xffaf36, 0, 0, 0, 3.75)
    const bloom = stain(torch, 0xff9b29, 0, 0.082, 0, 6, 6, 0.439)
    let orbit = new Batch().ring(0xffca54, 0, 0.135, 0, 6.65, 0.055, 64).mesh(torch, true)
    return { torch, lantern, bloom, orbit, x, z }
  })
  return {
    root,
    update(x, z, states) {
      const t = performance.now() * 0.001
      towers.forEach((o, i) => {
        const [seconds, active] = states[i]
        o.torch.visible = Math.abs(x - o.x) < 23 && Math.abs(z - o.z) < 18
        o.lantern.visible = o.bloom.visible = !seconds || !!active
        o.orbit.visible = !!active
        o.lantern.position.y = 1.624 + Math.sin(t * 2.8) * 0.19
        o.lantern.rotation.y = t * (active ? 3 : 1)
        o.bloom.scale.setScalar(active ? 12 : 6)
      })
      focusPoint.set(x, 1, z)
      townGroup.visible = x < 35
      for (let chunk of chunks) chunk.floor.visible = chunk.obj.visible = Math.abs(chunk.x - x) < 35
    },
  }
}
export function altar(scene) {
  let root = group(scene)
  for (let i = 0; i < 4; i++)
    b.cyl(i % 2 ? 0x595165 : 0x332f40, 0, -0.13 - i * 0.164, 0, 5.62 + i * 0.232, 5.68 + i * 0.235, 0.164, 48)
  for (let r of [3.685, 3.783, 5.33]) b.ring(gold, 0, -0.041, 0, r, 0.023, 80)
  for (let j = 0; j < 48; j++) {
    let a = (j * pi) / 24
    b.spike(gold, 4.254 * Math.sin(a), -0.041, 4.254 * Math.cos(a), 0.081, 0.029, j % 2 ? 0.213 : 0.369, [
      0,
      a,
      0,
    ])
  }
  for (let s of sides) {
    for (let j = 0; j < 4; j++) {
      const x = s * (3.48 + j * 2.114),
        z = -2.5 - j * 0.551
      pillar(x, z, 6.2, 0.44)
      banner(x, z + 0.418, 1.113, 5.716, 3.638)
      if (j === 0) b.beam(ink, [x, 6, -2.5], [s * 1.94, 3.8, -2.87], 0.011)
    }
    for (let j = 0; j < 28; j++) {
      let x = range(5.4, 10.13) * s,
        z = range(-7.849, 1.174)
      rubble(x, z, range(0.331, 1.558), 0)
      if (j % 2) tree(x, z, range(3, 7), j % 3 ? 1 : 0, 0)
    }
    for (let x of [1.356, 3.239]) {
      const z = x > 2 ? 0.679 : -2.239
      pillar(x * s, z, 0.93, 0.236)
      fire(root, x * s, 1.218, z, x > 2 ? 0.746 : 0.571)
    }
  }
  for (let j = 0; j < 50; j++) {
    let x = range(-12, 12)
    tree(x, -range(8, 14), range(2.2, 4.64), 1, 1)
  }
  for (let i = 0; i < 3; i++) {
    const x = 2.197 * (i - 1),
      z = i === 1 ? 0.36 : 0
    b.cyl(rock, x, -0.018, z, 1.031, 1.076, 0.173, 24)
    b.ring(gold, x, 0.07, z, 0.976, 0.021, 24)
  }
  finish(root, surface)
  return root
}
