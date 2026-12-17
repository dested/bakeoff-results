import { play } from './film'
import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUp,
  Upload,
  BookUser,
  History,
  CircleHelp,
  FileUp,
  Check,
  LoaderCircle,
  Undo2,
  UsersRound,
  ClipboardCheck,
  X,
  ArrowRight,
  FileSpreadsheet,
  ChevronRight,
  Columns3,
  AlertCircle,
  Merge,
} from 'lucide-react'
import { api, film, Customer, Summary, Batch, num, stamp, matches, missing, sampleFile } from './data'
import './styles.css'

type Page = 'upload' | 'review' | 'book' | 'history' | 'finish'
import { Tab, Patch, Dialog, People, SearchBox, Totals, Columns } from './people'
import { Waiting, Drafts } from './fix'
type Modal = 'help' | 'commit' | 'undo' | 'abandon' | null
const nav = [
  ['upload', 'Import', FileUp],
  ['book', 'Customer book', BookUser],
  ['history', 'Import history', History],
] as const

function Steps({ step }: { step: number }) {
  return (
    <div className="steps">
      {['Upload', 'Review', 'Finish'].map((s, i) => (
        <React.Fragment key={i}>
          {i > 0 && <i />}
          <span className={i === step ? 'current' : i < step ? 'passed' : ''}>
            <b>{i < step ? <Check size={15} strokeWidth={3} /> : i + 1}</b>
            {s}
          </span>
        </React.Fragment>
      ))}
    </div>
  )
}
const benefits = [
  [ClipboardCheck, 'Check before importing', 'Preview your customers and fix any issues in one place.'],
  [UsersRound, 'No duplicate customers', 'Matching customers are joined, keeping the latest details.'],
  [Undo2, 'Undo anytime', 'Take back an entire import, even after you’ve left this page.'],
] as const

