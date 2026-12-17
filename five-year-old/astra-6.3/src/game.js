import { player } from './film.js'
import { audio } from './sound.js'
import { canvas, resize, size } from './render.js'
import { makeView } from './view.js'
import { Play, monkey } from './play.js'
import { effects } from './effects.js'
const show = makeView()
const fx = effects()
const music = audio()
const s = new Play(size.w, size.h, 2026, { ...fx, sound: music.sound })
const film = new URL(location).searchParams.has('film')
window.__kid = { monkey: (seed, seconds) => monkey(seed, seconds, s.w, s.h) }
function input(e) {
  e.preventDefault()
  if (e.type === 'pointerdown') {
    music.open()
    if (e.isTrusted) canvas.setPointerCapture(e.pointerId)
  }
  s[e.type === 'pointerdown' ? 'down' : e.type === 'pointermove' ? 'move' : 'up'](
    e.pointerId,
    (e.clientX / innerWidth - 0.5) * s.w,
    (1 - e.clientY / innerHeight) * s.h
  )
}
for (let type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
  canvas.addEventListener(type, input, { passive: false })
function release(key) {
  const a = s.hands.get(key)
  if (a) s.up(key, a.x, a.y)
}
canvas.addEventListener('lostpointercapture', (e) => release(e.pointerId))
addEventListener('blur', () => {
  for (let key of s.hands.keys()) if (typeof key === 'number') release(key)
})
canvas.oncontextmenu = (e) => e.preventDefault()
addEventListener('resize', () => {
  fx.clear()
  for (let key of s.hands.keys()) if (typeof key === 'number') release(key)
  resize()
  s.resize(size.w, size.h)
})
const conductor = film ? player(s) : null
let last
function frame(now) {
  let dt = last === undefined ? 0 : Math.min(film ? 0.5 : 0.093, (now - last) / 1000)
  last = now
  while (dt > 0) {
    let step = Math.min(dt, 1 / 60)
    if (conductor) conductor(step)
    s.step(step)
    dt -= step
  }
  music.step(s)
  fx.animate(s.time)
  show(s)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
if (film) music.open()
document.addEventListener('visibilitychange', () => {
  last = undefined
  if (document.hidden) music.hide()
  else if (film || s.lastTouch >= 0) music.open()
})
