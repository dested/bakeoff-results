import * as T from 'three'
import { compact, Clay, rgb, TAU, paint, item, WATER, decal, shader } from './art.js'
import { random, smooth } from './course.js'

const black = 0x253142,
  vermilion = 0xe2401e,
  brass = 0xffbe46,
  iron = 0x343242,
  warm = 0xffde54,
  stone = 0x928d81,
  bark = 0x643836
const treeMat = shader(
  `
void main(){
  if(world.y<-.53)discard;
  vec3 N=normalize(norm),V=normalize(cameraPosition-world);
  float shade=sat(dot(N,normalize(vec3(-.64,1.,.52)))*.48+.48);
  vec3 c=vcol;
  if(c.r<0.){
    float noise=sin(27.*local.x+13.*local.y)*sin(49.*local.y+local.z*22.)*sin(local.z*36.);
    c=mix(leaf,vec3(1.,1.,.94),sat(vcol.g+noise*.186))*(-vcol.r);
    c*=mix(vec3(.78,.43,.59),vec3(1.14,1.06,1.02),shade);
    c+=.12*pow(1.-max(0.,dot(V,N)),3.)*shade;
  }else{
    c*=mix(vec3(.43,.52,.65),vec3(1.16,1.08,1.),shade);
  }
  c=mix(c,vec3(.85,.96,1.)*(.8+.22*shade),snow*smoothstep(.3,.64,N.y));
  c*=light*mix(vec3(.51,.65,.74),vec3(1.),smoothstep(-.56,.12,world.y));
  c*=1.-vec3(.39,.33,.17)*shadow(N);
  gl_FragColor=vec4(mist(c),1.);
}`,
  { side: T.DoubleSide }
)

