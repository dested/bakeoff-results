import { render } from 'preact'
import { useCallback, useEffect, useRef, useState } from 'preact/hooks'
import { api, type View, type Role } from './api.ts'
import { Start } from './start.tsx'
import { Table } from './table.tsx'
import { Jobs } from './jobs.tsx'
import { Receipt } from './receipt.tsx'
import { BookPage } from './book.tsx'
import { num, some, people } from './format.ts'
import { sound, soundOn, setSound, wake } from './sound.ts'
import { film } from './film.ts'

export type Doing = null | 'reading' | 'commit' | 'undo' | 'column'
export type Filter = 'all' | 'new' | 'joined' | 'waiting' | 'aside'

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
const isFilm = new URLSearchParams(location.search).has('film')

function Mark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" class="mark">
      <path d="M16 2c5 0 7 4 8 11 .6 4.300 3 6 5 8.500 1.500 2-1 4.500-4 4.500-1.500 2.500-3.500 4-6 2.500-2 2.200-4 2.200-6 0-2.500 1.500-4.500 0-6-2.500-3 0-5.500-2.500-4-4.500C5 19 7.400 17.300 8 13 9 6 11 2 16 2z" fill="#e67dbf" />
      <ellipse cx="16" cy="22.500" rx="8.500" ry="4.200" fill="#fbe9f4" />
      <g fill="#6b1148"><circle cx="12.500" cy="23.500" r="1.200" /><circle cx="16.300" cy="24.800" r="1.200" /><circle cx="19.800" cy="23.200" r="1.200" /><circle cx="15.600" cy="21.600" r=".9" /></g>
    </svg>
  )
}

