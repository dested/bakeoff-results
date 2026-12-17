import React, { createContext, useContext, useRef, useEffect } from 'react'
import { CarFront, House, Sailboat, X, AlertTriangle, Check, Search } from 'lucide-react'
export const Context = createContext()
export const useApp = () => useContext(Context)
export const film = new URLSearchParams(location.search).get('film') === '1'
let token = '',
  actor = ''
export async function api(path, method = 'GET', data) {
  const r = await fetch('/api/' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'X-Film': token } : actor ? { 'X-Actor': actor } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  })
  const out = await r.json()
  if (!r.ok) throw Object.assign(Error(out.error), { status: r.status })
  if (path === 'me' || path === 'session') actor = out.login || ''
  if (path === 'film') token = out.token
  return out
}
export const today = '2026-12-01'
export const num = (n) => Number(n).toLocaleString('en-US')
export const usd = (c, full = false) =>
  c == null
    ? '—'
    : (c < 0 ? '−' : '') +
      '$' +
      (Math.abs(c) / 100).toLocaleString('en-US', {
        minimumFractionDigits: full || c % 100 ? 2 : 0,
        maximumFractionDigits: 2,
      })
export const cents = (x) => (x === '' ? null : Math.round(Number(x) * 100))
export const date = (d, year = true) =>
  d
    ? new Date(d.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        ...(year ? { year: 'numeric' } : {}),
      })
    : '—'
export const stamp = (t) =>
  t.length === 10 ? date(t) : date(t) + ' · ' + t.slice(11, 16) + (t.includes('T') ? ' UTC' : '')
