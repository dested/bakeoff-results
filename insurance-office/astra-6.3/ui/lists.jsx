import React, { useState, useEffect, useRef, useMemo } from 'react'
import {
  Columns3,
  Download,
  Plus,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ChevronRight,
  ChevronLeft,
  BookmarkPlus,
  Filter,
  SlidersHorizontal,
  Mail,
  Phone,
  AlertTriangle,
} from 'lucide-react'
import {
  useApp,
  api,
  Avatar,
  Status,
  Product,
  Person,
  Empty,
  usd,
  cap,
  num,
  sum,
  sort,
  today,
  days,
  date,
  stamp,
  lossName,
  isOpen,
  unassigned,
  overdue,
  due,
  flags,
  products,
  offices,
  toCSV,
  nameOf,
  Modal,
  SearchBox,
  Field,
  Alert,
  Actions,
  norm,
  fieldNames,
  describe,
  AdjusterSelect,
  MoneyInput,
  cents,
  statuses,
} from './common'

const exportCents = (n) => (n == null ? '' : Number((n / 100).toFixed(2)))
const asc = (a, b) => (a < b ? -1 : a > b ? 1 : 0)
const compare = (fn, dir) => (a, b) =>
  dir * asc(fn(a) ?? '', fn(b) ?? '') || (typeof a.id === 'number' ? asc(a.id, b.id) : asc(b.id, a.id))
const col = (key, label, get, show, align = '', sorter = get) => ({ key, label, get, show, align, sorter })
const raw = (key, label) => col(key, label, (r) => r[key])
const dollars = (key, label) =>
  col(
    key,
    label,
    (r) => exportCents(r[key]),
    (r) => usd(r[key], true),
    'end',
  )
const dayCol = (key, label) =>
  col(
    key,
    label,
    (r) => r[key],
    (r) => date(r[key]),
  )
const tabs = {
  all: 'All claims',
  active: 'Open inventory',
  overdue: 'Overdue',
  unassigned: 'Unassigned',
  new: 'New',
  open: 'Open status',
  decided: 'Decided',
  closed: 'Closed',
  waiting: 'Waiting',
  due: 'Follow-ups due',
  exceptions: 'Exceptions',
  paid: 'Paid',
  void: 'Void',
  recoveries: 'Recoveries',
  issued: 'Net paid',
  suspense: 'Unmatched',
}
const tests = {
  active: isOpen,
  overdue,
  unassigned,
  due,
  exceptions: (c) => flags(c).length,
  waiting: (c) => c.waitingCents > 0,
}
export const ageKeys = ['0–30', '31–60', '61–90', '91–180', '181+']
export const ageKey = (c) =>
  ageKeys[c.age <= 30 ? 0 : c.age <= 60 ? 1 : c.age <= 90 ? 2 : c.age <= 180 ? 3 : 4]
