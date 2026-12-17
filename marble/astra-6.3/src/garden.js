import { banks } from './grove.js'
import * as T from 'three'
import { compact, TAU, Clay, env, rgb, paint, shader, item, WATER, decal } from './art.js'
import { SPACE, random, smooth, lerp } from './course.js'

const seasons = [
  // depths, shallows, mist, foliage, light, glints, snow, lantern glow
  [0x035a81, 0x52e6c5, 0xc0ebdd, 0xff9fb5, 0xfffdfa, 0xf5fff8, 0, 0],
  [0x063058, 0x44b9b8, 0xffdfab, 0xf45820, 0xffddba, 0xffefb4, 0, 0.4],
  [0x20164d, 0x5375a9, 0xc7acd9, 0xb497ea, 0xada0da, 0xffc9fc, 0, 1],
  [0x0d5384, 0x8adadd, 0xe0f1fa, 0x94c5cd, 0xe6f6ff, 0xeaffff, 1, 0.24],
  [0x00494d, 0x6bdb95, 0xc2efd4, 0x93c339, 0xfff8df, 0xfffcda, 0, 0],
  [0x3b164e, 0xb07289, 0xffb888, 0xffcb51, 0xffc194, 0xffdf6b, 0, 0.8],
  [0x042650, 0x19788d, 0x768dc3, 0xd06a96, 0x94b4d8, 0x83fff3, 0, 1],
  [0x114779, 0x70e7d6, 0xffe8d7, 0xff68aa, 0xf6faff, 0xfff2a5, 0, 0.15],
  [0x101f43, 0x244679, 0xa0d6ea, 0x6c9dc3, 0x8da4e5, 0xb6e1ff, 1, 1],
  [0x005c68, 0xe2d693, 0xffecd7, 0xffe29b, 0xffecdb, 0xfff7bf, 0, 0.12]
].map((a) => a.map((c, i) => (i < 6 ? rgb(c) : c)))
const keys = ['deep', 'shallow', 'fogTint', 'leaf', 'light', 'gleam']
function season(n, seed) {
  if (n < 5) return n
  let count = n < 14 ? 7 : n < 24 ? 8 : n < 42 ? 9 : 10
  if (n === 42) return 9
  const pick =
    (Math.floor(n / 3) + Math.floor(random(seed + Math.floor(n / 3))() * (count - 3)) + (n % 3) * 3) % count
  // Avoid repeating a palette across the boundary between groups.
  if ((n % 3 === 0 || n === 5 || n === 43) && season(n - 1, seed) === pick) return (pick + 1) % count
  return pick
}
export function weather(beat, seed) {
  const n = Math.floor(beat / 24)
  const s = smooth(18.2, 24, beat - n * 24)
  const a = seasons[season(n, seed)],
    b = seasons[season(n + 1, seed)]
  keys.forEach((k, i) => env[k].value.lerpVectors(a[i], b[i], s))
  env.snow.value = lerp(a[6], b[6], s)
  env.glow.value = lerp(a[7], b[7], s)
}

