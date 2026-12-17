import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/yellowtail/latin-400.css'
import '@fontsource/russo-one/latin-400.css'
import '@fontsource/orbitron/latin-900.css'
import '@fontsource/exo-2/latin-600.css'
import '@fontsource/exo-2/latin-800-italic.css'
import './style.css'
import { title } from './logo'
import { Cabinet, film, type Status } from './cabinet'
import { Hud, Touch } from './Hud'
import { readTable, load, loadTables } from './config'

function App() {
  const canvas = useRef<HTMLCanvasElement>(null),
    bg = useRef<HTMLCanvasElement>(null),
    logo = useRef<HTMLCanvasElement>(null)
  const base = useRef<HTMLCanvasElement>(null)
  const cab = useRef<Cabinet | null>(null)
  const [error, setError] = useState('')
  const [status, update] = useState<Status | null>(null)
  useEffect(() => {
    Promise.all([
      loadTables(),
      document.fonts.load('143px Yellowtail'),
      document.fonts.load('900 26px Orbitron'),
      document.fonts.load('24px "Russo One"'),
    ])
      .then(([tables]) => {
        const requested = new URLSearchParams(location.search).get('table')
        const selected = requested ?? (film ? '' : load('selected'))
        let table = tables.find((t) => t.id === selected) ?? tables[0]
        let custom
        if (load('custom')) {
          try {
            custom = readTable(load('custom'))
          } catch {
            /* fall back to the built-in layout */
          }
        }
        if (selected === '@custom' && custom) table = custom
        title(logo.current!)
        cab.current = new Cabinet(tables, custom, table, canvas.current!, bg.current!, base.current!, update)
      })
      .catch((e) => setError(e.message))
  }, [])
  return (
    <main className="fixed inset-0 overflow-hidden">
      <canvas ref={bg} className="absolute h-full w-full" />
      <div className={'lights ' + (status?.multi ? 'boost' : '')} aria-hidden>
        <i className="meteor" />
        <i className="meteor other" />
        <i className="brake" />
        <i className="brake passenger" />
      </div>
      <canvas ref={logo} className="brand absolute" aria-label="Night Drive Pinball" />
      <canvas ref={base} className="cab base absolute" />
      <canvas ref={canvas} className="cab absolute" aria-label="Pinball playfield" />
      {error && (
        <div className="backdrop absolute inset-0 grid place-items-center">
          <p role="alert">Could not load the cabinet. {error}</p>
        </div>
      )}
      {status && cab.current && (
        <>
          <Touch c={cab.current} u={status} />
          <Hud c={cab.current} u={status} />
        </>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
