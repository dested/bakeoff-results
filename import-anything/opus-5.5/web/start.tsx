import { useEffect, useRef, useState } from 'preact/hooks'
import { bell, type Bell } from './bell.ts'

type Props = { over: boolean; reading: boolean; error: string | null; bring: (f: File) => void; diveRef: { current: () => Promise<void> }; again: (() => void) | null }

export function Start({ over, reading, error, bring, diveRef, again }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const mouth = useRef<HTMLButtonElement>(null)
  const pick = useRef<HTMLInputElement>(null)
  const flower = useRef<Bell | null>(null)
  const [plain, setPlain] = useState(false)
  const [near, setNear] = useState(false)

  useEffect(() => {
    const b = bell(canvas.current!, () => {
      const r = mouth.current?.getBoundingClientRect()
      const c = canvas.current!.getBoundingClientRect()
      return r ? { x: r.left + r.width / 2 - c.left, y: r.top + r.height / 2 - c.top, r: r.width / 2 } : { x: 0, y: 0, r: 1 }
    })
    if (!b) setPlain(true)
    flower.current = b
    diveRef.current = async () => { await b?.dive() }
    return () => b?.stop()
  }, [])
  useEffect(() => { flower.current?.open(over ? 1 : near ? 0.4 : 0) }, [over, near])
  useEffect(() => { if (error) flower.current?.surface() }, [error])

  return (
    <main class={`start ${over ? 'over' : ''} ${reading ? 'reading' : ''} ${plain ? 'plain' : ''}`}>
      <canvas ref={canvas} aria-hidden="true" />
      <section class="say">
        <h1>Bring your customers with&nbsp;you.</h1>
        <p>Drop in the list your old till or spreadsheet gave you. You’ll see your people straight away, and nothing goes in the book until you say&nbsp;so.</p>
        {error && <p class="oops" role="alert">{error}</p>}
        <div class="keys">
          <button class="key big" onClick={() => pick.current?.click()} disabled={reading}>{reading ? 'Reading your file' : 'Choose the file'}</button>
          {again && <button class="key ghost" onClick={again}>Back to the last file</button>}
        </div>
        <p class="small">It can be messy. You can take it all back afterwards, any day.</p>
      </section>
      <button ref={mouth} class="mouth" data-film="mouth" onClick={() => pick.current?.click()} onPointerEnter={() => setNear(true)} onPointerLeave={() => setNear(false)} disabled={reading}>
        <span>{over ? 'Let go' : reading ? '' : 'Drop the file in here'}</span>
      </button>
      <input ref={pick} type="file" accept=".csv,.txt,.tsv,.tab,.xls,.xlsx,text/*" hidden onChange={(e) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) bring(f) }} />
    </main>
  )
}
