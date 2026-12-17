import {
  T,
  pi,
  tau,
  cos,
  sin,
  max,
  min,
  randGen,
  palette,
  sprinkles,
  ink,
  group,
  solid,
  ball,
  ring,
  cyl,
  line,
  star,
  heart,
  rgb,
  face,
} from './art.js'
import { scene, skyTop, skyLow, skyGlow, sprite, weather, airTime, dusk } from './render.js'
import { toy, flower } from './toys.js'
import { worlds, bed } from './worlds.js'

const white = 0xfffbff,
  gold = 0xffcd37
function arc(g) {
  for (let i = 0; i < 7; i++) {
    let r = 6.42 - i * 0.228
    const m = ball(g, palette[i], 0, 0, 0, 1)
    m.geometry = new T.TorusGeometry(r, 0.132, 16, 110, pi)
    m.userData.spec = 0.14
  }
}
function cloud(g, x, y, z, r, c, count = 7) {
  const p = group(g, x, y, z)
  p.scale.setScalar(r)
  for (let j = 0; j < count; j++) {
    let a = (j / (count - 1) - 0.5) * pi
    let s = 0.498 + 0.36 * cos(a) + 0.14 * cos(j * 5)
    ball(p, c, sin(a) * 1.88, cos(a) * 0.65, 0.35 * sin(j * 7), s, s, s, 0.08, 0, 16)
  }
  ball(p, c, 0, 0.076, 0, 2.056, 0.492, 0.67, 0.061)
}
function rays(g) {
  for (let i = 0; i < 10; i++) {
    let p = group(g)
    p.rotation.z = (i / 10) * tau
    ball(p, 0xff9c24, 0, 0.862, 0, 0.117, 0.227, 0.129, 0.33)
  }
}
function pumpkin(g, x, y, z, r) {
  const o = group(g, x, y, z)
  o.scale.setScalar(r)
  for (let j = 0; j < 8; j++)
    ball(o, 0xff8023, 0.418 * cos((j * pi) / 4), 0.001, 0.418 * sin((j * pi) / 4), 0.44, 0.717, 0.412)
  line(
    o,
    0x68ac36,
    [
      [0, 0.465, 0],
      [0, 0.723, 0],
      [0.174, 0.921, 0],
    ],
    0.097
  )
  face(o, 0, 0, 0.845, 0.713, true)
}
function planet(g, x, y, z, r, c) {
  const l = group(g, x, y, z)
  l.scale.setScalar(r)
  ball(l, c, 0, 0, 0, 0.85)
  ring(l, 0xffb955, 0, 0, 0, 1.239, 0.103).rotation.set(1.303, 0.4, 0.2)
  ball(l, white, 1.34, 0.451, 0.334, 0.151)
}
function seaweed(g, x, y, z, r, c, a) {
  let p = group(g, x, y, z)
  p.rotation.z = a
  p.scale.setScalar(r)
  for (let j = -1; j <= 1; j++) {
    line(
      p,
      c,
      [
        [0, 0, 0],
        [0.1 * j, 0.62, 0],
        [0.426 * j, 0.931, 0],
        [0.47 * j, 1.5 - 0.13 * j * j, 0],
      ],
      0.128
    )
    ball(p, c, 0.47 * j, 1.55 - 0.13 * j * j, 0, 0.19, 0.28, 0.188)
  }
}
function prop(g, id, x, y, z, r, side, j) {
  const p = group(g, x, y, z)
  p.rotation.z = 0.138 * side * sin(j + 2)
  p.scale.setScalar(r)
  switch (id) {
    case 'reef':
      seaweed(p, 0.3, 0, 0, 1.42, 0xff7b9e, -0.164)
      seaweed(p, -0.42, -0.136, 0.12, 1, 0x8d63fc, 0.41)
      seaweed(p, 0.738, 0, 0.29, 0.744, 0xffad3d, -0.326)
      break
    case 'cake':
      for (let a = 0; a < 2; a++) {
        let k = group(p, 0.46 * (a * 2 - 1), 1.19 + a, 0.07 * a)
        k.rotation.z = (a * 2 - 1) * -0.237
        if (a) k.add(toy('lolly'))
        else {
          line(
            k,
            0xfffcdc,
            [
              [0, 0, 0],
              [0, -1.7, 0],
            ],
            0.082
          )
          k.add(toy('donut'))
        }
        line(
          k,
          0xffeef6,
          [
            [0, -0.86, 0],
            [0, -2.82, 0],
          ],
          0.085
        )
      }
      break
    case 'cosmos':
      planet(p, 0, 0.456, 0, 1.04, j === 0 ? 0xec88fd : 0x47eaf1)
      break
    case 'meadow':
      for (let a = -1; a <= 1; a++) {
        let h = 1.563 + cos(a * 2.156 + j)
        line(
          p,
          0x4ac863,
          [
            [a * 0.164, 0, 0],
            [a * 0.576, h, 0],
          ],
          0.079
        )
        flower(p, a * 0.576, h, 0.12, a === 0 ? 0xff76ae : a === 1 ? white : 0xffb5fe, 0.626)
        ball(p, 0x64e474, 0.536 * a, 0.524, 0.079, 0.232, 0.454, 0.133).rotation.z = -a * 0.71
      }
      break
    case 'spooky':
      pumpkin(p, 0, 0.801, 0, 1.43)
      pumpkin(p, 0.824, 1.934, 0, 0.821)
      break
    case 'snow':
      for (let a = 0; a < 3; a++) {
        cyl(p, 0x42bfc9, 0, 0.585 + 0.624 * a, 0, 0.117, 1 - 0.211 * a, 1.278)
        cyl(p, 0xfcffff, 0, 0.89 + 0.624 * a, 0, 0.026, 0.91 - 0.223 * a, 1.169)
      }
      star(p, gold, 0, 2.83, 0, 0.379)
      break
    case 'sunset':
      seaweed(p, 0, 0, 0, 1.57, 0x32c598, -0.118)
      flower(p, 0, 2.483, 0.38, 0xff7588, 0.397)
      break
    case 'dream':
      star(p, gold, 0.213, 1.04, 0, 0.76)
      star(p, white, -0.463, 2.093, 0, 0.32, 4)
      break
  }
}
function bank(g, c, z, rnd, y, front = false) {
  for (let j = -7; j <= 7; j++) {
    let x = j * 1.8
    const r = 1.39 + rnd() * 0.62
    ball(
      g,
      c,
      x,
      y - r + rnd() * 0.35 + Math.abs(x) * 0.061,
      z + rnd() * 0.64,
      r * 1.23,
      r,
      r,
      0.09,
      0,
      24
    )
    if (!front) ball(g, c, x + 0.68, y - r + 0.036, z + 0.69, r, r, r, 0.09, 0, 20)
  }
}
function ground(g, b) {
  let rnd = randGen(987)
  bank(g, b.clouds, -10, rnd, 3.128)
  bank(g, b.land, -6.94, rnd, 1.843)
  ball(g, b.land, 0, -2.816, -6.66, 19, 4.639, 3.883, 0.062, 0, 64)
}
function front(g, b) {
  let rnd = randGen(2397)
  bank(g, b.land, 2.259, rnd, 0.155, true)
  for (let a of [-1, 1]) {
    let p = group(g, a * 6.676, 0, 3.791)
    for (let i = 0; i < 6; i++) {
      let r = rnd() * 0.53 + 0.571
      ball(p, b.land, a * (i - 2) * 0.837, rnd() * 0.342 + 0.16 * (i - 3), -0.81, r, r, r, 0.13)
    }
    if (b.id === 'snow') {
      const u = group(p, -a * 0.17, 0.629, 0.263)
      ball(u, white, 0, 0, 0, 0.657)
      ball(u, 0xff2174, 0, 0.396, 0, 0.532, 0.16, 0.53)
      ball(u, white, 0, 0.784, 0, 0.493)
      ball(u, gold, 0, 0.742, 0.473, 0.107, 0.086, 0.142)
      for (let d of [-1, 1]) {
        ball(u, ink, d * 0.187, 0.888, 0.457, 0.039, 0.061, 0.038)
        ball(u, 0xff92c2, d * 0.281, 0.712, 0.406, 0.088, 0.046, 0.033)
      }
      ball(u, 0xff264b, 0, 1.202, 0, 0.491, 0.274, 0.417)
      ball(u, white, 0, 1.52, 0, 0.129)
    }
    for (let i = 0; i < 7; i++) {
      let x = -2.7 + i * 0.518,
        w = 0.279 + rnd() * 0.306
      if (i % 3 === 2) star(p, i % 2 ? gold : b.accent, a * x, 0.35 + x * 0.16, 0.24, w, 5).rotation.z = x
      else if (b.id === 'snow' || b.id === 'dream') ball(p, b.accent, a * x, 0.261 + x * 0.18, 0.124, w)
      else if (b.id === 'cake') {
        const c = ball(p, sprinkles[i % 6], a * x, 0.153 + x * 0.21, 0.132, 0.151, 0.392, 0.171)
        c.rotation.z = x * 7.8
      } else if (b.id === 'reef')
        star(p, i % 2 ? 0xff5577 : 0xf08955, a * x, 0.153 + x * 0.21, 0.124, w, 5)
      else flower(p, a * x, 0.083 + x * 0.222, 0.451, i % 2 ? b.accent : 0xfffaf1, w)
    }
  }
}
const cache = {}
function geometry(q) {
  if (!cache[q]) {
    let b = worlds[q]
    let island = solid(null, 0, 0, 0, (g) => ground(g, b))
    let edge = solid(null, 0, 0, 0, (g) => front(g, b))
    let sides = [-1, 1].map((a) =>
      solid(null, 0, 0, 0, (g) => {
        prop(g, b.id, 0, 0, 0, 1, a, a === -1 ? 1 : 0)
        if (b.id !== 'cosmos') prop(g, b.id, a * 1.283, -0.4, -0.961, 0.811, a, 1)
      })
    )
    let clouds = solid(null, 0, 0, 0, (g) => {
      const rnd = randGen(281)
      for (let j = 0; j < 11; j++) {
        let x = (j - 5) * 2.88
        cloud(
          g,
          x,
          1.327 + rnd() * 0.75 + 0.018 * x * x,
          -17 + rnd() * 2,
          1.16 + rnd() * 0.66,
          b.clouds,
          7
        )
      }
    })
    cache[q] = { island, edge, clouds, sides }
  }
  return cache[q]
}
const twinkle = `
varying vec2 v;
uniform vec3 tint;
void main(){
 float d=length(v);
 float l=abs(v.x*v.y);
 float s=(1.-smoothstep(.002,.077,l+.066*d*d));
 gl_FragColor=vec4(tint,s+.32*max(0.,1.-d));
}`
export function makeStage() {
  let rainbow = solid(scene, 0, 0, -13, arc)
  let foot = group(scene)
  let sun = group(scene)
  let sunshine = solid(sun, 0, 0, 0, (g) => {
    ball(g, 0xffdb36, 0, 0, 0, 0.72, 0.72, 0.63, 0.44)
    face(g, 0, -0.031, 0.623, 0.682)
  })
  let beams = solid(sun, 0, 0, -0.109, rays)
  let moon = solid(sun, 0, 0, 0, (g) => {
    ball(g, 0xffed82, 0, 0, 0, 0.781, 0.773, 0.619, 0.25)
    star(g, gold, 0.636, 0.442, 0.452, 0.259)
    face(g, 0, -0.034, 0.618, 0.669, true)
  })
  let windy = solid(scene, 0, 0, 0, (g) => {
    ball(g, white, 0, 0, 0, 0.757, 0.705, 0.601, 0.15)
    for (let a of [-1, 1]) ball(g, white, a * 0.612, -0.133, 0.022, 0.488, 0.443, 0.438, 0.14)
    ball(g, white, 0, -0.317, 0.086, 0.797, 0.324, 0.498, 0.15)
    face(g, 0, -0.045, 0.612, 0.714)
  })
  let rnd = randGen(325),
    lights = []
  for (let j = 0; j < 87; j++) {
    let tint = rgb(j % 3 === 1 ? 0xfff898 : 0xffffff)
    let o = sprite(scene, twinkle, { tint: { value: tint } }, true)
    lights.push({ o, x: rnd(), y: rnd(), r: 0.041 + rnd() ** 2 * 0.17 })
  }
  let puffs = solid(scene, 0, 0, -18, (g) => {
    for (let a of [-1, 1]) {
      cloud(g, a * 8.981, 6, 0, 1.272, white)
      cloud(g, a * 6.785, 7.084, 0.17, 0.303, white)
      cloud(g, a * 10.704, 9.76, 0, 0.594, white)
    }
  })
  let extra = solid(scene, 0, 0, -4.51, (g) => {
    for (let a of [-1, 1]) cloud(g, 2.58 * a, 0, 0, 1.38, white)
  })
  let last = -1
  const evening = nursery()
  const distant = scenery()
  return function stage(s) {
    let { w, h, tall } = s.layout,
      t = s.time,
      q = s.world,
      b = worlds[q]
    weather.value = q
    airTime.value = t
    dusk.value = q === bed ? 0 : min(1, max(0, (s.played - 883) / 119))
    if (q !== last) {
      foot.clear()
      const { island, edge, clouds, sides } = geometry(q)
      foot.add(island, edge, clouds, ...sides)
      skyTop.copy(rgb(b.sky[0]))
      skyLow.copy(rgb(b.sky[1]))
      skyGlow.copy(rgb(b.sky[2]))
      last = q
    }
    evening(s)
    distant(s)
    const lunar = ['cosmos', 'dream', 'spooky'].includes(b.id)
    sunshine.visible = beams.visible = !lunar
    moon.visible = lunar
    let { island, edge, clouds, sides } = geometry(q)
    let sw = min(w / 14.39, 1.43)
    edge.scale.x = sw
    island.scale.x = max(1, w / 21)
    rainbow.visible = !['cosmos', 'dream', 'spooky', 'reef'].includes(b.id)
    rainbow.position.y = tall ? h * 0.382 - 0.78 : 2.491
    rainbow.scale.set(
      sw * 1.032 * (1 + sin(t * 0.692) * 0.008),
      tall ? h * 0.074 : 0.745 + sin(t * 0.692) * 0.01,
      1
    )
    clouds.position.y = tall ? h * 0.104 : 0.12
    clouds.position.x = sin(t * 0.114) * 0.496
    puffs.visible = !lunar && b.id !== 'reef' && b.id !== 'sunset'
    puffs.position.set(sin(t * 0.183) * 0.398, h - 10, -18.671)
    puffs.scale.x = sw
    extra.visible = tall
    extra.position.y = h * 0.406 - 1.892
    for (let j = 0; j < 2; j++) {
      let a = 2 * j - 1,
        side = sides[j]
      if (b.id === 'cosmos') yOrbit(side, j, w, h, t)
      else side.position.set(a * (w * 0.5 - 0.375), tall ? h * 0.47 : 2.14, -8.5)
      side.rotation.z = -a * (0.217 + 0.031 * sin(t * 1.3 + j))
    }
    for (let i = 0; i < lights.length; i++) {
      let { o, x, y, r } = lights[i]
      let u = sin(t * 1.71 + i * 19.3)
      o.position.set((x - 0.5) * w + 0.185 * sin(t * 0.32 + i), y * h + 0.186 * cos(t * 0.673 + i), -11)
      o.scale.setScalar(r * (0.664 + 0.396 * u) * (lunar ? 1.232 : 1))
    }
    let wave = 1 - sunAnim(s.change),
      pulse = 1 + wave * 0.322
    sun.position.set(s.sun.x, s.sun.y, 1)
    sun.scale.setScalar(pulse * (tall ? 1.08 : 1))
    sun.rotation.z = 0.126 * sin(t * 1.91) + wave * tau
    beams.rotation.z = t * 0.28
    let blow = max(0, 1 - (t - s.storm) / 1.7)
    windy.position.set(s.cloud.x, s.cloud.y, 1)
    windy.rotation.z = 0.18 * sin(t * 1.378) + blow * 0.189 * sin(t * 18)
    windy.scale.set(1 + blow * 0.163, 1 + blow * 0.263 * sin(t * 14), 1)
  }
}
function sunAnim(time) {
  return min(1, time * 1.4)
}

