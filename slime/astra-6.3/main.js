import { gpuDevice } from './gpu.js'
import { resume, WIDTH, HEIGHT, POPULATION } from './culture.js'
import { simulation } from './sim.js'
import { optics } from './optics.js'
import { controls, camera } from './touch.js'
import { music } from './sound.js'
import { performanceMode } from './film.js'

const params = new URLSearchParams(location.search)
const film = params.get('film') === '1'
const canvas = document.querySelector('canvas')
if (film) document.body.classList.add('film')

async function garden() {
  const [gpu, state] = await Promise.all([
    gpuDevice(canvas),
    fetch('culture.bin').then((response) => {
      if (!response.ok) throw Error('The opening culture could not be loaded.')
      return response.arrayBuffer()
    })
  ])
  const { device } = gpu
  const software = gpu.software
  const scale = software ? 3 : 1
  const limit = POPULATION / (scale * scale)
  const sim = simulation(gpu, WIDTH / scale, HEIGHT / scale, limit)
  resume(gpu, sim, state)
  const draw = optics(gpu, sim)
  const sound = music()
  const cam = camera(sim)
  const user = film ? performanceMode(sim, cam, sound) : controls(canvas, sim, cam, sound)
  let changed = true
  function resize() {
    const ratio = Math.min(
      devicePixelRatio,
      Math.sqrt((software ? 518400 : 3686400) / (innerWidth * innerHeight))
    )
    canvas.width = Math.max(1, Math.round(innerWidth * ratio))
    canvas.height = Math.max(1, Math.round(innerHeight * ratio))
    changed = true
  }
  resize()
  addEventListener('resize', resize)
  window.__slime = {
    get agents() {
      return sim.count
    },
    species: 3
  }
  function frame(advance = true) {
    const encoder = device.createCommandEncoder()
    sim.update(encoder, advance)
    draw(encoder)
    device.queue.submit([encoder.finish()])
  }

  let stopped = false
  device.lost.then((info) => {
    stopped = true
    if (info.reason !== 'destroyed')
      failure(Error('The graphics device was disconnected. Reload to start a fresh culture.'))
  })
  frame(false)
  document.body.classList.add('ready')
  if (film) {
    sound.toggle()
    addEventListener('pointerdown', sound.resume)
    addEventListener('pointerup', sound.resume)
    addEventListener('keydown', sound.resume)
  }

  // A slow display cadence alone says little about GPU capacity. Only
  // shrink the dispatch if both delivery and GPU completion are slow over
  // many frames. Discard the shader compilation / warm-up period.
  let start,
    previous,
    due = 0,
    queued = 0
  let samples = 0,
    seconds = 0,
    busy = 0,
    settle = software ? 4 : 48
  function measure(dt, latency) {
    if (settle > 0) {
      settle--
      return
    }
    if (!dt || dt > 1200 || document.hidden || user.paused) return
    samples++
    seconds += Math.min(dt, 100) / 1000
    if (latency > 14) busy++
    if (samples < (software ? 18 : 100)) return
    const fps = samples / seconds
    if (fps < 54 && busy > samples * 0.45) {
      // A multiple of three complete workgroups keeps the species balanced.
      const factor = Math.max(0.6, fps / 65)
      const floor = software ? 49152 : 196608
      sim.count = Math.max(floor, 384 * Math.floor((sim.count * factor) / 384))
      settle = software ? 4 : 40
    }
    samples = seconds = busy = 0
  }

  function next(now) {
    if (stopped) return
    requestAnimationFrame(next)
    // Limit the queue so a slow adapter never accumulates a backlog of
    // pointer inputs. Preserve cadence on 90, 120 and 144 Hz panels too.
    if (document.hidden || queued >= 2 || now < due - 1) return
    if (user.paused && !user.dirty && !changed) return
    if (start === undefined) start = now
    const dt = now - previous
    previous = now
    due = dt > 40 || !due ? now + 1000 / 60 : Math.max(now, due + 1000 / 60)
    user.update((now - start) / 1000)
    const sent = performance.now()
    frame(!user.paused)
    changed = false
    queued++
    device.queue.onSubmittedWorkDone().then(
      () => {
        queued--
        measure(dt, performance.now() - sent)
      },
      () => queued--
    )
  }
  requestAnimationFrame(next)
}
function failure(err) {
  console.error(err)
  const box = document.getElementById('error')
  box.textContent = err.message
  box.hidden = false
}
garden().catch(failure)
