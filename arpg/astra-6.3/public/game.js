import * as V from './view.js'
import { classes, tints, kits } from './shared.js'
import { icon, crest } from './icons.js'
import { toggle, startAudio, sound } from './sound.js'
const $ = (id) => document.getElementById(id)
const film = new URLSearchParams(location.search).get('film') === '1'
let chosen = 0,
  playing = false
$('audio').innerHTML = icon('sound')
$('audio').title = 'Toggle sound'
$('audio').onclick = () => ($('audio').innerHTML = icon(toggle() ? 'sound' : 'mute'))
function choose(c) {
  chosen = c
  V.focus(c)
  for (let el of document.querySelectorAll('[data-class]'))
    el.classList.toggle('chosen', +el.dataset.class === chosen)
}
function gate() {
  V.menu()
  $('crest').innerHTML = crest()
  const desc = [
    'Sweep through packs with a great blade and protect your allies.',
    'Loose piercing arrows and bind your prey with living thorns.',
    'Call down lightning, freeze foes and mend your companions.',
  ]
  classes.forEach((name, i) => {
    $('choices').innerHTML +=
      '<button class="choice" data-class="' + i + '"><div class="role">' + name + '</div></button>'
    $('selection').innerHTML +=
      '<button type="button" class="calling" data-class="' +
      i +
      '" style="--tone:' +
      tints[i] +
      '">' +
      icon(kits[i][0][5]) +
      '<div><h2>' +
      name +
      '</h2><small>' +
      desc[i] +
      '</small></div></button>'
  })
  for (let el of document.querySelectorAll('[data-class]'))
    el.onclick = () => {
      startAudio()
      sound('click')
      choose(+el.dataset.class)
    }
  choose(0)
  function loop() {
    if (playing) return
    V.showMenu()
    requestAnimationFrame(loop)
  }
  loop()
}
if (!film) gate()
import { hud, addLine, toast } from './hud.js'
import { clamp, dist, walk, road, colors } from './shared.js'
import { T, Batch, stain, glow, dispose, group } from './mesh.js'
import { actor } from './actors.js'
import { telegraphs, stepFx, above, effect, corpse } from './effects.js'
import { pilot } from './pilot.js'
const wsURL = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host
const g = { id: 0, d: null, s: null, p: null, time: 0 }
const clock = () => performance.now() * 0.001
let socket,
  token,
  ui,
  joining = false,
  lost = false,
  party = [],
  started = 0,
  showedKit = false
