import * as T from './three.module.js'
export { T }
export const pi = Math.PI,
  tau = 2 * pi,
  vec = (...p) => new T.Vector3(...p),
  group = (parent, x = 0, y = 0, z = 0) => {
    const o = new T.Group()
    parent.add(o)
    o.position.set(x, y, z)
    return o
  }
const cache = new Map()
const shape = (key, gen) => {
  if (!cache.has(key)) {
    let g = gen()
    if (g.index) g = g.toNonIndexed()
    g.computeVertexNormals()
    cache.set(key, g.getAttribute('position').array)
  }
  return cache.get(key)
}
const cube = shape('b', () => new T.BoxGeometry()),
  stone = shape('s', () => new T.DodecahedronGeometry()),
  gem = shape('g', () => new T.IcosahedronGeometry()),
  spike = shape('p', () => new T.OctahedronGeometry())
export const C = (c) => new T.Color(c)
export const shade = (c, v) => C(c).multiplyScalar(v)
const up = vec(0, 1, 0)
const basic = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
export const surface = new T.MeshLambertMaterial({
  vertexColors: true,
  side: T.DoubleSide,
  flatShading: true,
})
export class Batch {
  constructor() {
    this.p = []
    this.c = []
    this.mat = new T.Matrix4()
  }
  add(pts, c, x, y, z, w, h, d, rot) {
    const q = rot?.isQuaternion ? rot : new T.Quaternion().setFromEuler(new T.Euler(...(rot || [0, 0, 0])))
    const m = new T.Matrix4().compose(vec(x, y, z), q, vec(w, h, d)).premultiply(this.mat).elements,
      col = C(c)
    const p = this.p,
      a = this.c
    for (let i = 0; i < pts.length; i += 3) {
      let u = pts[i],
        v = pts[i + 1],
        l = pts[i + 2]
      p.push(
        m[0] * u + m[4] * v + m[8] * l + m[12],
        m[1] * u + m[5] * v + m[9] * l + m[13],
        m[2] * u + m[6] * v + m[10] * l + m[14]
      )
      a.push(col.r, col.g, col.b)
    }
    return this
  }
  at(x, y, z, yaw = 0, s = 1) {
    this.mat
      .makeRotationY(yaw)
      .scale(vec(s, s, s))
      .setPosition(x, y, z)
    return this
  }
  box(c, x, y, z, w, h, d, r) {
    return this.add(cube, c, x, y, z, w, h, d, r)
  }
  rock(c, x, y, z, w, h = w, d = w, r) {
    return this.add(stone, c, x, y, z, w, h, d, r)
  }
  gem(c, x, y, z, w, h = w, d = w, r) {
    return this.add(gem, c, x, y, z, w, h, d, r)
  }
  spike(c, x, y, z, w, h = w, d = w, r) {
    return this.add(spike, c, x, y, z, w, h, d, r)
  }
  cyl(c, x, y, z, top, bot, h, n = 8, r) {
    return this.add(
      shape('c' + n + ':' + top / bot, () => new T.CylinderGeometry(top / bot, 1, 1, n)),
      c,
      x,
      y,
      z,
      bot,
      h,
      bot,
      r
    )
  }
  beam(c, a, b, w, end = w, n = 6) {
    const start = vec(...a),
      finish = vec(...b),
      mid = start.clone().lerp(finish, 0.5),
      diff = finish.sub(start)
    return this.cyl(
      c,
      mid.x,
      mid.y,
      mid.z,
      end,
      w,
      diff.length(),
      n,
      new T.Quaternion().setFromUnitVectors(up, diff.normalize())
    )
  }
  ring(c, x, y, z, r, w = 0.03, n = 24, rot = [pi / 2, 0, 0]) {
    return this.add(
      shape('r' + n + ':' + w / r, () => new T.TorusGeometry(1, w / r, 5, n)),
      c,
      x,
      y,
      z,
      r,
      r,
      r,
      rot
    )
  }
  tri(c, a, b, d) {
    const color = C(c)
    for (let p of [a, b, d]) {
      const v = vec(...p).applyMatrix4(this.mat)
      this.p.push(v.x, v.y, v.z)
      this.c.push(color.r, color.g, color.b)
    }
    return this
  }
  quad(c, a, b, d, e) {
    return this.tri(c, a, b, d).tri(c, a, d, e)
  }
  mesh(parent, material = surface, cast = true) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    let m = new T.Mesh(g, material === true ? basic : material)
    m.castShadow = cast && material !== true
    m.receiveShadow = material !== true
    parent?.add(m)
    this.p = []
    this.c = []
    return m
  }
}
function texture(shadow) {
  let c = document.createElement('canvas')
  c.width = c.height = 128
  let ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (let [i, a] of shadow
    ? [
        [0, 1],
        [0.4, 0.75],
        [1, 0],
      ]
    : [
        [0, 1],
        [0.08, 0.82],
        [0.26, 0.38],
        [0.55, 0.11],
        [1, 0],
      ])
    g.addColorStop(i, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}
const haze = texture(false),
  blur = texture(true),
  quad = new T.PlaneGeometry()
export function glow(parent, c, x, y, z, r, opacity = 0.7) {
  const o = new T.Sprite(
    new T.SpriteMaterial({
      map: haze,
      color: c,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity,
    })
  )
  o.position.set(x, y, z)
  o.scale.set(r, r, r)
  parent.add(o)
  return o
}
export function stain(parent, c, x, y, z, w, h = w, opacity = 0.68, dark = false) {
  const o = new T.Mesh(
    quad,
    new T.MeshBasicMaterial({
      map: dark ? blur : haze,
      color: c,
      transparent: true,
      depthWrite: false,
      opacity,
      blending: dark ? T.NormalBlending : T.AdditiveBlending,
    })
  )
  o.position.set(x, y, z)
  o.rotation.x = -pi / 2
  o.scale.set(w, h, 1)
  parent.add(o)
  return o
}
export function dispose(o) {
  o.removeFromParent()
  o.traverse((m) => {
    if (m.isMesh && m.geometry !== quad && !m.geometry.userData.keep) m.geometry.dispose()
    if (m.material && m.material !== surface && m.material !== basic && !m.material.userData.keep)
      m.material.dispose()
  })
}
