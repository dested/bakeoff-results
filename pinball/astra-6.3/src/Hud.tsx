import { useRef, useState, type ReactNode, type PointerEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronsRight,
  ChevronsLeft,
  HelpCircle,
  Music2,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
  Download,
  FileJson,
  Upload,
} from 'lucide-react'
import { type Cabinet, type Status } from './cabinet'
import { readTable } from './config'

const on = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgecd', 'abc', 'abcdefg', 'abfgcd']
const segments = [
  '5,1 36,1 39,4 34,9 8,9 3,4',
  '40,5 42,7 42,31 38,35 34,31 34,11',
  '38,37 42,41 42,65 40,67 34,61 34,41',
  '8,63 34,63 39,68 36,71 5,71 2,68',
  '4,37 8,41 8,61 2,67 0,65 0,41',
  '2,5 8,11 8,31 4,35 0,31 0,7',
  '9,32 33,32 37,36 33,40 9,40 5,36',
]
function Display({ value }: { value: number }) {
  const str = String(value).padStart(8, '0')
  return (
    <svg
      className="digits"
      viewBox={'0 0 ' + (str.length * 52 + 4) + ' 72'}
      role="img"
      aria-label={String(value)}
    >
      <defs>
        <linearGradient id="score-light" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#fff69c" />
          <stop offset=".35" stopColor="#ffdd52" />
          <stop offset="1" stopColor="#ff9837" />
        </linearGradient>
      </defs>
      {Array.from(str).map((ch, i) => (
        <g key={i} transform={`translate(${12 + 52 * i} 0) skewX(-8)`}>
          {segments.map((p, j) => (
            <polygon
              key={j}
              points={p}
              fill={on[+ch].includes('abcdefg'[j]) ? 'url(#score-light)' : '#ff833317'}
            />
          ))}
        </g>
      ))}
    </svg>
  )
}

type Pad = 'left' | 'right' | 'launch' | 'nudge'
function pad(c: Cabinet, button: Pad) {
  const end = (e: PointerEvent) => c.controls.delete('ptr' + e.pointerId)
  return {
    onPointerDown: (e: PointerEvent) => {
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      if (button === 'nudge') c.game.nudge(0)
      else c.press('ptr' + e.pointerId, button)
    },
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
  }
}
export function Touch({ c, u }: { c: Cabinet; u: Status }) {
  return (
    <div className="touch absolute flex">
      <div className="h-full flex-1" {...pad(c, 'left')} />
      <div className="h-full flex-1" {...pad(c, 'right')} />
      <div className="w-[13%] h-full" {...pad(c, u.phase === 'ready' ? 'launch' : 'right')} />
    </div>
  )
}

const fmt = (n: number) => n.toLocaleString('en-US')
function Prompt({ u, c }: { u: Status; c: Cabinet }) {
  const m = u.callout
  const launch = u.phase === 'ready'
  if (launch) {
    return (
      <button
        className={
          'launch relative flex items-center justify-center gap-3 w-full ' + (u.charging ? 'pulling' : '')
        }
        {...pad(c, 'launch')}
        aria-label="Hold to launch"
      >
        <span style={{ width: u.charge + '%' }} className="absolute inset-y-0 left-0 bg-pink-400/30" />
        <ChevronsRight className="speed" strokeWidth={3} />
        {u.charging ? (
          <span>RELEASE TO FIRE</span>
        ) : (
          <>
            <span>HOLD</span>
            <kbd>SPACE</kbd>
            <span>TO LAUNCH</span>
          </>
        )}
        <ChevronsLeft className="speed" strokeWidth={3} />
      </button>
    )
  }
  const msg = u.tilt
    ? 'TILT'
    : m
      ? m.title
      : u.multi
        ? 'JACKPOT LIT'
        : u.phase === 'play'
          ? 'BALL IN PLAY'
          : 'BALL OUT'
  return (
    <div className={'readout flex items-center justify-center ' + (u.multi ? 'multi' : '')}>
      <span key={m?.until ?? 0}>{msg}</span>
      {m && m.points > 0 && <b>+{fmt(m.points)}</b>}
    </div>
  )
}

function iconButton(icon: ReactNode, name: string, fn: () => void) {
  return (
    <button
      className="tool flex items-center justify-center"
      type="button"
      aria-label={name}
      title={name}
      onClick={fn}
    >
      {icon}
    </button>
  )
}

