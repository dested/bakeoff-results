const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

// The portrait view turns the dish through 90 degrees. Neither a resize
// nor a change of magnification disturbs any agents.
export function camera(sim) {
  let zoom = 1,
    x = 0.5,
    y = 0.5
  function focus(k = 1, cx = 0.5, cy = 0.5) {
    zoom = clamp(k, 1, 4)
    const a = innerWidth / innerHeight
    const b = sim.w / sim.h
    const ratio = (a < 1 ? 1 / a : a) / b
    const sx = Math.min(1, ratio) / zoom,
      sy = Math.min(1, 1 / ratio) / zoom
    x = clamp(cx, sx * 0.5, 1 - sx * 0.5)
    y = clamp(cy, sy * 0.5, 1 - sy * 0.5)
    sim.view = [a < 1 ? -sx : sx, sy, x, y]
  }
  function project(X, Y) {
    const [sx, sy] = sim.view
    const i = X / innerWidth - 0.5,
      j = 0.5 - Y / innerHeight
    return sx < 0 ? [x + sx * j, y + sy * i] : [x + sx * i, y + sy * j]
  }
  function change(k, before, after = before) {
    const [px, py] = project(...before)
    focus(zoom * k, x, y)
    const [qx, qy] = project(...after)
    focus(zoom, x + px - qx, y + py - qy)
  }
  focus()
  addEventListener('resize', () => focus(zoom, x, y))
  return {
    focus,
    project,
    change,
    get zoom() {
      return zoom
    }
  }
}

// Coordinates passed by both the performance and the live tools are
// fractions of the dish. A segment covers every point of a fast stroke.
export function paint(sim, tool, from, to, species = 1, force = 1, first = false) {
  const w = sim.w,
    h = sim.h
  const a = [from[0] * w, from[1] * h],
    b = [to[0] * w, to[1] * h]
  const speed = distance(a, b) / h
  const seed = first ? 0.024 : 0.00165 + Math.min(0.028, speed * 0.38)
  const strength = tool === 3 ? seed : force
  sim.stroke = [...a, ...b]
  sim.brush = [tool, h * [0, 0.208, 0.043, 0.019][tool], strength, species]
}

export function controls(canvas, sim, cam, sound) {
  const $ = (selector) => document.querySelector(selector)
  const body = document.body,
    cursor = $('#cursor'),
    dock = $('#dock')
  const tools = [...document.querySelectorAll('#tools button')]
  const species = [...document.querySelectorAll('#species button')]
  const fingers = new Map()
  let tool = 1,
    breed = 1,
    sleeping,
    paused = false,
    dirty = false,
    active,
    stroke,
    pinch
  let inertia = 0,
    lastTap = -1000
  function wake() {
    clearTimeout(sleeping)
    body.classList.remove('idle')
    if (!paused && !fingers.size) sleeping = setTimeout(() => body.classList.add('idle'), 4100)
  }
  function select(mode, index = breed) {
    tool = mode
    breed = index
    tools.forEach((el, i) => el.setAttribute('aria-pressed', i + 1 === tool))
    species.forEach((el, i) => el.setAttribute('aria-pressed', i === breed))
    $('#species').hidden = mode !== 3
    cursor.className = mode === 3 ? species[breed].className : ''
    cursor.style.width = cursor.style.height = [0, 32, 45, 24][tool] + 'px'
    wake()
  }
  tools.forEach((button, i) => (button.onclick = () => select(i + 1)))
  species.forEach((button, i) => (button.onclick = () => select(3, i)))
  function togglePause() {
    paused = !paused
    body.classList.toggle('paused', paused)
    $('#pause').title = (paused ? 'Resume' : 'Pause') + ' (Space)'
    $('#pause').setAttribute('aria-label', paused ? 'Resume' : 'Pause')
    wake()
  }
  $('#pause').onclick = togglePause
  function toggleMusic() {
    sound.toggle()
    $('#music').setAttribute('aria-pressed', sound.enabled)
    wake()
  }
  $('#music').onclick = toggleMusic
  function expand() {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen?.().catch(() => {})
    wake()
  }
  $('#expand').onclick = expand
  if (!document.fullscreenEnabled) $('#expand').hidden = true
  dock.addEventListener('pointermove', wake)
  dock.addEventListener('click', (e) => {
    if (e.detail) document.activeElement.blur()
  })
  addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return
    const k = e.key.toLowerCase()
    if ('123'.includes(k)) select(Number(k))
    if ('qwe'.includes(k)) select(3, 'qwe'.indexOf(k))
    if (k === 'm') toggleMusic()
    if (k === 'f' && document.fullscreenEnabled) expand()
    if (k === ' ' && e.target.tagName !== 'BUTTON') {
      e.preventDefault()
      togglePause()
    }
    if (k === '0') {
      cam.focus()
      dirty = true
    }
  })
  const point = (e) => [e.clientX, e.clientY]
  function pair() {
    const [a, b] = fingers.values()
    return { d: Math.max(2, distance(a, b)), p: [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5] }
  }
  function hover(e) {
    wake()
    if (e.pointerType !== 'touch') {
      cursor.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px) translate(-50%,-50%)'
      body.classList.add('pointing')
    }
  }
  canvas.onpointerleave = () => body.classList.remove('pointing')
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 && e.button !== 2) return
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, point(e))
    hover(e)
    if (fingers.size > 1) {
      pinch = pair()
      active = stroke = null
      inertia = 0
      return
    }
    if (paused) togglePause()
    if (sound.enabled) sound.resume()
    const p = cam.project(...point(e))
    active = e.pointerId
    const mode = e.button === 2 || e.shiftKey ? 2 : tool
    stroke = { mode, from: p, to: p, first: true, release: false }
    inertia = 0
    sound.touch(mode, p, breed, true)
    lastTap = performance.now()
  }
  canvas.onpointermove = (e) => {
    hover(e)
    if (!fingers.has(e.pointerId)) return
    fingers.set(e.pointerId, point(e))
    if (pinch && fingers.size > 1) {
      const next = pair()
      cam.change(next.d / pinch.d, pinch.p, next.p)
      pinch = next
      dirty = true
    } else if (active === e.pointerId) {
      stroke.to = cam.project(...point(e))
      if (performance.now() - lastTap > 165) {
        sound.touch(stroke.mode, stroke.to, breed, false)
        lastTap = performance.now()
      }
    }
  }
  function up(e) {
    if (e.pointerId === active && stroke) {
      if (e.type === 'pointerup') stroke.to = cam.project(...point(e))
      stroke.release = true
      active = null
    }
    fingers.delete(e.pointerId)
    if (fingers.size < 2) pinch = null
    wake()
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = up
  canvas.onwheel = (e) => {
    e.preventDefault()
    cam.change(Math.exp(-e.deltaY * (e.ctrlKey ? 0.006 : 0.0014)), point(e))
    dirty = true
    wake()
  }
  wake()
  return {
    get paused() {
      return paused
    },
    get dirty() {
      return dirty
    },
    update() {
      dirty = false
      sim.brush[0] = 0
      if (!stroke) return
      const { mode, from, to, first, release } = stroke
      if (inertia) {
        inertia *= 0.925
        paint(sim, 1, to, to, breed, inertia)
        if (inertia < 0.02) stroke = null
        return
      }
      paint(sim, mode, from, to, breed, first ? 1.45 : 1, first)
      stroke.from = to
      stroke.first = false
      if (release) {
        if (mode === 1) inertia = 0.88
        else stroke = null
      }
    }
  }
}
