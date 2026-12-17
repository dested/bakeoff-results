import { Sound } from './sound.js'
import { effects } from './effects.js'
import { garden, weather } from './garden.js'
import * as T from 'three'
import { compact, env, pond, WATER, sunlight } from './art.js'
import { makeRow, marble } from './pieces.js'
import {
  BEAT,
  SPACE,
  STEPS,
  LIMIT,
  clamp,
  smooth,
  lerp,
  Course,
  solve,
  player,
  steer,
  pilot,
  contact,
  offset
} from './course.js'
const $ = (s) => document.getElementById(s)
const params = new URLSearchParams(location.search),
  film = params.get('film') === '1'
// The URL fixes the course. Every retry on this page uses the same seed.
const seed = params.has('seed') ? Number(params.get('seed')) | 0 : film ? 36 : Math.floor(Math.random() * 1e9)
const renderer = new T.WebGLRenderer({
  canvas: $('pond'),
  antialias: !compact || devicePixelRatio < 1.6,
  alpha: false,
  powerPreference: 'high-performance'
})
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(48, 1, 0.1, 100)
const handheld = matchMedia('(pointer: coarse)').matches
scene.background = new T.Color()
const drawSun = sunlight(handheld || innerWidth < 780)
const water = pond(),
  hero = marble()
const fx = effects(scene, seed)
scene.add(water, hero.ball, hero.shadow, hero.aim)
window.__marble = { solve, seed }
let mobile,
  width,
  height,
  groundWidth,
  redraw = true
function resize() {
  redraw = true
  width = Math.max(1, innerWidth)
  height = Math.max(1, innerHeight)
  mobile = clamp((1.31 - width / height) / 0.8, 0, 1)
  camera.aspect = width / height
  camera.fov = 48 + mobile * 13
  camera.updateProjectionMatrix()
  camera.rotation.order = 'YXZ'
  camera.rotation.x = -(0.504 + 0.13 * mobile)
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, 2.5, Math.sqrt((compact ? 1160000 : 3300000) / width / height))
  )
  renderer.setSize(width, height, false)
  groundWidth = 2 * Math.tan((camera.fov * Math.PI) / 360) * (9.65 + mobile * 2.18) * camera.aspect
}
onresize = resize
resize()
function get(key) {
  try {
    return localStorage.getItem('tobiko-' + key)
  } catch {}
}
function put(key, v) {
  try {
    localStorage.setItem('tobiko-' + key, v)
  } catch {}
}
let record = +get('best') || 0,
  muted = !film && get('muted') === '1'
const sound = new Sound()
sound.level(muted, false)
for (let event of ['pointerdown', 'keydown', 'touchend'])
  window.addEventListener(event, () => sound.init(), { capture: true })
$('best').textContent = record
document.body.classList.toggle('muted', muted)
// The pilot and live play both run the same fixed-rate integrator. Only
// rendering, ambient movement and post-impact particles use wall time.
let state,
  course,
  person,
  rows = []
let time = 0,
  last = 0,
  progress = 0,
  paused = false,
  step = 0,
  goal = 0,
  fall = 0,
  drive = 0,
  accumulator = 0
let score = 0,
  coins = 0,
  chain = 0
const meter = $('segments')
for (let i = 0; i < 8; i++) {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', 'M15.6 -1.53 A14 14 0 0 1 22.04 2.24')
  path.setAttribute('transform', 'rotate(' + (i * 45 - 7) + ' 12 12)')
  meter.append(path)
}
function streak() {
  Array.from(meter.children).forEach((el, i) =>
    el.setAttribute('stroke', chain && i < ((chain - 1) % 8) + 1 ? '#ffdc58' : '#ffffff44')
  )
}
function pulse(n) {
  if (!film && handheld && navigator.vibrate) navigator.vibrate(n)
}
let follow = 0,
  turn = 0,
  thorn = 0,
  splashed = false,
  launch = 0,
  spin = 0