function lotus(variant) {
  const clay = new Clay()
  const rng = random(variant * 123)
  for (let i = 0; i < 3; i++) {
    const count = 9 - i * 2
    for (let j = 0; j < count; j++) {
      let angle = (j / count + i * 0.17) * TAU
      let tilt = 1.1 - i * 0.37 + rng() * 0.19
      const r = 0.21 - i * 0.048
      const p = new T.SphereGeometry(1, compact ? 5 : 7, compact ? 4 : 7)
      const pos = p.attributes.position
      for (let k = 0; k < pos.count; k++) {
        let v = pos.getY(k),
          w = 1 - 0.54 * v * v
        pos.setXYZ(k, pos.getX(k) * w, v, pos.getZ(k) * (1 - 0.3 * v) + v * v * 0.53)
      }
      const dark = rgb(variant === 1 ? 0xffdd9c : 0xeb367d),
        bright = rgb(variant === 1 ? 0xfffcf0 : 0xffd8e3)
      clay.add(
        p,
        (a) => bright.clone().lerp(dark, Math.min(1, Math.abs(a.y * 0.8) + (0.22 - 0.08 * i))),
        r * Math.sin(angle),
        0.13 + i * 0.07,
        r * Math.cos(angle),
        0.115,
        0.262,
        0.061,
        [tilt, angle, 0, 'YXZ']
      )
    }
  }
  clay.oval(0xffb831, 0, 0.34, 0, 0.109, 0.146, 0.109)
  for (let j = 0; j < 12; j++) {
    let a = (j * TAU) / 12
    clay.oval(0xffde52, 0.084 * Math.sin(a), 0.45, 0.084 * Math.cos(a), 0.023, 0.052, 0.023, null, 6)
  }
  return clay.geo()
}
function leafGeometry(id) {
  const g = new Clay(),
    rng = random(id * 745)
  let shade = rgb([0x268043, 0x6faa2e, 0x1e9371, 0x298152][id])
  const pts = compact ? 22 : 38
  const lip = 0.02 + rng() * 0.034
  const radii = Array.from({ length: pts + 1 }, (_, i) => 0.94 + rng() * 0.05 + 0.02 * Math.sin(i * 1.21))
  for (let j = 0; j <= pts; j++) {
    let a = (j / pts) * 5.93
    let u = Math.cos(a),
      v = Math.sin(a)
    for (let i = 0; i <= 4; i++) {
      let r = i === 4 ? 1 : i === 3 ? 0.946 : i === 2 ? 0.75 : i === 1 ? 0.27 : 0
      let d = r * radii[j],
        h = 0.046 + r * 0.022 + Math.sin(a * 4) * 0.023 * r * r + lip * r ** 3
      let c = shade
        .clone()
        .lerp(rgb(0xdaf54b), [0.31, 0.08, 0.24, 0.33, 0.48][i] * (1 + Math.sin(a * 4) * 0.12))
      g.pos.push(d * u, h, d * v)
      g.n.push(-u * r * 0.29, 1, -v * r * 0.29)
      g.c.push(c.x, c.y, c.z)
      g.uv.push(0, 0)
      if (i && j) {
        let k = j * 5 + i
        g.idx.push(k - 1, k, k - 5, k - 5, k - 6, k - 1)
      }
    }
  }
  for (let i = 0; i < 12; i++) {
    let a = i * 0.498,
      r = 0.51 + rng() * 0.26
    g.tube(
      shade.clone().lerp(rgb(0xfff080), 0.37),
      [0.09 * Math.cos(a), 0.05, 0.09 * Math.sin(a)],
      [r * Math.cos(a), 0.084, r * Math.sin(a)],
      0.01,
      0.003,
      3
    )
  }
  g.oval(0xb4d046, 0, 0.055, 0, 0.045, 0.027, 0.045, null, 6)
  return g.geo()
}
const pads = Array.from({ length: 4 }, (_, i) => leafGeometry(i)),
  flowers = [lotus(0), lotus(1), lotus(2)]
function lily(g, rng, x, z, r, bloom) {
  const leaf = item(pads[Math.floor(rng() * 4)], paint, x, WATER, z)
  leaf.rotation.y = rng() * TAU
  leaf.scale.setScalar(r)
  if (compact) leaf.layers.set(0)
  g.add(leaf, decal('shade', x + 0.07, WATER + 0.003, z + 0.04, r * 1.18, r * 1.2, 0x054950, 0.66))
  if (bloom) {
    let f = item(flowers[Math.floor(rng() * 3)], paint, x, WATER + 0.04, z)
    f.scale.setScalar(r * 1.37)
    f.rotation.y = rng() * TAU
    if (compact) f.layers.set(0)
    g.add(f)
    g.add(decal('shade', x + 0.08, WATER + 0.1, z, r * 0.63, r * 0.68, 0x094526, 0.54))
  }
}

