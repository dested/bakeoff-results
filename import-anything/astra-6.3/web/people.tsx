import { createPortal } from 'react-dom'
import React, { useEffect, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  HandCoins,
  MapPin,
  Mail,
  Merge,
  MoreHorizontal,
  Phone,
  Search,
  UserRound,
  CalendarDays,
  X,
  PenLine,
  UserPlus,
  RefreshCw,
} from 'lucide-react'
import { Customer, Person, Batch, fields, date, cash, num, Summary, joined, missing } from './data'

export type Tab = 'all' | 'columns' | 'waiting' | 'matches' | 'added' | 'changed' | 'joined'
export type Patch = (changes: Record<number, Record<string, string>>, after?: () => void) => void
export const icons: Record<string, typeof Check> = {
  name: UserRound,
  firstName: UserRound,
  lastName: UserRound,
  email: Mail,
  phone: Phone,
  since: CalendarDays,
  city: MapPin,
  postcode: MapPin,
  street: MapPin,
  address: MapPin,
  owesCents: HandCoins,
  cents: HandCoins,
  mayEmail: Mail,
  noEmail: Mail,
  extra: MoreHorizontal,
}
const states: Record<string, [string, string, typeof Check]> = {
  added: ['New', 'Added', UserPlus],
  changed: ['Update', 'Updated', RefreshCw],
  joined: ['Join', 'Joined', Merge],
  same: ['In book', 'In book', Check],
  waiting: ['Waiting', 'Waiting', AlertCircle],
}
export function Status({ p }: { p: Person }) {
  const [a, b, Icon] = states[p.state]
  return (
    <span className={'status ' + p.state}>
      <Icon size={14} />
      {p.done ? b : a}
    </span>
  )
}
export function Avatar({ name }: { name: string }) {
  const words = (name || '?').trim().split(/\s+/)
  let code = Array.from(name || '').reduce((sum, c) => sum + c.charCodeAt(0), 0)
  return (
    <span className={'avatar color' + (code % 6)}>
      {(words[0][0] + (words.length > 1 ? words.at(-1)![0] : '')).toUpperCase()}
    </span>
  )
}

export function Dialog({
  title,
  close,
  children,
  drawer = false,
}: {
  title: string
  close: () => void
  children: React.ReactNode
  drawer?: boolean
}) {
  useEffect(() => {
    const exit = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    const old = document.body.style.overflow
    const dialog = document.querySelector<HTMLElement>('.dialog')!
    const prior = document.activeElement as HTMLElement
    const controls = () =>
      Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not(:disabled),input:not(:disabled),select,summary',
        ),
      )
    if (!dialog.contains(prior)) controls()[0]?.focus({ preventScroll: true })
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      const targets = controls()
      if (document.activeElement === targets.at(-1) && !e.shiftKey) {
        e.preventDefault()
        targets[0].focus()
      } else if (document.activeElement === targets[0] && e.shiftKey) {
        e.preventDefault()
        targets.at(-1)?.focus()
      }
    }
    document.addEventListener('keydown', trap)
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', exit)
    return () => {
      document.body.style.overflow = old
      document.removeEventListener('keydown', exit)
      document.removeEventListener('keydown', trap)
      prior?.focus({ preventScroll: true })
    }
  }, [])
  return createPortal(
    <div
      className={'backdrop' + (drawer ? ' side' : '')}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={'dialog' + (drawer ? ' drawer' : '')}
      >
        <button aria-label="Close" className="close" onClick={close} data-film="close">
          <X />
        </button>
        {children}
      </section>
    </div>,
    document.querySelector('#root')!,
  )
}