let saved = JSON.parse(localStorage.getItem('bellwake') || '[]')
if (!film && saved.length) {
  const el = document.createElement('button')
  el.type = 'button'
  el.textContent = 'Continue as ' + saved[0].name + '  ·  Lv ' + saved[0].l + ' ' + classes[saved[0].c]
  el.onclick = () => connect({ token: saved[0].token })
  $('returning').append(el)
  if (saved.length > 1) {
    const select = document.createElement('select')
    select.innerHTML = '<option value="">Other heroes…</option>'
    saved.slice(1).forEach((a, i) => select.add(new Option(a.name + ' • ' + classes[a.c] + ' ' + a.l, i + 1)))
    select.onchange = () => {
      if (select.value) connect({ token: saved[select.value].token })
    }
    $('returning').append(select)
  }
}
$('login').onsubmit = (e) => {
  e.preventDefault()
  connect({ name: $('heroName').value, c: chosen })
}
function remember() {
  if (!film) {
    const { c, name, l } = g.d
    saved = JSON.parse(localStorage.getItem('bellwake') || '[]')
    saved = [{ name, l, c, token }, ...saved.filter((a) => a.token !== token)]
    localStorage.setItem('bellwake', JSON.stringify(saved))
  }
}
function connect(params) {
  if (joining) return
  joining = true
  startAudio()
  const ws = (socket = new WebSocket(wsURL))
  ws.onopen = () => send({ op: 'join', ...params })
  ws.onmessage = (e) => {
    let m = JSON.parse(e.data)
    if (m.error) {
      $('status').textContent = m.error
      joining = false
      ws.onclose = null
      ws.close()
      if (lost) {
        $('loading').hidden = false
        $('loading').textContent = m.error + ' Reload to return.'
      }
      return
    }
    if (m.welcome) {
      token = m.token
      g.id = m.welcome
      g.d = m.d
      remember()
      joining = lost = false
      if (!playing) startGame()
      else {
        $('loading').hidden = true
        pred = null
        g.p = null
        g.s = null
        historyMoves = []
        samples.length = queue.length = 0
      }
    }
    if (m.d) {
      if (g.d && m.d.l !== g.d.l && !film) toast('Skill point gained   ·   K')
      g.d = m.d
      remember()
    }
    if (m.t) snapshot(m)
    ui?.receive(m)
    if (film) {
      party[0]?.receive(m)
      if (!showedKit && g.p?.x < 5 && g.d?.boss && clock() - started < 54) {
        showedKit = true
        setTimeout(() => send({ op: 'inspect', id: g.id }), 980)
        setTimeout(() => ui.open(''), 4150)
      }
    }
  }
  ws.onclose = () => {
    joining = false
    if (!playing) {
      $('status').textContent = 'Connection lost. Try again.'
      return
    }
    lost = true
    $('loading').hidden = false
    $('loading').textContent = 'Reconnecting…'
    setTimeout(() => connect({ token }), 1400)
  }
}
function send(m) {
  if (socket?.readyState === 1) socket.send(JSON.stringify(m))
}
function startGame() {
  playing = true
  $('gate').hidden = true
  document.body.className = 'play'
  $('game').hidden = false
  V.beginGame()
  ui = hud(g, send, cast)
  sound('enter')
  started = clock()
  if (!film) {
    addLine('', 'WASD or click to move. Hold E to attack.')
    addLine('', '1–4 skills   ·   Space dodge   ·   H guide')
    addLine('', 'Enter to chat   ·   P to form a company')
  } else companions()
  requestAnimationFrame(loop)
}
function companions() {
  party = [pilot(send, 0, true)]
  for (let i = 1; i <= 2; i++) {
    const ws = new WebSocket(wsURL)
    let say = (m) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(m))
    }
    let agent = pilot(say, i, true)
    party.push(agent)
    ws.onopen = () => say({ op: 'join', c: i, name: ['', 'Yarrow', 'Mira'][i] })
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data)
      agent.receive(m)
      if (m.welcome) setTimeout(() => send({ op: 'invite', id: m.welcome }), i * 1250 - 1050)
    }
  }
  setInterval(() => {
    for (const a of party) a.drive(clock() - started)
  }, 70)
}
const actors = new Map(),
  loot = new Map(),
  queue = [],
  samples = []
let cursor, marker, hover
let pred = null,
  historyMoves = [],
  seq = 0,
  current = { x: 0, y: 0 },
  zoom = 1,
  camZoom = 1,
  aim = 0,
  click = null,
  held = false
const keys = new Set(),
  pointer = { x: innerWidth / 2, y: innerHeight / 2 }