export const days = (a, b = today) => Math.floor((Date.parse(b) - Date.parse(a)) / 86400000)
export const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1).toLowerCase() : '')
export const norm = (x) =>
  String(x || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
export const match = (x, q) => norm(x).includes(norm(q))
export const sum = (rows, k) => rows.reduce((a, b) => a + (b[k] || 0), 0)
export const sort = (rows, fn, dir = 1) =>
  [...rows].sort((a, b) => (fn(a) < fn(b) ? -dir : fn(a) > fn(b) ? dir : 0))
export const productIcons = { HOME: House, CAR: CarFront, BOAT: Sailboat }
export const products = ['HOME', 'CAR', 'BOAT']
export const lossName = {
  FIR: 'Fire & smoke',
  STM: 'Wind & storm',
  WTR: 'Water damage',
  FRZ: 'Frozen pipes',
  FLD: 'Flooding',
  THF: 'Theft',
  LIA: 'Liability',
  COL: 'Collision',
  GLS: 'Glass',
  ANM: 'Animals',
  WTH: 'Hail & weather',
  SNK: 'Sinking',
  ICE: 'Ice damage',
}
export const offices = ['North Shore', 'South Shore', 'Harbor']
export const statuses = ['new', 'open', 'decided', 'closed']
export const isOpen = (c) => c.status !== 'closed'
export const overdue = (c) => isOpen(c) && c.idle > 30
export const due = (c) => isOpen(c) && c.due && c.due <= today
export const unassigned = (c) => isOpen(c) && !c.adjusterId
export const balance = (c) =>
  c.estimateCents == null
    ? null
    : Math.max(
        0,
        Math.min(
          c.estimateCents - c.deductibleCents - c.issuedCents - c.waitingCents,
          c.limitCents - c.paidCents - c.waitingCents,
        ),
      )
export const flags = (c) =>
  [
    c.closed && c.reserveCents && 'Closed with reserve',
    isOpen(c) && c.adjusterId === 'wfenner' && 'Former adjuster',
    c.paidCents > c.limitCents && 'Above policy limit',
    !c.covered && c.issuedCents && 'Paid without coverage',
    c.paidCents < 0 && 'Excess recovery',
    c.possibleDuplicate && 'Possible duplicate',
    c.preHire && 'Reported before adjuster joined',
    !c.covered && isOpen(c) && c.reserveCents > 0 && 'Reserved without coverage',
  ].filter(Boolean)
export const nameOf = (staff, id) => staff[id]?.name || 'Unassigned'
export const initials = (n) =>
  n
    ? n
        .split(' ')
        .map((x) => x[0])
        .join('')
        .slice(0, 2)
    : '–'
export function Avatar({ name, size = 32 }) {
  const ix = name ? [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 7 : 0
  return (
    <span
      aria-hidden="true"
      className={'avatar av' + ix}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.37) }}
    >
      {initials(name)}
    </span>
  )
}
export function Person({ id, short = false, size = 28 }) {
  const { staff } = useApp()
  if (!id) return <span className="muted">Unassigned</span>
  const name = nameOf(staff, id)
  return (
    <span className="row gap8 nowrap">
      <Avatar name={name} size={size} />
      {short ? name.split(' ')[0] + ' ' + name.split(' ')[1][0] + '.' : name}
      {staff[id]?.left && <span className="badge amber">Left</span>}
    </span>
  )
}
export function Product({ code, size = 36 }) {
  const Icon = productIcons[code]
  return (
    <span title={cap(code)} className={'product ' + code} style={{ width: size, height: size }}>
      <Icon size={size * 0.55} />
    </span>
  )
}
export function Status({ s }) {
  return <span className={'badge dot ' + s}>{s === 'waiting' ? 'Waiting' : cap(s)}</span>
}
export function ClaimLabel({ c, reverse = false }) {
  return (
    <div className="row gap12">
      <Product code={c.product} />
      <div className="stack gap4">
        <strong>{reverse ? c.id : c.name}</strong>
        <small>{reverse ? c.name : c.id}</small>
      </div>
    </div>
  )
}
export function Empty({ children = 'No matches. Try a different filter.' }) {
  return <div className="empty">{children}</div>
}
export function SearchBox({ value, set, placeholder = 'Search', ...props }) {
  return (
    <label className="searchbox row gap8">
      <Search size={17} />
      <input
        autoComplete="off"
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
        {...props}
      />
    </label>
  )
}
export function Field({ label, children, hint }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  )
}
export function MoneyInput({ value, set, positive = false, ...props }) {
  return (
    <div className="moneyinput">
      <span>$</span>
      <input
        type="number"
        min={positive ? '0.01' : '0'}
        step="0.01"
        max="10000000000"
        placeholder="0.00"
        value={value}
        onChange={(e) => set(e.target.value)}
        {...props}
      />
    </div>
  )
}
export function Modal({ title, children, close, width = 510, className = '' }) {
  const ref = useRef()
  const app = useApp()
  const dismiss = close || app.closeModal
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    const first = dialog.querySelector('[data-focus], input:not([type=hidden]), textarea, select')
    first?.focus()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      aria-label={title}
      className={className}
      style={{ width }}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        dismiss()
      }}
      onMouseDown={(e) => {
        if (
          e.target === ref.current &&
          (e.clientX < e.target.getBoundingClientRect().left ||
            e.clientX > e.target.getBoundingClientRect().right)
        )
          dismiss()
      }}
    >
      <div className="modal-head between">
        <h2>{title}</h2>
        <button aria-label="Close dialog" className="icon" type="button" onClick={dismiss}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function Alert({ children, tone = 'orange' }) {
  return (
    <div role="alert" className={'alert ' + tone}>
      {tone === 'green' ? <Check /> : <AlertTriangle />}
      <div>{children}</div>
    </div>
  )
}
export function Actions({ submit = 'Save changes', disabled = false, close, error, children, busy = false }) {
  const app = useApp()
  return (
    <>
      {error && <Alert>{error}</Alert>}
      <div className="actions row gap10">
        {children}
        <span className="grow" />
        <button type="button" className="btn" disabled={busy} onClick={close || app.closeModal}>
          Cancel
        </button>
        <button className="btn primary" disabled={busy || disabled} type="submit">
          {busy ? 'Saving…' : submit}
        </button>
      </div>
    </>
  )
}
export function AdjusterSelect({ value, set, office, required = false }) {
  const { people, claims } = useApp()
  return (
    <select
      aria-label="Adjuster"
      value={value || ''}
      onChange={(e) => set(e.target.value)}
      required={required}
    >
      <option value="">{required ? 'Select adjuster' : 'Unassigned'}</option>
      {people
        .filter((p) => p.role === 'ADJUSTER' && p.team === office && !p.left)
        .map((p) => (
          <option key={p.login} value={p.login}>
            {p.name} · {claims.filter((c) => c.adjusterId === p.login && isOpen(c)).length} open
          </option>
        ))}
    </select>
  )
}
export function toCSV(title, cols, rows) {
  const escape = (v) => {
    const text = String(v ?? '')
    return (
      '"' + ((typeof v === 'string' && /^[=+@\-\t\r]/.test(v) ? "'" : '') + text).replaceAll('"', '""') + '"'
    )
  }
  const str = [cols.map((c) => c[0]), ...rows.map((r) => cols.map((c) => c[1](r)))]
    .map((row) => row.map(escape).join(','))
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + str], { type: 'text/csv;charset=utf-8' }))
  a.download = 'Harbor-Pine-' + title.replaceAll(' ', '-') + '-' + today + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
export const fieldNames = {
  legacyNote: 'Imported note',
  legacyPayment: 'Imported payment',
  status: 'Status',
  adjusterId: 'Adjuster',
  reserveCents: 'Reserve',
  estimateCents: 'Estimate',
  note: 'Note',
  payment: 'Payment',
  lossDate: 'Loss date',
  place: 'Location',
  story: 'Incident',
  nextStep: 'Next step',
  due: 'Due date',
  loss: 'Loss type',
  policyId: 'Policy',
  reported: 'Reported',
  closed: 'Closed',
  covered: 'Covered',
  office: 'Office',
}
export function describe(k, v, staff) {
  if (v == null || v === '') return '—'
  if (k.endsWith('Cents')) return usd(v, true)
  if (k === 'adjusterId') return nameOf(staff, v)
  if (k === 'payment' || k === 'legacyPayment')
    return [
      v.id,
      cap(v.status),
      v.amountCents != null && usd(v.amountCents, true),
      v.payee,
      v.signedBy && 'Signed by ' + nameOf(staff, v.signedBy),
    ]
      .filter(Boolean)
      .join(' · ')
  if (k === 'status') return cap(v)
  if (k === 'loss') return lossName[v]
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  return v
}
