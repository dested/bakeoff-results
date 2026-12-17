import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  LayoutDashboard,
  Files,
  Users,
  Wallet,
  ChartNoAxesCombined,
  History,
  Bookmark,
  Plus,
  ChevronRight,
  ChevronsUpDown,
  ArrowRight,
  Search,
  Keyboard,
  Bell,
  PanelLeft,
  CheckCircle2,
  LogOut,
  X,
  RefreshCw,
} from 'lucide-react'
import {
  Context,
  useApp,
  api,
  date,
  usd,
  cap,
  Avatar,
  Modal,
  Alert,
  Empty,
  SearchBox,
  Field,
  Actions,
  film,
  match,
  norm,
  isOpen,
  overdue,
  due,
  unassigned,
  flags,
  sort,
  lossName,
  ClaimLabel,
  offices,
} from './common'
import { Lake as Artwork } from './lake'
import { Dashboard, Reports } from './dashboard'
import { List, Customer, Activity } from './lists'
import { Claim, Editor } from './claim'
import { play } from './film'
import './style.css'

const Lake = React.memo(Artwork)

const nav = {
  home: ['Overview', LayoutDashboard],
  claims: ['Claims', Files],
  customers: ['Customers', Users],
  payments: ['Payments', Wallet],
  reports: ['Reports', ChartNoAxesCombined],
  activity: ['Activity log', History],
}
const indexes = (rows) => Object.fromEntries(rows.map((x) => [x.id, x]))
const routes = () => {
  try {
    return JSON.parse(decodeURIComponent(location.hash.slice(1)))
  } catch {
    return { page: 'home' }
  }
}
function Brand() {
  return (
    <div className="brand">
      <img src="/mark.svg" alt="" />
      Harbor &amp; Pine
    </div>
  )
}
function SignIn({ info, sign, error }) {
  const [role, setRole] = useState('SUPERVISOR'),
    [q, setQ] = useState('')
  const rows =
    info?.people.filter(
      (p) => !p.left && (q ? match(p.name + p.login + p.team + p.role, q) : p.role === role),
    ) || []
  return (
    <main className="login">
      <section>
        <Lake bright />
        <Brand />
        <div className="caption">Claims workspace</div>
      </section>
      <article>
        <div>
          <h1>Sign in</h1>
          <p className="muted">Choose your name to open your workspace.</p>
          <SearchBox
            value={q}
            set={setQ}
            placeholder="Find a team member"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && rows.length) sign(rows[0])
            }}
          />
          <div className="tabs">
            {['SUPERVISOR', 'ADJUSTER', 'INTAKE', 'AUDITOR'].map((x) => (
              <button
                key={x}
                className={!q && role === x ? 'active' : ''}
                onClick={() => {
                  setQ('')
                  setRole(x)
                }}
              >
                {cap(x)}
              </button>
            ))}
          </div>
          <div className="roster">
            {error && <Alert>{error}</Alert>}
            {info && !rows.length && <Empty />}
            {rows.map((p) => (
              <button className="row gap14" key={p.login} onClick={() => sign(p)}>
                <Avatar name={p.name} size={42} />
                <div className="stack gap4 grow">
                  <strong>{p.name}</strong>
                  <small>
                    {cap(p.role)}
                    {p.team && ' · ' + p.team}
                  </small>
                </div>
                <ArrowRight />
              </button>
            ))}
          </div>
        </div>
      </article>
    </main>
  )
}

function Root() {
  const [info, setInfo] = useState(),
    [user, setUser] = useState(),
    [error, setError] = useState('')
  async function sign(p) {
    try {
      setError('')
      if (p) await api('session', 'POST', { userId: p.login })
      else await api('session', 'DELETE')
      history.replaceState(null, '', '/')
      setUser(p)
    } catch (e) {
      setError(e.message)
    }
  }
  useEffect(() => {
    ;(async () => {
      if (film) {
        await api('film', 'POST')
        history.replaceState(null, '', '/?film=1')
      }
      const data = await api('people')
      setInfo({ ...data, staff: Object.fromEntries(data.people.map((p) => [p.login, p])) })
      try {
        setUser(await api('me'))
      } catch (e) {
        if (e.status !== 401) throw e
      }
    })().catch((e) => setError(e.message))
  }, [])
  if (film && !user && !error) return null
  return user ? (
    <Workspace
      key={user.login}
      user={user}
      info={info}
      logout={() => sign(null)}
      restart={() => location.reload()}
    />
  ) : (
    <SignIn {...{ info, sign, error }} />
  )
}

