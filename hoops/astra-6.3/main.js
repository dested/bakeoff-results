import { Match, sim, clamp, dt } from './game.js'
import { view } from './view.js'
import { interfaceLayer } from './ui.js'
import { listen, poll, read } from './input.js'
import { sound } from './audio.js'
const query = new URLSearchParams(location.search)
const film = query.get('film') === '1',
  auto = film || query.has('demo')
const audio = sound()
const o = {
  screen: auto ? 'play' : 'title',
  choice: 0,
  home: 0,
  away: 1,
  humans: auto ? 0 : 1,
  level: 1,
  auto,
  mute: false,
  replays: true,
  flash: 0,
}
let t = 0,
  acc = 0,
  history = [],
  pending = null,
  lastReplay = -99,
  from = '',
  lastBounce = 0,
  m
const v = view(),
  ui = interfaceLayer(v.project)
const snap = () => ({
  players: m.players.map((p) => ({ ...p })),
  ball: { ...m.ball },
  teams: m.teams,
  control: [...m.control],
  elapsed: m.elapsed,
  shotClock: m.shotClock,
  phase: m.phase,
  time: m.time,
  pos: m.pos,
})
function fx(e) {
  audio.event(e)
  switch (e.type) {
    case 'score':
      v.impact(e.what, e.t, m.teams[e.t].c)
      if (e.what === 'dunk') {
        o.flash = 0.36
        const oop = m.players[e.id].oop,
          gap = m.elapsed - lastReplay
        const best = oop || e.hot || [1, 3, 5, 6].includes(m.players[e.id].kind)
        if (o.replays && (o.auto ? gap > 21 || (oop && gap > 12) : m.clock > 9 && ((gap > 35 && best) || gap > 68)))
          pending = e
      }
      break
    case 'block':
    case 'shove':
    case 'miss':
      v.impact(e.type, e.t, m.teams[e.t].c)
      break
    case 'shot':
      o.release = { ...e, start: t }
      return
  }
  if (e.msg && e.type !== 'horn' && e.type !== 'miss') {
    o.call = { ...e, start: t, dur: e.type === 'score' ? 1.1 : e.type === 'lob' ? 0.51 : 0.76 }
  }
}
function start(seed = Math.random()) {
  v.reset()
  lastBounce = 0
  m = new Match(seed, { ...o, event: fx })
  acc = 0
  o.replay = o.call = o.release = pending = null
  lastReplay = -99
  history = []
  o.choice = 0
  o.flash = 0
  audio.game(o.screen === 'play')
  if (o.screen === 'play') audio.event({ type: 'play' })
}
start(film ? '205' : query.get('demo') || 1)
window.__hoops = {
  get quarter() {
    return m.quarter
  },
  get phase() {
    return m.phase
  },
  get done() {
    return m.done
  },
  get clock() {
    return m.clock
  },
  get score() {
    return m.score.slice()
  },
  sim,
}
function setScreen(s) {
  o.screen = s
  o.choice = 0
  read()
  audio.game(s === 'play')
}
function press(key, pad = -1, button = -1) {
  if (!key) return
  audio.wake()
  if (button === 9 && (o.screen === 'title' || o.screen === 'draft')) key = 'Enter'
  if (key === 'KeyM') {
    o.mute = !o.mute
    audio.mute(o.mute)
    return
  }
  if (o.screen === 'play' && !m.done) {
    if (pad >= 0 && button !== 9 && button !== 0) return
    if (o.replay && (key === 'Enter' || key === 'Escape')) {
      o.replay = null
      return
    }
    if (key === 'Escape' || key === 'KeyP') setScreen('pause')
    return
  }
  audio.event({ type: 'menu' })
  const back = key === 'Escape',
    ok = key === 'Enter' || key === 'Space' || key === 'KeyF' || key.startsWith('menu')
  const up = key === 'ArrowUp' || key === 'KeyW',
    down = key === 'ArrowDown' || key === 'KeyS'
  if (key.startsWith('menu')) o.choice = Number(key.slice(4))
  if (o.screen === 'help') {
    if (ok || back) setScreen(from)
    return
  }
  if (o.screen === 'draft') {
    if (button === 3 && o.humans === 1) key = 'away1'
    if (back) {
      setScreen('title')
      start()
      return
    }
    if (ok) {
      setScreen('play')
      start()
      read()
      return
    }
    if (up || down) o.level = (o.level + (down ? 1 : 2)) % 3
    let index = key.startsWith('away') || (key.startsWith('Arrow') && pad !== 0) ? 'away' : 'home'
    let step =
      key === 'KeyA' || key === 'ArrowLeft' || key.endsWith('-1')
        ? -1
        : key === 'KeyD' || key === 'ArrowRight' || key.endsWith('1')
          ? 1
          : 0
    if (step) {
      if (pad === 1) index = 'away'
      do {
        o[index] = (o[index] + step + 4) % 4
      } while (o.home === o.away)
      start()
    }
    return
  }
  let count = o.screen === 'title' ? 3 : o.screen === 'pause' ? 5 : 2
  if (up || down) o.choice = (o.choice + (up ? -1 : 1) + count) % count
  if (o.screen === 'title') {
    if (ok) {
      if (o.choice === 2) {
        from = 'title'
        setScreen('help')
        return
      }
      o.auto = false
      o.humans = o.choice + 1
      setScreen('draft')
      start()
    }
  } else if (o.screen === 'pause') {
    if (back || (ok && o.choice === 0)) setScreen('play')
    else if (ok && o.choice === 1) {
      from = 'pause'
      setScreen('help')
    } else if (ok && o.choice === 2) o.replays = !o.replays
    else if (ok && o.choice === 3) {
      setScreen('play')
      start()
    } else if (ok) {
      o.home = 0
      o.away = 1
      setScreen('title')
      start()
    }
  } else if (m.done) {
    if (back || (ok && o.choice === 1)) {
      o.home = 0
      o.away = 1
      setScreen('title')
      start()
    } else if (ok) start()
  }
}
listen(
  press,
  (x, y) => {
    audio.wake()
    press(ui.pointer(x, y, true))
  },
  (x, y) => ui.pointer(x, y, false),
)
addEventListener('blur', () => {
  if (!o.auto && o.screen === 'play' && !m.done) setScreen('pause')
})
function advance() {
  const prev = m.phase
  m.tick(o.auto ? [] : read())
  if (m.done) {
    o.choice = 0
    audio.game(false)
    return
  }
  const p = m.owner
  if (p && !p.action && Math.abs(Math.sin(p.hold * 8.85)) < 0.17 && m.elapsed - lastBounce > 0.22) {
    lastBounce = m.elapsed
    audio.event({ type: 'bounce' })
  }
  if (prev === 'live' && m.phase === 'basket') history.push(snap())
  else if (m.phase === 'live' || pending) history.push(snap())
  if (history.length > 100) history.shift()
  if (pending && m.phase === 'basket' && m.time >= 0.663) {
    lastReplay = m.elapsed
    v.reset()
    const scorer = m.players[pending.id]
    const side = scorer.oop ? (history.at(-90)?.ball.z < 0 ? 1 : -1) : scorer.sz > 0.12 ? -1 : 1
    const frames = history.slice(-99)
    // Keep the same actors visible throughout a close-up.
    const hidden = new Set()
    for (const f of frames) {
      const actor = f.players[scorer.id]
      if (actor.action !== 'dunk' || actor.a < 0.28 || actor.a > 0.84) continue
      for (const other of f.players) {
        if (other.z * side > actor.z * side + 0.6 && Math.abs(other.x - actor.x) < 1.29) hidden.add(other.id)
      }
    }
    o.replay = { progress: 0, side, hidden, lob: scorer.oop, id: pending.id, t: pending.t, frames, fired: false }
    pending = null
    audio.event({ type: 'replay' })
    o.release = o.call = null
  }
}
function replaySample(r) {
  // Slow around the catch and accelerate through the landing.
  const pos = (r.progress + 0.049 * Math.sin(2 * Math.PI * r.progress)) * (r.frames.length - 1)
  const i = Math.floor(pos),
    u = pos - i,
    a = r.frames[i],
    b = r.frames[i + 1]
  if (!b || a.phase !== b.phase) return a
  function interpolate(p, q) {
    const state = { ...p }
    for (const k of ['x', 'y', 'z', 'stride', 'angle', 'hold', 'a']) {
      if (q[k] === undefined || Math.abs(q[k] - p[k]) > 1.9) continue
      if (k === 'a' && p.action !== q.action) continue
      state[k] += (q[k] - p[k]) * u
    }
    return state
  }
  return { ...a, players: a.players.map((p, i) => interpolate(p, b.players[i])), ball: interpolate(a.ball, b.ball) }
}
let before
function frame(now) {
  const elapsed = before === undefined ? 0 : clamp((now - before) / 1000, 0, 0.15)
  before = now
  t += elapsed
  poll(press)
  o.flash = Math.max(0, o.flash - elapsed * 2.6)
  let draw = m
  if (o.screen === 'play') {
    if (o.replay) {
      if (!o.auto) read()
      const r = o.replay
      r.progress = Math.min(1, r.progress + elapsed / 2.48)
      draw = replaySample(r)
      if (draw.phase === 'basket' && !r.fired) {
        r.fired = true
        v.impact('dunk', r.t, m.teams[r.t].c)
        audio.event({ type: 'score', what: 'dunk' })
      }
      if (r.progress >= 1) {
        o.replay = null
        draw = m
      }
    } else if (!m.done) {
      acc += elapsed
      while (acc >= dt && !m.done && !o.replay) {
        advance()
        acc -= dt
      }
      if (o.replay) draw = replaySample(o.replay)
    }
  }
  v.draw(o.screen, draw, t, elapsed, o.replay)
  ui.render(o, m, t)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