const filterByTab = (c, k) => !k || k === 'all' || (tests[k] ? tests[k](c) : c.status === k)
const titleFor = {
  claims: 'Claims',
  customers: 'Customers',
  payments: 'Payments',
  activity: 'Activity log',
  policies: 'Policies',
}
const ageLabel = (c) => c.idle + 'd'
const claimStatus = (c) => (
  <div className="row gap8">
    <Status s={c.status} />
    {!!flags(c).length && (
      <span className="issue" title={flags(c).join(' · ')}>
        <AlertTriangle size={15} />
      </span>
    )}
  </div>
)
function columns(kind, app, f) {
  const { intake, sup, staff, adj } = app
  const owner = (key, label) =>
    col(
      key,
      label,
      (r) => nameOf(staff, r[key]),
      (r) => <Person id={r[key]} size={25} />,
    )
  const product = col(
    'product',
    'Product',
    (r) => cap(r.product),
    (r) => (
      <span className="row gap8">
        <Product code={r.product} size={28} />
        {cap(r.product)}
      </span>
    ),
  )
  const client = col(
    'name',
    'Customer',
    (r) => r.name,
    (r) => <strong>{r.name}</strong>,
  )
  const id = (name = 'Claim') =>
    col(
      'id',
      name,
      (r) => r.id,
      (r) => <strong className="tint">{r.id}</strong>,
    )
  const status = col(
    'status',
    'Status',
    (c) => cap(c.status),
    (c) => (kind === 'claims' ? claimStatus(c) : <Status s={c.status} />),
  )
  if (kind === 'customers')
    return [
      col(
        'name',
        'Customer',
        (a) => a.name,
        (a) => (
          <div className="row gap10">
            <Avatar name={a.name} />
            <strong>{a.name}</strong>
          </div>
        ),
      ),
      raw('id', 'Customer ID'),
      raw('town', 'Town'),
      raw('phone', 'Phone'),
      col(
        'email',
        'Email',
        (a) => a.email,
        (a) => a.email || '—',
      ),
      col(
        'policies',
        'Policies',
        (a) => a.policies.map((p) => p.id).join(', '),
        (a) => (
          <div className="policyids">
            {a.policies.map((p) => (
              <span className={'row gap8 ' + (p.end && p.end < today ? 'ended' : '')} key={p.id}>
                <Product code={p.product} size={24} />
                {p.id}
              </span>
            ))}
          </div>
        ),
      ),
      dayCol('since', 'Since'),
    ]
  if (kind === 'policies')
    return [
      id('Policy'),
      client,
      product,
      raw('office', 'Office'),
      raw('insured', 'Insured'),
      dayCol('start', 'Start'),
      dayCol('end', 'End'),
      dollars('premiumCents', 'Annual premium'),
    ]
  if (kind === 'payments')
    return [
      id('Payment'),
      dayCol('date', 'Entered'),
      raw('claimId', 'Claim'),
      client,
      raw('payee', 'Payee / source'),
      owner('enteredBy', 'Entered by'),
      col('signedBy', 'Signed by', (r) => (r.signedBy ? nameOf(staff, r.signedBy) : '—')),
      status,
      dollars('amountCents', 'Amount'),
    ]
  if (kind === 'activity')
    return [
      col(
        'at',
        'When',
        (r) => r.at,
        (r) => stamp(r.at),
      ),
      raw('claimId', 'Claim'),
      owner('userId', 'Changed by'),
      col('field', 'Field', (r) => fieldNames[r.field] || r.field),
      ...['from', 'to'].map((k) =>
        col(
          k,
          cap(k),
          (r) => describe(r.field, r[k], staff),
          (r) => <div className="note-cell">{describe(r.field, r[k], staff)}</div>,
        ),
      ),
    ]
  return [
    id(),
    client,
    col(
      'loss',
      'Loss type',
      (r) => cap(r.product) + ' · ' + lossName[r.loss],
      (r) => (
        <span className="row gap8">
          <Product code={r.product} size={29} />
          {lossName[r.loss]}
        </span>
      ),
    ),
    raw('policyId', 'Policy'),
    status,
    ...(adj ? [] : [owner('adjusterId', 'Adjuster')]),
    ...(sup || adj ? [] : [raw('office', 'Office')]),
    ...(f.tab === 'exceptions' ? [col('issue', 'Issue', (c) => flags(c).join(', '))] : []),
    ...(f.tab === 'due' || f.follow ? [dayCol('due', 'Due'), raw('nextStep', 'Next step')] : []),
    dayCol('lossDate', 'Loss date'),
    dayCol('reported', 'Reported'),
    ...(f.age || f.sort === 'age'
      ? [
          col(
            'age',
            'Age',
            (c) => c.age,
            (c) => c.age + 'd',
            'end',
          ),
        ]
      : []),
    col(
      'idle',
      'Inactive',
      (c) => (c.closed ? '' : c.idle),
      (c) => (c.closed ? '—' : overdue(c) ? <span className="badge red">{ageLabel(c)}</span> : ageLabel(c)),
      'end',
      (c) => (c.closed ? -1 : c.idle),
    ),
    ...(intake ? [] : [dollars('reserveCents', 'Reserve'), dollars('paidCents', 'Paid')]),
  ]
}

function FilterSelect({ label, field, items, f, set }) {
  return (
    <select
      className={'filter ' + (f[field] ? 'set' : '')}
      aria-label={label}
      value={f[field] || ''}
      onChange={(e) => set({ [field]: e.target.value })}
    >
      <option value="">{label}</option>
      {items.map((pair) => {
        const [k, v] = Array.isArray(pair) ? pair : [pair, pair]
        return (
          <option key={k} value={k}>
            {v}
          </option>
        )
      })}
    </select>
  )
}

