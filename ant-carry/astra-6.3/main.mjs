import { Soundscape } from './sound.mjs'
import { Camera, shots } from './camera.mjs'
import { Colony, defaultCount, maxCount } from './sim.mjs'
import { dt, width, height } from './physics.mjs'
import { materials, drawLoad, insects, antSprites, vectors } from './art.mjs'
const $ = (s) => document.querySelector(s)
const params = new URLSearchParams(location.search)
const film = params.get('film') === '1'
const ctx = $('#arena').getContext('2d'),
  overlay = $('#arrows').getContext('2d')
const sprites = antSprites()
let sound
function audio(on) {
  if (!sound) {
    sound = new Soundscape()
    sound.ctx.onstatechange = soundIndicator
  }
  sound.volume(on)
  soundIndicator()
}
function soundIndicator() {
  const on = sound.enabled && sound.ctx.state === 'running'
  icon('#audio', on ? 'sound' : 'mute')
  $('#audio').setAttribute('aria-pressed', on)
}
$('#audio').onclick = () => audio($('#audio').getAttribute('aria-pressed') !== 'true')
function unlock(event) {
  if (event.target.closest?.('#audio')) return
  if (sound?.enabled && sound.ctx.state === 'suspended') sound.ctx.resume()
}
window.addEventListener('pointerdown', unlock)
window.addEventListener('keydown', unlock)
let camera = new Camera(),
  shot = 0,
  director = film
function zoom(level, duration) {
  camera.to(level, duration)
  $('#follow').setAttribute('aria-pressed', camera.wanted !== 1)
}
function showForces(visible) {
  inspect = visible
  update()
}
function view(elapsed) {
  if (director) {
    while (shot < shots.length && colony.time >= shots[shot][0]) {
      const [, mode, val, duration] = shots[shot++]
      if (mode === 'zoom') zoom(val, duration)
      else showForces(val)
    }
  }
  if (camera.update(elapsed, colony.body)) {
    $('#floor').style.transform = $('#barriers').style.transform = camera.css()
    dirty = true
  }
}
let art
let rate,
  inspect = false,
  paused = false,
  colony,
  balance = 0,
  last,
  dirty = true
