import { c, context, start, stop, box, oval, alpha, dot, poly } from './draw.mjs'
import {
  spots,
  towers,
  byId,
  types,
  state,
  play,
  launch,
  tick,
  order,
  FPS,
  next,
  dist,
  refund,
  chooseTarget,
  setAim,
  aims,
} from './sim.mjs'
import { sea, range, defenses, enemyPos, swarm, zones, puff, drawFx } from './scene.mjs'
import { hud } from './hud.mjs'
import { sound, unlock, mute } from './music.mjs'
window.__td = {
  play: (seed, orders) => play(seed, orders),
  towers: structuredClone(towers),
  spots: structuredClone(spots),
}
const canvas = document.querySelector('canvas')
let scale
function resize() {
  scale = Math.min(2, Math.max(1, (canvas.clientWidth / 1600) * devicePixelRatio))
  canvas.width = Math.round(1600 * scale)
  canvas.height = Math.round(900 * scale)
  context(canvas.getContext('2d', { alpha: false }))
  c.scale(scale, scale)
}
resize()
window.addEventListener('resize', resize)
let g,
  ui,
  now = 0,
  last = 0,
  acc = 0,
  effects = [],
  film = new URLSearchParams(location.search).get('film') === '1'
const atSpot = (s) => s && g.towers.find((t) => t.x === s.x && t.y === s.y)
function reset() {
  g = state(1)
  ui = {
    speed: 1,
    auto: false,
    paused: false,
    pick: null,
    selected: null,
    mx: -10,
    my: -10,
    muted: ui?.muted || false,
    musicOff: ui?.musicOff || false,
    history: [],
    bounce: {},
    film,
  }
  effects = []
  acc = 0
}
reset()
function note(text, duration = 2.4) {
  ui.notice = { text, until: now + duration }
}
function clear() {
  ui.pick = null
  ui.selected = null
}
function fx(kind, t, e, n) {
  if (kind === 'boss') {
    sound('boss')
    return
  }
  puff(effects, kind, t, e, n, now)
  sound(kind, e?.x)
  if (kind === 'leak') {
    ui.red = now + 0.33
    note(types[e.id].name + ' leaked at ' + g.leaks.at(-1).hp + '% HP  −' + n + ' ♥', 3.4)
  }
}
// A pause can contain active effects with references to the tower that cast
// them. Clone the whole graph so an undo also restores those references.
function edit(o) {
  const paused = !g.running || ui.paused
  const before = paused ? structuredClone(g) : null
  if (!order(g, o)) {
    sound('error')
    return false
  }
  if (paused) ui.history.push(before)
  sound(o.action)
  const { x, y } = o
  ui.bounce[x + ',' + y] = now + 0.31
  puff(effects, 'build', null, { x, y }, null, now)
  clear()
  if (o.action === 'upgrade') ui.selected = { x, y }
  return true
}
function place(id, s) {
  if (g.gold < byId[id].cost) {
    clear()
    note('Need ' + (byId[id].cost - g.gold) + ' more gold')
    sound('error')
    return
  }
  edit({ action: 'build', tower: id, x: s.x, y: s.y })
}
function launchWave() {
  if (g.over) return
  ui.history = []
  ui.paused = false
  ui.notice = null
  acc = 0
  launch(g)
  sound('send')
}
function activate(action) {
  let [key, p] = action.split(':')
  const t = atSpot(ui.selected)
  if (g.over && !ui.modal && !ui.review && key === 'start') {
    reset()
    return
  }
  if (g.over && !ui.modal && ui.review && !['guide', 'menu', 'audio', 'cancel'].includes(key)) {
    if (key === 'start') {
      clear()
      ui.review = false
    }
    return
  }
  if (key === 'start') {
    if (!g.running) launchWave()
    else {
      ui.paused = !ui.paused
      ui.history = []
      sound('button')
    }
  } else if (key === 'cancel') clear()
  else if (key === 'speed') {
    ui.speed = [1, 2, 4][+p]
    sound('button')
  } else if (key === 'auto') {
    ui.auto = !ui.auto
    ui.autoAt = now + 3
    sound('button')
  } else if (key === 'audio') {
    ui.muted = !ui.muted
    mute(ui.muted)
    sound('button')
  } else if (key === 'music') {
    ui.musicOff = !ui.musicOff
    mute(ui.muted, ui.musicOff)
    sound('button')
  } else if (key === 'pick') {
    if (ui.selected && !t) place(p, ui.selected)
    else if (g.gold < byId[p].cost) {
      clear()
      note('Need ' + (byId[p].cost - g.gold) + ' more gold')
      sound('error')
    } else {
      ui.pick = ui.pick === p ? null : p
      ui.selected = null
      sound('button')
    }
  } else if (key === 'aim' && t && t.id !== 'sonar') {
    if (!g.running || ui.paused) ui.history.push(structuredClone(g))
    let i = (t.focus + 1) % aims.length
    if (t.id === 'powder' && i === 5) i++
    if (t.id === 'venom' && i === 6) i = 0
    if (i === 1 && t.focus === 0 && t.id !== 'venom' && t.id !== 'tesla') i++
    setAim(t, i)
    sound('button')
  } else if (key === 'sell' && t) {
    edit({ action: 'sell', x: t.x, y: t.y, tower: t.id })
    note('Sold ' + byId[t.id].name + '  +' + refund(t) + ' gold')
  } else if (key === 'upgrade' && t) {
    const upgrade = next(t, +p)
    if (!upgrade) return
    if (upgrade[1] > g.gold) {
      note('Need ' + (upgrade[1] - g.gold) + ' more gold')
      sound('error')
      return
    }
    edit({ action: 'upgrade', x: t.x, y: t.y, tower: t.id, path: +p })
  } else if (key === 'undo') {
    if (ui.history.length) {
      g = ui.history.pop()
      clear()
      effects = []
      ui.bounce = {}
      sound('undo')
      note('Edit undone', 1)
    } else note('Undo is available within a pause')
  } else {
    sound('button')
    if (key === 'guide') {
      ui.modal = 'guide'
      ui.page = 0
      ui.details = null
      ui.scout = g.wave
    }
    if (key === 'page') {
      ui.page = +p
      ui.details = null
    }
    if (key === 'detail') ui.details = p
    if (key === 'scout') ui.scout = +p
    if (key === 'next') ui.scout = Math.min(30, ui.scout + 1)
    if (key === 'prev') ui.scout = Math.max(1, ui.scout - 1)
    if (key === 'menu') {
      ui.modal = 'menu'
      ui.review = false
    }
    if (key === 'close') {
      ui.modal = null
      ui.autoAt = now + 3
    }
    if (key === 'review') {
      ui.review = true
      ui.modal = null
    }
    if (key === 'confirm') ui.modal = 'reset'
    if (key === 'reset') reset()
  }
}
function pointer(e) {
  const r = canvas.getBoundingClientRect()
  ui.mx = ((e.clientX - r.x) * 1600) / r.width
  ui.my = ((e.clientY - r.y) * 900) / r.height
}
function spot() {
  return spots.find(
    (p) => (p.x - ui.mx) ** 2 + (p.y - (atSpot(p) ? 16 : 0) - ui.my) ** 2 < (atSpot(p) ? 47 : 40) ** 2,
  )
}
canvas.addEventListener('pointermove', (e) => {
  if (!film) pointer(e)
})
canvas.addEventListener('pointerleave', () => {
  ui.mx = ui.my = -20
})
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
canvas.addEventListener('pointerdown', (e) => {
  unlock()
  if (film) return
  pointer(e)
  draw()
  if (e.button === 2) {
    clear()
    return
  }
  if (ui.hover) activate(ui.hover)
  else if (!ui.modal && (!g.over || ui.review) && ui.mx < 1270) {
    const s = spot()
    if (!s) clear()
    else if (ui.pick && !atSpot(s)) place(ui.pick, s)
    else {
      ui.selected = ui.selected?.x === s.x && ui.selected.y === s.y ? null : s
      ui.pick = null
      sound('button')
    }
  }
  draw()
})
window.addEventListener('keydown', (e) => {
  if (e.repeat) return
  unlock()
  let k = e.key.toLowerCase()
  if (k === 'm') {
    activate('audio')
    return
  }
  if (film) return
  if (k === ' ' || k === 'escape') e.preventDefault()
  if (ui.modal) {
    if (k === 'escape' || k === 'g') activate('close')
    return
  }
  if (k === 'escape') {
    activate(ui.pick || ui.selected ? 'cancel' : 'menu')
    return
  }
  const actions = {
    ' ': 'start',
    g: 'guide',
    t: 'aim',
    s: 'sell',
    z: 'undo',
    a: 'auto',
    d: 'speed:' + (([1, 2, 4].indexOf(ui.speed) + 1) % 3),
    q: 'upgrade:0',
    e: 'upgrade:1',
  }
  if (towers[+k - 1]) activate('pick:' + towers[+k - 1].id)
  else if (actions[k]) activate(actions[k])
})
function draw() {
  start()
  c.beginPath()
  c.rect(0, 0, 1280, 900)
  c.clip()
  sea(now, g.wave === 30 ? Math.min(1, (now - ui.dusk) / 3) : 0)
  const s = spot()
  const t = atSpot(ui.selected)
  if (s || ui.selected) {
    const p = t || s || ui.selected
    if (t) range(t, false, g, now)
    else if (!atSpot(p)) {
      oval(p.x, p.y, 38, 30, '#fff69166', '#fffccb', 4)
      let d = ui.pick || (ui.hover?.startsWith('pick:') && ui.hover.slice(5))
      if (d) range({ ...p, id: d }, true, g, now)
    } else range(atSpot(p), false, g, now)
  }
  zones(g, now)
  defenses(g, now, ui)
  swarm(g, now, g.running && !ui.paused ? acc : 0)
  drawFx(effects, now)
  if (t && g.running && t.id !== 'sonar') {
    const e = chooseTarget(g, t)
    if (e) {
      const p = enemyPos(e, now)
      start()
      c.setLineDash([6, 6])
      poly([t.x, t.y - 25, p.x, p.y], null, '#fffab1', 2)
      dot(p.x, p.y, e.id === 'k' ? 56 : 28, null, '#ffe849', 3)
      stop()
    }
  }
  if (ui.red > now) {
    alpha((ui.red - now) * 1.8)
    box(0, 0, 1280, 900, 0, null, '#ff3535', 33)
  }
  stop()
  ui.enemy = g.enemies.find(
    (e) => dist(enemyPos(e, now), { x: ui.mx, y: ui.my }) < (e.id === 'k' ? 42 : 24) ** 2,
  )
  hud(g, ui, now)
  canvas.style.cursor = ui.hover || (s && !ui.modal) ? 'pointer' : ui.pick ? 'crosshair' : 'default'
}
function advance() {
  tick(g, fx)
  if (!g.running) {
    clear()
    if (g.over) {
      ui.endedAt = now
      sound(g.won ? 'win' : 'lose')
      ui.review = false
    } else {
      ui.autoAt = now + 3
      if (g.wave === 30) ui.dusk = now
      sound('clear')
      note('Wave ' + (g.wave - 1) + ' clear  •  +' + g.bonus + ' gold', 2.8)
    }
  }
}
// Join the winning run mid-wave. Replay the prefix with the same order and tick functions.
let finale = [],
  intermission = 0,
  stage = 0
