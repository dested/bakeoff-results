import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import type { View, RowV, Role } from './api.ts'
import type { Filter } from './app.tsx'
import { day, money, num, some } from './format.ts'

type Col = View['columns'][number]
export type Shown = { id: string; title: string; from: Col[]; min: number; grow: number; cls: string; field: string | null; text: (r: RowV) => string; node?: (r: RowV) => ComponentChildren }

const FROM: Record<string, Role[]> = { name: ['name', 'first', 'last'], phone: ['phone'], email: ['email'], street: ['street', 'address', 'house', 'street2'], city: ['city', 'address', 'place'], postcode: ['postcode', 'address', 'place'], since: ['since'], owesCents: ['owes', 'credit'], mayEmail: ['may'] }

export function shownColumns(view: View): Shown[] {
  const of = (f: string) => {
    const want = FROM[f]
    const c = view.columns.filter((x) => want.includes(x.role))
    return f === 'name' ? c.sort((a, b) => want.indexOf(a.role) - want.indexOf(b.role)) : c
  }
  const owes = (r: RowV) => {
    const c = r.v.owesCents
    if (c === null) return ''
    return c === 0 ? <span class="zero">{money(0, view.money)}</span> : c < 0 ? <span class="credit">you owe {money(c, view.money)}</span> : <b>{money(c, view.money)}</b>
  }
  const all: Shown[] = [
    { id: 'name', title: 'Name', field: 'name', from: of('name'), min: 172, grow: 1.5, cls: 'who', text: (r) => r.v.name ?? '' },
    { id: 'phone', title: 'Phone', field: 'phone', from: of('phone'), min: 140, grow: 0.8, cls: 'n', text: (r) => r.v.phone ?? '' },
    { id: 'email', title: 'Email', field: 'email', from: of('email'), min: 218, grow: 2, cls: 'soft', text: (r) => r.v.email ?? '' },
    { id: 'street', title: 'Street', field: 'street', from: of('street'), min: 148, grow: 1.4, cls: '', text: (r) => r.v.street ?? '' },
    { id: 'city', title: 'Town', field: 'city', from: of('city'), min: 132, grow: 1, cls: '', text: (r) => r.v.city ?? '' },
    { id: 'postcode', title: of('postcode').some((c) => /zip/i.test(c.heading)) ? 'Zip' : 'Postcode', field: 'postcode', from: of('postcode'), min: 106, grow: 0.3, cls: 'n', text: (r) => r.v.postcode ?? '' },
    { id: 'since', title: 'Since', field: 'since', from: of('since'), min: 144, grow: 0.5, cls: 'n', text: (r) => day(r.v.since) },
    { id: 'owesCents', title: 'Owes you', field: 'owesCents', from: of('owesCents'), min: 116, grow: 0.7, cls: 'n right', text: (r) => (r.v.owesCents === null ? '' : (r.v.owesCents < 0 ? 'you owe ' : '') + money(r.v.owesCents, view.money)), node: owes },
    { id: 'mayEmail', title: 'May email', field: 'mayEmail', from: of('mayEmail'), min: 120, grow: 0.3, cls: '', text: (r) => (r.v.mayEmail === null ? '' : r.v.mayEmail ? 'Yes' : 'No'), node: (r) => (r.v.mayEmail === null ? '' : <span class={r.v.mayEmail ? 'yes' : 'no'}>{r.v.mayEmail ? 'Yes' : 'No'}</span>) },
  ]
  return [
    ...all.filter((c) => c.from.length),
    ...view.columns.filter((c) => c.role === 'extra' && !(c.empty && !c.named)).map((c): Shown => ({ id: 'x' + c.index, title: c.named ? c.heading : 'No heading', field: null, from: [c], min: 128, grow: 0.9, cls: 'soft', text: (r) => r.v.extra[c.key] ?? '' })),
  ]
}

const H = 44
// On a small laptop everything that matters still has to be in sight: name, how to reach them, date and money.
const SNUG: Record<string, number> = { name: 138, phone: 122, email: 108, street: 94, city: 114, postcode: 60, since: 106, owesCents: 92, mayEmail: 70 }

const ROLES: [Role, string][] = [
  ['name', 'Whole name'], ['first', 'First name'], ['last', 'Last name'], ['phone', 'Phone'], ['email', 'Email'],
  ['street', 'Street'], ['city', 'Town'], ['postcode', 'Postcode'], ['address', 'Street, town and postcode together'], ['place', 'Town and postcode together'],
  ['since', 'Customer since'], ['owes', 'What they owe you'], ['credit', 'What you owe them'], ['may', 'May you email them'], ['extra', 'Something else. Keep it as a note'],
]