function display(v: unknown, k: string, currency: string) {
  if (v == null || v === '') return '—'
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (k === 'owesCents' && typeof v === 'number') return cash(v, currency)
  if (k === 'since' && /^\d{4}-\d\d-\d\d$/.test(String(v))) return date(String(v))
  return String(v)
}
export function Details({
  p,
  batch,
  patch,
  close,
}: {
  p: Person
  batch?: Batch
  patch?: Patch
  close: () => void
}) {
  const [editing, edit] = useState(false),
    [draft, change] = useState<Record<string, string>>({})
  const { data: c } = p
  const currency = batch?.currency || c.currency || 'USD'
  const keys = ['name', 'email', 'phone', 'street', 'city', 'postcode', 'since', 'owesCents', 'mayEmail']
  function typed(k: string) {
    const issue = p.issues.find((i) => i.field === k)
    if (issue) return issue.value
    const value = c[k as keyof Customer]
    if (k === 'mayEmail' && typeof value === 'boolean') return value ? 'Yes' : 'No'
    if (k === 'owesCents' && typeof value === 'number') return (value / 100).toFixed(2)
    return String(value ?? '')
  }
  const prior =
    typeof p.match === 'number' ? batch?.people.find((row) => row.line === p.match)?.data : p.match
  const merged = batch?.people.filter((row) => row.match === p.line)
  return (
    <Dialog close={close} title="Customer details" drawer>
      <div className="eyebrow">{batch ? 'File line ' + p.line : 'Customer book'}</div>
      <div className="identity">
        <Avatar name={c.name} />
        <h2>{c.name || 'Missing name'}</h2>
      </div>
      {p.issues.map((i) => (
        <div className="hint warning" key={i.field}>
          {i.reason}
        </div>
      ))}
      {prior && (
        <div className="hint">
          Matches {typeof p.match === 'number' ? 'line ' + p.match : 'someone in your book'}. The last
          filled value for each detail wins.
        </div>
      )}
      {!!merged?.length && (
        <div className="hint">
          Also on {merged.length === 1 ? 'line' : 'lines'} {merged.map((m) => m.line).join(', ')}. These
          rows count as one customer.
        </div>
      )}
      {p.aligned != null && p.aligned >= 0 && (
        <div className="hint">An extra comma was kept in “{batch?.columns[p.aligned].heading}”.</div>
      )}
      <div className="sectiontitle">
        <h3>Customer details</h3>
        {patch && !p.done && !editing && (
          <button className="link" onClick={() => edit(true)}>
            <PenLine /> Edit
          </button>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          patch?.({ [p.line]: draft }, close)
        }}
      >
        <dl>
          {keys.map((k) => {
            const value = c[k as keyof Customer],
              before = prior?.[k as keyof Customer]
            return (
              <div key={k}>
                <dt>{fields[k]}</dt>
                <dd>
                  {editing ? (
                    <input
                      aria-label={fields[k]}
                      value={draft[k] ?? typed(k)}
                      onChange={(e) => change({ ...draft, [k]: e.target.value })}
                    />
                  ) : (
                    <>
                      {prior && before != null && value != null && value !== before && (
                        <del>{display(before, k, currency)} </del>
                      )}
                      {display(value ?? before, k, currency)}
                    </>
                  )}
                </dd>
              </div>
            )
          })}
        </dl>
        {editing && (
          <div className="actions">
            <button type="button" className="btn" onClick={() => edit(false)}>
              Cancel
            </button>
            <button className="btn primary">Save changes</button>
          </div>
        )}
      </form>
      {!!Object.keys(c.extra).length && (
        <>
          <h3>Extra details</h3>
          <dl>
            {Object.entries(c.extra).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v || prior?.extra[k] || '—'}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {batch && p.cells && (
        <details className="source">
          <summary>Original values from line {p.line}</summary>
          <dl>
            {batch.columns.map((col, i) => (
              <div key={col.heading}>
                <dt>{col.heading}</dt>
                <dd>{p.cells?.[i] || '—'}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </Dialog>
  )
}

const pageSize = 20
export function People({
  rows,
  batch,
  patch,
  tab,
  search,
  setSearch,
}: {
  rows: Person[]
  batch?: Batch
  patch?: Patch
  tab?: Tab
  search: string
  setSearch: (v: string) => void
}) {
  const [selected, select] = useState<Person | null>(null),
    [page, setPage] = useState(0)
  const q = search.trim().toLowerCase()
  const visible = q
    ? rows.filter((p) =>
        [p.line, ...Object.values(p.data), ...Object.values(p.data.extra)].some(
          (v) => v != null && String(v).toLowerCase().includes(q),
        ),
      )
    : rows
  const pages = Math.ceil(visible.length / pageSize),
    start = Math.min(page, Math.max(pages - 1, 0)) * pageSize
  useEffect(() => setPage(0), [search, tab])
  const to = (n: number) => {
    setPage(n)
    document.querySelector('.tablewrap')?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }
  return (
    <>
      {tab === 'matches' && (
        <div className="hint">
          <Merge size={19} />
          Same name and email, or same name and phone without email. Later details win. Click a row to
          compare.
        </div>
      )}
      <div className="panel tablewrap fade">
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {batch && <th className="line">Line</th>}
                <th>Customer</th>
                <th>Phone</th>
                <th>City</th>
                <th>Customer since</th>
                <th className="right">Balance</th>
                {batch && <th className="st">Status</th>}
                <th />
              </tr>
            </thead>
            <tbody>
              {visible.slice(start, start + pageSize).map((p) => {
                const c = p.data
                return (
                  <tr
                    key={p.line}
                    onClick={() => select(p)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') select(p)
                    }}
                    className="customer"
                    data-film={'row-' + p.line}
                  >
                    {batch && <td className="line">{p.line}</td>}
                    <td>
                      <div className="person">
                        <Avatar name={c.name} />
                        <div>
                          <strong>{c.name || 'Missing name'}</strong>
                          <small title={c.email || ''}>{c.email || 'No email'}</small>
                        </div>
                      </div>
                    </td>
                    <td>{c.phone || '—'}</td>
                    <td>{c.city || '—'}</td>
                    <td>{display(c.since, 'since', '')}</td>
                    <td
                      title={Number(c.owesCents) < 0 ? 'Credit for this customer' : ''}
                      className={'right amount ' + (Number(c.owesCents) < 0 ? 'credit' : '')}
                    >
                      {display(c.owesCents, 'owesCents', batch?.currency || c.currency || 'USD')}
                    </td>
                    {batch && (
                      <td className="st">
                        <Status p={p} />
                      </td>
                    )}
                    <td className="end">
                      <ChevronRight size={17} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!visible.length && (
          <div className="nobody">
            No customers found.{' '}
            {q && (
              <button className="link" onClick={() => setSearch('')}>
                Clear search
              </button>
            )}
          </div>
        )}
        <div className="pagination">
          <span>
            {visible.length ? num(start + 1) : 0}–{num(Math.min(start + pageSize, visible.length))} of{' '}
            {num(visible.length)}
          </span>
          <div>
            <button disabled={!start} aria-label="First page" onClick={() => to(0)}>
              <ChevronsLeft />
            </button>
            <button disabled={!start} aria-label="Previous page" onClick={() => to(page - 1)}>
              <ChevronLeft />
            </button>{' '}
            Page {Math.floor(start / pageSize) + 1} of {pages || 1}{' '}
            <button
              disabled={start + pageSize >= visible.length}
              aria-label="Next page"
              onClick={() => to(page + 1)}
            >
              <ChevronRight />
            </button>
            <button
              disabled={start + pageSize >= visible.length}
              aria-label="Last page"
              onClick={() => to(pages - 1)}
            >
              <ChevronsRight />
            </button>
          </div>
        </div>
      </div>
      {selected && <Details p={selected} batch={batch} patch={patch} close={() => select(null)} />}
    </>
  )
}

export function SearchBox({ value, set }: { value: string; set: (s: string) => void }) {
  return (
    <label className="search">
      <Search size={18} />
      <input
        type="search"
        aria-label="Search customers"
        placeholder="Search customers"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  )
}

export function Totals({
  b,
  done = false,
  choose,
}: {
  b: Summary
  done?: boolean
  choose?: (tab: Tab) => void
}) {
  const items = [
    ['added', b.counts.added || 0, done ? 'Added' : 'New customers', UserPlus],
    ['changed', b.counts.changed || 0, done ? 'Updated' : 'Updates', RefreshCw],
    ['joined', joined(b), 'Joined rows', Merge],
    ['waiting', missing(b), 'Waiting', AlertCircle],
  ] as const
  return (
    <div className="totals">
      {items.map(([state, n, label, Icon]) => (
        <button
          key={state}
          className={'metric ' + state}
          disabled={!choose || !n}
          onClick={() => choose?.(state)}
        >
          <span className="disk">
            <Icon />
          </span>
          <div>
            <strong>{num(n)}</strong>
            <span>{label}</span>
          </div>
        </button>
      ))}
    </div>
  )
}

export function Columns({
  b,
  update,
}: {
  b: Batch
  update: (fields: string[], order?: string) => void
}) {
  const assigned = b.columns.map((c) => c.field)
  const set = (i: number, val: string) => {
    const exclude: Record<string, string[]> = {
      name: ['firstName', 'lastName'],
      firstName: ['name'],
      lastName: ['name'],
      owesCents: ['cents'],
      cents: ['owesCents'],
      noEmail: ['mayEmail'],
      mayEmail: ['noEmail'],
      street: ['address'],
      address: ['street'],
    }
    let next = assigned.map((f) => (f === val || exclude[val]?.includes(f) ? 'extra' : f))
    next[i] = val
    update(next, val === 'since' ? undefined : b.order)
  }
  return (
    <div className="fade">
      <div className="subrow">
        <p>
          {b.committed
            ? 'These columns are already in your book.'
            : !b.headed
              ? 'No headings found. Check the matches below.'
              : 'Choose where each column goes. Extra details stay with each customer.'}
        </p>
        {!b.committed && (
          <button className="link" onClick={() => update(b.original, b.defaultOrder)}>
            Reset choices
          </button>
        )}
      </div>
      <div className="panel scroll">
        <table className="mapping">
          <thead>
            <tr>
              <th>In your file</th>
              <th>Examples from your file</th>
              <th />
              <th>In Foxglove</th>
            </tr>
          </thead>
          <tbody>
            {b.columns.map(({ heading, field, examples }, i) => {
              const Icon = icons[field]
              return (
                <tr key={heading}>
                  <td>
                    <strong>{heading}</strong>
                  </td>
                  <td>
                    <div className="examples">
                      {examples.length
                        ? examples.map((s) => (
                            <span key={s} title={s}>
                              {s}
                            </span>
                          ))
                        : 'Empty'}
                    </div>
                  </td>
                  <td>
                    <ArrowRight size={17} />
                  </td>
                  <td>
                    <div className={'fieldselect ' + field}>
                      <Icon size={18} />
                      <select
                        aria-label={heading}
                        disabled={!!b.committed}
                        onChange={(e) => set(i, e.target.value)}
                        value={field}
                      >
                        {Object.entries(fields).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {field === 'since' &&
                      !b.committed &&
                      examples.some((s) => /^\d{1,2}[-/]\d{1,2}[-/]/.test(s)) && (
                        <select
                          aria-label="Date order"
                          className="order"
                          value={b.order}
                          onChange={(e) => update(assigned, e.target.value)}
                        >
                          <option value="mdy">Month / Day / Year</option>
                          <option value="dmy">Day / Month / Year</option>
                        </select>
                      )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