async function startFilm() {
  unlock()
  const orders = await (await fetch('./win.json')).json()
  finale = orders.filter((o) => o.wave === 30)
  while (g.wave < 30) {
    for (const o of orders) if (o.wave === g.wave) order(g, o)
    launch(g)
    if (g.wave === 29) {
      while (g.time < 9 * FPS) tick(g)
      break
    }
    while (g.running) tick(g)
    if (g.over) break
  }
  ui.speed = 2
}
function filmPlan() {
  if (g.running || g.over) return
  if (!intermission) intermission = now
  const dt = now - intermission
  const site = spots.find((p) => p.x === finale[0].x && p.y === finale[0].y)
  if (stage === 0 && dt > 0.32) {
    activate('pick:' + finale[0].tower)
    stage++
  }
  if (stage === 1 && dt > 0.87) {
    edit(finale[0])
    stage++
  }
  if (stage === 2 && dt > 1.2) {
    ui.selected = site
    stage++
  }
  if (stage === 3 && dt > 2.21) {
    edit(finale[1])
    stage++
  }
  if (stage === 4 && dt > 2.94) {
    clear()
    launchWave()
    stage++
  }
}
// Animation uses real time. The combat clock uses integer ticks at every speed.
function frame(ts) {
  const dt = last ? Math.min((ts - last) / 1000, film ? 0.35 : 0.12) : 0
  last = ts
  now += dt
  if (film) filmPlan()
  if (!ui.modal && !g.over) {
    if (!g.running && ui.auto && !ui.paused && now >= ui.autoAt) launchWave()
    if (g.running && !ui.paused) {
      acc += dt * FPS * ui.speed
      while (g.running && acc >= 1) {
        advance()
        acc--
      }
    }
  }
  effects = effects.filter((f) => now - f.time < f.duration)
  draw()
  requestAnimationFrame(frame)
}
if (film) await startFilm()
await Promise.all(['Lilita', 'Nunito'].map((f) => document.fonts.load('22px ' + f)))
requestAnimationFrame(frame)