function addRow() {
  const r = course.next()
  r.obj = makeRow(r)
  r.garden = garden(seed, r)
  scene.add(r.garden)
  rows.push(r)
  scene.add(r.obj)
}
function restart(ready = false) {
  state = ready ? 'ready' : 'run'
  document.body.classList.remove('over', 'newbest')
  for (const r of rows) scene.remove(r.obj, r.garden)
  fx.reset()
  turn = thorn = spin = launch = accumulator = 0
  splashed = false
  rows = []
  course = new Course(seed)
  person = player()
  score = coins = chain = step = progress = goal = fall = drive = follow = 0
  streak()
  $('score').textContent = $('coins').textContent = '0'
  $('extra').textContent = ''
  for (let i = 0; i < 14; i++) addRow()
  if (!ready && !film) sound.beat(0, 0)
}
function current(i) {
  return rows[i - rows[0].n]
}
function pop(el, big = 1.2) {
  el.animate([{ transform: 'scale(' + big + ')' }, { transform: 'scale(1)' }], {
    duration: 215,
    easing: 'ease-out'
  })
}
function land(row) {
  let hit = contact(row, person.x)
  if (hit.reason) {
    if (hit.reason === 'thorn') {
      thorn = hit.side
      fx.hit(person.x, -SPACE * row.n, 'thorn')
    }
    sound.miss(thorn)
    pulse(36)
    state = 'fall'
    fall = 0
    if (!film && score > record) {
      document.body.classList.add('newbest')
      record = score
      put('best', record)
      $('best').textContent = record
      pop($('best'))
    }
    return
  }
  if (hit.coin) {
    coins++
    chain++
    row.obj.coin.visible = row.obj.coinShade.visible = false
    $('coins').textContent = coins
    pop($('coins'), 1.34)
  } else chain = 0
  let bonus = (chain && chain % 8 === 0 ? 8 : 0) + (hit.edge ? 2 : 0)
  streak()
  if (bonus) pulse(13)
  sound.beat(row.n, person.x, hit, bonus >= 8)
  fx.hit(person.x, -row.n * SPACE, hit.edge ? 'edge' : bonus ? 'bonus' : hit.coin ? 'coin' : 'land')
  if (bonus) {
    $('extra').textContent = '+' + bonus
    $('extra').animate(
      [
        { opacity: 1, transform: 'scale(1.5)' },
        { opacity: 1, offset: 0.55 },
        { opacity: 0, transform: 'translateY(-15px)' }
      ],
      { duration: 590, fill: 'forwards' }
    )
  }
  score += 1 + bonus
  $('score').textContent = score
  pop($('score'), bonus ? 1.29 : 1.13)
  addRow()
  if (rows.length > 16) {
    let r = rows.shift()
    scene.remove(r.obj, r.garden)
  }
}
const tick = BEAT / STEPS
function update(dt) {
  time += dt
  if (state === 'run') {
    accumulator += dt
    while (accumulator >= tick && state === 'run') {
      accumulator -= tick
      const n = Math.floor(step / STEPS)
      step++
      if (film) goal = pilot(current(n), current(n + 1), step / STEPS - n)
      else if (drive) goal = clamp(person.x + drive * 0.6, -LIMIT, LIMIT)
      steer(person, goal)
      progress = step / STEPS
      if (step % STEPS === 0) land(current(n + 1))
    }
  } else if (state === 'fall' || state === 'over') {
    fall += dt
    if (state === 'fall' && fall > (thorn ? 0.66 : 0.45)) {
      state = 'over'
      document.body.classList.add('over')
    }
  }
  weather(progress, seed)
  for (const row of rows) {
    const ahead = row.n - progress
    row.obj.visible = ahead < 10.4 && ahead > -0.89
    row.garden.visible = ahead < 11.4 && ahead > -2.36
    if (row.obj.visible) row.obj.update(progress, time)
    if (row.garden.visible) row.garden.swim(time, progress)
  }
  if (rows[0].n === 0) rows[0].obj.guide.visible = state === 'ready'
  const bounce = state === 'ready' ? time / BEAT : progress
  const phase = bounce % 1,
    z = -progress * SPACE
  const arc = phase * (1 - phase) * 4
  let y = arc * (state === 'ready' ? 0.9 : 1.42) + launch * (1 - smooth(0, 0.46, bounce))
  let squash = 0.165 * Math.exp(-phase * 22) - 0.055 * Math.sin(phase * Math.PI * 2)
  let ground = WATER + 0.025
  for (let k = Math.max(0, Math.floor(progress)); k <= Math.ceil(progress); k++) {
    const row = current(k)
    for (let pad of row.pads) {
      const u = (person.x - pad.x - offset(row, progress)) / pad.rx,
        v = ((k - progress) * SPACE) / pad.rz
      if (u * u + v * v < 1)
        ground = Math.max(ground, row.obj.position.y - (k - progress) * SPACE * row.obj.rotation.x)
    }
  }
  if (state === 'run') y -= 0.114 * Math.sin(phase * 17) * Math.exp(-phase * 6)
  let depth = thorn ? fall * (6 - 15 * fall) : -fall * 8
  hero.place(
    person.x + thorn * fall * 2.6,
    y + depth,
    z + fall * (thorn ? 4.8 : -3.7),
    ground,
    bounce + spin,
    time,
    squash
  )
  hero.ball.visible = depth > -1.44
  hero.shadow.visible = hero.aim.visible = fall === 0
  if (fall > 0 && !splashed && depth < -0.66) {
    fx.hit(hero.ball.position.x, hero.ball.position.z, 'splash')
    sound.splash()
    splashed = true
  }
  fx.update(time, dt, rows, z, hero.ball, chain, state === 'run', renderer.domElement.height)
  follow = lerp(follow, person.x, 1 - Math.exp(-dt * 4.9))
  turn = lerp(turn, person.vx, 1 - Math.exp(-dt * 4.7))
  camera.rotation.z = 0.0036 * turn
  camera.position.set(
    follow * (0.16 + 0.4 * mobile),
    5.97 + 2.84 * mobile + 0.115 * arc,
    6.96 + mobile * 1.2 + z
  )
  water.position.z = z
  env.clock.value = time
  scene.background.setRGB(...env.fogTint.value.toArray(), T.SRGBColorSpace)
}
function frame(ms) {
  let dt = Math.min(0.09, Math.max((ms - last) * 0.001, 0))
  last = ms
  if (!paused) update(dt)
  if (!paused || redraw) {
    drawSun(renderer, scene, water.position.z)
    water.reflect(renderer, scene, camera)
    renderer.render(scene, camera)
    redraw = false
  }
  requestAnimationFrame(frame)
}
function pause() {
  if (state === 'over' || state === 'fall') return
  paused = !paused
  sound.level(muted, paused)
  document.body.classList.toggle('paused', paused)
}
function start() {
  if (paused) {
    pause()
    return
  }
  if (film) return
  if (state === 'over' || (state === 'fall' && fall > 0.12)) restart()
  else if (state === 'ready') {
    spin = time / BEAT
    const t = spin % 1
    launch = 0.9 * 4 * t * (1 - t)
    state = 'run'
    sound.init()
    sound.beat(0, 0)
  }
}
$('pause').onclick = pause
$('audio').onclick = () => {
  muted = !muted
  sound.level(muted, paused)
  put('muted', +muted)
  document.body.classList.toggle('muted', muted)
}
$('go').onclick = start
let pointer = null,
  px = null,
  travel = 0