function UploadPage({ load, drag, busy }: { load: (file: File) => void; drag: boolean; busy: boolean }) {
  const el = useRef<HTMLInputElement>(null)
  return (
    <div className="intro fade">
      <div className="heading">
        <h1>Import customers</h1>
        <Steps step={0} />
      </div>
      <section
        className={'drop ' + (drag ? 'dragging' : '')}
        onClick={() => !busy && el.current?.click()}
        data-film="drop"
      >
        <div className="landscape" />
        <div className="paper" />
        <input
          hidden
          ref={el}
          type="file"
          accept=".csv,.tsv,.txt,.tab,text/csv,text/plain"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) load(f)
            e.target.value = ''
          }}
        />
        <div className="dropcontent">
          <h2>{busy ? 'Reading your file…' : drag ? 'Let go to preview' : 'Drop your file here'}</h2>
          <p>{busy ? 'Looking for your customers' : 'CSV, TSV or TXT files'}</p>
          <button className="btn primary large" disabled={busy}>
            {busy ? <LoaderCircle className="spin" /> : <Upload />} Choose file
          </button>
        </div>
      </section>
      <div className="sample">
        No file handy?{' '}
        <button className="link" onClick={async () => load(await sampleFile())}>
          Try a sample file <ArrowRight size={16} />
        </button>
      </div>
      <div className="benefits">
        {benefits.map(([Icon, title, desc], i) => (
          <article key={title}>
            <div className={'coin c' + i}>
              <Icon size={26} />
            </div>
            <div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}

function Empty({
  icon: Icon,
  title,
  text,
  pick,
}: {
  icon: typeof History
  title: string
  text: string
  pick: () => void
}) {
  return (
    <div className="panel nobody">
      <div className="coin">
        <Icon />
      </div>
      <h2>{title}</h2>
      <p>{text}</p>
      <button className="btn primary" onClick={pick}>
        <FileUp />
        Import customers
      </button>
    </div>
  )
}

function App() {
  const [scrolled, scroll] = useState(false)
  useEffect(() => {
    const report = () => scroll(window.scrollY > 380)
    window.addEventListener('scroll', report, { passive: true })
    return () => window.removeEventListener('scroll', report)
  }, [])
  const [page, setPage] = useState<Page>('upload'),
    [tab, setTab] = useState<Tab>('all')
  const [batch, setBatch] = useState<Batch | null>(null),
    [book, setBook] = useState<Customer[]>([])
  const [history, setHistory] = useState<Summary[]>([]),
    [total, setTotal] = useState(0)
  const [modal, setModal] = useState<Modal>(null),
    [drag, setDrag] = useState(false)
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState('')
  const refresh = async () => {
    const json = await api('imports')
    setHistory(json.history)
    setTotal(json.total)
  }
  useEffect(() => {
    refresh()
  }, [])
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(''), 3300)
    return () => clearTimeout(t)
  }, [notice])
  function go(p: Page) {
    setPage(p)
    setModal(null)
    window.scrollTo(0, 0)
    setError('')
  }
  async function task(fn: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const fetchBatch = async (id: string) => {
    const b: Batch = await api('imports/' + id + '/view')
    setBatch(b)
    return b
  }
  async function open(id: string, view?: Tab) {
    const b = await fetchBatch(id)
    setTab(view || 'all')
    go(b.undone || (!view && b.committed) ? 'finish' : 'review')
  }
  function load(file: File) {
    task(async () => {
      if (/\.(xlsx?|numbers|pdf|ods)$/i.test(file.name))
        throw new Error('Save this spreadsheet as CSV first, then drop the CSV here.')
      const { id } = await api('imports?name=' + encodeURIComponent(file.name), 'POST', file)
      await open(id)
      await refresh()
    })
  }
  function navigate(target: Page) {
    task(async () => {
      if (target === 'book') setBook(await api('book'))

      if (target === 'upload') setBatch(null)
      await refresh()
      go(target)
    })
  }
  useEffect(() => {
    const over = (e: DragEvent) => {
      e.preventDefault()
      if (page === 'upload' && !busy) setDrag(true)
    }
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) setDrag(false)
    }
    const drop = (e: DragEvent) => {
      e.preventDefault()
      setDrag(false)
      const files = e.dataTransfer?.files
      if (files?.length === 1 && page === 'upload') load(files[0])
      else
        setError(
          files?.length === 1
            ? 'Open Import to start a new file.'
            : 'Choose one customer file at a time.',
        )
    }
    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', drop)
    }
  }, [page, busy])
  const b = batch
  const [drafts, update] = useState<Drafts>({})
  useEffect(() => update({}), [b?.id])
  const unsaved = Object.values(drafts)
  function saveDrafts() {
    const changes: Record<number, Record<string, string>> = {}
    for (const { line, field, value } of unsaved) {
      changes[line] ??= {}
      changes[line][field] = value
    }
    choose('waiting')
    patch(changes)
  }
  const [search, setSearch] = useState('')
  useEffect(() => setSearch(''), [tab, page])
  const patch: Patch = (changes, after) =>
    task(async () => {
      if (!b) return
      await api('imports/' + b.id + '/rows', 'PATCH', changes)
      const next = await fetchBatch(b.id)
      update((current) =>
        Object.fromEntries(
          Object.entries(current).filter(([id, edit]) => {
            const group = changes[edit.line]
            const source = id.split('-')[1]
            return (
              (!group || !(edit.field in group || source in group)) &&
              next.people.some((p) => p.line === edit.line && p.issues.some((i) => i.field === source))
            )
          }),
        ),
      )
      after?.()
      if (next.counts.waiting >= b.counts.waiting && tab === 'waiting')
        setNotice('Changes saved. Check the remaining issues.')
      if (!missing(next) && tab === 'waiting') window.scrollTo({ top: 0, behavior: 'smooth' })
      await refresh()
    })
  function remap(mapping: string[], order?: string) {
    if (!b) return
    task(async () => {
      await api('imports/' + b.id + '/columns', 'PATCH', { fields: mapping, order })
      await fetchBatch(b.id)
      await refresh()
    })
  }
  function commit() {
    if (!b) return
    task(async () => {
      await api('imports/' + b.id + '/commit', 'POST')
      await refresh()
      await fetchBatch(b.id)
      go('finish')
    })
  }
  function undo() {
    if (!b) return
    task(async () => {
      await api('imports/' + b.id + '/undo', 'POST')
      await refresh()
      await fetchBatch(b.id)
      go('finish')
    })
  }
  function resume(id: string, tab?: Tab) {
    task(() => open(id, tab))
  }
  const tabs = [
    ['all', 'Customers', UsersRound, b?.rows],
    ['columns', 'Columns', Columns3, b?.columns.length],
    ['matches', 'Matches', Merge, b && matches(b)],
    ['waiting', 'Waiting', AlertCircle, b && missing(b)],
  ] as const
  const choose = (t: Tab) => {
    setTab(t)
    setSearch('')
  }
  const pick = () => navigate('upload')
  const filtered =
    b?.people.filter(
      (r) =>
        tab === 'all' ||
        tab === r.state ||
        (tab === 'matches' && ['changed', 'joined', 'same'].includes(r.state)) ||
        (tab === 'joined' && r.state === 'same'),
    ) || []
  const newCount = b?.plan.added || 0,
    changedCount = b?.plan.changed || 0
  const actions = (
    <div className="actions">
      <button className="btn" onClick={() => setModal(null)}>
        Cancel
      </button>
      <button
        className={'btn ' + (modal === 'undo' ? 'danger' : 'primary')}
        data-film="confirm"
        disabled={busy}
        onClick={modal === 'undo' ? undo : commit}
      >
        {modal === 'undo' ? (
          <>
            <Undo2 /> Undo import
          </>
        ) : (
          <>
            <Check /> Confirm import
          </>
        )}
      </button>
    </div>
  )
  const active = page === 'review' || page === 'finish' ? 'upload' : page
  return (
    <>
      <header>
        <div className="bar">
          <button className="brand" onClick={() => navigate('upload')}>
            <img src="/fox.svg" alt="" />
            Foxglove
          </button>
          <nav>
            {nav.map(([p, title, Icon]) => (
              <button
                key={p}
                data-film={p}
                className={active === p ? 'active' : ''}
                onClick={() => {
                  if (p !== active || (p === 'upload' && page !== 'upload')) navigate(p)
                }}
              >
                <Icon />
                {title}
                {p === 'book' && total > 0 && <small>{num(total)}</small>}
              </button>
            ))}
          </nav>
          <button className="help" onClick={() => setModal('help')}>
            <CircleHelp /> Help
          </button>
        </div>
      </header>
      <main className={page}>
        {page === 'upload' && <UploadPage load={load} drag={drag} busy={busy} />}
        {page === 'review' && b && (
          <>
            <div className="heading">
              <h1>Review customers</h1>
              <Steps step={1} />
            </div>
            <div className="filemeta">
              <FileSpreadsheet size={19} />
              <strong>{b.name}</strong>
              <i /> {num(b.rows)} rows
              <button className="link" onClick={b.committed ? () => go('finish') : pick}>
                {b.committed ? 'View receipt' : 'Change file'}
              </button>
            </div>
            <div className="summary panel">
              <Totals b={b} choose={choose} />
              <div className="continue">
                {unsaved.length > 0 ? (
                  <button className="btn primary" disabled={busy} onClick={saveDrafts}>
                    <Check /> Save {unsaved.length === 1 ? '1 edit' : unsaved.length + ' edits'}
                  </button>
                ) : b.pending > 0 ? (
                  <button className="btn primary" data-film="import" onClick={() => setModal('commit')}>
                    Import {num(b.pending)} {b.pending === 1 ? 'row' : 'rows'} <ArrowRight />
                  </button>
                ) : (
                  <button
                    className="btn primary"
                    onClick={() => (missing(b) ? choose('waiting') : go('finish'))}
                  >
                    {missing(b) ? 'Fix waiting rows' : 'View receipt'}
                    <ArrowRight />
                  </button>
                )}
                <small>
                  {unsaved.length
                    ? 'Save to recheck these rows'
                    : b.done
                      ? num(b.done) + ' rows already imported'
                      : missing(b)
                        ? num(missing(b)) + (missing(b) === 1 ? ' row will wait' : ' rows will wait')
                        : 'All rows ready'}
                </small>
              </div>
            </div>
            <div className="tools">
              <div className="tabs">
                {tabs.map(([id, name, Icon, count]) => (
                  <button
                    key={id}
                    data-film={'tab-' + id}
                    className={
                      (id === tab ||
                      (id === 'matches' && ['joined', 'changed'].includes(tab)) ||
                      (id === 'all' && tab === 'added')
                        ? 'on '
                        : '') + id
                    }
                    onClick={() => choose(id)}
                  >
                    <Icon />
                    {name}
                    <small>{num(count || 0)}</small>
                  </button>
                ))}
              </div>
              {tab !== 'columns' && tab !== 'waiting' && <SearchBox value={search} set={setSearch} />}
            </div>
            {['added', 'changed', 'joined'].includes(tab) && (
              <div className="subrow">
                <p>
                  Showing{' '}
                  {tab === 'added'
                    ? 'new customers'
                    : tab === 'joined'
                      ? 'joined rows'
                      : 'updates to existing customers'}{' '}
                  only.
                </p>
                <button className="link" onClick={() => choose('all')}>
                  View all customers <X />
                </button>
              </div>
            )}
            {tab === 'columns' ? (
              <Columns b={b} update={remap} />
            ) : tab === 'waiting' ? (
              <Waiting b={b} patch={patch} drafts={drafts} update={update} />
            ) : (
              <People key={tab} {...{ tab, search, setSearch, patch }} batch={b} rows={filtered} />
            )}
          </>
        )}
        {page === 'book' && (
          <>
            <div className="heading">
              <h1>Customer book</h1>
              <button className="btn primary" onClick={pick}>
                <FileUp />
                Import customers
              </button>
            </div>
            {book.length ? (
              <>
                <div className="subrow">
                  <h3>
                    {num(book.length)} {book.length === 1 ? 'customer' : 'customers'}
                  </h3>
                  <SearchBox value={search} set={setSearch} />
                </div>
                <People
                  {...{ search, setSearch }}
                  rows={book.map((data, i) => ({
                    line: i + 1,
                    data,
                    done: true,
                    issues: [],
                    state: 'added',
                    edited: false,
                    aligned: null,
                  }))}
                />
              </>
            ) : (
              <Empty
                icon={BookUser}
                title="Your book is empty"
                text="Import a customer file and everyone you add will appear here."
                pick={pick}
              />
            )}
          </>
        )}
        {page === 'history' && (
          <>
            <div className="heading">
              <h1>Import history</h1>
              <button className="btn primary" onClick={pick}>
                <FileUp />
                New import
              </button>
            </div>
            {history.length ? (
              <div className="panel historylist fade">
                {history.map((h) => (
                  <article key={h.id} className={h.undone ? 'undone' : ''}>
                    <div className="coin">
                      <FileSpreadsheet />
                    </div>
                    <div className="histname">
                      <strong>{h.name}</strong>
                      <small>
                        {stamp(h.committed || h.created)} · {num(h.rows)} rows
                      </small>
                    </div>
                    <div className="histsummary">
                      {h.undone
                        ? 'Import undone'
                        : !h.committed
                          ? 'Preview only'
                          : num(h.done) + ' imported'}
                      {!h.undone && !!missing(h) && (
                        <button className="status waiting" onClick={() => resume(h.id, 'waiting')}>
                          {missing(h)} waiting
                        </button>
                      )}
                    </div>
                    {!h.undone && h.committed && (
                      <button
                        className="link"
                        data-film="history-undo"
                        onClick={() =>
                          task(async () => {
                            await fetchBatch(h.id)
                            setModal('undo')
                          })
                        }
                      >
                        <Undo2 /> Undo
                      </button>
                    )}
                    <button className="btn" data-film="history-open" onClick={() => resume(h.id)}>
                      {h.undone || h.committed ? 'Details' : 'Resume'}
                      <ChevronRight />
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <Empty
                icon={History}
                title="No imports yet"
                text="Come back here to resume a file or take back an import."
                pick={pick}
              />
            )}
          </>
        )}
        {page === 'finish' && b && (
          <div className="fade">
            <div className="heading">
              <h1>
                {b.undone
                  ? 'Import undone'
                  : missing(b) || b.pending
                    ? 'Ready rows imported'
                    : 'Import complete'}
              </h1>
              <Steps step={2} />
            </div>
            <div className="receipt panel">
              <div className="scene">
                <div className="landscape" />
                <div className="paper" />
                <div className="finishtext">
                  <div className={'seal' + (b.undone ? ' rewind' : '')}>
                    {b.undone ? <Undo2 /> : <Check />}
                  </div>
                  <h2>
                    {b.undone
                      ? 'Your book is restored'
                      : num(b.done) + ' of ' + num(b.rows) + ' rows imported'}
                  </h2>
                  <p>{b.name}</p>
                </div>
              </div>
              {b.undone ? (
                <p className="restored">
                  {num(b.reversal.added || 0)} {b.reversal.added === 1 ? 'addition' : 'additions'} and{' '}
                  {num(b.reversal.changed || 0)} {b.reversal.changed === 1 ? 'update' : 'updates'} taken
                  back.
                  <br />
                  Your book now has {num(total)} {total === 1 ? 'customer' : 'customers'}.
                </p>
              ) : (
                <>
                  <Totals b={{ ...b, counts: b.receipt }} done />
                  {!!b.pending && <p>{num(b.pending)} corrected rows still need to be imported.</p>}
                  <div className="receipt-actions">
                    {missing(b) || b.pending ? (
                      <>
                        <button className="btn" onClick={() => navigate('book')}>
                          View customer book
                        </button>
                        <button
                          className="btn primary"
                          data-film="fix-remaining"
                          onClick={() => resume(b.id, 'waiting')}
                        >
                          {!missing(b)
                            ? 'Review corrections'
                            : 'Fix ' +
                              num(missing(b)) +
                              ' waiting ' +
                              (missing(b) === 1 ? 'row' : 'rows')}
                          <ArrowRight />
                        </button>
                      </>
                    ) : (
                      <>
                        <button className="btn" onClick={pick}>
                          Import another file
                        </button>
                        <button
                          className="btn primary"
                          data-film="view-book"
                          onClick={() => navigate('book')}
                        >
                          View customer book
                          <ArrowRight />
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
              {b.undone && (
                <div className="receipt-actions">
                  <button className="btn" onClick={() => navigate('book')}>
                    View customer book
                  </button>
                  <button className="btn primary" onClick={pick}>
                    Import another file
                    <ArrowRight />
                  </button>
                </div>
              )}
            </div>
            {!b.undone && (
              <div className="after">
                <span>
                  <History size={19} /> This file is saved in{' '}
                  <button className="link" onClick={() => navigate('history')}>
                    Import history
                  </button>
                </span>
                <span>
                  <button className="link" onClick={() => resume(b.id, 'all')}>
                    Review file
                  </button>{' '}
                  <i />{' '}
                  <button className="link" data-film="undo" onClick={() => setModal('undo')}>
                    <Undo2 />
                    Undo import
                  </button>
                </span>
              </div>
            )}
          </div>
        )}
        {modal === 'help' && (
          <Dialog title="Import help" close={() => setModal(null)}>
            <div className="coin">
              <CircleHelp />
            </div>
            <h2>Import help</h2>
            <div className="guide">
              <h3>Start with a customer list</h3>
              <p>
                Export your spreadsheet or till report as CSV or tab-separated text. Each person needs a
                name and either an email or a phone number.
              </p>
              <h3>Check the preview</h3>
              <p>
                Open Columns to change a match. Anything marked “Keep as extra” appears on the customer’s
                page. Click any name to see the full details.
              </p>
              <h3>How are customers matched?</h3>
              <p>
                We look for the same name and email, or the same name and phone when there’s no email.
                Later rows replace earlier details where filled. Empty cells leave existing details
                alone.
              </p>
              <h3>Work at your own pace</h3>
              <p>
                Import ready rows now. Reopen a file in Import history to fix waiting rows, finish the
                import or undo it.
              </p>
            </div>
          </Dialog>
        )}
        {modal === 'commit' && b && b.pending > 0 && (
          <Dialog title="Confirm import" close={() => setModal(null)}>
            <div className="coin">
              <BookUser />
            </div>
            <h2>
              Import {num(b.pending)} {b.pending === 1 ? 'row' : 'rows'}?
            </h2>
            <p className="filename">{b.name}</p>
            <dl className="receiptlines">
              <div>
                <dt>New customers</dt>
                <dd>{num(newCount)}</dd>
              </div>
              <div>
                <dt>Existing customers updated</dt>
                <dd>{num(changedCount)}</dd>
              </div>
              <div>
                <dt>Joined with matching customers</dt>
                <dd>{num(b.pending - newCount - changedCount)}</dd>
              </div>
              {!!b.done && (
                <div>
                  <dt>Already imported</dt>
                  <dd>{num(b.done)}</dd>
                </div>
              )}
              <div>
                <dt>Waiting for fixes</dt>
                <dd>{num(missing(b))}</dd>
              </div>
              <div>
                <dt>Total rows in file</dt>
                <dd>{num(b.rows)}</dd>
              </div>
            </dl>
            <div className="hint">
              <Undo2 size={19} />
              Undo this import anytime from Import history.
            </div>
            {actions}
          </Dialog>
        )}
        {modal === 'undo' && b && (
          <Dialog title="Undo import" close={() => setModal(null)}>
            <div className="coin c1">
              <Undo2 />
            </div>
            <h2>Undo this import?</h2>
            <p className="filename">{b.name}</p>
            <p>This takes back all {num(b.done)} imported rows, including any corrections.</p>
            <dl className="receiptlines">
              <div>
                <dt>Customers removed</dt>
                <dd>{num(b.reversal.added || 0)}</dd>
              </div>
              <div>
                <dt>Customers restored</dt>
                <dd>{num(b.reversal.changed || 0)}</dd>
              </div>
            </dl>
            <p>
              New entries will be removed and earlier details restored. Changes from other files will
              stay.
            </p>
            {actions}
          </Dialog>
        )}
      </main>
      {scrolled && (
        <button className="backtop btn" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <ArrowUp /> Back to top
        </button>
      )}
      {notice && (
        <div className="toast" role="status">
          <Check /> {notice}
        </div>
      )}
      {error && (
        <div className="toast error" role="alert">
          {error}
          <button onClick={() => setError('')}>
            <X />
          </button>
        </div>
      )}
    </>
  )
}
createRoot(document.querySelector('#root')!).render(<App />)
if (film) requestAnimationFrame(() => play())
