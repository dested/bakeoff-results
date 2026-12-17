import { useCallback, useEffect, useRef, useState } from 'preact/hooks'
import { api, type Detail, type ImportListItem } from './api'
import { ImportView, type Actions } from './ImportView'
import { BookPage, History, Start } from './Pages'
import { Count } from './Count'
import { FIELD_NAMES, num, plural } from './format'
import { isMuted, play, setMuted, wake } from './sound'

type View = 'start' | 'import' | 'book' | 'history'

interface Confirm {
  id: string
  name: string
  removed: number
  restored: number
  kept: number
  before: number
  after: number
}

const initialView = (): View => {
  const h = location.hash.slice(1).split('/')[0]
  return h === 'book' || h === 'history' || h === 'import' ? h : 'start'
}

export function Logo() {
  return (
    <span class="logo">
      <img src="/icon.svg" alt="" width="36" height="36" />
      <span>
        <b>Foxglove</b>
        <small>customer book</small>
      </span>
    </span>
  )
}

export function App({ film }: { film: boolean }) {
  const [view, setView] = useState<View>(film ? 'start' : initialView())
  const [detail, setDetail] = useState<Detail | null>(null)
  const [bookSize, setBookSize] = useState(0)
  const [reading, setReading] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [toast, setToast] = useState<{ text: string; bad?: boolean; id: number } | null>(null)
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [version, setVersion] = useState(0)
  const [currency, setCurrency] = useState('')
  const [muted, setMute] = useState(isMuted())
  const current = useRef<string | null>(null)

  const say = useCallback((text: string, bad = false) => {
    const id = Math.random()
    setToast({ text, bad, id })
    setTimeout(() => setToast((t) => (t?.id === id ? null : t)), bad ? 9000 : 5000)
  }, [])
  const guard = useCallback(
    async (work: () => Promise<void>) => {
      try {
        await work()
      } catch (e) {
        say(e instanceof Error ? e.message : 'Something went wrong.', true)
      }
    },
    [say],
  )

  const show = useCallback((d: Detail) => {
    setDetail(d)
    setBookSize(d.bookSize)
    if (d.currency) setCurrency(d.currency)
  }, [])

  const go = (v: View, id?: string) => {
    setView(v)
    // each screen is a step the browser's Back button can return through
    const url = v === 'start' ? location.pathname : `#${v}${id ? '/' + id : ''}`
    if (!film && url !== (location.hash || location.pathname)) history.pushState(null, '', url)
    window.scrollTo({ top: 0 })
  }

  useEffect(() => {
    const back = () =>
      void guard(async () => {
        const [, id] = location.hash.slice(1).split('/')
        const v = initialView()
        if (v === 'import') {
          if (!id) return setView('start')
          current.current = id
          show(await api.detail(id))
        }
        setView(v)
        setConfirm(null)
      })
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])

  // the take-back question takes the keyboard, and Escape says "no"
  useEffect(() => {
    if (!confirm) return
    const had = document.activeElement as HTMLElement | null
    document.querySelector<HTMLElement>('.dialog .secondary')?.focus()
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setConfirm(null)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('keydown', escape)
      had?.focus({ preventScroll: true })
    }
  }, [confirm])

  const openImport = (id: string) =>
    guard(async () => {
      current.current = id
      show(await api.detail(id))
      go('import', id)
    })

  const refresh = async () => {
    if (current.current) show(await api.detail(current.current))
    setVersion((v) => v + 1)
  }

  useEffect(() => {
    void guard(async () => {
      setBookSize((await api.customers()).length)
      const [, id] = location.hash.slice(1).split('/')
      const list = await api.imports()
      const last = list[list.length - 1]
      if (last?.currency) setCurrency(last.currency)
      if (!film && initialView() === 'import') {
        if (id && list.some((i) => i.id === id)) await openImport(id)
        else go('start')
      }
    })
  }, [])

  const pick = useCallback(
    (file: File) =>
      void guard(async () => {
        setToast(null)
        play('drop')
        setView('start')
        setDetail(null)
        setReading(file.name)
        try {
          const { id } = await api.upload(file.name, file)
          const d = await api.detail(id)
          // long enough to see what is happening
          await new Promise((r) => setTimeout(r, 420))
          current.current = id
          show(d)
          go('import', id)
          play('read')
        } finally {
          setReading(null)
        }
      }),
    [],
  )

  useEffect(() => {
    let depth = 0
    const has = (e: DragEvent) => e.dataTransfer?.types.includes('Files')
    const enter = (e: DragEvent) => {
      if (!has(e)) return
      e.preventDefault()
      depth++
      setOver(true)
    }
    const move = (e: DragEvent) => has(e) && e.preventDefault()
    const leave = (e: DragEvent) => {
      if (has(e) && --depth <= 0) setOver(false)
    }
    const drop = (e: DragEvent) => {
      if (!has(e)) return
      e.preventDefault()
      depth = 0
      setOver(false)
      wake()
      const files = e.dataTransfer!.files
      if (files.length > 1) say('One file at a time — reading the first one.')
      if (files[0]) pick(files[0])
    }
    window.addEventListener('dragenter', enter)
    window.addEventListener('dragover', move)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragenter', enter)
      window.removeEventListener('dragover', move)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', drop)
    }
  }, [pick])

  const askUndo = (id: string, name: string) => guard(async () => setConfirm({ id, name, ...(await api.undoPreview(id)) }))

  const doUndo = () =>
    guard(async () => {
      const c = confirm!
      setConfirm(null)
      const r = await api.undo(c.id)
      play('undo')
      setBookSize(r.customers)
      say(
        `Taken back. ${plural(r.removed, 'new customer')} removed, ${num(r.restored)} put back as they were. Your book has ${plural(r.customers, 'customer')}.`,
      )
      await refresh()
    })

  const actions: Actions = {
    onField: (index, field) =>
      void guard(async () => {
        const before = detail!.columns
        const d = await api.column(detail!.id, index, field)
        show(d)
        const pushed = d.columns.filter((c, i) => i !== index && c.field === 'extra' && before[i].field !== 'extra')
        if (pushed.length)
          say(`${pushed.map((c) => `“${c.heading}”`).join(' and ')} ${pushed.length > 1 ? 'are' : 'is'} now kept as a note, because only one column can be “${FIELD_NAMES[field]}”. Switch back and it returns.`)
        document.querySelector<HTMLElement>(`[data-film="column-${index}"]`)?.focus({ preventScroll: true })
      }),
    onOrder: (index, order) => void guard(async () => show(await api.order(detail!.id, index, order))),
    onFix: (edits) =>
      guard(async () => {
        let still = 0
        for (const e of edits) if (!(await api.fix(detail!.id, e.line, e.values)).ok) still++
        await refresh()
        if (still) say(still === 1 ? 'That one still can’t be read — the reason is under it.' : `${still} of those still can’t be read.`, true)
      }),
    onUnfix: (line) =>
      void guard(async () => {
        await api.unfix(detail!.id, line)
        await refresh()
      }),
    onCommit: () =>
      void guard(async () => {
        setBusy(true)
        try {
          const first = !detail!.rows.some((r) => r.status === 'new' || r.status === 'joined')
          const r = await api.commit(detail!.id)
          play('commit')
          await refresh()
          if (!r.added && !r.changed) say('Nothing new: everyone there was already in your book.')
          if (first) window.scrollTo({ top: 0, behavior: 'smooth' })
        } finally {
          setBusy(false)
        }
      }),
    onUndo: () => void askUndo(detail!.id, detail!.name),
    onBook: () => go('book'),
    onAnother: () => go('start'),
  }

  return (
    <>
      <header class="top">
        <button class="brand" onClick={() => go('start')} aria-label="Foxglove, start">
          <Logo />
        </button>
        <nav>
          <button class={view === 'start' ? 'on' : ''} data-film="nav-start" onClick={() => go('start')}>
            <span class="long">Bring in a file</span>
            <span class="short">New file</span>
          </button>
          {detail && (
            <button class={view === 'import' ? 'on' : ''} data-film="nav-import" onClick={() => go('import', detail.id)}>
              <span class="long">This import</span>
              <span class="short">Import</span>
            </button>
          )}
          <button class={view === 'book' ? 'on' : ''} data-film="nav-book" onClick={() => go('book')}>
            <span class="long">Your book</span>
            <span class="short">Book</span> <span class="badge" data-film="book-count">
              <Count to={bookSize} />
            </span>
          </button>
          <button class={view === 'history' ? 'on' : ''} data-film="nav-history" onClick={() => go('history')}>
            <span class="long">Past imports</span>
            <span class="short">Past</span>
          </button>
        </nav>
        <button
          class="mute"
          aria-label={muted ? 'Turn sounds on' : 'Turn sounds off'}
          title={muted ? 'Sounds are off' : 'Sounds are on'}
          onClick={() => {
            setMuted(!muted)
            setMute(!muted)
          }}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <path d="M4 9h4l5-4v14l-5-4H4z" />
            {muted ? <path d="m17 9 5 6m0-6-5 6" /> : <path d="M17 8.5a5 5 0 0 1 0 7M19.5 6a9 9 0 0 1 0 12" />}
          </svg>
        </button>
      </header>

      {view === 'start' && <Start onPick={pick} busy={reading} over={over} bookSize={bookSize} onBook={() => go('book')} />}
      {view === 'import' && detail && <ImportView key={detail.id} detail={detail} busy={busy} actions={actions} />}
      {view === 'book' && <BookPage currency={currency} onStart={() => go('start')} />}
      {view === 'history' && <History version={version} onOpen={openImport} onUndo={(i: ImportListItem) => void askUndo(i.id, i.name)} onStart={() => go('start')} />}

      {over && view !== 'start' && <div class="dropveil">Let go to read this file</div>}

      {confirm && (
        <div class="veil" onClick={(e) => e.target === e.currentTarget && setConfirm(null)}>
          <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="undo-title" data-film="dialog">
            <h2 id="undo-title">Take this import back?</h2>
            <p class="file">
              <span class="doc" />
              {confirm.name}
            </p>
            <div class="change">
              <div>
                <b>{num(confirm.removed)}</b>
                <span>{confirm.removed === 1 ? 'customer who was new will be removed' : 'customers who were new will be removed'}</span>
              </div>
              <div>
                <b>{num(confirm.restored)}</b>
                <span>{confirm.restored === 1 ? 'will be put back as they were' : 'will be put back as they were'}</span>
              </div>
              <div>
                <b>
                  {num(confirm.before)} → {num(confirm.after)}
                </b>
                <span>customers in your book</span>
              </div>
            </div>
            {confirm.kept > 0 && (
              <p class="kept">
                {plural(confirm.kept, 'customer')} from this file {confirm.kept === 1 ? 'was' : 'were'} also brought in by another list, so {confirm.kept === 1 ? 'they stay' : 'they stay'}, exactly as they are.
              </p>
            )}
            <div class="buttons">
              <button class="secondary" onClick={() => setConfirm(null)}>
                Keep them
              </button>
              <button class="danger" data-film="confirm-undo" onClick={() => void doUndo()}>
                Take it back
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div class={`toast ${toast.bad ? 'bad' : ''}`} role="status" key={toast.id}>
          {toast.text}
        </div>
      )}
    </>
  )
}
