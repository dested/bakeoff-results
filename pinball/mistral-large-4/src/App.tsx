import { useEffect, useMemo, useRef, useState } from 'react'
import { Renderer } from './render/renderer'
import { FX } from './render/fx'
import { AudioEngine } from './audio'
import { Sim, STEP, type Inputs, type SimEvent } from './game/sim'
import { filmInputs } from './game/ai'
import { getCompiled, listTableDefs, defaultTableId, generateAndRegister } from './tables'
import { installApi } from './api'

const audio = new AudioEngine()

function consumeEvents(sim: Sim, fx: FX) {
  const th = sim.table.def.theme
  for (const e of sim.events) {
    handleEvent(e, fx, th.accent, th.accent2, th.wall)
  }
  sim.events.length = 0
}

function handleEvent(e: SimEvent, fx: FX, accent: string, accent2: string, wall: string) {
  switch (e.type) {
    case 'bumper':
      audio.bumper()
      fx.burst(e.x, e.y, accent, 16, 320)
      fx.addShake(4)
      fx.popup(e.x, e.y - 18, '+' + (e.value ?? 0), accent2)
      break
    case 'sling':
      audio.sling()
      fx.burst(e.x, e.y, accent, 9, 260)
      fx.addShake(2.5)
      fx.popup(e.x, e.y - 12, '+' + (e.value ?? 0), accent)
      break
    case 'target':
      audio.target()
      fx.burst(e.x, e.y, accent2, 12, 300)
      fx.addShake(2)
      fx.popup(e.x, e.y - 14, '+' + (e.value ?? 0), accent2)
      break
    case 'targetUp':
      audio.sensor()
      break
    case 'sensor':
      audio.sensor()
      fx.burst(e.x, e.y, accent2, 5, 140, 300)
      fx.popup(e.x, e.y - 10, '+' + (e.value ?? 0), accent2)
      break
    case 'drain':
      audio.drain()
      fx.burst(e.x, e.y, '#ff3050', 26, 380)
      fx.addShake(9)
      break
    case 'escape':
      fx.burst(e.x, e.y, '#ff3050', 30, 500)
      fx.addShake(12)
      break
    case 'launch':
      audio.launch(e.value ?? 1)
      fx.burst(e.x, e.y, wall, 12, 300, 200)
      break
    case 'flip':
      audio.flip()
      break
    case 'wall':
      if ((e.value ?? 0) > 550) {
        audio.wall(e.value ?? 0)
        fx.burst(e.x, e.y, wall, 3, 120, 500)
      }
      break
  }
}

interface GameProps {
  tableId: string
  seed: number
  film: boolean
  onExit: () => void
  onRestart: (seed: number) => void
}