function App() {
  const [page, setPage] = useState<'start' | 'file' | 'book'>('start')
  const [view, setViewState] = useState<View | null>(null)
  const [doing, setDoing] = useState<Doing>(null)
  const [error, setError] = useState<string | null>(null)
  const [bookSize, setBookSize] = useState(0)
  const [fresh, setFresh] = useState(false)
  const [wave, setWave] = useState<'' | 'in' | 'out'>('')
  const [filter, setFilter] = useState<Filter>('all')
  const [over, setOver] = useState(false)
  const [loud, setLoud] = useState(soundOn())
  const [slip, setSlip] = useState(0) // each printed receipt
  const latest = useRef<View | null>(null)
  const dive = useRef<() => Promise<void>>(async () => {})
  const main = useRef<HTMLElement>(null)

  const setView = useCallback((v: View | null) => {
    latest.current = v
    setViewState(v)
    if (v) setBookSize(v.book)
  }, [])
  const refreshBook = useCallback(() => { api.customers().then((c) => setBookSize(c.length)).catch(() => {}) }, [])
  useEffect(refreshBook, [])

  // The address remembers where you were, so a reload or the back button doesn't lose a file half done.
  const go = useCallback(async (hash: string) => {
    const id = /^#(i\d+)$/.exec(hash)?.[1]
    if (hash === '#book') return setPage('book')
    if (!id) return setPage('start')
    try { if (latest.current?.id !== id) setView(await api.view(id)); setPage('file') } catch { history.replaceState(null, '', location.pathname); setPage('start') }
  }, [])
  useEffect(() => {
    if (isFilm) return
    if (location.hash) go(location.hash)
    const pop = () => go(location.hash)
    addEventListener('popstate', pop)
    return () => removeEventListener('popstate', pop)
  }, [])
  const started0 = useRef(false)
  useEffect(() => {
    if (isFilm) return
    const want = page === 'book' ? '#book' : page === 'file' && view ? `#${view.id}` : ''
    if (!started0.current) { started0.current = true; return }
    if (location.hash !== want) history.pushState(null, '', want || location.pathname)
  }, [page, view?.id])

  const bring = useCallback(async (file: File) => {
    setError(null)
    setOver(false)
    setDoing('reading')
    sound.drop()
    try {
      const reading = api.bring(file).then(({ id }) => api.view(id))
      const [v] = await Promise.all([reading, page === 'start' ? reading.then(() => dive.current()) : pause(250)])
      setFilter('all')
      setWave('')
      setFresh(true)
      setView(v)
      setPage('file')
      setSlip((n) => n + 1)
      scrollTo(0, 0)
      sound.deal(18)
      setTimeout(() => sound.flip(10), 900)
      setTimeout(() => sound.print(9), 1300)
      setTimeout(() => setFresh(false), 3200)
    } catch (e) {
      setError((e as Error).message)
      sound.wrong()
    } finally { setDoing(null) }
  }, [page])

  // A file can be dropped anywhere, at any time.
  useEffect(() => {
    let depth = 0
    const hasFile = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes('Files')
    const enter = (e: DragEvent) => { if (hasFile(e)) { e.preventDefault(); if (depth++ === 0) { setOver(true); sound.over() } } }
    const leave = (e: DragEvent) => { if (hasFile(e) && --depth <= 0) { depth = 0; setOver(false) } }
    const move = (e: DragEvent) => { if (hasFile(e)) e.preventDefault() }
    const drop = (e: DragEvent) => {
      if (!hasFile(e)) return
      e.preventDefault()
      depth = 0
      setOver(false)
      const f = e.dataTransfer?.files
      if (f && f.length > 1) { setError('One file at a time, please. Drop the customer list by itself.'); return }
      if (f?.[0]) bring(f[0])
    }
    addEventListener('dragenter', enter); addEventListener('dragleave', leave); addEventListener('dragover', move); addEventListener('drop', drop)
    return () => { removeEventListener('dragenter', enter); removeEventListener('dragleave', leave); removeEventListener('dragover', move); removeEventListener('drop', drop) }
  }, [bring])

  const guard = async (what: Doing, fn: () => Promise<void>) => {
    setError(null)
    setDoing(what)
    try { await fn() } catch (e) { setError((e as Error).message); sound.wrong() } finally { setDoing(null) }
  }
  const commit = () => guard('commit', async () => {
    const v = latest.current!
    const n = v.plan.ready
    await api.commit(v.id)
    const after = await api.view(v.id)
    sound.till()
    setFilter('all')
    setWave('in')
    setView(after)
    setSlip((x) => x + 1)
    setTimeout(() => sound.print(10), 450)
    if (!after.plan.waiting) setTimeout(() => sound.whole(), 900)
    else if (n > 4) setTimeout(() => sound.many(10), 260)
    setTimeout(() => setWave(''), 1800)
    main.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
  const undo = (id?: string) => guard('undo', async () => {
    const v = latest.current
    const target = id ?? v!.id
    await api.undo(target)
    sound.back()
    if (v) { setWave('out'); setView(await api.view(v.id)); setSlip((x) => x + 1); setTimeout(() => setWave(''), 1800) }
    refreshBook()
  })
  const column = (change: { index: number; role: Role } | { flip: string }) => guard('column', async () => {
    const v = await api.column(latest.current!.id, change)
    setView(v)
    sound.flip(6)
  })

  const p = view?.plan
  const d = view?.done
  const started = !!view?.locked
  const finished = started && !p!.waiting && !p!.ready

  let head = '', sub = null
  if (view && p && d) {
    if (d.undone && !started) {
      head = 'Taken back.'
      sub = <>{d.undone.removed ? <><b class="leaf">{people(d.undone.removed)}</b> {d.undone.removed === 1 ? 'is' : 'are'} out of the book again. </> : 'Nobody was new, so nobody had to go. '}{d.undone.restored ? <>{people(d.undone.restored)} {d.undone.restored === 1 ? 'is' : 'are'} as they were before.</> : 'Everybody else is as they were.'}</>
    } else if (finished) {
      head = 'Everybody’s in.'
      sub = <>All <b class="leaf">{num(p.rows - p.skipped)}</b> rows of your file are in the book{p.skipped ? <>, and {some(p.skipped, 'row', 'rows')} you left out</> : null}.</>
    } else if (started) {
      head = `${people(d.added)} ${d.added === 1 ? 'is' : 'are'} in the book.`
      sub = p.waiting ? <>The last <b class="bee">{num(p.waiting)}</b> {p.waiting === 1 ? 'needs' : 'need'} a word from you.{p.ready ? <> <b class="leaf">{num(p.ready)}</b> {p.ready === 1 ? 'is' : 'are'} ready to follow.</> : null}</> : <><b class="leaf">{num(p.ready)}</b> {p.ready === 1 ? 'is' : 'are'} ready to follow.</>
    } else {
      head = `${people(p.rows)} in your file.`
      sub = <><b class="leaf">{num(p.ready)}</b> {p.ready === 1 ? 'is' : 'are'} ready.{p.waiting ? <> <b class="bee">{num(p.waiting)}</b> {p.waiting === 1 ? 'needs' : 'need'} a word from you, and {p.waiting === 1 ? 'doesn’t' : 'don’t'} hold up the rest.</> : ' Nothing is in the way.'}</>
    }
  }

  const jobs = view && (view.jobs.length > 0 || view.skipped.length > 0) && (
    <Jobs view={view} latest={latest} setView={setView} onError={setError} first={started} />
  )
  const table = view && (
    <Table view={view} fresh={fresh} wave={wave} filter={filter} setFilter={setFilter} column={column} busy={doing === 'column'}
      toJob={(line) => { const el = document.querySelector<HTMLElement>(`[data-line="${line}"] input`); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); el?.focus({ preventScroll: true }) }} />
  )

  return (
    <div class={`page ${page}`}>
      <header class="top">
        <button class="brand" onClick={() => { setPage('start'); setError(null) }} aria-label="Foxglove, start"><Mark /><span>Foxglove</span></button>
        <nav>
          <button class={page !== 'book' ? 'on' : ''} onClick={() => setPage(view ? 'file' : 'start')}>Bring customers in</button>
          <button class={page === 'book' ? 'on' : ''} data-film="book" onClick={() => setPage('book')}>Customer book <span class="count">{num(bookSize)}</span></button>
        </nav>
        <button class="speaker" aria-pressed={loud} onClick={() => { const v = !loud; setSound(v); setLoud(v); if (v) { wake(); sound.right(0) } }}>{loud ? 'Sound on' : 'Sound off'}</button>
      </header>

      {page === 'start' && <Start over={over} reading={doing === 'reading'} error={error} bring={bring} diveRef={dive} again={view ? () => setPage('file') : null} />}

      {page === 'file' && view && p && (
        <main ref={main} class="file">
          <section class="headline">
            <p class="which"><span class="sheet" aria-hidden="true" />{view.name}
              <button class="link" data-film="another" onClick={() => setPage('start')}>Bring in another file</button></p>
            <h1 key={head}>{head}</h1>
            <p class="sub">{sub}</p>
            {view.twin && !started && <p class="twin">You brought in this very file {view.twin.name !== view.name ? `(as ${view.twin.name}) ` : ''}before. Nobody will be doubled.</p>}
            {error && <p class="oops" role="alert">{error}</p>}
          </section>
          <div class={`work ${started ? 'after' : ''}`}>{started ? <>{jobs}{table}</> : <>{table}{jobs}</>}</div>
          <aside class="side">
            <Receipt key={slip} view={view} doing={doing} commit={commit} undo={() => undo()} filter={filter} setFilter={setFilter} toBook={() => setPage('book')} />
          </aside>
        </main>
      )}

      {page === 'book' && <BookPage undo={undo} open={async (id) => { setView(await api.view(id)); setSlip((x) => x + 1); setPage('file') }} toStart={() => setPage('start')} size={bookSize} />}
      {over && page !== 'start' && <div class="cover"><p>Drop it. We’ll read it.</p></div>}
    </div>
  )
}

async function open() {
  if (isFilm) await film.prepare()
  document.fonts?.ready.catch(() => {})
  render(<App />, document.getElementById('app')!)
  if (isFilm) film.roll()
}
open()