function koiBody() {
  let g = new Clay()
  const white = rgb(0xfff3d6)
  const profile = [
    [-1.21, 0.02],
    [-1.09, 0.225],
    [-0.8, 0.323],
    [-0.34, 0.35],
    [0.025, 0.311],
    [0.46, 0.228],
    [0.94, 0.09],
    [1.13, 0.056]
  ]
  const steps = 16
  for (let j = 0; j < profile.length; j++) {
    let [z, r] = profile[j]
    for (let i = 0; i < steps; i++) {
      let a = (i * TAU) / steps
      g.pos.push(r * Math.cos(a), r * 0.8 * Math.sin(a), z)
      g.n.push(Math.cos(a), Math.sin(a), (j / profile.length - 0.5) * 1.5)
      g.uv.push(1, 0)
      g.c.push(white.x, white.y, white.z)
      if (j) {
        let k = j * steps + i,
          l = j * steps + ((i + 1) % steps)
        g.idx.push(k, l, k - steps, l, l - steps, k - steps)
      }
    }
  }
  for (let s of [-1, 1]) {
    g.oval(0xffddbc, s * 0.377, 0.015, -0.31, 0.131, 0.024, 0.345, [0, s * 0.585, 0])
    g.oval(0xffcb88, s * 0.194, 0.01, 1.34, 0.105, 0.05, 0.432, [0, s * 0.53, 0])
    g.oval(0x182537, s * 0.244, 0.073, -0.953, 0.043, 0.047, 0.05)
    g.oval(0xffe4b4, s * 0.244, 0.11, -0.96, 0.014, 0.011, 0.018, null, 6)
    g.oval(0xffcbad, s * 0.205, -0.01, 0.56, 0.074, 0.028, 0.192, [0, s * 0.43, 0])
  }
  g.oval(0xffddb9, 0, 0.197, 0.021, 0.045, 0.11, 0.42, [0.13, 0, 0])
  return g.geo()
}
const fish = koiBody()
const skin = shader(
  `
void main(){
  float x=local.x,z=local.z;
  float pattern=sin(z*8.+sin(x*8.))*cos(x*5.+1.)+sin(z*17.-x*9.)*.18;
  vec3 c=vcol;
  float head=1.-smoothstep(.19,.24,length(vec2(x,z+.78)));
  if(tex.x>.95&&tex.y==0.){
    c=mix(c,vec3(.99,.23,.032),max(head,smoothstep(.04,.18,pattern)));
    c*=.84+.22*norm.y;
  }
  c=mix(c,mix(deep,shallow,.44),.27+.21*(1.-norm.y));
  gl_FragColor=vec4(mist(c*light),1.);
}`,
  { side: T.DoubleSide }
)
skin.vertexShader = skin.vertexShader.replace(
  'vec4 w=modelMatrix*vec4(position,1.);',
  `
  float t=clock*4.8+modelMatrix[3].z;
  vec3 p=position;
  p.x+=sin(t-2.46*p.z)*(.053+.42*smoothstep(-.52,1.64,p.z));
  p.y*=.055;
  vec4 w=modelMatrix*vec4(p,1.);
`
)

export function garden(seed, row) {
  const n = row.n,
    rng = random(seed ^ Math.imul(n + 1, 9123475))
  let g = new T.Group(),
    fishList = []
  g.position.z = -n * SPACE
  for (let side of [-1, 1]) {
    let inner = Math.max(2.74, row.x * side + 2.19)
    if (n === 0 || rng() < 0.73) {
      let x = n === 0 ? (side < 0 ? 5.3 : 6.16) : inner + 0.74 + rng() * 3.46
      let z = n === 0 ? (side < 0 ? 1.38 : -0.9) : rng() * 2.27 - 1.13
      let r = 0.6 + rng() * 0.39
      lily(g, rng, x * side, z, r, n === 0 || rng() < 0.52)
      for (let k = 0; k < 1 + Math.floor(rng() * 3); k++) {
        let a = rng() * TAU,
          d = r * (1.04 + rng() * 0.56)
        lily(
          g,
          rng,
          (x + Math.cos(a) * d) * side,
          z + Math.sin(a) * d,
          r * (0.32 + rng() * 0.32),
          rng() < 0.12
        )
      }
    }
    if (n === 0 || rng() < 0.43) {
      const m = item(fish, skin)
      m.layers.set(0)
      let x = n === 0 ? (side === 1 ? 3.87 : 4.1) : rng() * 7.41 + 1.87
      let z = n === 0 ? (side === 1 ? 1 : -1.9) : rng() * 3.13 - 1.56
      let angle = rng() * TAU
      if (n === 0) angle = side === 1 ? 0.39 : -0.93
      m.scale.setScalar(0.68 + rng() * 0.48)
      g.add(m)
      let shadow = decal('shade', 0, WATER + 0.006, 0, 0.54, 1.62, 0x004563, 0.42)
      g.add(shadow)
      fishList.push({ m, x: x * side, z, angle, shadow })
    }
  }
  banks(g, row, seed, season(Math.floor(n / 24), seed))
  g.swim = (t, beat) => {
    g.open?.(beat)
    for (let f of fishList) {
      const a = f.angle + Math.sin(t * 0.87 + f.angle) * 0.21
      let d = 1.43 * Math.sin(0.32 * t + f.angle + 4) + 0.45 * (beat - n)
      f.m.rotation.y = a
      f.m.position.set(f.x - d * Math.sin(a), WATER + 0.026, f.z - d * Math.cos(a))
      f.shadow.position.set(f.m.position.x + 0.16, WATER + 0.006, f.m.position.z + 0.1)
      f.shadow.rotation.z = -a
    }
  }
  return g
}
