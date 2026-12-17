import React, { useEffect, useRef, useState, useCallback } from 'react'
import { FluidEngine } from './engine/fluid.js'
import {
  createMaze, PASS_X0, PASS_Y0, PITCH, PASSAGE, TANK_BOTTOM,
  WORLD_W, WORLD_H, GRID_W, GRID_H, CHANNEL_Y0,
} from './engine/maze.js'
import { drawMazeArt } from './engine/mazeart.js'
import { AudioBridge } from './audio.js'
import { FILM, filmCamera, filmOverlay } from './film.js'

const params = new URLSearchParams(location.search)
const IS_FILM = params.get('film') === '1'
const PARTICLES = parseInt(params.get('particles') || '', 10) || (IS_FILM ? 4194304 : 4194304)
const SEED0 = parseInt(params.get('seed') || '', 10) || Math.floor(Math.random() * 1e9)
const LOW = params.get('quality') === 'low'
const TURBO = Math.max(1, Math.min(16, parseInt(params.get('turbo') || '', 10) || 1))

export default function App() {
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const engineRef = useRef(null)
  const audioRef = useRef(null)
  const [hud, setHud] = useState({
    fps: 0, seed: SEED0, solved: false, solveTime: 0, level: 1, mode: 'pouring', audio: 'off',
  })
  const [cue, setCue] = useState(null)
  const [started, setStarted] = useState(IS_FILM)

  const boot = useCallback(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    const dpr = Math.min(window.devicePixelRatio || 1, LOW ? 1 : 1.5)
    const w = Math.max(320, Math.round(wrap.clientWidth * dpr))
    const h = Math.max(180, Math.round(wrap.clientHeight * dpr))
    canvas.width = w
    canvas.height = h
    canvas.style.width = '100%'
    canvas.style.height = '100%'

    let engine
    try {
      engine = new FluidEngine(canvas, {
        particles: PARTICLES,
        iterations: LOW ? 14 : 26,
      })
    } catch (e) {
      console.error(e)
      setHud((s) => ({ ...s, mode: 'error: ' + e.message }))
      return
    }
    engineRef.current = engine
    if (typeof window !== 'undefined') window.__engine = engine

    const audio = new AudioBridge()
    audio.mount(wrap)
    audioRef.current = audio
    audio.onChange((st) => setHud((s) => ({ ...s, audio: st })))

    const state = {
      seed: SEED0,
      t: 0,
      simT: 0,
      frame: 0,
      lastT: performance.now(),
      fpsAcc: 0, fpsN: 0, fps: 0,
      level: 1,
      lastLevel: 1,
      flow: 0, drain: 0, splash: 0,
      solved: false, solveTime: 0,
      probeCounter: 0,
      filmT: 0,
      secondDone: false,
      raf: 0,
      lastProbe: 0,
    }

    const loadMaze = (seed) => {
      const maze = createMaze(seed)
      engine.setMaze(maze)
      const art = document.createElement('canvas')
      art.width = WORLD_W
      art.height = WORLD_H
      drawMazeArt(art.getContext('2d'), maze)
      engine.setMazeTexture(art)
      engine.reset(seed)
      engine.pathPoints = maze.path.map(([c, r]) => [
        PASS_X0 + c * PITCH + PASSAGE / 2,
        PASS_Y0 + r * PITCH + PASSAGE / 2,
      ])
      engine.pathReveal = 0
      state.seed = seed
      state.solved = false
      state.solveTime = 0
      return maze
    }
    loadMaze(SEED0)
    state.lastT = performance.now()

    // ------------------------------------------------------------------
    // main loop
    // ------------------------------------------------------------------
    const loop = (now) => {
      state.raf = requestAnimationFrame(loop)
      let dt = (now - state.lastT) / 1000
      state.lastT = now
      if (dt > 0.1) dt = 0.1
      if (dt <= 0) return
      state.t += dt
      state.frame++

      const eng = engineRef.current
      if (!eng) return

      // ---- film timeline ----
      if (IS_FILM) {
        state.filmT += dt
        const ft = state.filmT
        const cam = filmCamera(ft, state.solved)
        eng.camera = cam
        if (ft > FILM.CLICK_AT && !state.clickDone) {
          state.clickDone = true
          const mx = PASS_X0 + Math.floor(Math.random() * 39) * PITCH + PASSAGE / 2
          const my = PASS_Y0 + (2 + Math.floor(Math.random() * 12)) * PITCH
          eng.burst(mx, my, 0.05)
        }
        if (ft > FILM.SECOND_MAZE && !state.secondDone) {
          state.secondDone = true
          loadMaze((state.seed * 7919 + 104729) >>> 0)
          state.clickDone = false
          state.filmT2 = ft
        }
        const t2 = state.secondDone ? state.filmT - FILM.SECOND_MAZE : ft
        const c = filmOverlay(ft, state.solved, state.solveTime)
        const key = c.kind + (state.solved ? '1' : '0')
        if (key !== state.lastCue) {
          state.lastCue = key
          setCue(c)
        }
        void t2
      }

      // ---- physics ----
      const sub = dt > 1 / 45 ? 2 : 1
      const h = dt / sub
      for (let i = 0; i < sub; i++) eng.step(h)
      for (let i = 1; i < TURBO; i++) eng.step(h)
      state.simT += dt * TURBO

      // ---- probes (tank level + outfall flow) ----
      state.probeCounter++
      if (state.probeCounter % 8 === 0) {
        const lvl = probeTankLevel(eng)
        if (lvl !== null) {
          const drop = Math.max(0, state.lastLevel - lvl)
          state.level = lvl
          state.flow = Math.min(1, drop * 26)
          state.lastLevel = lvl
        }
        const wet = probeOutflow(eng)
        state.drain = Math.min(1, wet / 6)
        if (!state.solved && wet >= 4) {
          state.solved = true
          state.solveTime = state.simT
          eng.pathReveal = 0.001
          audio.event('solve')
        }
      }
      if (state.solved) {
        eng.pathReveal = Math.min(1, eng.pathReveal + dt * 0.9)
        eng.flash = Math.max(0, (eng.flash || 0) - dt * 1.6)
      }

      eng.render()

      // ---- audio ----
      if (state.frame % 6 === 0) {
        audio.set('tank', state.level)
        audio.set('flow', Math.min(1, state.flow * 1.6 + state.drain * 0.8))
        audio.set('drain', state.drain)
        audio.set('splash', Math.min(1, state.flow * 2.0 + state.drain))
      }

      // ---- hud ----
      state.fpsAcc += dt
      state.fpsN++
      if (state.fpsAcc > 0.4) {
        state.fps = state.fpsN / state.fpsAcc
        state.fpsAcc = 0
        state.fpsN = 0
        setHud((s) => ({
          ...s,
          fps: Math.round(state.fps),
          seed: state.seed,
          solved: state.solved,
          solveTime: state.solveTime,
          level: state.level,
          mode: state.solved ? 'solved' : 'pouring',
        }))
      }
    }
    state.raf = requestAnimationFrame(loop)

    // ------------------------------------------------------------------
    // input
    // ------------------------------------------------------------------
    const onPointer = (e) => {
      const eng = engineRef.current
      if (!eng) return
      const rect = canvas.getBoundingClientRect()
      const wx = ((e.clientX - rect.left) / rect.width) * WORLD_W
      const wy = ((e.clientY - rect.top) / rect.height) * WORLD_H
      eng.burst(wx, wy, 0.055)
      audioRef.current?.event('start')
      setStarted(true)
    }
    canvas.addEventListener('pointerdown', onPointer)

    const onKey = (e) => {
      const eng = engineRef.current
      if (!eng) return
      if (e.key === ' ') { e.preventDefault(); state.paused = !state.paused }
      if (e.key === 'r' || e.key === 'R') loadMaze((Math.random() * 1e9) >>> 0)
      if (e.key === 'p' || e.key === 'P') {
        state.showPath = !state.showPath
        eng.pathReveal = state.showPath ? 1 : 0
      }
      if (e.key === 'c' || e.key === 'C') {
        state.zoom = state.zoom ? 0 : 1
        eng.camera = { x: 0.5, y: 0.5, zoom: state.zoom ? 1.35 : 1 }
      }
    }
    window.addEventListener('keydown', onKey)

    const onResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, LOW ? 1 : 1.5)
      canvas.width = Math.max(320, Math.round(wrap.clientWidth * dpr))
      canvas.height = Math.max(180, Math.round(wrap.clientHeight * dpr))
    }
    window.addEventListener('resize', onResize)

    return () => {
      cancelAnimationFrame(state.raf)
      canvas.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  useEffect(() => { boot() }, [boot])

  const cnt = PARTICLES >= 1e6 ? (PARTICLES / 1e6).toFixed(2) + 'M' : PARTICLES
  const fill = Math.round(hud.level * 100)

  return (
    <div className="app">
      <div className="stage" ref={wrapRef}>
        <canvas ref={canvasRef} className="canvas" />

        <div className="hud">
          <div className="hud-left">
            <div className="brand">
              <span className="brand-mark" />
              <span className="brand-text">WICKED&nbsp;FLUID</span>
              <span className="brand-sub">maze solver</span>
            </div>
            <div className="readout">
              <div><b>{cnt}</b><span>droplets</span></div>
              <div><b>{hud.fps}</b><span>fps</span></div>
              <div><b>{fill}%</b><span>header tank</span></div>
              <div><b>#{hud.seed.toString(16).slice(-6)}</b><span>maze seed</span></div>
            </div>
          </div>

          <div className="hud-right">
            <div className={`status ${hud.solved ? 'ok' : ''}`}>
              {hud.solved
                ? `route found in ${hud.solveTime.toFixed(1)}s`
                : 'searching for a route…'}
            </div>
            <div className="hint">
              {IS_FILM ? 'autoplay' : 'click anywhere to pour · P path · R new maze · C zoom'}
            </div>
            {hud.audio !== 'running' && (
              <div className="hint warn">audio {hud.audio}</div>
            )}
          </div>
        </div>

        {hud.solved && !IS_FILM && (
          <div className="stamp">
            <div className="stamp-main">ROUTE FOUND</div>
            <div className="stamp-sub">{hud.solveTime.toFixed(1)}s · {cnt} droplets</div>
          </div>
        )}

        {IS_FILM && cue && (
          <div className={`film cue-${cue.kind}`}>
            {cue.kind === 'title' && (
              <>
                <div className="film-title">WICKED FLUID</div>
                <div className="film-sub">a million droplets solve the maze</div>
              </>
            )}
            {cue.kind === 'solved' && (
              <div className="film-solved">
                <span>ROUTE FOUND</span>
                <em>{cue.solveTime.toFixed(1)}s</em>
              </div>
            )}
            {cue.kind === 'run2' && (
              <div className="film-run2">
                <span>NEW MAZE</span>
                <em>the water starts over</em>
              </div>
            )}
            {cue.kind === 'end' && (
              <div className="film-end">
                <div className="film-title small">WICKED FLUID</div>
                <div className="film-sub">gpu fluid · {cnt} particles · zero textures downloaded</div>
              </div>
            )}
          </div>
        )}

        {!started && !IS_FILM && (
          <div className="startveil" onPointerDown={() => setStarted(true)}>
            <div className="start-inner">
              <div className="film-title">WICKED FLUID</div>
              <div className="film-sub">click anywhere to pour water into the maze</div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// --- small GPU probes -------------------------------------------------------

// The density texture is stored top-down: data row r holds world
// y = (r+0.5)*CELL.
function probeTankLevel(eng) {
  const gl = eng.gl
  const rows = Math.floor(TANK_BOTTOM / 4)
  const buf = new Float32Array(rows * 4)
  gl.bindFramebuffer(gl.FRAMEBUFFER, eng.densFbo)
  while (gl.getError() !== gl.NO_ERROR) { /* drain */ }
  try {
    gl.readPixels(238, 0, 1, rows, gl.RGBA, gl.FLOAT, buf)
  } catch (e) {
    return null
  }
  if (gl.getError() !== gl.NO_ERROR) return null
  let top = 0
  for (let i = 0; i < rows; i++) {
    const worldY = (i + 0.5) * 4
    if (buf[i * 4] > 0.4) top = Math.max(top, TANK_BOTTOM - worldY)
  }
  return Math.min(1, top / TANK_BOTTOM)
}

// The outfall channel can only be reached through the exit grate, so any
// water down there means the route was found.  We scan the whole channel so
// that a fast jet cannot slip between two samples.
function probeOutflow(eng) {
  const gl = eng.gl
  if (!eng.exit) return 0
  const gy0 = Math.floor(CHANNEL_Y0 / 4)
  const gy1 = GRID_H
  const w = GRID_W, h = Math.max(1, gy1 - gy0)
  const buf = new Float32Array(w * h * 4)
  gl.bindFramebuffer(gl.FRAMEBUFFER, eng.densFbo)
  while (gl.getError() !== gl.NO_ERROR) { /* drain */ }
  try {
    gl.readPixels(0, gy0, w, h, gl.RGBA, gl.FLOAT, buf)
  } catch (e) {
    return 0
  }
  if (gl.getError() !== gl.NO_ERROR) return 0
  // count wet cells: a single droplet in a cell already reads ~0.5
  let wet = 0
  for (let i = 0; i < w * h; i++) if (buf[i * 4] > 0.08) wet++
  return wet
}