type Props = { view: View; fresh: boolean; wave: string; filter: Filter; setFilter: (f: Filter) => void; column: (c: { index: number; role: Role } | { flip: string }) => void; busy: boolean; toJob: (line: number) => void }

export function Table({ view, fresh, wave, filter, setFilter, column, busy, toJob }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [top, setTop] = useState(0)
  const [left, setLeft] = useState(0)
  const [size, setSize] = useState({ h: 520, w: 1200 })
  const [find, setFind] = useState('')
  const [open, setOpen] = useState<{ id: string; x: number; y: number } | null>(null)
  const cols = useMemo(() => shownColumns(view), [view])

  useEffect(() => {
    const el = box.current!
    const ro = new ResizeObserver(() => setSize({ h: el.clientHeight, w: el.clientWidth }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  useEffect(() => { box.current?.scrollTo({ top: 0 }); setTop(0) }, [filter, find, view.id])
  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null) }
    const down = (e: PointerEvent) => { if (!(e.target as Element).closest('.menu, .head button')) setOpen(null) }
    addEventListener('keydown', key)
    addEventListener('pointerdown', down)
    return () => { removeEventListener('keydown', key); removeEventListener('pointerdown', down) }
  }, [open])

  const rows = useMemo(() => {
    let r = view.rows
    if (filter === 'new') r = r.filter((x) => x.state !== 'waiting' && x.state !== 'out' && !x.joins)
    if (filter === 'joined') r = r.filter((x) => x.joins)
    if (filter === 'waiting') r = r.filter((x) => x.state === 'waiting')
    const q = find.trim().toLowerCase()
    if (q) r = r.filter((x) => cols.some((c) => c.text(x).toLowerCase().includes(q)))
    return r
  }, [view, filter, find, cols])

  const snug = size.w < 1230
  const min = (c: Shown) => (snug ? (c.title === 'Postcode' ? 84 : SNUG[c.id] ?? 112) : c.min)
  const gutter = Math.max(snug ? 42 : 54, String(view.rows[view.rows.length - 1]?.line ?? 1).length * 8 + 20 + (view.locked ? 19 : 0))
  const template = `${gutter}px ` + cols.map((c) => `minmax(${min(c)}px, ${c.grow}fr)`).join(' ')
  const width = gutter + cols.reduce((n, c) => n + min(c), 0)
  const hidden = width > size.w + 4 ? cols.filter((_, i) => gutter + cols.slice(0, i + 1).reduce((n, c) => n + min(c), 0) > left + size.w + 24).length : 0
  const from = Math.max(0, Math.floor(top / H) - 8)
  const to = Math.min(rows.length, Math.ceil((top + size.h) / H) + 8)
  const example = (c: Shown) => {
    const role = c.from[0]?.role
    if (!c.field || role === 'extra') return null
    const r = view.rows.find((x) => x.raw[c.field!] && c.text(x) && !x.bad.includes(c.field as never) && !x.typed.includes(c.field!) && interesting(c.field!, x.raw[c.field!], c.text(x)))
    return r ? [r.raw[c.field], c.text(r)] : null
  }

  const shown = open && cols.find((c) => c.id === open.id)
  const label: Record<Filter, string> = { all: '', new: 'new customers', joined: 'rows joined to somebody', waiting: 'rows that wait', aside: 'lines that aren’t customers' }

  return (
    <section class={`tablebox ${snug ? 'snug' : ''} ${fresh ? 'fresh' : ''} ${wave ? 'wave-' + wave : ''} ${busy ? 'busy' : ''}`}>
      <div class="bar">
        <h2>{view.locked ? 'The rows of your file' : 'This is how we read it'}</h2>
        <p>{view.locked ? null : 'In the wrong place? Press the heading.'}</p>
        {hidden > 0 && filter !== 'aside' && <button class="link further" onClick={() => box.current?.scrollBy({ left: size.w * 0.6, behavior: 'smooth' })}>{hidden === 1 ? 'One more column' : `${hidden} more columns`} to the right</button>}
        <label class="find"><span class="vh">Find somebody</span><input type="search" placeholder="Find somebody you know" value={find} onInput={(e) => setFind(e.currentTarget.value)} data-film="find" /></label>
      </div>
      {filter !== 'all' && <div class="only">Showing only {filter === 'aside' ? label.aside : `the ${num(rows.length)} ${label[filter]}`}. <button class="link" onClick={() => setFilter('all')}>Show everybody</button></div>}
      {filter === 'aside' ? <Aside view={view} /> : (
        <div class="scroll" ref={box} onScroll={(e) => { setTop(e.currentTarget.scrollTop); setLeft(e.currentTarget.scrollLeft) }} tabIndex={0} role="region" aria-label="Customers in this file">
          <div class="sheetbox" style={{ minWidth: width + 'px' }}>
            <div class="head" style={{ gridTemplateColumns: template }}>
              <span class="gut">Line</span>
              {cols.map((c, i) => {
                const ex = example(c)
                const called = c.from.map((x) => (x.named ? `“${x.heading}”` : `column ${x.index + 1}`)).join(' and ')
                return (
                  <button key={c.id} class={`${c.field ? '' : 'note'} ${open?.id === c.id ? 'on' : ''} ${c.from.some((x) => x.moved) ? 'moved' : ''} ${c.id === 'name' ? 'stick' : ''}`} data-film={'head-' + c.id} style={{ '--i': i }} aria-haspopup="true" aria-expanded={open?.id === c.id}
                    onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setOpen(open?.id === c.id ? null : { id: c.id, x: Math.max(12, Math.min(r.left, innerWidth - 420)), y: r.bottom }) }}>
                    <b>{c.title}</b>
                    <small>{c.field ? called : c.from[0].named ? 'kept as a note' : `column ${c.from[0].index + 1}, kept as a note`}</small>
                    {ex ? <em><s>{ex[0]}</s><i>{ex[1]}</i></em> : null}
                  </button>
                )
              })}
            </div>
            <div class="rows" style={{ height: rows.length * H + 'px' }}>
              {rows.slice(from, to).map((r, k) => (
                <div key={r.line} class={`row ${r.state} ${r.joins ? 'joined' : ''}`} style={{ gridTemplateColumns: template, transform: `translateY(${(from + k) * H}px)`, '--r': Math.min(30, k) }} onClick={r.state === 'waiting' ? () => toJob(r.line) : undefined}>
                  <span class="gut" title={r.joins ? (r.joins.line ? `Same customer as line ${r.joins.line}` : `Already in the book: ${r.joins.name}`) : undefined}>{r.state === 'in' ? <Tick /> : null}<span>{r.line}</span></span>
                  {cols.map((c, i) => {
                    const bad = c.field !== null && r.bad.includes(c.field as never)
                    const raw = c.field ? r.raw[c.field] : undefined
                    const typed = c.field !== null && r.typed.includes(c.field)
                    const body = bad ? (raw || 'nobody') : c.node ? c.node(r) : c.text(r)
                    const flips = fresh && k < 24 && raw && !bad && interesting(c.field!, raw, c.text(r))
                    return (
                      <span key={c.id} class={`${c.cls} ${bad ? 'bad' : ''} ${typed ? 'typed' : ''} ${flips ? 'flips' : ''} ${c.id === 'name' ? 'stick' : ''}`} style={{ '--i': i }} title={c.text(r) || undefined}>
                        {flips ? <><s aria-hidden="true">{raw}</s><i>{body}</i></> : bad && !raw ? missing(c.field!) : body}
                        {c.id === 'name' && r.joins ? <small class="same">{r.joins.line ? `same as line ${r.joins.line}` : 'in the book already'}</small> : null}
                      </span>
                    )
                  })}
                </div>
              ))}
              {!rows.length && <p class="none">Nobody here is called that. Try a shorter piece of the name.</p>}
            </div>
          </div>
        </div>
      )}
      {open && shown && <Menu view={view} shown={shown} at={open} column={column} close={() => setOpen(null)} />}
    </section>
  )
}