export function Hud({ c, u }: { c: Cabinet; u: Status }) {
  return (
    <>
      <aside className="hud absolute flex flex-col select-none">
        <section className="score-panel">
          <div className="topline flex items-center justify-between">
            <h2>SCORE</h2>
            <div className="race flex">
              {[0, 1, 2, 3, 4].map((i) => (
                <i key={i} />
              ))}
            </div>
          </div>
          <Display value={u.score} />
          <div className="best flex items-center">
            <Trophy strokeWidth={2.3} />
            <span>HIGH SCORE</span>
            <strong className="ml-auto">{fmt(u.best)}</strong>
          </div>
          <div className="rule" />
          <div className="counters flex">
            <div className="flex-1">
              <h3>BALL</h3>
              <div className="stocks flex items-center" aria-label={`Ball ${u.ball} of ${u.total}`}>
                {u.total <= 5 ? (
                  Array.from({ length: u.total }, (_, i) => (
                    <i
                      key={i}
                      className={'marble ' + (i + 1 < u.ball ? 'spent' : i + 1 === u.ball ? 'live' : '')}
                    />
                  ))
                ) : (
                  <b>
                    {u.ball} / {u.total}
                  </b>
                )}
              </div>
            </div>
            <div className="divider" />
            <div className="flex-1 pl-[10%]">
              <h3>MULTIPLIER</h3>
              <div className="times">
                <b>{u.multiplier}</b>×
              </div>
            </div>
          </div>
          <div className={'meter ' + (u.multi ? 'active' : '')}>
            <div className="flex items-center">
              <Zap className="fill-current" />
              <h3>MULTIBALL</h3>
              <span className="ml-auto">{u.multi ? 'ACTIVE' : u.boost + ' / ' + u.max}</span>
            </div>
            <div className="bars flex">
              {Array.from({ length: Math.min(25, u.max) }, (_, i) => (
                <i key={i} className={i < (u.boost / u.max) * Math.min(25, u.max) ? 'on' : ''} />
              ))}
            </div>
          </div>
        </section>
        <Prompt u={u} c={c} />
        <section className="keys">
          <h3 className="flex items-center">
            CONTROLS
            <span />
          </h3>
          <div className="flex items-center justify-between">
            <button className={u.buttons.left ? 'down' : ''} {...pad(c, 'left')}>
              <kbd>
                <ArrowLeft />
              </kbd>
              Left flip
            </button>
            <button className={u.buttons.right ? 'down' : ''} {...pad(c, 'right')}>
              <kbd>
                <ArrowRight />
              </kbd>
              Right flip
            </button>
            <button {...pad(c, 'nudge')}>
              <kbd>
                <ArrowUp />
              </kbd>
              Nudge
            </button>
          </div>
        </section>
        <div className="tools flex items-center justify-between">
          {iconButton(u.muted ? <VolumeX /> : <Volume2 />, u.muted ? 'Enable sound (M)' : 'Mute (M)', () =>
            c.sound(),
          )}
          {iconButton(<Pause />, 'Pause (P)', () => c.show('pause'))}
          {iconButton(<RotateCcw />, 'Restart game (R)', () => c.show('restart'))}
          {iconButton(<HelpCircle />, 'How to play', () => c.show('guide'))}
          {iconButton(<SlidersHorizontal />, 'Table & sound', () => c.show('settings'))}
        </div>
      </aside>
      {u.panel && <Modal c={c} u={u} />}
    </>
  )
}