function island(v) {
  const g = new Clay(),
    rng = random(v * 1983)
  function stone(x, y, z, w, h, col) {
    const geom = new T.DodecahedronGeometry(1, 0)
    const pos = geom.attributes.position
    for (let k = 0; k < pos.count; k++) {
      const a = pos.getX(k),
        b = pos.getY(k),
        c = pos.getZ(k)
      pos.setXYZ(k, a * (1 - 0.27 * b) + 0.16 * b, Math.min(0.76, b), c * (1 - 0.24 * b))
    }
    geom.computeVertexNormals()
    const bright = rgb(col),
      moss = rgb(0x7cab33)
    g.add(
      geom,
      (p, n) => bright.clone().lerp(moss, n.y > 0.64 ? 0.9 : Math.max(0, p.y * 0.22)),
      x,
      y,
      z,
      w,
      h,
      w * (rng() * 0.42 + 0.7),
      [0.13, rng() * TAU, 0.17]
    )
  }
  stone(0, -0.49, 0, 1.7, 1.32, 0x6d7171)
  for (let k = 0; k < 14; k++) {
    let a = (k * TAU) / 14,
      d = 1.1 + rng() * 0.59,
      r = 0.34 + rng() * 0.62
    stone(d * Math.sin(a), -0.44, d * Math.cos(a), r, r * (0.46 + 1.07 * rng()), k % 2 ? 0x636065 : 0x8c8075)
  }
  for (let k = 0; k < 14; k++) {
    let a = (k / 14) * TAU,
      r = 0.49 + rng() * 0.68
    g.oval(
      k % 3 ? 0x6ea82c : 0x92c439,
      r * Math.cos(a),
      0.18 + rng() * 0.21,
      r * Math.sin(a),
      0.53,
      0.236,
      0.52,
      null,
      8
    )
  }
  for (let k = 0; k < 8; k++) {
    const a = rng() * TAU,
      x = Math.cos(a) * 1.57,
      z = Math.sin(a) * 1.57
    for (let j = 0; j < (compact ? 5 : 9); j++) {
      let b = rng() * TAU,
        d = rng() * 0.53
      g.tube(
        j % 2 ? 0x569335 : 0xa7be32,
        [x, -0.27, z],
        [x + d * Math.cos(b), 0.1 + rng() * 0.95, z + d * Math.sin(b)],
        0.074,
        0,
        4
      )
    }
  }
  return g.geo()
}
function bonsai(variant) {
  const g = new Clay(),
    rng = random(401 + variant),
    pine = variant % 2 === 1
  function branch(a, b, r, s) {
    g.tube(bark, a, b, r, s, 8)
    g.oval(bark, ...b, s * 1.04, s * 1.09, s * 1.01, null, 8)
  }
  function crown(x, y, z, r) {
    const color = (level) =>
      pine
        ? rgb(0x135c45).lerp(rgb(0x94c739), level * 0.66)
        : new T.Vector3(-0.84 - 0.21 * level, level * 0.48, 0)
    const sy = pine ? 0.38 : 0.66
    function leaves(dx, dy, dz, w, l) {
      g.oval(
        color(l),
        x + dx * r,
        y + dy * sy * r,
        z + dz * r,
        w * r,
        w * r * sy,
        w * 0.87 * r,
        [0.09, rng(), -0.08],
        8
      )
    }
    leaves(0, 0, 0, 1, 0.25)
    for (let k = 0; k < 10; k++) {
      let a = (k / 10) * TAU,
        d = 0.45 + rng() * 0.44
      leaves(Math.cos(a) * d, 0.2 + rng() * 0.34, Math.sin(a) * d, 0.34 + rng() * 0.24, rng() * 0.36 + 0.23)
    }
    leaves(-0.11, 0.73, -0.05, 0.79, 0.84)
    for (let k = 0; k < (compact ? 3 : 14); k++) {
      let a = TAU * rng(),
        u = rng() * 0.68
      leaves(Math.cos(a) * u, 0.85 + 0.25 * rng(), Math.sin(a) * u, 0.2 + rng() * 0.23, 0.5 + 0.5 * rng())
    }
  }
  let next = [0.32, 0.93, 0],
    top = [-0.21, 1.78, 0.08]
  branch([0, 0.13, 0], next, 0.33, 0.24)
  branch(next, top, 0.255, 0.17)
  branch(top, [0.05, 2.62, -0.12], 0.18, 0.11)
  crown(0.05, 2.97, -0.12, 1.22)
  for (let k = 0; k < 5; k++) {
    let a = (TAU * k) / 5 + rng() * 0.51,
      r = 1.37 + rng() * 0.44,
      h = 1.36 + k * 0.28
    let x = r * Math.cos(a),
      z = r * Math.sin(a)
    let from = k < 2 ? next : top
    let joint = [x * 0.76, h - 0.43, z * 0.66]
    branch(from, joint, 0.157, 0.11)
    branch(joint, [x, h, z], 0.12, 0.063)
    branch(joint, [x * 0.65, h + 0.11, z - 0.19], 0.085, 0.042)
    crown(x, h + 0.19, z, 0.79 + rng() * 0.36)
  }
  return g.geo()
}
function bamboo() {
  const g = new Clay(),
    rng = random(777)
  for (let i = 0; i < 10; i++) {
    let x = rng() * 1.6 - 0.8,
      z = rng() * 1.8 - 0.9,
      dx = rng() * 0.16 - 0.08
    const count = 5 + Math.floor(rng() * 5)
    for (let j = 0; j < count; j++) {
      let y = 0.35 + j * 0.66
      let c = i % 3 === 0 ? 0xa4c12e : 0x418941
      g.tube(c, [x, y, z], [x + dx, y + 0.66, z], 0.086 - j * 0.004, 0.082 - j * 0.004, 8)
      x += dx
      g.tube(0xccdb60, [x, y + 0.61, z], [x, y + 0.66, z], 0.096 - j * 0.004, 0.096 - j * 0.004, 8)
      if (j >= 2 && j % 2 === 0)
        for (let k = 0; k < 6; k++) {
          let a = rng() * TAU,
            d = rng() * 0.82
          g.oval(
            k % 2 ? 0x99c936 : 0x388242,
            x + Math.cos(a) * d,
            y + 0.63 + rng() * 0.23,
            z + Math.sin(a) * d,
            0.082,
            0.046,
            0.48,
            [0.29, a, 0, 'YXZ'],
            6
          )
        }
    }
  }
  return g.geo()
}
function lantern() {
  const g = new Clay()
  const plinth = (y, r, h, c = stone) => g.tube(c, [0, y, 0], [0, y + h, 0], r, r * 0.95, 8)
  plinth(0, 0.59, 0.35)
  plinth(0.35, 0.49, 0.13)
  plinth(0.48, 0.26, 0.74, 0x7b766c)
  plinth(1.22, 0.46, 0.15)
  plinth(1.37, 0.53, 0.117)
  g.box(warm, 0, 1.8, 0, 0.55, 0.64, 0.55)
  for (let sx of [-1, 1])
    for (let sz of [-1, 1]) {
      g.box(stone, sx * 0.29, 1.8, sz * 0.29, 0.088, 0.675, 0.088)
      g.box(iron, sx * 0.282, 1.815, 0, 0.025, 0.64, 0.038)
      g.box(iron, 0, 1.815, sz * 0.282, 0.041, 0.64, 0.025)
    }
  plinth(2.106, 0.46, 0.08)
  g.tube(0x494d4c, [0, 2.19, 0], [0, 2.28, 0], 0.75, 0.86, 8)
  g.tube(stone, [0, 2.28, 0], [0, 2.61, 0], 0.86, 0.23, 8)
  g.oval(stone, 0, 2.68, 0, 0.173, 0.192, 0.173)
  plinth(2.82, 0.076, 0.098)
  return g.geo()
}

