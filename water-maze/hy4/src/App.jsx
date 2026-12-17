import React, { useEffect, useRef, useState } from 'react'
import { FluidSim } from './engine/FluidSim.js'
import { generateMaze } from './engine/maze.js'
import { buildField } from './engine/field.js'
import { MAX_PARTICLES, SCALE } from './engine/config.js'
import { AudioEngine } from './audio.js'

const query = new URLSearchParams(window.location.search)
const FILM = query.get('film') === '1'
const P_OVERRIDE = Math.max(0, Math.min(MAX_PARTICLES, parseInt(query.get('p') || '0', 10) || 0))
const RATE_OVERRIDE = parseFloat(query.get('rate') || '0')
const SEED_OVERRIDE = parseInt(query.get('seed') || '0', 10)

const fmt = (n) => n.toLocaleString('en-US')

const MAZE_COLS = 31

function newField(seed, size) {
  const cols = size || MAZE_COLS
  const rows = Math.round(cols * 23 / 41) | 1
  const maze = generateMaze(cols, rows % 2 === 0 ? rows + 1 : rows, seed)
  const field = buildField(maze)
  field.pitch = maze.pitch
  field.seed = seed
  field.cols = cols
  return field
}

function pathSteps(seed) {
  const m = generateMaze(MAZE_COLS, 17, seed)
  let s = 0
  for (let i = 1; i < m.path.length; i++) s += Math.abs(m.path[i][0] - m.path[i - 1][0]) + Math.abs(m.path[i][1] - m.path[i - 1][1])
  return s
}

function pickFilmSeed(base, target = 74) {
  let best = base >>> 0, score = 1e9
  for (let k = 0; k < 70; k++) {
    const s = (base + k * 7919) >>> 0
    const d = Math.abs(pathSteps(s) - target)
    if (d < score) { score = d; best = s }
  }
  return best
}