function Editor({ c }: { c: Cabinet }) {
  const [raw, set] = useState(JSON.stringify(c.field.spec, null, 2))
  const [err, setErr] = useState('')
  const file = useRef<HTMLInputElement>(null)
  function apply() {
    try {
      c.change(readTable(raw))
    } catch (e) {
      setErr((e as Error).message)
    }
  }
  return (
    <>
      <p>
        Edit the layout, switches, points and physics. Applying a table starts a new game and saves the table
        on this device.
      </p>
      <textarea
        aria-label="Table JSON"
        className="font-mono"
        spellCheck={false}
        value={raw}
        onChange={(e) => {
          set(e.target.value)
          setErr('')
        }}
      />
      {err && (
        <p role="alert" className="text-rose-300">
          {err}
        </p>
      )}
      <div className="flex gap-2">
        <input
          hidden
          type="file"
          ref={file}
          accept="application/json,.json"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (f && f.size < 150000) {
              set(await f.text())
              setErr('')
            } else setErr('Select a JSON file under 150 KB.')
            e.target.value = ''
          }}
        />
        <button className="option" onClick={() => file.current?.click()}>
          <Upload /> Open JSON
        </button>
        <a
          className="option"
          download={c.field.spec.id + '.json'}
          href={'data:application/json;charset=utf-8,' + encodeURIComponent(raw)}
        >
          <Download /> Export
        </a>
      </div>
      <button className="primary" onClick={apply}>
        Apply &amp; start
      </button>
    </>
  )
}
function Modal({ c, u }: { c: Cabinet; u: Status }) {
  const { rules, lanes, scoops } = c.field.spec
  const k = u.panel || 'pause'
  const end = k === 'over'
  const titles = {
    pause: 'Paused',
    restart: 'Restart game?',
    over: 'Game over',
    guide: 'How to play',
    settings: 'Table & sound',
    editor: 'Table editor',
  }
  return (
    <div className="backdrop fixed inset-0 grid place-items-center p-4" onClick={() => !end && c.close()}>
      <div
        className="modal relative"
        role="dialog"
        aria-modal="true"
        aria-label={titles[k]}
        onClick={(e) => e.stopPropagation()}
      >
        {!end && (
          <div className="absolute right-5 top-5">
            {iconButton(<X />, 'Close', () => (k === 'editor' ? c.show('settings') : c.close()))}
          </div>
        )}
        <h2>{titles[k]}</h2>
        {k === 'guide' && (
          <>
            <p>
              <strong>Launch</strong> Hold Space or the down arrow to pull the plunger. Release to fire.{' '}
              {rules.saveSeconds > 0 && <>The ball saver lasts {rules.saveSeconds} seconds.</>}{' '}
              {rules.skillShot > 0 && lanes.length > 0 && (
                <>Roll through the gold lane on launch for {fmt(rules.skillShot)}.</>
              )}
            </p>
            <p>
              <strong>Flip</strong> Use ← and →, A and D, or the two Shift keys. Hold to catch, then let the
              ball roll towards the tip for a cross-table shot.
            </p>
            <p>
              <strong>Nudge</strong> Use ↑ to bump the ball up or X and C to push it sideways. Nudging too
              often tilts the table and disables the flippers for that ball.
            </p>
            <p>
              <strong>Multiply</strong> Light all {lanes.map((v) => v.label).join('')} lanes or a matching set
              of targets for a multiplier up to 5×. It resets with each ball.
            </p>
            <p>
              <strong>Multiball</strong> Bumpers, switches and targets fill the meter. With multiple balls in
              play, shoot the {scoops[0]?.label} hole or the ramp for a {fmt(rules.jackpot)}-point jackpot
              before multipliers.
            </p>
            <button className="primary" onClick={() => c.close()}>
              Got it
            </button>
          </>
        )}
        {k === 'settings' && (
          <>
            <p>
              Playing <strong>{u.table}</strong>
            </p>
            <button className="option" onClick={() => c.sound()}>
              <Volume2 />
              All audio <strong>{u.muted ? 'Off' : 'On'}</strong>
            </button>
            <button className="option" onClick={() => c.sound(true)}>
              <Music2 />
              Music <strong>{u.music ? 'On' : 'Off'}</strong>
            </button>
            <button className="option" onClick={() => c.show('editor')}>
              <FileJson />
              Edit or import table
            </button>
            {c.tables.map(
              (table, i) =>
                table !== c.field.spec && (
                  <button key={table.id} className="option" onClick={() => c.change(table)}>
                    <Zap />
                    {i === 0 ? 'Start original table' : 'Start ' + table.name}
                    {table.id === 'redline' && <strong>Hard</strong>}
                  </button>
                ),
            )}
            {c.custom && c.field.spec !== c.custom && (
              <button className="option" onClick={() => c.change(c.custom!)}>
                <FileJson />
                Play saved custom table
              </button>
            )}
            {!u.auto && (
              <button className="option" onClick={() => c.newGame(10, true)}>
                <Play />
                Start autoplay
              </button>
            )}
            <button className="primary" onClick={() => c.close()}>
              Done
            </button>
          </>
        )}
        {k === 'editor' && <Editor c={c} />}
        {k === 'pause' && (
          <>
            <p>
              Ball {u.ball} of {u.total} &nbsp; · &nbsp; {fmt(u.score)} points
            </p>
            <button className="option" onClick={() => c.show('settings')}>
              <SlidersHorizontal /> Table &amp; sound
            </button>
            <button className="option" onClick={() => c.show('guide')}>
              <HelpCircle /> How to play
            </button>
            <button className="option" onClick={() => c.show('restart')}>
              <RotateCcw /> Restart
            </button>
            <button className="primary" onClick={() => c.close()}>
              <Play /> Resume
            </button>
          </>
        )}
        {end && (
          <>
            <p>Final score</p>
            <Display value={u.score} />
            <p>
              High score <strong>{fmt(u.best)}</strong>
            </p>
            <button className="primary" onClick={() => c.newGame()}>
              Play again
            </button>
          </>
        )}
        {k === 'restart' && (
          <>
            <p>Start a new game and clear your current score. Your high score will stay on this device.</p>
            <div className="flex gap-4">
              <button className="option" onClick={() => c.close()}>
                Cancel
              </button>
              <button className="primary" onClick={() => c.newGame()}>
                Restart
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