function snapshot(m) {
  const p = m.people.find((a) => a.id === g.id)
  if (!p) return
  const time = clock()
  g.s = m
  g.time = time
  g.p = p
  samples.push({ t: m.t, entities: new Map([...m.people, ...m.monsters].map((a) => [a.id, a])) })
  if (samples.length > 8) samples.shift()
  const q = { x: p.x, y: p.y }
  if (!film) {
    historyMoves = historyMoves.filter((h) => h.seq >= m.seq)
    if (historyMoves.length > 24) historyMoves = historyMoves.slice(-24)
    for (let i = 1; i < historyMoves.length; i++) {
      const a = historyMoves[i],
        dt = Math.min(0.1, (historyMoves[i + 1]?.time || time) - a.time)
      walk(q, q.x + a.x * p.v * dt, q.y + a.y * p.v * dt)
    }
  }
  if (!pred || dist(p, pred) > (film ? 4 : 1.62) || !p.hp) {
    pred = { ...q, cx: 0, cy: 0 }
    click = null
  } else if (!film) {
    pred.cx = q.x - pred.x
    pred.cy = q.y - pred.y
  }
  if (queue.length > 160) queue.splice(0, queue.length - 80)
  for (let e of m.events) {
    e.when = time
    queue.push(e)
  }
}
function interpolate(id, a) {
  const sampleTime = g.s.t + Math.min(0.132, clock() - g.time) - 0.098
  let j = samples.findIndex((s) => s.t > sampleTime)
  if (j < 1) return a
  const now = samples[j],
    before = samples[j - 1],
    u = before.entities.get(id),
    v = now.entities.get(id)
  if (!u || !v || dist(u, v) > 4) return a
  const b = (sampleTime - before.t) / (now.t - before.t)
  return { x: u.x + (v.x - u.x) * b, y: u.y + (v.y - u.y) * b }
}
function character(a) {
  let o = actor(V.scene, a)
  o.x = a.x
  o.y = a.y
  o.data = a
  o.angle = a.f
  o.base = o.root.scale.x
  o.ring = new Batch()
    .ring(a.id === g.id ? 0xffe294 : 0xff7140, 0, 0.092, 0, a.k === 15 ? 1.21 : 0.641, 0.019, 32)
    .mesh(o.root, true)
  o.boost = new Batch().ring(0x93eaff, 0, 0.421, 0, 0.817, 0.043, 28).mesh(o.root, true)
  actors.set(a.id, o)
  return o
}
function renderActors(now, dt) {
  let seen = new Set()
  const { s, p } = g
  for (const a of [...s.people, ...s.monsters]) {
    if (!a.hp || dist(a, p) > 22) continue
    seen.add(a.id)
    let o = actors.get(a.id)
    if (o && (o.fallen || String(a.look) !== String(o.data.look))) {
      dispose(o.root)
      o = null
    }
    o ??= character(a)
    o.data = a
    const self = a.id === g.id,
      v = self ? pred : interpolate(a.id, a)
    let speed = dist(o, v) / Math.max(dt, 0.001)
    o.speed = T.MathUtils.lerp(o.speed || 0, speed > 16 ? 0 : speed, dt * 9)
    o.x = v.x
    o.y = v.y
    if (!o.attack)
      o.angle = self && !film && (current.x || current.y) ? Math.atan2(current.x, current.y) : a.f
    if (a.k == null && a.x < 7 && o.speed < 0.19 && !o.attack) o.angle = -0.11 - a.x * 0.12
    const diff = o.angle - o.root.rotation.y
    o.root.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 19))
    o.root.position.set(o.x, 0.047, o.y)
    o.ring.visible = self || a.id === aim
    o.boost.visible = !!(a.guard || a.haste || a.immune || a.stun)
    o.boost.position.y = a.stun ? 1.54 : 0.2 + Math.sin(now * 6) * 0.21
    o.pose(now, dt, o.speed)
    if (a.tell) {
      const windup = 1 - clamp(a.tell.left, 0, 1)
      o.body.rotation.x -= 0.45 * windup
      for (let arm of o.arms) arm.rotation.x -= 1.4 * windup
      o.mat.emissive.setRGB(0.26 * windup, 0.032, 0)
    }
    if (a.k === 15) {
      o.mat.emissive.multiplyScalar(0.32)
      o.body.position.y += 0.25 + 0.19 * Math.cos(now * 2)
      o.boost.visible = a.ward
      o.boost.scale.setScalar(1.38)
      if (a.ward) o.mat.emissive.setRGB(0.24, 0.084, 0.02)
      if (o.arms.length)
        for (let j = 0; j < 2; j++) {
          const a = o.arms[j]
          a.rotation.y = (j ? 1 : -1) * (0.46 + 0.294 * Math.sin(now * 2.3))
        }
    }
  }
  for (let [id, o] of actors)
    if (!seen.has(id)) {
      let f = corpse(o)
      if (o.fallen && f) {
        o.root.scale.setScalar(o.base * f)
        o.root.rotation.x = (1 - f) * 1.54
      } else {
        dispose(o.root)
        actors.delete(id)
      }
    }
  for (let [id, o] of loot)
    if (!s.drops.some((q) => q.id === id)) {
      dispose(o)
      loot.delete(id)
    }
  for (let a of s.drops) {
    let o = loot.get(a.id)
    if (!o) {
      let c = colors[a.item.r]
      o = group(V.scene, a.x, 0.09, a.y)
      new Batch().spike(c, 0, 0.253, 0, 0.15, 0.263, 0.139).mesh(o, true)
      glow(o, c, 0, 0.32, 0, 1.46)
      stain(o, c, 0, 0, 0, 1.229)
      let ray = glow(o, c, 0, 1.22, 0, 1, 0.62)
      ray.scale.set(0.279, 3.25, 1)
      loot.set(a.id, o)
    }
    o.rotation.y = now * 3
  }
}
function targetAt() {
  let near = 0,
    score = Infinity
  for (let [id, o] of actors)
    if (o.data.k != null && o.data.hp) {
      const pt = V.project(o.x, o.y, o.height * 0.45)
      const d = dist(pointer, pt)
      if (d < score && d < Math.max(41, innerHeight / 26) * Math.max(1, o.height / 2)) {
        near = id
        score = d
      }
    }
  return near
}
function pointAt() {
  if (!g.s || g.p.x > 9) return null
  for (let [x, y, h, panel, desc] of [
    [0, -4.91, 2.38, 'j', 'Waybell  ·  Journal & travel'],
    [-5.84, -2.13, 1.36, 'shop', 'Dusk market  ·  Order gear'],
    [5.32, -3.81, 0.93, 'i', 'Forge  ·  Improve gear'],
  ]) {
    const pt = V.project(x, y, h)
    if (dist(pt, pointer) < innerHeight * 0.08) return { panel, desc }
  }
  for (let [id, o] of actors)
    if (id !== g.id && o.data.k == null && dist(V.project(o.x, o.y, 1.28), pointer) < innerHeight * 0.041)
      return { id, desc: 'Inspect ' + o.data.name }
  return null
}
function cast(i, button = false) {
  if (!g.s || !g.p.hp || g.s.home) return
  let a = V.unproject(pointer.x, pointer.y)
  let target = aim
  if (button || (keys.has('e') && i === 0)) {
    a = pred
    target = null
    if (button && i && i < 5) {
      const closest = g.s.monsters.toSorted((a, b) => dist(pred, a) - dist(pred, b))[0]
      if (closest) {
        a = closest
        target = closest.id
      }
    }
  }
  if (i === 5) {
    if (current.x || current.y) a = { x: pred.x + current.x, y: pred.y + current.y }
    else if (button) a = { x: pred.x + Math.sin(g.p.f), y: pred.y + Math.cos(g.p.f) }
  }
  if (i < 5 && g.s.mp < kits[g.d.c][i][1]) {
    if (i) toast('Low focus')
    return
  }
  if (g.s.cd[i] > 0.15) return
  send({ op: 'cast', i, x: a.x, y: a.y, target })
}
function input() {
  const { s, p } = g
  if (!s || film || lost) return
  let x = Number(keys.has('d')) - Number(keys.has('a')),
    y = Number(keys.has('s')) - Number(keys.has('w'))
  let target = s.monsters.find((a) => a.id === click?.target)
  if (!p.hp || s.home) {
    click = null
    x = y = 0
  } else if (x || y) {
    click = null
    const a = 0.176,
      u = x
    x = x * Math.cos(a) - y * Math.sin(a)
    y = y * Math.cos(a) + u * Math.sin(a)
    if (
      u === 1 &&
      !keys.has('s') &&
      !keys.has('w') &&
      pred.x > 3 &&
      pred.x < 10.62 &&
      Math.abs(pred.y - road(10)) < 8
    )
      y = clamp((road(10) - pred.y) / Math.max(1, 9 - pred.x), -1.5, 1.5)
  } else if (click) {
    if (click.target && !target) click = null
    else {
      let goal = target || click
      if (goal.x > 10 !== pred.x > 10 && Math.abs(pred.y - road(10)) > 2)
        goal = { x: pred.x > 10 ? 11 : 9, y: road(10) }
      if (dist(pred, goal) > (target ? kits[p.c][0][3] * 0.86 : 0.24)) {
        x = goal.x - pred.x
        y = goal.y - pred.y
      } else if (!target) click = null
    }
  }
  const n = Math.hypot(x, y) || 1
  current = { x: x / n, y: y / n }
  const h = { ...current, seq: ++seq, time: clock() }
  historyMoves.push(h)
  send({ op: 'move', ...current, seq })
  if (keys.has('e') || target) {
    if (target) send({ op: 'cast', i: 0, x: target.x, y: target.y, target: target.id })
    else cast(0)
  }
}
setInterval(input, 50)
function loop() {
  requestAnimationFrame(loop)
  if (!g.p) return
  const { now, dt } = V.begin(),
    { p, s } = g
  if (film) Object.assign(pred, interpolate(p.id, p))
  else if (p.hp) {
    const f = 1 - Math.exp(-dt * 9)
    walk(pred, pred.x + current.x * p.v * dt + pred.cx * f, pred.y + current.y * p.v * dt + pred.cy * f)
    pred.cx *= 1 - f
    pred.cy *= 1 - f
  }
  if (film) {
    const elapsed = clock() - started
    zoom =
      elapsed < 3
        ? 0.63
        : g.d.boss && pred.x < 5
          ? 0.595
          : pred.x > 99
            ? 1.063
            : 0.927 + Math.sin(elapsed * 0.46) * 0.087
  }
  camZoom += (zoom - camZoom) * (1 - Math.exp(-dt * 3))
  const boss = s.monsters.find((m) => m.k === 15 && dist(m, p) < 13)
  const center = boss ? { x: pred.x * 0.72 + boss.x * 0.28, y: pred.y * 0.72 + boss.y * 0.28 - 1.73 } : pred
  V.follow(center, camZoom, s.dawn, pred, s.trials)
  aim = film ? 0 : targetAt()
  for (let e of queue) if (clock() - e.when < 0.33) effect(e, g, actors)
  queue.length = 0
  renderActors(now, dt)
  telegraphs(g)
  stepFx(dt, p, V.camera)
  if (!film) {
    if (!marker) {
      marker = new Batch()
        .ring(0xffd583, 0, 0.099, 0, 0.358, 0.021, 24)
        .spike(0xffdd97, 0, 0.161, 0, 0.081, 0.115, 0.081)
        .mesh(V.scene, true)
      cursor = document.createElement('div')
      cursor.id = 'cursor'
      $('game').append(cursor)
    }
    marker.visible = !!click && !click.target
    if (marker.visible) {
      marker.position.set(click.x, 0, click.y)
      marker.scale.setScalar(0.93 + Math.sin(now * 7) * 0.14)
    }
    hover = pointAt()
    $('world').style.cursor = hover ? 'pointer' : aim ? 'crosshair' : 'default'
    cursor.hidden = !hover
    if (hover) {
      cursor.style.left = clamp(pointer.x - 68, 8, innerWidth - 269) + 'px'
      cursor.style.top = Math.max(6, pointer.y - 55) + 'px'
      cursor.textContent = hover.desc
    }
  }
  V.end()
  above(g, actors, dt, aim)
}
function stopMoving() {
  keys.clear()
  current = { x: 0, y: 0 }
  click = null
  held = false
  input()
}
window.addEventListener('blur', stopMoving)
window.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX
  pointer.y = e.clientY
  if (held && click && !click.target && e.target === $('world')) click = V.unproject(pointer.x, pointer.y)
})
$('world').oncontextmenu = (e) => e.preventDefault()
$('world').onpointerdown = (e) => {
  if (film || !g.s) return
  startAudio()
  if (document.activeElement === $('say')) {
    $('say').blur()
    $('say').hidden = true
  }
  pointer.x = e.clientX
  pointer.y = e.clientY
  aim = targetAt()
  if (e.button === 2) {
    cast(1)
    return
  }
  if (e.button !== 0) return
  const obj = pointAt()
  if (obj) {
    sound('click')
    if (obj.panel) ui.open(obj.panel)
    else send({ op: 'inspect', id: obj.id })
    return
  }
  held = true
  click = aim ? { target: aim } : V.unproject(e.clientX, e.clientY)
  input()
}
window.addEventListener('pointerup', () => (held = false))
$('world').onwheel = (e) => {
  if (playing && !film) zoom = clamp(zoom + Math.sign(e.deltaY) * 0.087, 0.58, 1.49)
}
window.addEventListener('keyup', (e) => {
  if (keys.delete(e.key.toLowerCase())) input()
})
window.addEventListener('keydown', (e) => {
  if (!playing || !g.s || film || e.ctrlKey || e.altKey || e.metaKey) return
  startAudio()
  let k = e.key.toLowerCase()
  if (e.target === $('say')) {
    if (k === 'enter' || k === 'escape') {
      let line = $('say').value.trim(),
        party = line.startsWith('/p ')
      if (k === 'enter' && line) send({ op: 'chat', line: party ? line.slice(3) : line, party })
      $('say').value = ''
      $('say').hidden = true
      $('say').blur()
    }
    return
  }
  if (e.target.tagName === 'INPUT') return
  if (e.repeat) return
  if (k === 'enter') {
    e.preventDefault()
    stopMoving()
    $('say').hidden = false
    $('say').focus()
  } else if (['a', 'w', 's', 'd', 'e'].includes(k)) {
    keys.add(k)
    input()
  } else if (['1', '2', '3', '4'].includes(k)) cast(+k)
  else if (k === ' ' || k === 'q') {
    e.preventDefault()
    cast(k === 'q' ? 6 : 5)
  } else if (k === 'f') {
    send({ op: 'take' })
    send({ op: 'vigil' })
  } else if (k === 't') {
    stopMoving()
    send({ op: 'recall' })
  } else if (['i', 'j', 'k', 'h', 'p', 'escape'].includes(k)) ui.open(k === 'escape' ? '' : k)
})
if (film) {
  $('gate').hidden = true
  connect({ name: 'Rook', c: 0 })
}