const missing = (f: string) => (f === 'name' ? 'no name' : f === 'email' ? 'no email or phone' : '?')
const squash = (s: string) => s.toLowerCase().replace(/\s+/g, '')
function interesting(field: string, raw: string, read: string) {
  if (field === 'owesCents') return raw.replace(/[^\d.,()A-Za-z-]/g, '') !== read.replace(/[^\d.,]/g, '') && squash(raw) !== squash(read) && !/^0([.,]00)?$/.test(raw)
  if (field === 'mayEmail') return !/^(yes|no)$/i.test(raw)
  return squash(raw) !== squash(read)
}

export const Tick = () => <svg class="tick" viewBox="0 0 16 16" aria-label="in the book"><path d="M3 8.500l3.300 3.300L13 4.600" /></svg>

function Aside({ view }: { view: View }) {
  const names: Record<string, string> = { heading: 'Headings', title: 'Titles', page: 'Page numbers', total: 'Totals', empty: 'Empty lines', rule: 'Ruled lines', note: 'Other lines' }
  return (
    <div class="scroll aside">
      {Object.entries(view.junk).map(([why, j]) => (
        <div key={why} class="asidegroup">
          <h3>{names[why]} <span>{j.n}</span></h3>
          {why === 'empty' ? <p>Line {j.lines.slice(0, 40).map((l) => l.line).join(', ')}</p> : <ul>{j.lines.slice(0, 60).map((l) => <li key={l.line}><span>{l.line}</span>{l.text}</li>)}</ul>}
        </div>
      ))}
    </div>
  )
}