function Game({ tableId, seed, film, onExit, onRestart }: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [score, setScore] = useState(0)
  const [balls, setBalls] = useState(3)
  const [state, setState] = useState<'ready' | 'play' | 'over'>('ready')
  const [charge, setCharge] = useState(0)
  const [paused, setPaused] = useState(false)
  const pausedRef = useRef(false)
  const keys = useRef<Record<string, boolean>>({})
  const touch = useRef<{ left: boolean; right: boolean; plunger: boolean }>({ left: false, right: false, plunger: false })
  const compiled = useMemo(() => getCompiled(tableId)!, [tableId])
  const compiledRef = useRef(compiled)
  const [tableName, setTableName] = useState(compiled.def.name)

  useEffect(() => {
    const canvas = canvasRef.current!
    const renderer = new Renderer(canvas)
    renderer.setTable(compiledRef.current)
    const fx = new FX()
    let sim = new Sim(compiledRef.current, seed)
    let raf = 0
    let last = performance.now()
    let acc = 0
    let overAt = 0
    let restarts = 0
    let filmT = 0
    let filmTableIdx = 0

    const onResize = () => renderer.resize()
    window.addEventListener('resize', onResize)
    renderer.resize()

    const readInput = (): Inputs => {
      const k = keys.current
      const t = touch.current
      return {
        left: !!(k['ArrowLeft'] || k['KeyZ'] || t.left),
        right: !!(k['ArrowRight'] || k['KeyM'] || t.right),
        plunger: !!(k['ArrowDown'] || k['Space'] || t.plunger),
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      audio.unlock()
      keys.current[e.code] = true
      if (e.code === 'KeyP') {
        pausedRef.current = !pausedRef.current
        setPaused(pausedRef.current)
      }
      if (e.code === 'KeyR') onRestart((Math.random() * 2 ** 31) >>> 0)
      if (e.code === 'Escape') onExit()
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
    }
    const onKeyUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)

    const onPointerDown = (e: PointerEvent) => {
      audio.unlock()
      const r = canvas.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width
      if (x < 0.5) touch.current.left = true
      else touch.current.right = true
    }
    const onPointerUp = () => {
      touch.current.left = false
      touch.current.right = false
    }
    canvas.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointerup', onPointerUp)

    if (film) {
      const iv = setInterval(() => {
        audio.unlock()
        if (audio.running) clearInterval(iv)
      }, 400)
      audio.unlock()
      setTimeout(() => clearInterval(iv), 30000)
    }

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const dtReal = Math.min(0.1, (now - last) / 1000)
      last = now
      if (!pausedRef.current) {
        acc += dtReal
        let n = 0
        const input = film ? filmInputs(sim) : readInput()
        while (acc >= STEP && n < 14) {
          sim.setInputs(input)
          sim.step(STEP)
          acc -= STEP
          n++
        }
        if (n === 14) acc = 0
        consumeEvents(sim, fx)
        if (film) {
          filmT += dtReal
          if (filmT > 20) {
            // rotate to the next table every 20s of film
            filmT = 0
            filmTableIdx = (filmTableIdx + 1) % listTableDefs().length
            const tid = listTableDefs()[filmTableIdx].id
            const ct = getCompiled(tid)!
            renderer.setTable(ct)
            compiledRef.current = ct
            restarts++
            sim = new Sim(ct, seed + restarts)
            overAt = 0
            setTableName(ct.def.name)
            setState('ready')
            audio.start()
          }
        }
        if (sim.state === 'over') {
          if (overAt === 0) {
            overAt = now
            audio.gameOver()
            setState('over')
          }
          if (film && now - overAt > 1400) {
            restarts++
            sim = new Sim(compiledRef.current, seed + restarts)
            overAt = 0
            setState('ready')
            audio.start()
          }
        }
        setScore((s) => (s === sim.score ? s : sim.score))
        setBalls((s) => (s === sim.ballsLeft ? s : sim.ballsLeft))
        setState((s) => (s === sim.state ? s : sim.state))
        setCharge((s) => (Math.abs(s - sim.charge) < 0.02 ? s : sim.charge))
      }
      renderer.draw(sim, fx, now)
      fx.update(dtReal)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointerdown', onPointerDown)
    }
  }, [tableId, seed, film])

  const th = compiledRef.current.def.theme

  return (
    <div className="relative w-full h-full select-none">
      <canvas ref={canvasRef} className="w-full h-full" />
      {/* HUD */}
      <div className="absolute top-0 left-0 right-0 flex items-start justify-between px-6 py-4 pointer-events-none">
        <div>
          <div className="text-xs tracking-widest opacity-70 neon-dim" style={{ color: th.text }}>
            {tableName}
          </div>
          <div className="text-4xl font-bold neon-score" style={{ color: th.accent2 }}>
            {score.toLocaleString('en-US')}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs tracking-widest opacity-70 neon-dim" style={{ color: th.text }}>
            BALL {Math.max(1, balls)}
          </div>
          <div className="flex gap-1.5 justify-end mt-1">
            {Array.from({ length: compiledRef.current.defaultBalls }).map((_, i) => (
              <div
                key={i}
                className="w-3 h-3 rounded-full"
                style={{
                  background: i < balls ? th.ball : 'rgba(255,255,255,0.15)',
                  boxShadow: i < balls ? `0 0 8px ${th.ball}` : 'none',
                }}
              />
            ))}
          </div>
          {film && <div className="text-[10px] opacity-40 mt-1" style={{ color: th.text }}>FILM MODE</div>}
        </div>
      </div>

      {state === 'ready' && !film && (
        <div className="absolute inset-x-0 bottom-16 text-center pointer-events-none">
          <div className="text-sm neon-dim animate-pulse" style={{ color: th.text }}>
            HOLD ↓ / SPACE TO CHARGE — RELEASE TO LAUNCH
          </div>
        </div>
      )}
      {state === 'ready' && film && charge > 0 && (
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 w-56 h-2 bg-white/10 rounded pointer-events-none">
          <div className="h-full rounded" style={{ width: `${charge * 100}%`, background: th.accent2, boxShadow: `0 0 10px ${th.accent2}` }} />
        </div>
      )}

      {!film && (
        <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-6 text-[11px] opacity-60 pointer-events-none" style={{ color: th.text }}>
          <span>←/Z left flipper</span>
          <span>→/M right flipper</span>
          <span>↓ charge plunger</span>
          <span>P pause</span>
          <span>R restart</span>
          <span>ESC menu</span>
        </div>
      )}

      {paused && (
        <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
          <div className="text-3xl neon-title" style={{ color: th.accent }}>PAUSED</div>
        </div>
      )}

      {state === 'over' && !film && (
        <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-4">
          <div className="text-5xl font-bold neon-title" style={{ color: th.accent2 }}>GAME OVER</div>
          <div className="text-2xl neon-score" style={{ color: th.text }}>
            {score.toLocaleString('en-US')}
          </div>
          <button
            className="pointer-events-auto px-6 py-2 mt-2 border rounded tracking-widest text-sm hover:bg-white/10"
            style={{ borderColor: th.accent, color: th.accent, textShadow: `0 0 8px ${th.accent}` }}
            onClick={() => onRestart((Math.random() * 2 ** 31) >>> 0)}
          >
            PLAY AGAIN (R)
          </button>
          <button
            className="pointer-events-auto px-6 py-2 border rounded tracking-widest text-sm opacity-70 hover:bg-white/10"
            style={{ borderColor: th.wall, color: th.text }}
            onClick={onExit}
          >
            MENU (ESC)
          </button>
        </div>
      )}

      {!film && (
        <button
          className="absolute bottom-8 right-6 w-16 h-16 rounded-full border-2 pointer-events-auto flex items-center justify-center text-[10px] tracking-wider opacity-80 active:opacity-100"
          style={{ borderColor: th.accent2, color: th.accent2, textShadow: `0 0 8px ${th.accent2}` }}
          onPointerDown={() => (touch.current.plunger = true)}
          onPointerUp={() => (touch.current.plunger = false)}
          onPointerLeave={() => (touch.current.plunger = false)}
        >
          PLUNGER
        </button>
      )}
    </div>
  )
}