export default function App() {
  const canvasRef = useRef(null)
  const simRef = useRef(null)
  const audioRef = useRef(null)
  const [hud, setHud] = useState({ active: 0, cap: 0, fps: 60, progress: 0, solved: 0, seed: 0 })
  const [paused, setPaused] = useState(false)
  const [label, setLabel] = useState('INITIALIZING')
  const pausedRef = useRef(false)
  const mouseRef = useRef({ down: false, x: 0, y: 0 })

  useEffect(() => { pausedRef.current = paused }, [paused])

  useEffect(() => {
    const canvas = canvasRef.current
    let sim
    try {
      sim = new FluidSim(canvas, {
        fixedActive: P_OVERRIDE,
        rate: RATE_OVERRIDE || (FILM ? 150000 : 55000),
      })
    } catch (e) {
      setLabel('WEBGL2 UNAVAILABLE: ' + e.message)
      return
    }
    simRef.current = sim
    window.__sim = sim
    const audio = new AudioEngine()
    window.__audio = audio
    audioRef.current = audio
    audio.start()

    let seed = SEED_OVERRIDE || (FILM ? pickFilmSeed(20261217) : (Math.random() * 1e9) | 0)
    let field = newField(seed)
    sim.setMaze(field)
    setHud(h => ({ ...h, seed }))

    const start = performance.now()
    let last = start
    let lastHud = 0
    let solvedAt = 0
    let poured = false
    let cycle = 0
    let boost = false
    let introStart = start
    let raf = 0

    const regen = (t) => {
      seed = pickFilmSeed((seed * 1664525 + 1013904223) >>> 0)
      field = newField(seed)
      sim.setMaze(field)
      sim.resetPour(t)
      sim.fade = 0
      introStart = performance.now()
      solvedAt = 0
      cycle++
      setHud(h => ({ ...h, seed, progress: 0, solved: 0 }))
      setLabel('MAZE ' + String(cycle + 1).padStart(2, '0') + ' / FLOODING')
      audio.splash()
    }

    const onMove = (e) => {
      const r = canvas.getBoundingClientRect()
      mouseRef.current.x = (e.clientX - r.left) / r.width * 1600
      mouseRef.current.y = (e.clientY - r.top) / r.height * 900
    }
    const onDown = (e) => {
      audio.resume()
      mouseRef.current.down = true
      onMove(e)
      audio.click()
    }
    const onUp = () => { mouseRef.current.down = false }
    const onKey = (e) => {
      if (e.code === 'Space') { e.preventDefault(); setPaused(p => !p) }
      if (e.key === 'r' || e.key === 'R') regen(sim.time)
      if (e.key === 'h' || e.key === 'H') setLabel(l => l)
    }
    window.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', () => audio.resume(), { passive: true })

    const loop = (ts) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.05, (ts - last) / 1000) || 0.016
      last = ts
      const elapsed = (ts - start) / 1000
      audio.resume()

      if (FILM) {
        const introT = (ts - introStart) / 1000
        sim.fade = Math.min(1, introT / 1.1)
        sim.intro = Math.min(1, introT / 1.35)
        if (!poured && elapsed > 1.4) {
          sim.resetPour(0)
          poured = true
          setLabel('FLOODING MAZE')
          audio.splash()
        }
        if (poured && !solvedAt && (sim.stats.progress > 0.92 || sim.stats.exit > 0.5)) {
          solvedAt = ts
          audio.chime()
          setLabel('PATH FOUND')
        }
        if (solvedAt && ts - solvedAt > 8000 && cycle < 3 && elapsed < 56) regen(0)
        if (poured) {
          const ramp = Math.min(1, Math.max(0, elapsed - 1.4) / 22)
          const g = (860 + ramp * 1700) * (boost ? 1.6 : 1)
          const gs = g / 860
          sim.params.gravity = g
          sim.params.k = (34 / SCALE) * gs
          sim.params.knear = (16 / SCALE) * gs
          sim.params.cohesion = (7 / SCALE) * gs
          sim.params.inletSpeed = 160 + ramp * 520
          sim.params.maxSpeed = (1050 + ramp * 800) * (boost ? 1.35 : 1)
        }
        if (elapsed > 34 && !solvedAt && !boost) {
          boost = true
          sim.rate *= 2.2
        }
      } else {
        sim.fade = 1
        sim.intro = 1
        if (!poured) { sim.resetPour(0); poured = true; setLabel('FLOODING MAZE') }
        if (!solvedAt && (sim.stats.progress > 0.92 || sim.stats.exit > 0.5)) { solvedAt = ts; audio.chime(); setLabel('PATH FOUND') }
      }

      const mr = mouseRef.current
      if (mr.down && !FILM) sim.pour = [mr.x, mr.y, 14, 0.00055]
      else sim.pour = [0, 0, 0, 0]

      if (!pausedRef.current) sim.frame(dt)
      audio.setIntensity(0.25 + sim.stats.progress * 0.75)
      audio.tick()
      if (ts - lastHud > 180) {
        lastHud = ts
        setHud(h => ({
          ...h,
          active: sim.stats.active,
          cap: sim.stats.cap,
          fps: sim.stats.fps,
          progress: sim.progressSmooth,
          solved: sim.solvedPulse,
          density: sim.stats.density,
        }))
      }
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  const doRegen = () => {
    const sim = simRef.current
    if (!sim) return
    const seed = (Math.random() * 1e9) | 0
    const f = newField(seed)
    sim.setMaze(f)
    sim.resetPour(0)
    sim.fade = 1
    sim.intro = 1
    audioRef.current?.splash()
    setHud(h => ({ ...h, seed, progress: 0 }))
    setLabel('FLOODING MAZE')
  }
  const doReset = () => {
    const sim = simRef.current
    if (!sim) return
    sim.resetPour(0)
    setLabel('FLOODING MAZE')
    audioRef.current?.splash()
  }

  return (
    <div className={'app' + (FILM ? ' film' : '')}>
      <canvas ref={canvasRef} className="stage" />
      <div className="ui">
        <div className="brand">
          <div className="mark"><span className="dot" />HYDROLAB</div>
          <div className="sub">GPU FLUID DYNAMICS / MAZE SOLVER</div>
          <div className="ver">WEBGL2 · PBF PARTICLE SOLVER · v1.0</div>
        </div>
        <div className="stats">
          <div className="stat"><b>{fmt(hud.active)}</b><span>ACTIVE PARTICLES</span></div>
          <div className="stat"><b>{fmt(hud.cap)}</b><span>QUALITY CAP</span></div>
          <div className="stat"><b>{Math.round(hud.fps)}</b><span>FPS</span></div>
          <div className="stat"><b>{(hud.progress * 100).toFixed(1)}%</b><span>PATH REACHED</span></div>
        </div>
        <div className="statusline"><span className={hud.solved > 0.5 ? 'live solved' : 'live'} />{label} <em>SEED {hud.seed}</em></div>
        <div className="bar"><i style={{ width: (hud.progress * 100).toFixed(1) + '%' }} /></div>
        {!FILM && (
          <div className="controls">
            <button onClick={doRegen}>NEW MAZE <kbd>R</kbd></button>
            <button onClick={doReset}>RESET POUR</button>
            <button onClick={() => setPaused(p => !p)}>{paused ? 'RESUME' : 'PAUSE'} <kbd>SPACE</kbd></button>
            <span className="hint">CLICK + DRAG ANYWHERE TO POUR WATER</span>
          </div>
        )}
        {FILM && <div className="filmfoot">MILLIONS OF WATER PARTICLES · REAL-TIME GPU SIMULATION</div>}
      </div>
    </div>
  )
}
