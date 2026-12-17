// Geometry is built in toy-sized units. Colours throughout are display RGB.
import * as T from 'three'
export { T }
export const pi = Math.PI,
  tau = 2 * pi,
  { cos, sin, abs, sqrt, min, max, pow } = Math
export const clamp = (v, a = 0, b = 1) => min(max(v, a), b)
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export function randGen(n = 17) {
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n / 4294967296
  }
}
export function rgb(c) {
  return new T.Color().setHex(c, T.LinearSRGBColorSpace)
}
export const palette = [0xff5278, 0xff9246, 0xffde47, 0x69ea8b, 0x43dffc, 0x8276ff, 0xe583ff]
export const sprinkles = [0xff4380, 0xffb036, 0xffed65, 0x3bffcf, 0x28cdff, 0x9955ff, 0xff91d2]
export const ink = 0x361935
const paint = new T.ShaderMaterial({
  vertexShader: `
attribute vec3 pigment;
attribute vec2 surface;
varying vec3 base;
varying vec2 finish;
varying vec3 n;
varying vec3 pos;
void main(){
  base = pigment;
  finish = surface;
  n = normalMatrix * normal;
  vec4 ps = modelViewMatrix * vec4(position,1.);
  pos=ps.xyz;
  gl_Position = projectionMatrix * ps;
}`,
  fragmentShader: `
varying vec3 base;
varying vec2 finish;
varying vec3 n;
varying vec3 pos;
float sat(float f){return clamp(f,0.,1.);}
void main(){
  vec3 N=normalize(n);
  float wrap=sat(dot(N,vec3(-.48,.68,.54))*.55+.52);
  float gloss=finish.x;
  float rim=1.-sat(N.z);
  float soft=pow(sat(dot(N,vec3(-.36,.57,.74))),8.);
  float spot=pow(sat(dot(N,vec3(-.42,.54,.73))),60.);
  float back=pow(sat(dot(N,vec3(.65,.76,.06))),4.);
  vec3 light=mix(vec3(.588,.516,.793),vec3(1.062,1.04,1.03),wrap);
  vec3 c=base*light;
  c+=vec3(.17,.092,.069)*max(0.,-N.y);
  c+=vec3(.085,.075,.067)*soft;
  float silky=pow(sat(dot(N,vec3(-.322,.55,.768))),35.);
  c+=vec3(.071,.059,.038)*silky;
  c+=gloss*(vec3(.65,.595,.54)*spot+vec3(.09,.09,.12)*soft);
  c+=vec3(.36,.25,.19)*back+vec3(.21,.19,.26)*rim*rim;
  c+=vec3(.035,.06,.09)*max(.0,N.x);
  c=mix(c,base,finish.y);
  c*=mix(vec3(1.),vec3(.914,.861,1.),smoothstep(27.,29.,-pos.z));
  gl_FragColor=vec4(c,1.);
}`,
})
export function put(parent, o, x = 0, y = 0, z = 0) {
  if (parent) parent.add(o)
  o.position.set(x, y, z)
  return o
}
export function group(parent, ...xyz) {
  return put(parent, new T.Group(), ...xyz)
}
export function mesh(parent, g, c, x = 0, y = 0, z = 0, spec = 0.22, flat = 0) {
  let o = put(parent, new T.Mesh(g, paint), x, y, z)
  o.userData = { color: rgb(c), spec, flat }
  return o
}
const spheres = new Map()
export function ball(
  p,
  c,
  x,
  y,
  z,
  w,
  h = w,
  d = w,
  s = 0.22,
  f = 0,
  n = w > 0.5 ? 28 : w > 0.15 ? 18 : 12
) {
  if (!spheres.has(n)) spheres.set(n, new T.SphereGeometry(1, n, Math.ceil(n * 0.7)))
  const o = mesh(p, spheres.get(n), c, x, y, z, s, f)
  o.scale.set(w, h, d)
  return o
}
export function ring(p, c, x, y, z, r, t, s = 0.35, n = 44) {
  return mesh(p, new T.TorusGeometry(r, t, 12, n), c, x, y, z, s)
}
export function cyl(p, c, x, y, z, top, bot, h, s = 0.3, n = 32) {
  return mesh(p, new T.CylinderGeometry(top, bot, h, n), c, x, y, z, s)
}
// Smooth tubes with variable thickness. Optional flattened cross-section.
export function curl(p, c, pts, rs, s = 0.3, zScale = 1, n = 24, sides = 12) {
  const curve = new T.CatmullRomCurve3(
    pts.map((a) => V(...a)),
    false,
    'catmullrom',
    0.45
  )
  const frames = curve.computeFrenetFrames(n, false)
  let vs = [],
    indices = []
  for (let i = 0; i <= n; i++) {
    let t = i / n,
      q = t * (rs.length - 1),
      k = Math.min(q | 0, rs.length - 2)
    let r = typeof rs === 'number' ? rs : mix(rs[k], rs[k + 1], q - k)
    let center = curve.getPointAt(t)
    for (let j = 0; j < sides; j++) {
      let angle = (j / sides) * tau
      let l = frames.normals[i]
        .clone()
        .multiplyScalar(cos(angle) * r)
        .addScaledVector(frames.binormals[i], sin(angle) * r)
      vs.push(l.x + center.x, l.y + center.y, l.z * zScale + center.z)
      if (i < n) {
        let a = i * sides + j,
          b = i * sides + ((j + 1) % sides)
        indices.push(a, b, b + sides, a, b + sides, a + sides)
      }
    }
  }
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vs, 3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return mesh(p, g, c, 0, 0, 0, s)
}
export function line(p, c, pts, r, s = 0.1) {
  curl(p, c, pts, r, s, 1, 14, 8)
  for (let a of [pts[0], pts.at(-1)]) ball(p, c, ...a, r, r, r, s, 0, 8)
}
// Join rigid details once into a single vertex-coloured mesh.
export function bake(g) {
  g.updateWorldMatrix(true, true)
  const inv = g.matrixWorld.clone().invert(),
    base = [],
    attr = [],
    pos = [],
    ns = [],
    idx = []
  const v = V()
  g.traverse((o) => {
    if (!o.isMesh) return
    const m = inv.clone().multiply(o.matrixWorld),
      nm = new T.Matrix3().getNormalMatrix(m)
    const { position, normal, pigment, surface } = o.geometry.attributes,
      ind = o.geometry.index
    const start = pos.length / 3
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(m)
      pos.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyMatrix3(nm).normalize()
      ns.push(v.x, v.y, v.z)
      if (pigment) {
        base.push(pigment.getX(i), pigment.getY(i), pigment.getZ(i))
        attr.push(surface.getX(i), surface.getY(i))
      } else {
        const { color, spec, flat } = o.userData
        base.push(color.r, color.g, color.b)
        attr.push(spec, flat)
      }
    }
    for (let i = 0; i < (ind ? ind.count : position.count); i++) idx.push(start + (ind ? ind.getX(i) : i))
  })
  let geo = new T.BufferGeometry()
  for (let [key, arr, n] of [
    ['position', pos, 3],
    ['normal', ns, 3],
    ['pigment', base, 3],
    ['surface', attr, 2],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(arr, n))
  geo.setIndex(idx)
  g.clear()
  g.add(new T.Mesh(geo, paint))
  return g
}
export function solid(p, x, y, z, draw) {
  let g = group(p, x, y, z)
  draw(g)
  return bake(g)
}
export function star(p, c, x, y, z, r, ps = 5, depth = 0.24, spec = 0.5) {
  let sh = new T.Shape(),
    v = []
  for (let j = 0; j < ps * 2; j++) {
    let a = pi / 2 + (j * pi) / ps,
      l = (j % 2 ? (ps === 4 ? 0.32 : 0.54) : 1) * r * 0.92
    v.push([l * cos(a), l * sin(a)])
  }
  for (let j = 0; j < v.length; j++) {
    let a = v[j]
    if (!j) sh.moveTo(...a)
    else sh.lineTo(...a)
  }
  sh.closePath()
  let geo = new T.ExtrudeGeometry(sh, {
    depth: depth * r,
    bevelSegments: 5,
    bevelThickness: r * 0.16,
    bevelSize: r * 0.117,
  })
  return mesh(p, geo, c, x, y, z - (r * depth) / 2, spec)
}
export function heart(p, c, x, y, z, r) {
  let h = new T.Shape()
  h.moveTo(0, -0.76)
  h.bezierCurveTo(-0.25, -0.67, -0.94, -0.12, -0.92, 0.34)
  h.bezierCurveTo(-0.9, 0.83, -0.36, 0.98, 0, 0.54)
  h.bezierCurveTo(0.36, 0.98, 0.9, 0.83, 0.92, 0.34)
  h.bezierCurveTo(0.94, -0.12, 0.25, -0.67, 0, -0.76)
  let o = mesh(
    p,
    new T.ExtrudeGeometry(h, {
      depth: 0.13,
      bevelSegments: 4,
      bevelThickness: 0.24,
      bevelSize: 0.16,
      curveSegments: 8,
    }),
    c,
    x,
    y,
    z,
    0.5
  )
  o.scale.setScalar(r)
  return o
}
export function face(g, x, y, z, r, closed = false) {
  let f = group(g, x, y, z)
  f.scale.setScalar(r)
  for (let a of [-1, 1]) {
    if (closed)
      line(
        f,
        ink,
        [
          [a * 0.56, 0.04, 0],
          [a * 0.4, 0.16, 0.015],
          [a * 0.24, 0.04, 0],
        ],
        0.055
      )
    else {
      ball(f, ink, a * 0.4, 0.06, 0, 0.087, 0.126, 0.071, 0.08)
      ball(f, 0xffffff, a * 0.4 - 0.022, 0.1, 0.065, 0.027, 0.028, 0.015, 0, 1)
    }
    ball(f, 0xff809b, a * 0.61, -0.12, -0.03, 0.16, 0.085, 0.035, 0.1)
  }
  line(
    f,
    ink,
    [
      [-0.14, -0.08, 0.04],
      [0, -0.16, 0.05],
      [0.14, -0.08, 0.04],
    ],
    0.033
  )
  return f
}