export default function App() {
  const q = useMemo(() => new URLSearchParams(window.location.search), [])
  const film = q.get('film') === '1'
  const table0 = q.get('table') || defaultTableId()
  const seed0 = q.get('seed') ? parseInt(q.get('seed')!, 10) >>> 0 : 20261217

  const [screen, setScreen] = useState<'menu' | 'game'>(film ? 'game' : 'menu')
  const [tableId, setTableId] = useState(table0)
  const [seed, setSeed] = useState(seed0)
  const [gameNo, setGameNo] = useState(0)
  const [tables, setTables] = useState(() => listTableDefs())

  useEffect(() => {
    installApi({
      startGame: (s, tid) => {
        setTableId(tid)
        setSeed(s)
        setGameNo((n) => n + 1)
        setScreen('game')
      },
    })
  }, [])

  useEffect(() => {
    if (screen === 'menu') setTables(listTableDefs())
  }, [screen])

  const startGame = (tid: string, s?: number) => {
    setTableId(tid)
    setSeed(s ?? (Math.random() * 2 ** 31) >>> 0)
    setGameNo((n) => n + 1)
    setScreen('game')
  }

  const randomTable = () => {
    const def = generateAndRegister((Math.random() * 2 ** 31) >>> 0)
    setTables(listTableDefs())
    startGame(def.id)
  }

  return (
    <div className="w-full h-full">
      {screen === 'menu' ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-8 bg-[#020308] overflow-auto py-10">
          <div className="text-center">
            <h1 className="text-6xl font-bold neon-title tracking-widest" style={{ color: '#aef4ff' }}>
              NEON PINBALL
            </h1>
            <p className="mt-3 text-sm opacity-70 tracking-widest">REACT · TAILWIND · CANVAS · TYPESCRIPT · CUSTOM PHYSICS</p>
          </div>

          <div className="flex flex-col gap-3 w-[420px] max-w-[90vw]">
            {tables.map((t) => (
              <button
                key={t.id}
                onClick={() => startGame(t.id)}
                className="group flex items-center justify-between px-5 py-3 border border-cyan-300/30 rounded bg-white/[0.03] hover:bg-cyan-300/10 hover:border-cyan-300/70 transition text-left"
              >
                <span className="tracking-widest text-cyan-100 neon-dim">{t.name}</span>
                <span className="text-xs opacity-50 group-hover:opacity-100">PLAY →</span>
              </button>
            ))}
            <button
              onClick={randomTable}
              className="px-5 py-3 border border-fuchsia-400/40 rounded bg-fuchsia-500/[0.06] hover:bg-fuchsia-500/15 hover:border-fuchsia-300/70 transition tracking-widest text-fuchsia-200"
            >
              ✦ GENERATE RANDOM TABLE
            </button>
          </div>

          <div className="text-xs opacity-60 text-center leading-6 tracking-wider">
            <div>← / → or Z / M — flippers &nbsp;·&nbsp; ↓ / SPACE (hold, release) — plunger</div>
            <div>P pause · R restart · ESC menu · click halves of the screen on touch</div>
            <div className="mt-2 opacity-70">
              tables are JSON — drop a file in <code className="text-cyan-300">src/tables/</code> or call{' '}
              <code className="text-cyan-300">__pinball.addTable(json)</code> /{' '}
              <code className="text-cyan-300">__pinball.generate(seed)</code>
            </div>
            <div className="opacity-70">
              test API: <code className="text-cyan-300">__pinball.play(seed, balls)</code> →{' '}
              <code className="text-cyan-300">{'{score, drained, escaped, seconds}'}</code>
            </div>
          </div>
        </div>
      ) : (
        <Game
          key={`${tableId}:${seed}:${gameNo}`}
          tableId={tableId}
          seed={seed}
          film={film}
          onExit={() => setScreen('menu')}
          onRestart={(s) => {
            setSeed(s)
            setGameNo((n) => n + 1)
          }}
        />
      )}
    </div>
  )
}