function yOrbit(side, j, w, h, t) {
  side.position.set((j * 2 - 1) * w * 0.438, h * 0.611 + Math.sin(t * 0.85 + j) * 0.241, -13)
  side.scale.setScalar(0.714)
}

function nursery() {
  let mobile = []
  const roots = group(scene)
  for (let j = 0; j < 7; j++) {
    const h = 1.531 + cos(j * 2.094) * 0.747
    const m = solid(roots, 0, 0, 0, (g) => {
      line(
        g,
        0xcea3ff,
        [
          [0, 0.37, 0],
          [0, -h, 0],
        ],
        0.014
      )
      for (let i = 0; i < 3; i++) ball(g, i % 2 ? 0xffed74 : white, 0, -h * 0.238 * (i + 1), 0, 0.065)
      if (j % 3 === 0) heart(g, 0xff7cbc, 0, -h - 0.323, 0, 0.413)
      else star(g, 0xffe969, 0, -h - 0.39, 0, 0.514)
    })
    mobile.push(m)
  }
  return function (s) {
    const v = s.world === bed ? 1 : min(1, max(0, (s.played - 1008) / 10))
    roots.visible = v > 0
    mobile.forEach((m, j) => {
      m.position.set(s.w * 0.0952 * (j - 3), s.h + (1 - v) * 3.32, -2.571)
      let age = s.time - s.mobile[j]
      m.rotation.z =
        0.135 * sin(s.time * 1.411 + j * 0.768) + 0.308 * sin(age * 9.6) * Math.exp(-age * 1.833)
    })
  }
}

