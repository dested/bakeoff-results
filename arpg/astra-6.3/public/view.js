import { T, vec, Batch, C, stain, dispose } from './mesh.js'
import { actor } from './actors.js'
import { landscape, altar } from './land.js'
import { tints, zone, clamp } from './shared.js'
const canvas = document.querySelector('#world')
export const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  alpha: true,
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
export const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-8, 8, 4, -4, 0.1, 110)
const hemi = new T.HemisphereLight(0xbed9ff, 0xcea4cf, 1.39),
  sun = new T.DirectionalLight(0xffdfa4, 2.163),
  rim = new T.DirectionalLight(0xa5dfff, 2.183)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
const sc = sun.shadow.camera
Object.assign(sc, { near: 0.1, far: 85, left: -18, right: 18, top: 18, bottom: -18 })
sc.updateProjectionMatrix()
sun.shadow.bias = -0.00026
sun.shadow.normalBias = 0.027
rim.position.set(4, 6, -9)
scene.add(hemi, sun, sun.target, rim)
const light = new T.PointLight(0xffbd66, 14, 8)
scene.add(light)
let hall,
  world,
  heroes = [],
  select = 0,
  start = performance.now(),
  last = start,
  now = 0,
  dt = 0,
  cam = { x: 0, y: 0 },
  W,
  H,
  scale
export const focus = (i) => (select = i)
const stars = new T.BufferGeometry(),
  particles = new Float32Array(780 * 3)
stars.setAttribute('position', new T.BufferAttribute(particles, 3))
const dust = new T.Points(
  stars,
  new T.PointsMaterial({
    color: 0xffcd75,
    size: 2,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    opacity: 0.76,
  })
)
dust.frustumCulled = false
scene.add(dust)
export function menu() {
  hall = altar(scene)
  scene.fog = new T.FogExp2(0x162535, 0.044)
  for (let i = 0; i < 3; i++) {
    let o = actor(hall, { c: i, look: [0, 0, -1, -1, -1] })
    o.root.position.set(2.197 * (i - 1), 0.079, i === 1 ? 0.36 : 0)
    o.root.rotation.y = (1 - i) * 0.264 - 0.2
    o.ring = new Batch().ring(tints[i], 0, 0.016, 0, 0.909, 0.019, 48).mesh(o.root, true)
    o.halo = stain(o.root, tints[i], 0, 0.011, 0, 3.4, 3.4, 0.69)
    heroes.push(o)
  }
}
function frame(x, y, height, angle, yaw = 0) {
  W = innerWidth
  H = innerHeight
  if (
    canvas.width !== Math.floor(W * Math.min(devicePixelRatio, 1.65)) ||
    canvas.height !== Math.floor(H * Math.min(devicePixelRatio, 1.65))
  ) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65))
    renderer.setSize(W, H)
  }
  scale = H / height
  camera.top = height / 2
  camera.bottom = -camera.top
  camera.right = W / (scale * 2)
  camera.left = -camera.right
  camera.updateProjectionMatrix()
  let target = vec(x, world ? 0 : 1.47, y)
  const r = world ? 37 : 12
  camera.position
    .set(Math.sin(yaw) * Math.cos(angle) * r, Math.sin(angle) * r, Math.cos(yaw) * Math.cos(angle) * r)
    .add(target)
  camera.lookAt(target)
  camera.updateMatrixWorld()
  sun.target.position.set(x, 0, y)
  sun.position.set(x - 9, 16, y + 7)
}
export function begin() {
  const next = performance.now()
  now = (next - start) * 0.001
  dt = clamp((next - last) * 0.001, 0, 0.1)
  last = next
  return { now, dt }
}
export function end() {
  for (let i = 0; i < particles.length; i += 3) {
    let a = (i * 113.517) % 1
    particles[i] = ((i * 5.371 + now * a - cam.x + 180) % 30) - 15 + cam.x
    particles[i + 1] = (i * 13.379 + now * (0.24 + a * 0.41)) % 7
    particles[i + 2] = ((i * 7.184 + now * 0.13 - cam.y + 60) % 24) - 12 + cam.y
  }
  stars.attributes.position.needsUpdate = true
  renderer.render(scene, camera)
}
export function showMenu() {
  begin()
  const ratio = W / H || innerWidth / innerHeight
  frame(2.02, 0, 12.22 / ratio, 0.184)
  for (const [i, o] of heroes.entries()) {
    o.pose(now, dt, 0)
    o.ring.visible = o.halo.visible = i === select
    o.root.rotation.y = (1 - i) * 0.297 - 0.16 + Math.sin(now * 0.61 + i) * 0.091
    let goal = i === select ? 1.166 : 1.01
    o.root.scale.setScalar(T.MathUtils.lerp(o.root.scale.x, goal, dt * 7))
  }
  const goal = heroes[select].root.position
  light.position.lerp(vec(goal.x, 2.37, 2.22), dt * 6)
  light.color.lerp(C(tints[select]), dt * 6)
  end()
}
export function project(x, y, h = 0) {
  let a = vec(x, h, y).project(camera)
  return { x: ((a.x + 1) * W) / 2, y: ((1 - a.y) * H) / 2 }
}
export function unproject(x, y) {
  let a = vec((x / W) * 2 - 1, 1 - (y / H) * 2, -1).unproject(camera),
    dir = camera.getWorldDirection(vec())
  a.addScaledVector(dir, -a.y / dir.y)
  return { x: a.x, y: a.z }
}
export function beginGame() {
  if (hall) dispose(hall)
  world = landscape(scene)
  scene.fog = null
  scene.background = C(0x182034)
  light.intensity = 9
  light.distance = 5
  light.color.set(0xffdfac)
  rim.intensity = 0.92
}
export function follow(p, zoom = 1, dawn = 0, player = p, states = []) {
  if (Math.hypot(p.x - cam.x, p.y - cam.y) > 8) cam = { x: p.x, y: p.y }
  const s = 1 - Math.exp(-dt * 10)
  cam.x += (p.x - cam.x) * s
  cam.y += (p.y - cam.y) * s
  frame(cam.x + 0.64, cam.y - 0.35, Math.max(14, 22 / (innerWidth / innerHeight)) * zoom, 0.79, -0.176)
  world.update(player.x, player.y, states)
  light.position.set(player.x, 2.93, player.y + 1.28)
  let k = zone(p.x)
  const daylight = clamp(Math.min(dawn * 0.23, (35 - dawn) * 0.49), 0, 1)
  sun.intensity += (2.163 + daylight * 1.02 - sun.intensity) * dt * 2
  dust.material.color.lerp(
    C(daylight > 0.1 ? 0xffdc77 : [0xffcd75, 0xffca70, 0xe5a7ff, 0xff692e, 0xff6840][k]),
    dt * 2
  )
  dust.material.size = 1.92 + daylight * 1.38
  hemi.color.lerp(
    C(daylight > 0.1 ? 0xffe1c1 : [0x96b7ff, 0xadcdff, 0x8c81ed, 0xef8481, 0xff8e93][k]),
    dt * 1.8
  )
  sun.color.lerp(C([0xffdbb6, 0xffdf9d, 0xe7befb, 0xffad79, 0xff9262][k]), dt * 1.8)
  rim.color.lerp(C([0x92baff, 0x8cd7ff, 0xec88ff, 0xff5537, 0xff3617][k]), dt * 1.8)
}
