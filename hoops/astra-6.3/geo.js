import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export { T }
const materials = new Map()
export function material(c, lit = true) {
  if (c?.isMaterial) return c
  let key = c + (lit ? 'lit' : 'flat')
  if (!materials.has(key)) materials.set(key, new (lit ? T.MeshLambertMaterial : T.MeshBasicMaterial)({ color: c }))
  return materials.get(key)
}
export function texture(w, h, paint) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  paint(cv.getContext('2d'), w, h)
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
export function painted(w, h, fn, lit = false, extra = {}) {
  return new (lit ? T.MeshLambertMaterial : T.MeshBasicMaterial)({ map: texture(w, h, fn), ...extra })
}
export function group(parent, x = 0, y = 0, z = 0) {
  const a = new T.Group()
  parent.add(a)
  a.position.set(x, y, z)
  return a
}
export function mesh(parent, geo, col, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, material(col))
  parent.add(m)
  m.position.set(x, y, z)
  return m
}
export function box(parent, col, x, y, z, w, h, d) {
  return mesh(parent, new T.BoxGeometry(w, h, d), col, x, y, z)
}
export function plane(parent, col, x, y, z, w, h, ry = 0) {
  const a = mesh(parent, new T.PlaneGeometry(w, h), col, x, y, z)
  a.rotation.y = ry
  return a
}
export function egg(parent, col, x, y, z, w, h, d, n = 12) {
  const a = mesh(parent, new T.SphereGeometry(1, n, Math.max(6, Math.floor(n * 0.75))), col, x, y, z)
  a.scale.set(w, h, d)
  return a
}
export function cyl(parent, col, x, y, z, top, bottom, h, n = 12) {
  return mesh(parent, new T.CylinderGeometry(top, bottom, h, n), col, x, y, z)
}
export function ring(parent, col, x, y, z, r, w, n = 40) {
  const a = mesh(parent, new T.TorusGeometry(r, w, 8, n), col, x, y, z)
  a.rotation.x = Math.PI / 2
  return a
}
const V = T.Vector3,
  Y = new V(0, 1, 0)
export function rod(parent, col, x, y, z, X, Y1, Z, w, top = w, n = 7) {
  const dir = new V(X - x, Y1 - y, Z - z)
  const a = cyl(parent, col, (x + X) / 2, (y + Y1) / 2, (z + Z) / 2, top, w, dir.length(), n)
  a.quaternion.setFromUnitVectors(Y, dir.normalize())
  return a
}
// Bake a rigid subtree into a single vertex-colored mesh and keep UV decals separate.
export function bake(parent, cast = false) {
  const bodies = [],
    parts = []
  parent.updateWorldMatrix(true, true)
  const inv = parent.matrixWorld.clone().invert()
  parent.traverse((a) => {
    if (!a.isMesh || a.material.map || a.material.transparent || a.material.vertexColors) return
    const m = a.material,
      geo = a.geometry.index ? a.geometry.toNonIndexed() : a.geometry.clone()
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, a.matrixWorld))
    const color = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < color.length; i += 3) m.color.toArray(color, i)
    geo.setAttribute('color', new T.BufferAttribute(color, 3))
    const i = m.isMeshBasicMaterial ? 1 : 0
    ;(parts[i] ??= []).push(geo)
    bodies.push(a)
  })
  bodies.forEach((m) => {
    m.removeFromParent()
    m.geometry.dispose()
  })
  return parts.map((geos, i) => {
    const m = mesh(
      parent,
      mergeGeometries(geos),
      new (i ? T.MeshBasicMaterial : T.MeshLambertMaterial)({ vertexColors: true }),
    )
    m.castShadow = cast
    return m
  })
}
export const flat = (c) => material(c, false)
export function glowMap() {
  return texture(128, 128, (g) => {
    const a = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    a.addColorStop(0, 'white')
    a.addColorStop(0.14, '#ffffff9f')
    a.addColorStop(0.46, '#ffffff32')
    a.addColorStop(1, '#ffffff00')
    g.fillStyle = a
    g.fillRect(0, 0, 128, 128)
  })
}