// Tiny, slower scenery gives the play space its third layer of depth.
function scenery() {
  const landscape = group(scene),
    cache = []
  let active = -1
  function build(q) {
    const still = group(),
      moving = [],
      rnd = randGen(9327)
    function animate(o, fn) {
      still.add(o)
      moving.push(fn)
    }
    function flakes(c, id, n) {
      for (let i = 0; i < n; i++) {
        let o = id
          ? toy(id)
          : solid(null, 0, 0, 0, (g) =>
              ball(g, c || sprinkles[i % 7], 0, 0, 0, 1, c ? 1 : 2.56, 1, 0.25, 0, 8)
            )
        const x = rnd(),
          y = rnd(),
          r = id ? 0.09 + 0.14 * rnd() : 0.018 + 0.04 * rnd()
        o.scale.setScalar(r)
        animate(o, (w, h, t) => {
          o.position.set(
            w * (x - 0.5) + sin(t * 0.93 + i) * 0.37,
            h * (1 - ((y + t * (0.042 + 0.021 * sin(i))) % 1)),
            -9.541
          )
          o.rotation.z = t * 0.533 + i * 4.73
        })
      }
    }
    function passBy(ids, n) {
      for (let j = 0; j < n; j++) {
        let o = toy(ids[j % ids.length]),
          l = rnd(),
          r = 0.237 + rnd() * 0.218,
          d = rnd() > 0.5 ? 1 : -1
        animate(o, (w, h, t) => {
          let x = (l + t * (0.031 + j * 0.004)) % 1
          o.position.set(
            (w + 2.85) * (x - 0.5) * d,
            h * (0.485 + 0.269 * l) + sin(t * 2.24 + j) * 0.362,
            -10.732 - j * 0.114
          )
          o.scale.set(r, r, r)
          o.rotation.z = 0.265 * cos(t * 2.7 + j)
          if (q === 4 || q === 5) o.scale.x *= 0.726 + 0.271 * cos(t * 12 + j)
          o.rotation.y = d * 0.463 + 0.232 * cos(t * 4.167 + j)
        })
      }
    }
    switch (q) {
      case 1:
        passBy(['fish', 'fish', 'whale'], 7)
        for (let j = 0; j < 17; j++) {
          let c = solid(null, 0, 0, 0, (g) => ring(g, 0x90ffff, 0, 0, 0, 1, 0.081, 0.56, 22))
          let x = rnd(),
            r = rnd() * 0.144 + 0.046
          c.scale.setScalar(r)
          animate(c, (w, h, t) =>
            c.position.set((x - 0.5) * w + 0.217 * sin(t * 2 + j), h * ((t * 0.096 + x * 13) % 1), -9)
          )
        }
        break
      case 2:
        flakes(null, null, 57)
        break
      case 3:
        for (let i = 0; i < 3; i++) {
          let c = solid(null, 0, 0, 0, (g) => planet(g, 0, 0, 0, 0.47, [0x6d8fff, 0xad72ff, 0x4deabb][i]))
          animate(c, (w, h, t) => {
            c.position.set(
              (i - 1) * 0.232 * w + 0.75 * sin(t * 0.336 + i),
              h * (0.583 + 0.097 * cos(t * 0.778 + i)),
              -12.5
            )
            c.rotation.z = sin(t * 0.72 + i) * 0.6
          })
        }
        break
      case 4:
        passBy(['bee', 'butterfly'], 5)
        break
      case 5:
        passBy(['bat'], 6)
        break
      case 6:
        flakes(white, null, 77)
        flakes(white, 'snow', 18)
        break
      case 7: {
        let rock = solid(null, 0, 0, 0, (g) => {
          for (let j = -8; j <= 8; j++) {
            let high = 1.12 + rnd() * 2.167
            const b = group(g, j * 1.4, 2.96, -14 + rnd())
            cyl(b, 0xd7594b, 0, 0, 0, 0.413, 1.018, high * 1.41, 0.18, 12)
            ball(b, 0xf18659, 0, high * 0.685, 0, 0.556, 0.164, 0.523)
            ball(b, 0xee7746, 0, 0.68, 0, 0.648, 0.129, 0.642)
          }
        })
        animate(rock, (w, h, t) => rock.position.set(0.196 * sin(t * 0.445), h * 0.36 - 3.6, 0))
        break
      }
    }
    return { still, moving }
  }
  return function (s) {
    let q = s.world
    if (active !== q) {
      active = q
      landscape.clear()
      if (!cache[q]) cache[q] = build(q)
      landscape.add(cache[q].still)
    }
    for (let fn of cache[q].moving) fn(s.w, s.h, s.time)
  }
}