function Workspace({ user, info, logout, restart }) {
  const [data, setData] = useState(),
    [dir, setDir] = useState(),
    [rev, setRev] = useState(0),
    [toast, setToast] = useState(''),
    [route, setRoute] = useState(routes),
    [modal, setModal] = useState(),
    [narrow, collapse] = useState(false)
  const [filters, setFilters] = useState({}),
    [queue, setQueue] = useState(''),
    [order, setOrder] = useState([])
  const key = 'hp-views-' + user.login
  const [views, setViews] = useState(() => (film ? [] : JSON.parse(localStorage.getItem(key) || '[]')))
  const saveViews = (v) => {
    if (!film) localStorage.setItem(key, JSON.stringify(v))
    setViews(v)
  }
  const toastRef = useRef(),
    main = useRef(),
    started = useRef(false),
    req = useRef(0)
  const notify = (msg) => {
    clearTimeout(toastRef.current)
    setToast(msg)
    toastRef.current = setTimeout(() => setToast(''), 3100)
  }
  const intake = user.role === 'INTAKE',
    sup = user.role === 'SUPERVISOR',
    audit = user.role === 'AUDITOR',
    adj = user.role === 'ADJUSTER',
    canCreate = intake || sup,
    editor = sup || adj
  const reload = useCallback(async () => {
    const id = ++req.current
    try {
      const [d, directory] = await Promise.all([api('workspace'), api('directory')])
      if (d.user.login !== user.login) return restart()
      if (id === req.current) {
        setData(d)
        setDir(directory)
        setRev((v) => v + 1)
      }
    } catch (e) {
      if (e.status === 401) restart()
      else notify(e.message)
    }
  }, [])
  useEffect(() => {
    reload()
    const onhash = () => {
      setRoute(routes())
      setModal(null)
    }
    window.addEventListener('hashchange', onhash)
    return () => window.removeEventListener('hashchange', onhash)
  }, [])
  useEffect(() => {
    if (data && film && !started.current) {
      started.current = true
      play()
    }
  }, [data])
  const { page = 'home', id } = route || {}
  useEffect(() => {
    main.current?.scrollTo(0, 0)
    document.title = (id || nav[page]?.[0] || 'Claims') + ' · Harbor & Pine'
    if (data && !id) main.current?.focus({ preventScroll: true })
  }, [page, id])
  const go = (page, options = {}) => {
    const r = { page, ...options }
    setModal(null)
    const hash = encodeURIComponent(JSON.stringify(r))
    if (location.hash.slice(1) === hash) setRoute(r)
    else location.hash = hash
  }
  const list = (p = 'claims', f = {}) => {
    setFilters((prev) => ({ ...prev, [p]: f }))
    go(p)
  }
  const open = (id, rows) => {
    if (rows) setOrder(rows.map((c) => c.id))
    go(page, { id })
  }
  const back = () => go(page)
  const show = (type, opts = {}) => setModal({ type, ...opts })
  const closeModal = () => setModal(null)
  const update = async (msg) => {
    closeModal()
    notify(msg)
    await reload()
  }
  useEffect(() => {
    const listener = (e) => {
      if (e.defaultPrevented || !data) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!modal) show('search')
        return
      }
      if (
        modal ||
        e.target.closest('input,select,textarea,[contenteditable],dialog') ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey
      )
        return
      if (e.key === '/') {
        e.preventDefault()
        show('search')
      }
      if (e.key === '?') {
        e.preventDefault()
        show('keys')
      }
      if (e.key === 'Escape' && id) back()
      if (e.key === 'n' && canCreate) {
        e.preventDefault()
        show('new')
      }
      if (e.key === 'f') {
        e.preventDefault()
        document.querySelector('[data-list-search]')?.focus()
      }
      if (e.key === 'r') reload()
    }
    document.addEventListener('keydown', listener)
    return () => document.removeEventListener('keydown', listener)
  })
  const state = useMemo(() => {
    if (!dir) return {}
    const customers = indexes(dir.customers),
      policies = indexes(dir.policies)
    for (const a of dir.customers) a.policies = []
    for (const p of dir.policies) customers[p.customerId].policies.push(p)
    for (const a of dir.customers) {
      a.query = norm(
        [
          a.id,
          a.name,
          a.phone,
          a.town,
          a.email,
          a.address,
          ...a.policies.flatMap((p) => [p.id, p.insured]),
        ].join(' '),
      )
    }
    for (const c of data.claims) {
      c.query = norm(
        [
          c.id,
          c.policyId,
          c.name,
          c.customerId,
          c.place,
          lossName[c.loss],
          c.story,
          info.staff[c.adjusterId]?.name,
          customers[c.customerId].phone,
        ].join(' '),
      )
    }
    const files = indexes(data.claims)
    for (const p of data.payments) p.c = files[p.claimId]
    return {
      ...info,
      ...data,
      files,
      policies,
      customers,
      dir,
      opened: data.claims.filter(isOpen),
      waiting: data.payments.filter((x) => x.status === 'waiting'),
    }
  }, [data, dir])
  if (!data) return <div className="empty">{toast || 'Opening workspace…'}</div>
  const { opened, waiting } = state
  const visible = Object.keys(nav).filter(
    (x) => !(intake && ['reports', 'activity', 'payments'].includes(x)) && !(adj && x === 'reports'),
  )
  const viewDefault = intake
    ? [
        ['Needs assignment', { tab: 'unassigned' }],
        ['Last 7 days', { recent: true }],
      ]
    : [
        ['Overdue claims', { tab: 'overdue' }],
        ['Ready for review', { tab: 'decided' }],
        ['Follow-ups', { tab: 'active', follow: true, sort: 'due', dir: 1 }],
        ...(adj
          ? []
          : [
              ['Unassigned', { tab: 'unassigned' }],
              ['Review exceptions', { tab: 'exceptions' }],
            ]),
      ]
  const value = {
    ...state,
    intake,
    adj,
    audit,
    sup,
    editor,
    canCreate,
    page,
    id,
    route,
    go,
    list,
    open,
    back,
    order,
    setOrder,
    rev,
    reload,
    show,
    modal,
    closeModal,
    update,
    notify,
    filters,
    setFilters,
    queue,
    setQueue,
    views,
    saveViews,
    logout,
  }
  const body = id ? (
    <Claim key={id} />
  ) : page === 'home' ? (
    <Dashboard />
  ) : page === 'reports' && !intake && !adj ? (
    <Reports />
  ) : page === 'activity' && !intake ? (
    <Activity />
  ) : (
    <List key={page} kind={visible.includes(page) ? page : 'claims'} />
  )
  return (
    <Context.Provider value={value}>
      <div className={'shell' + (narrow ? ' narrow' : '')}>
        <aside>
          <button className="home-mark" onClick={() => go('home')}>
            <Brand />
          </button>
          <div className="sidenav">
            <div className="navtitle">Workspace</div>
            {visible.map((k) => {
              const [name, Icon] = nav[k]
              return (
                <button
                  key={k}
                  data-nav={k}
                  title={name}
                  className={'navitem ' + (page === k ? 'active' : '')}
                  onClick={() => {
                    if (['claims', 'payments', 'customers'].includes(k)) list(k)
                    else go(k)
                  }}
                >
                  <Icon />
                  <span>{name}</span>
                  {k === 'payments' && waiting.length > 0 && <b>{waiting.length}</b>}
                </button>
              )
            })}
            <div className="views">
              <div className="navtitle between">
                Saved views
                <button
                  className="icon"
                  title="Save current list view"
                  onClick={() => {
                    show('save', {
                      kind: ['claims', 'payments', 'customers'].includes(page) ? page : 'claims',
                    })
                  }}
                >
                  <Plus />
                </button>
              </div>
              {viewDefault.map(([name, f]) => (
                <button key={name} className="navitem" onClick={() => list('claims', f)}>
                  <Bookmark />
                  {name}
                </button>
              ))}
              {views.map((v, i) => (
                <div key={i} className="row view">
                  <button className="navitem" title={v.name} onClick={() => list(v.kind, v.f)}>
                    <Bookmark />
                    <span>{v.name}</span>
                  </button>
                  <button
                    className="icon"
                    aria-label={'Remove ' + v.name}
                    onClick={() => show('remove', { i })}
                  >
                    <X />
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div className="scenery">
            <Lake />
          </div>
          <button className="profile row gap12" onClick={() => show('profile')} title="Account and sign out">
            <Avatar name={user.name} size={37} />
            <div className="grow stack gap4">
              <strong>{user.name}</strong>
              <small>{cap(user.role)}</small>
            </div>
            <ChevronsUpDown />
          </button>
        </aside>
        <div className="right">
          <header className="topbar row">
            <button className="icon" title="Toggle sidebar" onClick={() => collapse(!narrow)}>
              <PanelLeft />
            </button>
            <i className="divider" />
            <button className="crumb" onClick={() => go(page)}>
              {nav[page]?.[0]}
            </button>
            {id && (
              <>
                <ChevronRight size={15} />
                <strong>{id}</strong>
              </>
            )}
            <div className="grow" />
            <button className="searchbtn row gap10" onClick={() => show('search')}>
              <Search size={17} />
              <span>Search claims, customers, policies</span>
              <kbd>Ctrl K</kbd>
            </button>
            <button
              className="icon"
              title="Refresh workspace (R)"
              onClick={async () => {
                await reload()
                notify('Workspace refreshed')
              }}
            >
              <RefreshCw size={17} />
            </button>
            <button className="icon" title="Keyboard shortcuts (?)" onClick={() => show('keys')}>
              <Keyboard />
            </button>
            <button className="icon bell" title="Notifications" onClick={() => show('bell')}>
              <Bell />
              {opened.length > 0 && <b />}
            </button>
          </header>
          <main ref={main} tabIndex={-1}>
            <div className="page">{body}</div>
          </main>
        </div>
      </div>
      {modal &&
        (modal.type === 'customer' ? (
          <Customer />
        ) : ['search', 'bell', 'profile', 'keys', 'save', 'remove', 'people'].includes(modal.type) ? (
          <Utility />
        ) : (
          <Editor key={modal.type} />
        ))}
      {toast && (
        <div className="toast row gap10" role="status">
          <CheckCircle2 />
          {toast}
        </div>
      )}
    </Context.Provider>
  )
}
function Utility() {
  const {
    modal,
    closeModal,
    user,
    logout,
    files,
    dir,
    claims,
    opened,
    waiting,
    intake,
    sup,
    audit,
    show,
    open,
    list,
    filters,
    views,
    saveViews,
    notify,
    canCreate,
    staff,
  } = useApp()
  const [q, setQ] = useState(''),
    [index, setIndex] = useState(0)
  const type = modal.type
  if (type === 'save' || type === 'remove') {
    const save = type === 'save'
    return (
      <Modal title={save ? 'Save view' : 'Remove saved view'}>
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault()
            if (save && !q.trim()) return
            const v = save
              ? [
                  ...views,
                  { name: q.trim(), kind: modal.kind, f: { ...filters[modal.kind], page: 0, last: null } },
                ]
              : views.filter((_, i) => i !== modal.i)
            saveViews(v)
            closeModal()
            notify(save ? 'View saved' : 'View removed')
          }}
        >
          {save ? (
            <Field
              label="View name"
              hint={'Saves your current ' + modal.kind + ' search, filters and sort order on this device.'}
            >
              <input
                required
                maxLength={48}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="e.g. July storm claims"
              />
            </Field>
          ) : (
            <p>Remove “{views[modal.i].name}” from your sidebar?</p>
          )}
          <Actions submit={save ? 'Save view' : 'Remove'} />
        </form>
      </Modal>
    )
  }
  if (type === 'people')
    return (
      <Modal title="Staff directory" width={690}>
        <div className="pad">
          <SearchBox value={q} set={setQ} placeholder="Name, login, office or role" />
        </div>
        <div className="results">
          {Object.values(staff)
            .filter((p) => match([p.name, p.login, p.team, p.role].join(' '), q))
            .map((p) => (
              <div className="staffline row gap12" key={p.login}>
                <Avatar name={p.name} size={36} />
                <div className="stack gap4 grow">
                  <strong>
                    {p.name} · {p.login}
                  </strong>
                  <small>
                    {cap(p.role)} · {p.team || 'All offices'}
                  </small>
                </div>
                <div className="stack gap4 end">
                  <small>Started {date(p.started)}</small>
                  {p.left ? (
                    <span className="badge amber">Left {date(p.left)}</span>
                  ) : !intake && p.pays_up_to_usd ? (
                    <small>{usd(p.pays_up_to_usd * 100)} authority</small>
                  ) : null}
                </div>
              </div>
            ))}
        </div>
      </Modal>
    )
  if (type === 'profile')
    return (
      <Modal title="Your account" width={390}>
        <div className="form">
          <div className="row gap14">
            <Avatar name={user.name} size={50} />
            <div className="stack gap4">
              <h3>{user.name}</h3>
              <small>
                {cap(user.role)} · {user.team || 'All offices'}
              </small>
            </div>
          </div>
          {user.pays_up_to_usd && (
            <p>
              Payment authority <strong>{usd(user.pays_up_to_usd * 100)}</strong>
            </p>
          )}
          {audit && <Alert tone="green">Read-only access to all offices</Alert>}
          <button className="btn" onClick={() => show('people')}>
            <Users />
            Staff directory
          </button>
          <button className="btn" onClick={logout}>
            <LogOut /> Sign out &amp; switch user
          </button>
        </div>
      </Modal>
    )
  if (type === 'keys')
    return (
      <Modal title="Keyboard shortcuts">
        <div className="form">
          {[
            ['Search everywhere', 'Ctrl K', '/'],
            ['Focus list search', 'F'],
            ['Move between rows', '↑', '↓'],
            ['Change list page', 'PgUp', 'PgDn'],
            ['Open selected row', 'Enter'],
            ['Select or clear a claim', 'Space'],
            ['Select all filtered claims', 'Ctrl A'],
            ['Bulk actions', 'B'],
            ['Previous or next claim', '[', ']'],
            ['Return to list or dismiss', 'Esc'],
            ['Refresh', 'R'],
            ...(canCreate ? [['New claim', 'N']] : []),
            ['Show shortcuts', '?'],
          ].map(([l, ...ks]) => (
            <div className="row gap8" key={l}>
              <span className="grow">{l}</span>
              {ks.map((k) => (
                <kbd key={k}>{k}</kbd>
              ))}
            </div>
          ))}
        </div>
      </Modal>
    )
  if (type === 'bell')
    return (
      <Modal title="Notifications">
        <div className="results">
          {[
            [opened.filter(due), 'Follow-ups due', 'due'],
            [opened.filter(unassigned), 'Need assignment', 'unassigned'],
            [opened.filter(overdue), 'Overdue claims', 'overdue'],
            [waiting, 'Waiting payments', 'waiting'],
            [claims.filter((x) => flags(x).length), 'Records to review', 'exceptions'],
          ]
            .filter(([rows]) => rows.length)
            .map(([rows, title, tab]) => (
              <button
                className="row gap12"
                key={tab}
                onClick={() => (tab === 'waiting' ? list('payments', { tab }) : list('claims', { tab }))}
              >
                <span className="badge amber">{rows.length}</span>
                <strong className="grow">{title}</strong>
                <ChevronRight />
              </button>
            ))}
        </div>
      </Modal>
    )
  const s = norm(q)
  const results = [
    ...sort(
      claims.filter((c) => c.query.includes(s)),
      (c) => c.id,
      -1,
    )
      .slice(0, 5)
      .map((c) => [<ClaimLabel c={c} />, () => open(c.id, [c]), 'Claim']),
    ...sort(
      dir.customers.filter((a) => a.query.includes(s)),
      (a) =>
        s.length === 4 && a.policies.some((p) => p.id.endsWith(s)) ? 0 : norm(a.name).includes(s) ? 1 : 2,
    )
      .slice(0, 5)
      .map((a) => [
        <div className="row gap10">
          <Avatar name={a.name} />
          <div className="stack gap4">
            <strong>{a.name}</strong>
            <small>
              {a.id} · {a.policies.map((p) => p.id).join(' · ')}
            </small>
          </div>
        </div>,
        () => show('customer', { a }),
        'Customer',
      ]),
    ['View matching claims', () => list('claims', { q })],
    ['View matching customers', () => list('customers', { q })],
  ]
  return (
    <Modal title="Search workspace" width={620}>
      <div className="pad">
        <SearchBox
          value={q}
          set={(x) => {
            setQ(x)
            setIndex(0)
          }}
          placeholder="Claim, name, phone, policy or last four digits"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              results[index]?.[1]()
            }
            if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
              e.preventDefault()
              const n = (index + (e.key === 'ArrowUp' ? -1 : 1) + results.length) % results.length
              setIndex(n)
              document.querySelector('[data-result="' + n + '"]')?.scrollIntoView({ block: 'nearest' })
            }
          }}
        />
      </div>
      <div className="results">
        {results.map(([label, fn, hint], i) => (
          <button key={i} data-result={i} onClick={fn} className={'between ' + (i === index ? 'active' : '')}>
            {label}
            <small>{hint || <ArrowRight />}</small>
          </button>
        ))}
      </div>
    </Modal>
  )
}
createRoot(document.getElementById('root')).render(<Root />)