function torii() {
  const posts = new Clay(),
    roof = new Clay()
  for (const s of [-1, 1]) {
    const x = s * 5.18
    posts.tube(0x292b38, [x, -0.72, 0], [x, 0.59, 0], 0.48, 0.426, 16)
    posts.tube(0xf89928, [x, 0.56, 0], [x, 0.68, 0], 0.447, 0.445, 16)
    posts.tube(vermilion, [x, 0.62, 0], [x, 4.26, 0], 0.389, 0.35, 20)
    posts.tube(0x91222a, [x, 3.34, 0], [x, 3.4, 0], 0.38, 0.38, 16)
    roof.tube(black, [x, 4.09, 0], [x, 4.22, 0], 0.46, 0.46, 12)
    roof.box(vermilion, x, 4.31, 0, 1.12, 0.24, 0.73)
    let lx = x - s * 0.84
    roof.tube(black, [lx, 3.78, 0], [lx, 3.12, 0], 0.033)
    roof.oval(0xff4321, lx, 2.93, 0, 0.306, 0.415, 0.306, null, 16)
    for (let y of [2.54, 3.32]) roof.tube(black, [lx, y - 0.053, 0], [lx, y + 0.053, 0], 0.16, 0.16)
    for (let j = -2; j <= 2; j++) {
      let y = 2.93 + j * 0.111
      roof.tube(
        j === 0 ? brass : 0xc31d18,
        [lx, y - 0.014, 0],
        [lx, y + 0.014, 0],
        0.314 - j * j * 0.012,
        0.314 - j * j * 0.012,
        18
      )
    }
    roof.tube(brass, [lx, 2.53, 0], [lx, 2.24, 0], 0.031, 0.047)
  }
  roof.box(0xbe291e, 0, 3.71, 0, 12.31, 0.26, 0.39)
  roof.box(vermilion, 0, 3.74, 0.05, 12.34, 0.184, 0.435)
  roof.box(0x741c1d, 0, 4.515, 0, 12.68, 0.21, 0.85)
  roof.box(vermilion, 0, 4.57, 0, 12.65, 0.234, 0.875)
  for (let i = -9; i <= 9; i++) {
    let slope = i * 0.026,
      y = 4.8 + 0.0105 * i * i
    roof.box(black, i * 0.759, y, 0, 0.816, 0.28, 1.11, [0, 0, slope])
    roof.box(0x4c5352, i * 0.759, y + 0.14, 0, 0.82, 0.064, 1.16, [0, 0, slope])
    roof.box(vermilion, i * 0.759, y - 0.23, 0, 0.815, 0.22, 0.78, [0, 0, slope])
  }
  roof.box(brass, 0, 4.14, 0.483, 0.78, 1.029, 0.078)
  roof.box(black, 0, 4.14, 0.534, 0.66, 0.913, 0.056)
  roof.tube(brass, [0, 4.14, 0.57], [0, 4.14, 0.616], 0.21, 0.21, 16)
  roof.box(black, 0, 4.14, 0.637, 0.15, 0.15, 0.023)
  return [posts.geo(), roof.geo()]
}
// A three-tiered miniature on a moss island. Each roof is built from
// successive square rings, swept up at all four corners.
function pagoda() {
  let g = new Clay()
  g.box(0x635553, 0, 0.14, 0, 2.12, 0.32, 2.12)
  g.box(0xffd78c, 0, 0.31, 0, 2.2, 0.077, 2.2)
  for (let tier = 0; tier < 3; tier++) {
    const y = 0.37 + tier * 1.09,
      r = 0.83 - 0.11 * tier
    g.box(0x8c2d23, 0, y + 0.39, 0, r * 2, 0.82, r * 2)
    g.box(0xf6431c, 0, y + 0.06, 0, r * 2.62, 0.095, r * 2.62)
    g.box(0xffd952, 0, y + 0.38, 0, r * 2.04, 0.57, r * 2.04)
    for (let i = -2; i <= 2; i++)
      for (let s of [-1, 1]) {
        g.box(vermilion, s * r, y + 0.38, i * r * 0.5, 0.092, 0.78, 0.093)
        g.box(vermilion, i * r * 0.5, y + 0.38, s * r, 0.092, 0.78, 0.093)
        if (i === -2 || i === 2) {
          g.tube(
            warm,
            [s * r * 1.47, y + 0.59, i * r * 0.74],
            [s * r * 1.47, y + 0.84, i * r * 0.74],
            0.081,
            0.07,
            6
          )
        }
      }
    g.box(0xb9311a, 0, y + 0.685, 0, r * 2.57, 0.146, r * 2.57)
    for (let j = 0; j < 4; j++) {
      const dir = j * Math.PI * 0.5
      const pos = (x, v, d) => [
        r * (x * Math.cos(dir) - d * Math.sin(dir)),
        y + v,
        r * (d * Math.cos(dir) + x * Math.sin(dir))
      ]
      const tiers = [
        [1.63, 0.674, 0.288],
        [1.68, 0.77, 0.32],
        [1.53, 0.779, 0.255],
        [1.08, 0.914, 0.13],
        [0.43, 1.217, 0.022]
      ]
      for (let k = 1; k < tiers.length; k++)
        for (let l = 0; l < 8; l++) {
          const points = []
          for (const i of [k - 1, k]) {
            const [rad, h, curve] = tiers[i]
            for (let sign of [l, l + 1]) {
              let u = sign / 4 - 1
              points.push(new T.Vector3(...pos(rad * u, h + curve * u ** 4, rad)))
            }
          }
          let normal = points[2].clone().sub(points[0]).cross(points[1].clone().sub(points[0])).normalize()
          if (normal.y < 0) normal.negate()
          const color = rgb([0, 0x323442, 0xffbe46, 0x19314a, 0x304555][k])
          for (let a of [0, 2, 1, 1, 2, 3]) {
            g.idx.push(g.pos.length / 3)
            g.pos.push(...points[a].toArray())
            g.n.push(...normal.toArray())
            g.c.push(...color.toArray())
            g.uv.push(0, 0)
          }
        }
    }
  }
  g.tube(brass, [0, 3.71, 0], [0, 4.6, 0], 0.103, 0.008, 8)
  for (let i = 0; i < 5; i++) {
    let y = 3.81 + i * 0.12
    g.tube(brass, [0, y, 0], [0, y + 0.065, 0], 0.211 - i * 0.029, 0.107 - i * 0.017, 8)
  }
  g.oval(warm, 0, 4.606, 0, 0.081, 0.113, 0.081)
  return g.geo()
}
function candle() {
  const g = new Clay()
  g.box(0x462425, 0, 0.064, 0, 0.816, 0.12, 0.816)
  g.box(0xff9a22, 0, 0.12, 0, 0.74, 0.064, 0.74)
  g.box(0xffdc63, 0, 0.47, 0, 0.582, 0.702, 0.582)
  for (let s of [-1, 1]) {
    for (let k of [-1, 1]) g.box(0xa42717, s * 0.295, 0.49, k * 0.295, 0.042, 0.72, 0.042)
    g.box(0xc73516, s * 0.298, 0.49, 0, 0.021, 0.193, 0.193, [Math.PI / 4, 0, 0])
    g.box(0xc73516, 0, 0.49, s * 0.298, 0.193, 0.193, 0.021, [0, 0, Math.PI / 4])
  }
  g.box(0xbf441f, 0, 0.842, 0, 0.64, 0.055, 0.64)
  g.box(0xfffbad, 0, 0.87, 0, 0.59, 0.018, 0.59)
  return g.geo()
}
const shrine = pagoda(),
  paper = candle()