function Menu({ view, shown, at, column, close }: { view: View; shown: Shown; at: { x: number; y: number }; column: Props['column']; close: () => void }) {
  const me = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ top: at.y + 6, max: 600 })
  useEffect(() => {
    const h = me.current!.scrollHeight
    const below = innerHeight - at.y - 24
    setPos(h <= below ? { top: at.y + 6, max: below } : { top: Math.max(12, innerHeight - Math.min(h, innerHeight - 24) - 12), max: innerHeight - 24 })
    me.current!.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true })
  }, [])
  const how = view.how
  const flips: { what: string; say: string; now: string; other: string }[] = []
  if (shown.field === 'since' && how.numericDates) flips.push(how.order === 'mdy' ? { what: 'order', say: 'The month comes first in these dates.', now: '', other: 'No, the day comes first' } : { what: 'order', say: 'The day comes first in these dates.', now: '', other: 'No, the month comes first' })
  if (shown.field === 'owesCents') flips.push(how.invert ? { what: 'invert', say: 'A plain number here is money you owe them.', now: '', other: 'No, it’s what they owe me' } : { what: 'invert', say: 'A plain number here is money they owe you.', now: '', other: 'No, it’s what I owe them' })
  if (shown.field === 'mayEmail') flips.push(how.negated ? { what: 'negated', say: 'A mark here means: don’t email them.', now: '', other: 'No, it means I may' } : { what: 'negated', say: 'A “yes” here means: you may email them.', now: '', other: 'No, it means I mustn’t' })
  if (shown.field === 'name' && shown.from.length === 1 && view.rows.some((r) => / /.test(r.v.name ?? ''))) flips.push(how.lastFirst ? { what: 'lastFirst', say: 'The last name comes first here.', now: '', other: 'No, the first name does' } : { what: 'lastFirst', say: 'The first name comes first here.', now: '', other: 'No, the last name does' })
  const locked = view.locked
  return (
    <div class="menu" ref={me} style={{ left: at.x + 'px', top: pos.top + 'px', maxHeight: pos.max + 'px' }} role="dialog" aria-label={`What ${shown.title} is`}>
      {shown.from.map((c) => (
        <div key={c.index} class="src">
          <h3>{c.named ? <>Your file calls this “{c.heading}”</> : <>Column {c.index + 1} in your file, no heading</>}</h3>
          <p class="samples">{c.samples.length ? c.samples.slice(0, 4).map((s) => <span key={s}>{s}</span>) : 'It’s empty.'}</p>
          <p class="ask">What is it?</p>
          <div class="opts" role="radiogroup">
            {ROLES.map(([r, t]) => <button key={r} role="radio" data-film={`role-${r}`} aria-checked={c.role === r || (r === 'street' && (c.role === 'street2' || c.role === 'house'))} disabled={locked} onClick={() => { if (c.role !== r) column({ index: c.index, role: r }); close() }}>{t}</button>)}
          </div>
        </div>
      ))}
      {flips.map((f) => <div key={f.what} class="flip"><p>{f.say}</p><button class="link" disabled={locked} onClick={() => { column({ flip: f.what }); close() }}>{f.other}</button></div>)}
      {locked && <p class="lockednote">These rows are in the book now. To change a column, take the import back first, then put it in again. Nothing is lost.</p>}
    </div>
  )
}
export { some }