function resize() {
  const rect = $('.tray').getBoundingClientRect()
  const ratio = Math.min(window.devicePixelRatio, 2.5)
  const scale = Math.max(1, (rect.width * ratio) / width)
  const w = Math.round(width * scale),
    h = Math.round(height * scale)
  if (ctx.canvas.width === w && art) return
  art = materials(Math.min(3, scale * (film ? 1.35 : 1.14)))
  for (let c of [ctx, overlay]) {
    c.canvas.width = w
    c.canvas.height = h
    c.scale(w / width, h / height)
    c.imageSmoothingQuality = 'medium'
  }
  for (const [id, layer] of [
    ['floor', art.base],
    ['barriers', art.wall],
  ]) {
    layer.id = id
    layer.style.transform = camera.css()
    $('#' + id).replaceWith(layer)
  }
  dirty = true
}
function icon(id, name) {
  $(id + ' use').setAttribute('href', '#' + name)
}
function format(t) {
  return [Math.floor(t / 60), Math.floor(t) % 60].map((x) => ('' + x).padStart(2, '0')).join(':')
}
function update() {
  const n = colony.ants.length
  $('#count').innerHTML = '<b>' + n + '</b> ' + (n === 1 ? 'ant' : 'ants')
  $('#more').disabled = n === maxCount
  $('#less').disabled = n === 0
  $('#score').textContent = colony.through + ' / 2 slits'
  document
    .querySelectorAll('.gates i')
    .forEach((e, i) => e.classList.toggle('ok', colony.through > i))
  icon('#toggle', colony.done ? 'back' : paused ? 'play' : 'pause')
  const label = colony.done ? 'Replay' : paused ? 'Play' : 'Pause'
  $('#toggle').title = label + ' (Space)'
  $('#toggle').setAttribute('aria-label', label)
  $('#finish').hidden = !colony.done
  const hundredths = Math.round(finishTime() * 100)
  $('#finish strong').textContent =
    format(hundredths / 100) + '.' + String(hundredths % 100).padStart(2, '0')
  $('#legend').hidden = !inspect
  overlay.canvas.hidden = !inspect
  $('#inspect').setAttribute('aria-checked', inspect)
  dirty = true
}
function finishTime() {
  // The race clock stops when the trailing edge clears wall two.
  return colony.times[1] ?? colony.time
}
function draw() {
  ctx.clearRect(0, 0, width, height)
  ctx.save()
  camera.transform(ctx)
  drawLoad(ctx, colony.body, art)
  insects(ctx, colony, sprites)
  ctx.restore()
  if (inspect) {
    overlay.clearRect(0, 0, width, height)
    overlay.save()
    camera.transform(overlay)
    vectors(overlay, colony, !director && hover ? localPoint(hover) : null)
    overlay.restore()
    const n = colony.ants.filter((a) => a.g).length
    $('#pull').textContent = n
    $('#seek').textContent = colony.ants.length - n
  }
  const text = format(finishTime())
  if ($('time').textContent !== text) $('time').textContent = text
  dirty = false
}
function setRate(value) {
  rate = ['1', '2', '5', '20', 'max'].includes(value) ? value : '1'
  for (const btn of document.querySelectorAll('[data-rate]'))
    btn.setAttribute('aria-pressed', rate === btn.dataset.rate)
}
function reset(seed, count) {
  colony = new Colony(seed, count)
  window.__ants = {
    seed: colony.seed,
    get time() {
      return finishTime()
    },
    get through() {
      return colony.through
    },
    get done() {
      return colony.done
    },
  }
  $('#seed').textContent = seed
  balance = 0
  last = performance.now()
  paused = false
  update()
}
function newSeed() {
  let n = crypto.getRandomValues(new Uint32Array(1))[0] % 100000
  if (n === colony.seed) n = (n + 1) % 100000
  const url = new URL(location.href)
  url.searchParams.set('seed', n)
  history.replaceState({}, '', url)
  reset(n, colony.ants.length)
}
function toggle() {
  if (colony.done) return reset(colony.seed, colony.ants.length)
  paused = !paused
  update()
}
// Uncap physics independently of the monitor refresh rate. Yield between
// short batches so input, drawing and browser automation can still run.
let pumping = false
function fastForward() {
  if (rate !== 'max' || paused || colony.done || $('dialog').open) {
    pumping = false
    return
  }
  pumping = true
  const before = colony.through
  const end = performance.now() + 24
  do {
    for (let k = 0; k < 60 && !colony.done; k++) colony.step()
  } while (performance.now() < end && !colony.done)
  if (before !== colony.through) {
    balance = 0
    update()
    sound?.update(colony, false, 0, true, camera.zoom)
  }
  dirty = true
  setTimeout(fastForward, 0)
}
function frame(now) {
  const elapsed = Math.min(0.25, Math.max(0, (now - last) / 1000))
  last = now
  let impact = 0
  const score = colony.through
  if (!paused && !colony.done && !$('dialog').open) {
    if (rate === 'max') {
      if (!pumping) fastForward()
    } else {
      balance += elapsed * Number(rate)
      while (balance >= dt && !colony.done) {
        colony.step()
        balance -= dt
        impact = Math.max(impact, colony.body.impact)
      }
    }
    if (colony.through !== score) {
      if (colony.done) balance = 0
      update()
    }
    dirty = true
  } else if (colony.done && !$('dialog').open && colony.time - finishTime() < 1.4) {
    // Keep watching the same colony briefly, without changing its result.
    balance += elapsed
    while (balance >= dt && colony.time - finishTime() < 1.4) {
      colony.step()
      balance -= dt
    }
    dirty = true
  }
  view(elapsed)
  sound?.update(
    colony,
    paused || $('dialog').open,
    impact,
    rate !== 'max' && score !== colony.through,
    camera.zoom,
  )
  if (dirty) draw()
  requestAnimationFrame(frame)
}
$('#toggle').onclick = toggle
$('#restart').onclick = () => reset(colony.seed, colony.ants.length)
$('#new').onclick = $('#again').onclick = newSeed
$('#speeds').onclick = (e) => {
  if (e.target.dataset.rate) setRate(e.target.dataset.rate)
}
$('#inspect').onclick = () => {
  director = false
  showForces(!inspect)
}
$('#follow').onclick = () => {
  director = false
  zoom(camera.wanted > 1 ? 1 : 1.7)
}
$('#arena').addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey) return
    e.preventDefault()
    director = false
    zoom(camera.wanted * Math.exp(-Math.sign(e.deltaY) * 0.16), 0.4)
  },
  { passive: false },
)
$('#guide').onclick = () => $('dialog').showModal()
$('#close').onclick = () => $('dialog').close()
$('dialog').onclick = (e) => {
  const { left, right, top, bottom } = $('dialog').getBoundingClientRect()
  if (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom)
    $('dialog').close()
}
for (const [id, method] of [
  ['#less', 'remove'],
  ['#more', 'add'],
]) {
  let timer
  const change = () => {
    colony[method]()
    update()
  }
  const button = $(id)
  button.onpointerdown = (e) => {
    if (e.button !== 0) return
    button.setPointerCapture(e.pointerId)
    change()
    if (!button.disabled)
      timer = setTimeout(() => {
        timer = setInterval(() => {
          change()
          if (button.disabled) clearInterval(timer)
        }, 70)
      }, 350)
  }
  button.onlostpointercapture =
    button.onpointercancel =
    button.onpointerup =
      () => clearInterval(timer)
  button.onclick = (e) => {
    if (!e.detail) change()
  }
}
const arena = ctx.canvas
let drag, hover
function localPoint(e) {
  const rect = arena.getBoundingClientRect()
  const x = (((e.clientX - rect.left) * width) / rect.width - camera.px) / camera.zoom
  const y = (((e.clientY - rect.top) * height) / rect.height - camera.py) / camera.zoom
  return { x, y }
}
function place(e) {
  const { x, y } = localPoint(e)
  if (x < 0 || x > width || y < 0 || y > height) return
  if (Math.hypot(x - drag.x, y - drag.y) < (drag.remove ? 4 : 12)) return
  drag.x = x
  drag.y = y
  if (drag.remove) colony.remove(x, y)
  else colony.add(x, y)
  update()
}
arena.oncontextmenu = (e) => e.preventDefault()
arena.onpointerdown = (e) => {
  if (e.button === 1) return
  arena.setPointerCapture(e.pointerId)
  drag = { remove: e.shiftKey || e.button === 2 }
  place(e)
}
arena.onpointermove = (e) => {
  hover = { clientX: e.clientX, clientY: e.clientY }
  if (drag) place(e)
  if (inspect) dirty = true
}
arena.onpointerleave = () => {
  hover = null
  dirty = true
}
arena.onlostpointercapture = () => (drag = null)
window.onkeydown = (e) => {
  if (e.repeat || e.altKey || e.metaKey || e.ctrlKey || $('dialog').open) return
  const id = {
    Space: '#toggle',
    KeyM: '#audio',
    KeyR: '#restart',
    KeyF: '#inspect',
    KeyC: '#follow',
  }[e.code]
  if (id) {
    e.preventDefault()
    $(id).click()
  }
}
await Promise.all([document.fonts.load('bold 12px Mono'), document.fonts.ready])
resize()
new ResizeObserver(resize).observe($('.tray'))
const seed = Number(params.get('seed') ?? 1)
if (film) audio(true)
reset(Number.isSafeInteger(seed) ? seed : 1, defaultCount)
setRate(params.get('speed'))
draw()
requestAnimationFrame(frame)