const islands = [island(1), island(2), island(3)],
  trees = [bonsai(0), bonsai(1), bonsai(2), bamboo()]
const stoneLantern = lantern(),
  [posts, roof] = torii()

export function banks(g, row, seed, season) {
  g.lamps = []
  let rng = random(seed ^ Math.imul(129137, row.n + 1)),
    n = row.n
  if ((n % 24 === 0 && n > 0) || n === 5) {
    let gate = item(roof),
      base = item(posts)
    g.add(gate, base)
    for (let x of [-5.18, 5.18]) {
      g.add(decal('shade', x, WATER + 0.018, 0, 1.3, 0.91, 0x10334a, 0.7))
      g.add(decal('wave', x, WATER + 0.021, 0, 0.82, 0.8, 0x89fff5, 0.56))
    }
    g.open = (beat) => {
      const f = smooth(n - 2.7, n + 0.52, beat)
      gate.position.y = 4.91 * f
      base.scale.y = 1 + 1.164 * f
    }
  }
  const night = [2, 5, 6, 8].includes(season)
  for (const side of [-1, 1]) {
    if (night && n % 3 === (side < 0 ? 1 : 2)) {
      const x = (4.28 + 0.68 * Math.sin(n)) * side,
        z = n % 2 ? 0.67 : -0.54
      const f = item(paper, paint, x, WATER + 0.018, z)
      f.rotation.y = n * 0.619
      g.add(
        f,
        decal('shade', x, WATER + 0.007, z, 0.73, 0.73, 0x29183b, 0.81),
        decal('soft', x, WATER + 0.009, z, 1.29, 1.29, 0xff8e33, 0.35)
      )
      g.lamps.push([x, 0.04, z + 0.46])
    }
    let near = (n === 1 && side < 0) || (n === 2 && side > 0)
    const put = (x, z, kind, scale) => {
      if (n === 5 || (n % 24 === 0 && n > 0)) x = Math.max(9.32, x)
      let m = item(islands[Math.floor(rng() * 3)], treeMat, x * side, 0, z)
      m.scale.set(scale, 1, scale)
      m.rotation.y = TAU * rng()
      g.add(m, decal('shade', x * side + 0.39, WATER + 0.006, z, 3.7 * scale, 3.7 * scale, 0x022a40, 0.82))
      if (kind === 'rock') return
      const isLamp = kind === 'lantern'
      let tree = item(
        isLamp ? stoneLantern : kind === 4 ? shrine : trees[kind],
        isLamp || kind === 4 ? paint : treeMat,
        x * side,
        0.32,
        z
      )
      tree.scale.setScalar(isLamp ? 0.92 : scale)
      tree.rotation.y = rng() * TAU
      if (compact && scale > 1.35) {
        tree.layers.set(0)
        m.layers.set(0)
      }
      g.add(tree)
      if (kind === 4) {
        tree.rotation.y = 0.3 + rng() * 0.25
        g.lamps.push([x * side, 0.97, z + 0.93])
      }
      if (isLamp) g.lamps.push([x * side, 1.97, z + 0.51])
    }
    let groveType = season === 4 ? 3 : season === 3 || season === 8 ? 1 : rng() < 0.74 ? (n % 2) * 2 : 1
    const tower = n >= 24 && n % 12 === (side < 0 ? 2 : 8) && season !== 4
    if (tower) put(7.51, 0.1, 4, 1.04)
    else if (n >= 1 && n !== 5 && n % 24 && (near || rng() > 0.44)) {
      let x = near ? (side === 1 ? 7.4 : 7.1) : 6.7 + rng() * 2.59
      let kind = near
        ? side > 0
          ? 'lantern'
          : 0
        : rng() < 0.46
          ? 'lantern'
          : rng() < 0.3
            ? 'rock'
            : groveType
      put(x, rng() - 0.5, kind, kind === 'lantern' ? 0.84 : 0.89 + rng() * 0.25)
    }
    if (n % 2 === (side < 0 ? 1 : 0) && n > 0) {
      put(11.9 + rng() * 2.23, 2 * rng(), groveType, 1.62 + rng() * 0.63)
    }
    if (n % 3 === 1) {
      put(18.6 + rng() * 4.2, 3 * rng(), rng() < 0.53 ? 1 : groveType, 2.5 + rng())
    }
  }
}