const canvas = $('pond')
canvas.onpointerdown = (e) => {
  if (film || !e.isPrimary) return
  canvas.setPointerCapture(e.pointerId)
  pointer = e.pointerId
  px = e.clientX
  start()
}
canvas.onpointermove = (e) => {
  if (film || paused || !e.isPrimary) return
  if (e.pointerType !== 'mouse' && pointer !== e.pointerId) return
  const dx = px === null ? 0 : e.clientX - px
  px = e.clientX
  const map = (e.clientX / width - 0.5) * Math.max(groundWidth, 9.5)
  if (state === 'ready' && e.pointerType === 'mouse') {
    travel += Math.abs(dx)
    if (travel > 18 && Math.abs(map) < 1.65 && e.clientY > height * 0.14) start()
    return
  }
  if (state !== 'run') return
  const drag = pointer === e.pointerId
  // Mouse hover is absolute. Press and drag anywhere for relative control.
  const gain = e.pointerType === 'mouse' ? Math.max(9.5, groundWidth) : 9.5
  goal = clamp(drag ? goal + (dx * gain) / width : map, -LIMIT, LIMIT)
}
canvas.onpointerup = canvas.onpointercancel = (e) => {
  if (e.pointerId === pointer) pointer = null
}
onkeydown = (e) => {
  if (e.repeat) return
  if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
    pause()
    return
  }
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    start()
  }
  if (['ArrowLeft', 'a', 'ArrowRight', 'd'].includes(e.key)) {
    start()
    drive = e.key === 'ArrowLeft' || e.key === 'a' ? -1 : 1
  }
}
onkeyup = (e) => {
  if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(e.key)) {
    drive = 0
    goal = person.x
  }
}
function remember() {
  if (!film && score > record) put('best', score)
}
window.addEventListener('pagehide', remember)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    remember()
    if (!film && state === 'run' && !paused) pause()
  }
})
restart(!film)
requestAnimationFrame((ms) => {
  last = ms
  frame(ms)
  if (film) {
    sound.init()
    sound.beat(0, 0)
  }
})
