import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Landmark,
  BookOpen,
  Scale,
  Link2,
  Inbox,
  Flag,
  Search,
  History,
  Keyboard,
  CloudCheck,
  Undo2,
  CalendarDays,
  ArrowUpRight,
  Plus,
  X,
  FileText,
  CircleCheck,
} from 'lucide-react'
import './style.css'
import {
  initialize,
  derive,
  restore,
  storeKey,
  film,
  DATA,
  bank,
  books,
  R,
  proof,
  num,
  money,
  key,
  ids,
} from './model'
import { Context, IconBtn, Record, Explorer, Money } from './ui'
import { Review } from './review'
import { Matched, Group, Editor, Note, Batch, HistoryPanel, Help } from './actions'
import { Balance, Report, Owner } from './reports'
import { play } from './film'
const names = ['Review', 'Matched', 'Balance', 'Report']
const titles = ['Review queue', 'Matched lines', 'Balance proof', 'Accountant’s report', 'Owner alert']
function Brand() {
  return (
    <span className="brand">
      <svg
        viewBox="0 0 44 42"
        width="44"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 11 22 20 40 11V30L22 39 4 30ZM22 20v19M9 6l13 7 13-7M15 2l7 4 7-4M9 19l8 4m-8 1 8 4m10-5 8-4m-8 9 8-4" />
      </svg>
      Tern Street Bindery
    </span>
  )
}
const initial = { q: '', filter: 'All types', sort: 'Largest first', tab: 0, selected: '' }
const popup = {
  edit: Editor,
  group: Group,
  note: Note,
  batch: Batch,
  help: Help,
  history: HistoryPanel,
  line: Record,
  lines: Explorer,
}
function Desk() {
  const [page, setPage] = useState(0),
    [queue, setQueue] = useState(initial),
    [stack, stackSet] = useState([]),
    [db, save] = useState(restore),
    [toast, toastSet] = useState(null),
    timer = useRef(),
    [persisted, persist] = useState(true)
  const m = React.useMemo(() => derive(db), [db]),
    p = React.useMemo(() => proof(m), [m])
  const modal = stack.at(-1)
  function notify(label, undo = false) {
    clearTimeout(timer.current)
    toastSet({ label, undo })
    timer.current = setTimeout(() => toastSet(null), 3300)
  }
  function commit(next) {
    save(next)
    if (!film)
      try {
        localStorage.setItem(storeKey(), JSON.stringify(next))
        persist(true)
      } catch (e) {
        persist(false)
      }
  }
  function act(action) {
    let events = db.events.slice(0, db.pos)
    events.push({ ...action, time: Date.now() })
    commit({ events, pos: events.length })
    notify(action.label, true)
    document.activeElement?.blur()
  }
  function travel(dir) {
    let pos = db.pos + dir
    if (pos >= 0 && pos <= db.events.length) {
      commit({ ...db, pos })
      notify((dir < 0 ? 'Undid · ' : 'Redid · ') + db.events[Math.min(pos, db.pos)].label)
    }
  }
  function navigate(i) {
    stackSet([])
    setPage(i)
    window.scrollTo(0, 0)
  }
  function show(name, props = {}) {
    if (name === 'owner') navigate(4)
    else stackSet((s) => [...s, { name, ...props }])
  }
  function back() {
    stackSet((s) => s.slice(0, -1))
  }
  const done = () => stackSet([])
  const inspect = (id) => show('line', { id })
  const browse = (heading, lines, desc, value) => show('lines', { heading, lines, desc, value })
  const edit = (g) => show('edit', { g })
  const note = (g) => show('note', { g, k: key(g) })
  const jump = (g) => {
    if (m.linked.has(ids(g)[0])) show('group', { g })
    else {
      navigate(0)
      setQueue({ ...initial, selected: key(g), tab: g.id ? (m.held.has(g.id) ? 2 : 1) : 0 })
    }
  }
  useEffect(() => {
    function keys(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        show('lines')
        return
      }
      if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return
      if (!modal) {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault()
          travel(e.shiftKey ? 1 : -1)
          return
        }
        if (e.ctrlKey || e.metaKey || e.altKey) return
        if (e.key === '/') {
          e.preventDefault()
          show('lines')
        }
        if (e.key === '?') show('help')
        if (e.key === 'm') {
          e.preventDefault()
          edit()
        }
        if (e.key === 'h') show('history')
        if (['1', '2', '3', '4', '5'].includes(e.key)) navigate(+e.key - 1)
        if (e.key === 'Escape' && page === 4) navigate(0)
      }
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  })
  useEffect(() => {
    if (film) play()
  }, [])
  const percent = Math.round((100 * m.linked.size) / (bank.length + books.length))
  const views = [Review, Matched, Balance, Report, Owner],
    View = views[page]
  return (
    <Context.Provider
      value={{
        db,
        m,
        p,
        modal,
        notify,
        act,
        travel,
        navigate,
        show,
        back,
        done,
        inspect,
        browse,
        edit,
        note,
        jump,
      }}
    >
      <nav>
        <div className="shell">
          <Brand />
          <div className="nav-items">
            {names.map((name, i) => {
              let Icon = [Inbox, Link2, Scale, FileText][i]
              return (
                <button key={name} data-nav={i} className={page === i ? 'active' : ''} onClick={() => navigate(i)}>
                  <Icon />
                  {name}
                </button>
              )
            })}
          </div>
          <div className="nav-end">
            <button
              className={'alert-btn ' + (page === 4 ? 'active' : '')}
              onClick={() => navigate(4)}
              data-nav="4"
            >
              <Flag />
              Owner alert<span>{DATA.owners.length}</span>
            </button>
            <div className="sep" />
            <IconBtn title="Search all lines · /" icon={Search} onClick={() => show('lines')} />
            <IconBtn title="History & undo · H" icon={History} onClick={() => show('history')} />
            <IconBtn title="Keyboard shortcuts · ?" icon={Keyboard} onClick={() => show('help')} />
          </div>
        </div>
      </nav>
      <main className={'shell page-' + page}>
        <div className="hero">
          <div className="heading">
            <div className="period">
              <CalendarDays />
              Jan 1 – Dec 31, {DATA.year}
            </div>
            <h1>{titles[page]}</h1>
          </div>
          <img src="bindery.svg" alt="" className="art" />
          <div className="balances">
            {[
              [Landmark, 'Bank balance', p.endBank],
              [BookOpen, 'Books balance', p.endBooks],
              [Scale, 'Difference', p.gap],
            ].map(([Icon, label, v], i) => (
              <button
                key={label}
                onClick={() =>
                  page === 2
                    ? browse(
                        label,
                        i === 2 ? Object.keys(R) : i === 0 ? bank : books,
                        i === 2
                          ? 'Bank less books, including the opening difference.'
                          : 'Includes opening balance of ' + money(i === 0 ? DATA.opening : DATA.bookOpening),
                        v,
                      )
                    : navigate(2)
                }
              >
                <small>
                  <Icon />
                  {label}
                  <ArrowUpRight />
                </small>
                <Money c={v} />
              </button>
            ))}
          </div>
        </div>
        <View queue={queue} setQueue={setQueue} />
        <div className="status">
          <button onClick={() => browse('Matched lines', [...m.linked.keys()])}>
            <span className="track">
              <i style={{ width: percent + '%' }} />
            </span>
            <b>{percent}% matched</b> · {num(m.linked.size)} of {num(bank.length + books.length)} lines
          </button>
          <span className="grow" />
          <button onClick={() => edit()}>
            <Plus />
            New match <kbd>M</kbd>
          </button>
          <button onClick={() => show('help')}>
            <Keyboard />
            Shortcuts <kbd>?</kbd>
          </button>
          <span className={'saved ' + (!persisted ? 'fail' : '')}>
            <CloudCheck />
            {film ? 'Demo · no changes saved' : persisted ? 'Saved locally' : 'Save failed'}
          </span>
        </div>
      </main>
      {stack.map(({ name, ...props }, i) => {
        let Popup = popup[name]
        return <Popup key={i + '-' + name} {...props} />
      })}
      {toast && !modal && (
        <div className="toast" role="status">
          <CircleCheck />
          {toast.label}
          {toast.undo && (
            <button onClick={() => travel(-1)}>
              <Undo2 />
              Undo
            </button>
          )}
          <IconBtn title="Dismiss" icon={X} onClick={() => toastSet(null)} />
        </div>
      )}
    </Context.Provider>
  )
}
async function start() {
  const data = await (await fetch('year.json')).json()
  initialize(data)
  createRoot(document.getElementById('root')).render(<Desk />)
}
start()