export function List({ kind: initial, events }) {
  const app = useApp()
  const {
    filters,
    setFilters,
    dir,
    customers,
    claims,
    files,
    people,
    staff,
    payments,
    suspense,
    user,
    sup,
    intake,
    audit,
    adj,
    canCreate,
    show,
    open,
    notify,
    modal,
    rev,
    list,
  } = app
  const f = filters[initial] || {}
  const kind = initial === 'customers' && f.policyList ? 'policies' : initial
  const claimsList = kind === 'claims',
    ledger = kind === 'payments',
    directory = kind === 'customers',
    policy = kind === 'policies',
    activity = kind === 'activity'
  const tab = f.tab || 'all'
  const [checked, setChecked] = useState(new Set()),
    [bulk, setBulk] = useState(false),
    [advanced, toggle] = useState(false)
  const body = useRef(),
    selectAllBox = useRef()
  const [compact, adapt] = useState(false)
  const [selectedColumns, chooseColumns] = useState(false)
  useEffect(() => {
    const el = body.current
    const obs = new ResizeObserver((entries) => adapt(entries[0].contentRect.width < 1290))
    obs.observe(el)
    const frame = requestAnimationFrame(() => {
      if (f.last) {
        el.scrollTop = f.last.scroll
        el.querySelector('[data-item="' + f.last.id + '"]')?.focus({ preventScroll: true })
      }
    })
    return () => {
      obs.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [])
  const choose = claimsList && !audit
  const set = (patch, reset = false) => {
    if (reset) toggle(false)
    setFilters((prev) => ({ ...prev, [initial]: reset ? {} : { ...f, page: 0, last: null, ...patch } }))
    if (patch.page === undefined) setChecked(new Set())
    if (body.current) body.current.scrollTop = 0
  }
  const available = columns(kind, app, f)
  const hiddenByDefault = []
  if (claimsList) {
    const extras = [
      col(
        'coverage',
        'Coverage',
        (c) => (c.covered ? 'Covered' : 'Not covered'),
        (c) => (
          <span className={'badge ' + (c.covered ? 'green' : 'amber')}>
            {c.covered ? 'Covered' : 'Not covered'}
          </span>
        ),
      ),
      dayCol('lastActivity', 'Last activity'),
      col(
        'age',
        'Age',
        (c) => c.age,
        (c) => c.age + 'd',
        'end',
      ),
      dayCol('due', 'Due'),
      raw('nextStep', 'Next step'),
      raw('customerId', 'Customer ID'),
      col('issue', 'Issue', (c) => flags(c).join(', ')),
    ]
    if (!intake) extras.push(dollars('waitingCents', 'Waiting'), dollars('estimateCents', 'Estimate'))
    for (const c of extras)
      if (!available.find((v) => v.key === c.key)) {
        available.push(c)
        hiddenByDefault.push(c.key)
      }
  }
  const hidden = f.hidden || hiddenByDefault
  const filtered = available.filter((c) => !hidden.includes(c.key))
  const cols = filtered.length ? filtered : available
  const pairs = claimsList
    ? { name: 'policyId', lossDate: 'reported', adjusterId: 'office', due: 'nextStep' }
    : ledger
      ? { id: 'date', claimId: 'name', enteredBy: 'signedBy' }
      : directory
        ? { name: 'id', phone: 'email' }
        : {}
  const merged = new Set()
  const display = cols.flatMap((c) => {
    if (merged.has(c.key)) return []
    const second = compact && cols.find((r) => r.key === pairs[c.key])
    if (second) merged.add(second.key)
    return [second ? [c, second] : [c]]
  })
  const tabKeys = claimsList
    ? ['all', 'active', 'overdue', ...(adj ? [] : ['unassigned']), 'decided', 'closed']
    : ledger
      ? ['all', 'waiting', 'paid', 'recoveries', 'void', ...(audit ? ['suspense'] : [])]
      : []
  if (!tabKeys.includes(tab) && tab !== 'all') tabKeys.push(tab)
  const title = titleFor[kind]
  const scope = user.team || 'All offices'
  const owners = people
    .filter((p) => p.role === 'ADJUSTER' && (!user.team || p.team === user.team))
    .map((p) => [p.login, p.name + (p.left ? ' · Left' : '')])
  const sources = useMemo(() => {
    if (claimsList) return claims
    if (directory) return dir.customers
    if (policy)
      return dir.policies.map((p) => ({
        ...p,
        name: customers[p.customerId].name,
        query: norm(p.id + customers[p.customerId].name + p.insured + p.customerId),
      }))
    if (ledger)
      return [...payments, ...suspense].map((p) => ({
        ...p,
        name: p.c?.name || 'Missing claim',
        product: p.c?.product,
        office: p.c?.office,
        query: norm([p.id, p.payee, p.claimId, p.c?.name, p.c?.policyId, staff[p.enteredBy]?.name].join(' ')),
      }))
    return events.map((ev, i) => ({
      ...ev,
      id: i,
      query: norm(
        [
          ev.claimId,
          files[ev.claimId]?.name,
          staff[ev.userId]?.name,
          fieldNames[ev.field],
          describe(ev.field, ev.to, staff),
          describe(ev.field, ev.from, staff),
        ].join(' '),
      ),
    }))
  }, [kind, rev, events])
  const q = norm(f.q)
  function passes(r) {
    if (q && !r.query.includes(q)) return false
    if (directory)
      return r.policies.some(
        (p) =>
          (!f.product || p.product === f.product) &&
          (!f.office || p.office === f.office) &&
          (!f.term || (f.term === 'ended' ? p.end && p.end < today : !p.end || p.end >= today)),
      )
    if ((f.product && f.product !== r.product) || (f.office && r.office !== f.office)) return false
    if (activity)
      return (
        (!f.source || (f.source === 'new' ? !r.field.startsWith('legacy') : r.field.startsWith('legacy'))) &&
        (!f.author || f.author === r.userId) &&
        (!f.field || f.field === r.field)
      )
    if (policy) return !f.term || (f.term === 'ended' ? r.end && r.end < today : !r.end || r.end >= today)
    if (ledger) return !f.owner || f.owner === r.enteredBy
    return (
      (!f.flag || flags(r).includes(f.flag)) &&
      (!f.owner || (r.adjusterId || 'none') === f.owner) &&
      (!f.loss || r.loss === f.loss) &&
      (!f.age || ageKey(r) === f.age) &&
      (!f.status || r.status === f.status) &&
      (!f.coverage || r.covered === (f.coverage === 'yes')) &&
      (!f.recent || days(r.reported) < 7) &&
      (!f.follow || r.due) &&
      (!f.start || r.lossDate >= f.start) &&
      (!f.end || r.lossDate <= f.end)
    )
  }
  function inTab(r, t) {
    if (ledger)
      return !r.c
        ? t === 'suspense'
        : t === 'all' ||
            (t === 'recoveries'
              ? r.amountCents < 0 && r.status === 'paid'
              : t === 'issued'
                ? r.status === 'paid'
                : t === r.status && (t !== 'paid' || r.amountCents > 0))
    return filterByTab(r, t)
  }
  const base = sources.filter(passes)
  const def = directory
    ? 'name'
    : activity
      ? 'at'
      : ledger
        ? 'date'
        : policy
          ? 'id'
          : tab === 'overdue'
            ? 'idle'
            : tab === 'due'
              ? 'due'
              : tab === 'unassigned'
                ? 'reported'
                : 'id'
  const by = cols.find((x) => x.key === (f.sort || def)) || cols[0]
  const direction =
    f.dir ||
    (directory || policy || tab === 'unassigned' || tab === 'due' || (ledger && tab === 'waiting') ? 1 : -1)
  const priority = (r) =>
    directory ? r.policies.some((p) => p.id.endsWith(q)) : (policy ? r.id : r.policyId)?.endsWith(q)
  const compareRows = compare(by.sorter, direction)
  const rows = base
    .filter((r) => inTab(r, tab))
    .sort(
      !f.sort && /^\d{4}$/.test(q) && (directory || policy || claimsList)
        ? (a, b) => Number(priority(b)) - Number(priority(a)) || compareRows(a, b)
        : compareRows,
    )
  const pageSize = 50,
    last = Math.max(0, Math.ceil(rows.length / pageSize) - 1),
    page = Math.min(f.page || 0, last),
    offset = page * pageSize
  const onPage = rows.slice(offset, offset + pageSize)
  const eligible = (c) => !intake || (c.status === 'new' && !c.adjusterId)
  const selectable = rows.filter(eligible),
    selected = rows.filter((r) => checked.has(r.id))
  const all = !!selectable.length && selected.length === selectable.length
  useEffect(() => {
    if (selectAllBox.current) selectAllBox.current.indeterminate = !all && selected.length > 0
  })
  const flip = (id) => {
    const next = new Set(checked)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setChecked(next)
  }
  const pickAll = () => setChecked(all ? new Set() : new Set(selectable.map((x) => x.id)))
  const enter = (r) => {
    setFilters((prev) => ({
      ...prev,
      [initial]: { ...f, last: { scroll: body.current.scrollTop, id: r.id } },
    }))
    if (directory || policy) return show('customer', { a: directory ? r : customers[r.customerId] })
    if (ledger && !r.c) return show('orphan', { p: r })
    open(
      claimsList ? r.id : r.claimId,
      claimsList ? rows : [...new Set(rows.map((r) => r.claimId))].map((k) => files[k]).filter(Boolean),
    )
  }
  useEffect(() => {
    function onKey(e) {
      if (modal || bulk || selectedColumns || e.target.closest('input,select,textarea,dialog')) return
      if (choose && e.key === 'a' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        pickAll()
      }
      if (choose && e.key === 'b' && selected.length) setBulk(true)
      if (e.key === 'Escape') setChecked(new Set())
      if (['PageUp', 'PageDown'].includes(e.key)) {
        e.preventDefault()
        set({ page: Math.min(last, Math.max(0, page + (e.key === 'PageDown' ? 1 : -1))) })
        requestAnimationFrame(() => body.current?.querySelector('tbody tr')?.focus())
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const trs = Array.from(body.current.querySelectorAll('tbody tr'))
        const next = trs.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1)
        trs[Math.max(0, Math.min(trs.length - 1, next))]?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const extra =
    claimsList &&
    ['flag', 'loss', 'age', 'coverage', 'start', 'end', 'follow', 'recent', 'status'].some((k) => f[k])
  const filter = (label, field, items) => <FilterSelect {...{ label, field, items, f, set }} />
  const exportList = () => {
    toCSV(
      title,
      cols.map((c) => [c.label, c.get]),
      rows,
    )
    notify(num(rows.length) + ' rows exported')
  }
  const selectionSummary = selected.length > 0 && (
    <div className="bulk row gap14">
      <strong>{num(selected.length)} selected</strong>
      <button className="btn primary small" onClick={() => setBulk(true)}>
        Bulk actions <span>B</span>
      </button>
      <button className="link" onClick={() => setChecked(new Set())}>
        Clear selection
      </button>
    </div>
  )
  return (
    <div className="listpage">
      <div className="pagehead between">
        <div>
          <h1>{title}</h1>
          <div className="meta row gap8">
            {adj ? 'Assigned to me' : scope} <i />
            {num(rows.length)} {rows.length === 1 ? 'record' : 'records'}
          </div>
        </div>
        <div className="row gap10">
          <button className="btn" disabled={!rows.length} onClick={exportList}>
            <Download />
            Export CSV
          </button>
          {canCreate && (directory || policy || claimsList) && (
            <button className="btn primary" onClick={() => show('new')}>
              <Plus />
              New claim
            </button>
          )}
        </div>
      </div>
      <section className="panel listpanel">
        {tabKeys.length > 0 && (
          <div className="tabs">
            {tabKeys.map((k) => (
              <button
                className={tab === k ? 'active' : ''}
                key={k}
                onClick={() => set({ tab: k, sort: null, dir: null })}
              >
                {k === 'all' && ledger ? 'All payments' : tabs[k]}
                <b>{num(base.filter((r) => inTab(r, k)).length)}</b>
              </button>
            ))}
          </div>
        )}
        <div className="toolbar row gap10 wrap">
          <SearchBox
            placeholder={
              activity
                ? 'Search notes and changes'
                : ledger
                  ? 'Search claim, payee or payment'
                  : directory
                    ? 'Name, phone, address or policy'
                    : policy
                      ? 'Policy or customer'
                      : 'Claim, customer, policy or location'
            }
            value={f.q || ''}
            set={(q) => set({ q })}
            data-list-search
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'Enter') {
                e.preventDefault()
                e.stopPropagation()
                body.current.querySelector('tbody tr')?.focus()
              }
            }}
          />
          {!activity &&
            filter(
              'All products',
              'product',
              products.map((p) => [p, cap(p)]),
            )}
          {!activity && !user.team && filter('All offices', 'office', offices)}
          {(ledger || claimsList) &&
            !adj &&
            filter(ledger ? 'Entered by' : 'All adjusters', 'owner', [
              ...owners,
              ...(ledger
                ? [
                    ...people
                      .filter((p) => p.role === 'SUPERVISOR' && (!user.team || p.team === user.team))
                      .map((p) => [p.login, p.name]),
                  ]
                : [['none', 'No owner']]),
            ])}
          {(directory || policy) && (
            <>
              {filter('Any term', 'term', [
                ['current', 'Active'],
                ['ended', 'Ended'],
              ])}
              <button
                className="btn"
                onClick={() => set({ policyList: !policy, sort: null, dir: null, hidden: null })}
              >
                {policy ? 'Group by customer' : 'Show policies'}
              </button>
            </>
          )}
          {activity && (
            <>
              {filter('All sources', 'source', [
                ['new', 'Since import'],
                ['archive', 'Imported'],
              ])}
              {filter(
                'All people',
                'author',
                people.map((p) => [p.login, p.name]),
              )}
              {filter('All fields', 'field', Object.entries(fieldNames))}
            </>
          )}
          {claimsList && (
            <button className={'btn ' + (advanced || extra ? 'set' : '')} onClick={() => toggle(!advanced)}>
              <SlidersHorizontal />
              Filters
            </button>
          )}
          {Object.entries(f).some(
            ([k, v]) => v && k !== 'page' && k !== 'last' && k !== 'policyList' && v !== 'all',
          ) && (
            <button className="link" onClick={() => set({}, true)}>
              Reset
            </button>
          )}
          {!activity && (
            <button
              className={'icon ' + (f.hidden ? 'set' : '')}
              title="Choose columns"
              aria-label="Choose columns"
              onClick={() => chooseColumns(true)}
            >
              <Columns3 />
            </button>
          )}
          <span className="grow" />
          {!activity && (
            <button className="link" onClick={() => show('save', { kind: initial })}>
              <BookmarkPlus />
              Save view
            </button>
          )}
        </div>
        {claimsList && (advanced || extra || tab === 'exceptions') && (
          <div className="toolbar subfilters row gap10 wrap">
            {filter('Review flags', 'flag', [...new Set(claims.flatMap(flags))].sort())}
            {filter(
              'Any status',
              'status',
              statuses.map((s) => [s, cap(s)]),
            )}
            {filter('Any loss type', 'loss', Object.entries(lossName))}
            {filter('Any coverage', 'coverage', [
              ['yes', 'Covered'],
              ['no', 'Not covered'],
            ])}
            {filter(
              'Any age',
              'age',
              ageKeys.map((k) => [k, k + ' days']),
            )}
            <label className="row gap8">
              Loss from
              <input type="date" value={f.start || ''} onChange={(e) => set({ start: e.target.value })} />
            </label>
            <label className="row gap8">
              to
              <input type="date" value={f.end || ''} onChange={(e) => set({ end: e.target.value })} />
            </label>
            <label className="row gap8">
              <input
                type="checkbox"
                checked={!!f.recent}
                onChange={(e) => set({ recent: e.target.checked })}
              />
              Reported in last 7 days
            </label>
            <label className="row gap8">
              <input
                type="checkbox"
                checked={!!f.follow}
                onChange={(e) => set({ follow: e.target.checked })}
              />
              With follow-up
            </label>
          </div>
        )}
        {ledger && tab === 'suspense' && (
          <Alert>These payments have no matching claim. They are excluded from all claim totals.</Alert>
        )}

        {selectionSummary}
        <div className="tablewrap" ref={body}>
          <table className="datatable">
            <thead>
              <tr>
                {choose && (
                  <th>
                    <input
                      aria-label="Select all eligible filtered claims"
                      title="Select all matching claims"
                      type="checkbox"
                      ref={selectAllBox}
                      checked={all}
                      onChange={pickAll}
                      disabled={!selectable.length}
                    />
                  </th>
                )}
                {display.map((group) => (
                  <th className={group[0].align} key={group[0].key}>
                    {group.map((c) => (
                      <button
                        key={c.key}
                        className={c.key === by.key ? 'sorted' : ''}
                        onClick={() => set({ sort: c.key, dir: by.key === c.key ? -direction : 1 })}
                      >
                        {c.label}
                        {c.key === by.key ? direction === 1 ? <ArrowUp /> : <ArrowDown /> : <ArrowUpDown />}
                      </button>
                    ))}
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {onPage.map((r) => (
                <tr
                  key={r.id}
                  tabIndex={0}
                  data-item={r.id}
                  className={checked.has(r.id) ? 'selected' : ''}
                  onClick={() => enter(r)}
                  onKeyDown={(e) => {
                    if (e.target.tagName === 'INPUT') return
                    if (e.key === 'Enter') enter(r)
                    if (e.key === ' ' && choose && eligible(r)) {
                      e.preventDefault()
                      flip(r.id)
                    }
                  }}
                >
                  {choose && (
                    <td onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={'Select ' + r.id}
                        checked={checked.has(r.id)}
                        disabled={!eligible(r)}
                        onChange={() => flip(r.id)}
                      />
                    </td>
                  )}
                  {display.map((group) => (
                    <td className={group[0].align} key={group[0].key}>
                      {group.map((c, i) => (
                        <div className={(i ? 'second ' : '') + 'cell-' + c.key} key={c.key}>
                          {c.show ? c.show(r) : c.get(r) || '—'}
                        </div>
                      ))}
                    </td>
                  ))}
                  <td>
                    <ChevronRight />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <Empty />}
        </div>
        <div className="pager between">
          <span>
            {rows.length ? num(offset + 1) + '–' + num(offset + onPage.length) : '0'} of {num(rows.length)}
          </span>
          <div className="row gap16 wrap">
            {claimsList && !intake && (
              <>
                <span>
                  Reserve <strong>{usd(sum(rows, 'reserveCents'), true)}</strong>
                </span>
                <span>
                  Paid <strong>{usd(sum(rows, 'paidCents'), true)}</strong>
                </span>
              </>
            )}
            {ledger && (
              <>
                <span>
                  Net paid{' '}
                  <strong>
                    {usd(
                      sum(
                        rows.filter((x) => x.status === 'paid'),
                        'amountCents',
                      ),
                      true,
                    )}
                  </strong>
                </span>
                <span>
                  Waiting{' '}
                  <strong>
                    {usd(
                      sum(
                        rows.filter((x) => x.status === 'waiting'),
                        'amountCents',
                      ),
                      true,
                    )}
                  </strong>
                </span>
              </>
            )}
            {policy && (
              <span>
                Annual premium <strong>{usd(sum(rows, 'premiumCents'), true)}</strong>
              </span>
            )}
          </div>
          <div className="row gap10">
            <button
              className="icon"
              aria-label="Previous page"
              disabled={!page}
              onClick={() => set({ page: page - 1 })}
            >
              <ChevronLeft />
            </button>
            Page {page + 1} of {last + 1}
            <button
              aria-label="Next page"
              className="icon"
              disabled={page === last}
              onClick={() => set({ page: page + 1 })}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      </section>
      {selectedColumns && (
        <Columns cols={available} f={{ ...f, hidden }} set={set} close={() => chooseColumns(false)} />
      )}
      {bulk && (
        <Bulk
          rows={selected}
          close={() => setBulk(false)}
          done={() => {
            setChecked(new Set())
            setBulk(false)
          }}
        />
      )}
    </div>
  )
}

function Columns({ cols, f, set, close }) {
  const [hidden, hide] = useState(f.hidden || [])
  return (
    <Modal title="Choose columns" close={close}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          set({ hidden, ...(hidden.includes(f.sort) ? { sort: null, dir: null } : {}) })
          close()
        }}
      >
        <p>Choose which fields appear in the list and its CSV export.</p>
        <div className="colselect">
          {cols.map((c) => (
            <label key={c.key} className="row gap10">
              <input
                type="checkbox"
                checked={!hidden.includes(c.key)}
                onChange={() =>
                  hide(hidden.includes(c.key) ? hidden.filter((x) => x !== c.key) : [...hidden, c.key])
                }
              />
              {c.label}
            </label>
          ))}
        </div>
        <Actions close={close} disabled={cols.every((c) => hidden.includes(c.key))} submit="Apply columns">
          <button type="button" className="link" onClick={() => hide([])}>
            Show all
          </button>
        </Actions>
      </form>
    </Modal>
  )
}
function Bulk({ rows, close, done }) {
  const { sup, intake, notify, reload } = useApp()
  const [mode, change] = useState(intake || sup ? 'assign' : 'status'),
    [v, set] = useState(''),
    [err, error] = useState(''),
    [busy, work] = useState(false)
  const same = new Set(rows.map((c) => c.office)).size === 1
  async function save(e) {
    e.preventDefault()
    const key = { assign: 'adjusterId', reserve: 'reserveCents', status: 'status', due: 'due' }[mode]
    try {
      work(true)
      await api('bulk', 'POST', {
        rows: rows.map((c) => ({ id: c.id, version: c.version, [key]: mode === 'reserve' ? cents(v) : v })),
      })
      done()
      notify(num(rows.length) + ' claims updated')
      await reload()
    } catch (ex) {
      error(ex.message + ' No claims were changed.')
      work(false)
    }
  }
  return (
    <Modal title="Bulk actions" close={close}>
      <form className="form" onSubmit={save}>
        <p>
          Apply to <strong>{rows.length} selected claims</strong> across all pages.
        </p>
        <Field label="Action">
          <select
            value={mode}
            onChange={(e) => {
              change(e.target.value)
              set('')
              error('')
            }}
          >
            {(sup || intake) && <option value="assign">Assign adjuster</option>}
            {!intake && (
              <>
                <option value="status">Change status</option>
                <option value="reserve">Set reserve</option>
                <option value="due">Schedule follow-up</option>
              </>
            )}
          </select>
        </Field>
        {mode === 'assign' &&
          (same ? (
            <Field label={rows[0]?.office + ' adjuster'}>
              <AdjusterSelect value={v} set={set} office={rows[0]?.office} required />
            </Field>
          ) : (
            <Alert>Filter to a single office before assigning these claims.</Alert>
          ))}
        {mode === 'status' && (
          <Field label="Status">
            <select value={v} required onChange={(e) => set(e.target.value)}>
              <option value="">Choose status</option>
              {statuses.map((k) => (
                <option key={k} value={k}>
                  {cap(k)}
                </option>
              ))}
            </select>
          </Field>
        )}
        {mode === 'status' && v === 'closed' && (
          <Alert>
            Closing releases all reserves and clears follow-ups. Claims with waiting payments will block this
            operation.
          </Alert>
        )}
        {mode === 'reserve' && (
          <Field label="Reserve per claim">
            <MoneyInput value={v} set={set} required />
          </Field>
        )}
        {mode === 'due' && (
          <Field label="Due date">
            <input type="date" required value={v} onChange={(e) => set(e.target.value)} />
          </Field>
        )}
        <Actions
          close={close}
          error={err}
          busy={busy}
          disabled={!v}
          submit={'Update ' + rows.length + ' claims'}
        />
      </form>
    </Modal>
  )
}
export function Customer() {
  const { modal, dir, show, claims, open, canCreate, codes } = useApp()
  const a = modal.a
  const related = claims.filter((c) => c.customerId === a.id)
  return (
    <Modal title={a.name} width={740}>
      <div className="form">
        <div className="row gap14">
          <Avatar name={a.name} size={55} />
          <div className="stack gap4">
            <strong>
              {a.id} · Born {a.born} · Customer since {date(a.since)}
            </strong>
            <div className="muted">
              {a.address}, {a.town}
            </div>
          </div>
        </div>
        <div className="row gap20 wrap">
          <a className="link" href={'tel:' + a.phone}>
            <Phone />
            {a.phone}
          </a>
          {a.email ? (
            <a className="link" href={'mailto:' + a.email}>
              <Mail />
              {a.email}
            </a>
          ) : (
            <small>No email on file</small>
          )}
        </div>
        <h3>Policies ({a.policies.length})</h3>
        {a.policies.map((p) => (
          <div className="policybox stack gap12" key={p.id}>
            <div className="between">
              <div className="row gap10">
                <Product code={p.product} />
                <div>
                  <strong>
                    {p.id} · {cap(p.product)}
                  </strong>
                  <div>{p.insured}</div>
                </div>
              </div>
              {canCreate && (
                <button className="btn small" onClick={() => show('new', { p })}>
                  <Plus />
                  New claim
                </button>
              )}
            </div>
            <span className="muted">
              {p.office} · {date(p.start)} – {p.end ? date(p.end) + ' (' + p.endedBecause + ')' : 'Present'}
            </span>
            <div className="row gap16 wrap">
              <span>
                Limit <strong>{usd(p.limitCents)}</strong>
              </span>
              <span>
                Deductible <strong>{usd(p.deductibleCents)}</strong>
              </span>
              <span>
                Annual premium <strong>{usd(p.premiumCents)}</strong>
              </span>
            </div>
            <div className="row gap8 wrap">
              {p.covers.split(' ').map((k) => (
                <span className="badge" title={codes.losses[k]} key={k}>
                  {lossName[k]}
                </span>
              ))}
            </div>
          </div>
        ))}
        <h3>Claims ({related.length})</h3>
        {related.map((c) => (
          <button className="between" key={c.id} onClick={() => open(c.id, related)}>
            <span className="link">
              {c.id} · {lossName[c.loss]}
            </span>
            {date(c.lossDate)}
            <Status s={c.status} />
            <ChevronRight />
          </button>
        ))}
      </div>
    </Modal>
  )
}

export function Activity() {
  const { rev, notify } = useApp()
  const [events, set] = useState(null)
  useEffect(() => {
    api('activity')
      .then(set)
      .catch((e) => notify(e.message))
  }, [rev])
  return events ? <List kind="activity" events={events} /> : <Empty>Loading activity…</Empty>
}
