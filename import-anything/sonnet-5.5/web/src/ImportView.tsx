// One file, from "here are your people" to "they're in" — and back out again.

import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Detail, Field, Row } from './api'
import { Columns } from './Columns'
import { Count } from './Count'
import { Jobs } from './Jobs'
import { People } from './People'
import { date, FIELD_NAMES, money, num, plural, when } from './format'

export interface Actions {
  onField: (index: number, field: string) => void
  onOrder: (index: number, order: string) => void
  onFix: (edits: { line: number; values: Partial<Record<Field, string>> }[]) => Promise<void>
  onUnfix: (line: number) => void
  onCommit: () => void
  onUndo: () => void
  onBook: () => void
  onAnother: () => void
}

export function tally(rows: Row[]) {
  const t = { new: 0, joined: 0, willAdd: 0, willJoin: 0, waiting: 0 }
  for (const r of rows) t[r.status]++
  return t
}

/** "1 line of headings, 6 page lines, 1 empty line" */
function otherLines(detail: Detail): string {
  const kinds = new Map<string, number>()
  for (const s of detail.skipped) kinds.set(s.kind, (kinds.get(s.kind) ?? 0) + 1)
  const names: [string, string, string][] = [
    ['header', 'line of headings', 'lines of headings'], ['title', 'title line', 'title lines'], ['page', 'page number line', 'page number lines'],
    ['repeat', 'repeat of the headings', 'repeats of the headings'], ['note', 'section heading', 'section headings'], ['total', 'total line', 'total lines'],
    ['end', 'end-of-report line', 'end-of-report lines'], ['blank', 'empty line', 'empty lines'],
  ]
  return names.filter(([k]) => kinds.get(k)).map(([k, one, many]) => plural(kinds.get(k)!, one, many)).join(', ')
}

/** Every row of the file, in exactly one of these piles. */
function Ledger({ detail }: { detail: Detail }) {
  const t = tally(detail.rows)
  const known = detail.rows.filter((r) => r.status === 'waiting' && r.known).length
  const parts = [
    { key: 'new', n: t.new, label: 'in your book, new' },
    { key: 'joined', n: t.joined, label: 'same as someone already listed' },
    { key: 'willAdd', n: t.willAdd, label: 'new, ready to come in' },
    { key: 'willJoin', n: t.willJoin, label: t.willAdd === 0 && detail.bookSize > 0 ? 'already in your book' : 'same as someone already listed' },
    { key: 'waiting knownrow', n: known, label: 'in your book already, but this copy still needs an answer' },
    { key: 'waiting', n: t.waiting - known, label: 'waiting for you' },
  ].filter((p) => p.n > 0)
  const total = detail.rows.length
  return (
    <div class="ledger" data-film="ledger">
      <div class="bar" role="img" aria-label="Where the rows of your file went">
        {parts.map((p) => (
          <span key={p.key} class={`seg ${p.key}`} style={{ flexGrow: p.n }} />
        ))}
      </div>
      <div class="sum">
        <span class="term total">
          <b>{num(total)}</b>
          <small>{total === 1 ? 'customer row' : 'customer rows'} in your file</small>
        </span>
        <span class="op">=</span>
        {parts.map((p, i) => (
          <>
            {i > 0 && <span class="op">+</span>}
            <span class="term" key={p.key}>
              <b>
                <i class={`dot ${p.key}`} />
                {num(p.n)}
              </b>
              <small>{p.label}</small>
            </span>
          </>
        ))}
        {parts.reduce((a, p) => a + p.n, 0) === total && <span class="adds">✓ adds up</span>}
      </div>
    </div>
  )
}

function Noticed({ detail }: { detail: Detail }) {
  const notes: string[] = []
  const has = (n: string) => detail.rows.filter((r) => r.notes.includes(n)).length
  if (has('date-serial')) notes.push('Dates saved as spreadsheet day-numbers are dates again')
  if (has('postcode-zero')) notes.push(`${plural(has('postcode-zero'), 'postcode')} got back the 0 the spreadsheet cut off`)
  if (detail.repaired) notes.push('Garbled accents have been put right')
  if (detail.mended.length) notes.push(`${plural(detail.mended.length, 'broken line')} mended`)
  if (detail.skipped.length) notes.push(`Left out, because they aren’t people: ${otherLines(detail)}`)
  if (detail.columns.some((c) => c.field === 'mayEmail' && c.inverted)) notes.push('Your “don’t email” marks are respected')

  const c = detail.claimed
  let check: { ok: boolean; text: string } | null = null
  if (c && (c.count !== null || c.sum !== null)) {
    const sum = detail.rows.reduce((a, r) => a + (r.values.owesCents ?? 0), 0)
    const bits: string[] = []
    let ok = true
    if (c.count !== null) {
      ok &&= c.count === detail.rows.length
      bits.push(`${num(c.count)} customers (we read ${num(detail.rows.length)})`)
    }
    if (c.sum !== null) {
      ok &&= c.sum === sum
      const held = detail.rows.filter((r) => r.status === 'waiting' && !r.known).reduce((a, r) => a + (r.values.owesCents ?? 0), 0)
      bits.push(
        `${money(c.sum, detail.currency)} owed (ours add up to ${money(sum, detail.currency)}${held ? `, of which ${money(held, detail.currency)} is on rows still waiting` : ''})`,
      )
    }
    check = { ok, text: `Your file’s own total line says ${bits.join(' and ')}.` }
  }
  if (!notes.length && !check) return null
  return (
    <div class="noticed">
      {check && <span class={`check ${check.ok ? 'ok' : 'off'}`}>{check.ok ? '✓' : '!'} {check.text}</span>}
      {notes.map((n) => (
        <span key={n}>{n}</span>
      ))}
    </div>
  )
}

const KIND_NAMES: Record<string, string> = {
  header: 'column headings', title: 'title', page: 'page number', repeat: 'headings again', total: 'total', note: 'section heading', end: 'end of report', blank: 'empty line',
}

/** One small square for every line of the file, so nothing can go missing unseen. */
function LineMap({ detail }: { detail: Detail }) {
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null)
  // the squares ripple in the first time they are looked at
  const [wave, setWave] = useState(false)
  const map = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const seen = new IntersectionObserver((e) => {
      if (!e[0].isIntersecting) return
      setWave(true)
      seen.disconnect()
    })
    if (map.current) seen.observe(map.current)
    return () => seen.disconnect()
  }, [])
  const cells = useMemo(() => {
    const all = [
      ...detail.rows.map((r) => ({ line: r.line, cls: r.status, text: `${r.values.name ?? 'No name'}` })),
      ...detail.skipped.map((s) => ({ line: s.line, cls: s.kind === 'blank' ? 'blank' : 'skipped', text: `${KIND_NAMES[s.kind]}${s.text ? ': ' + s.text : ''}` })),
    ]
    all.sort((a, b) => a.line - b.line)
    // a very long file shares each square between a few lines; anything waiting still shows
    const per = Math.ceil(all.length / 2400)
    if (per <= 1) return all
    return Array.from({ length: Math.ceil(all.length / per) }, (_, i) => {
      const group = all.slice(i * per, (i + 1) * per)
      const lead = group.find((c) => c.cls === 'waiting') ?? group.find((c) => c.cls !== 'skipped' && c.cls !== 'blank') ?? group[0]
      return { line: group[0].line, cls: lead.cls, text: lead.text, to: group[group.length - 1].line }
    })
  }, [detail])
  const per = Math.ceil((detail.rows.length + detail.skipped.length) / 2400)
  const others = detail.skipped.filter((s) => s.kind !== 'blank')
  return (
    <section class="block" data-film="lines">
      <header class="block-head">
        <h2>Where every line of your file went</h2>
        <p>
          {plural(detail.rows.length, 'customer')}
          {detail.skipped.length > 0 && <>, {otherLines(detail)}</>}.{' '}
          {detail.lines > detail.rows.length + detail.skipped.length && <>That makes {num(detail.lines)} lines, because some customers run over more than one. </>}
          One square for {per > 1 ? `every ${per}` : 'each'}; point at one to see it.
        </p>
      </header>
      <div
        ref={map}
        class={`linemap ${cells.length > 900 ? 'dense' : ''} ${wave ? 'wave' : ''}`}
        onMouseLeave={() => setTip(null)}
        onMouseMove={(e) => {
          const i = (e.target as HTMLElement).dataset.i
          if (i === undefined) return setTip(null)
          const c = cells[+i]
          setTip({ x: e.clientX, y: e.clientY, text: `${'to' in c ? `Lines ${c.line}–${c.to}, including` : `Line ${c.line} —`} ${c.text}` })
        }}
      >
        {cells.map((c, i) => (
          <i key={c.line} data-i={i} class={c.cls} style={{ animationDelay: `${Math.round(i * Math.min(2, 1300 / cells.length))}ms` }} />
        ))}
      </div>
      {tip && (
        <div class="tip" style={{ left: `${Math.min(tip.x + 14, innerWidth - 340)}px`, top: `${tip.y + 16}px` }}>
          {tip.text}
        </div>
      )}
      {others.length > 0 && (
        <details>
          <summary>{others.length === 1 ? 'The one line that isn’t a customer' : `The ${num(others.length)} lines that aren’t customers`}</summary>
          <ul class="skipped">
            {others.slice(0, 60).map((s) => (
              <li key={s.line}>
                <span class="muted">line {s.line}</span> <b>{KIND_NAMES[s.kind]}</b> {s.text}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

function ActionBar({ detail, busy, actions }: { detail: Detail; busy: boolean; actions: Actions }) {
  const t = tally(detail.rows)
  const inBook = t.new + t.joined
  const ready = t.willAdd + t.willJoin
  const { add, change } = detail.next
  let title: preact.ComponentChildren
  let sub: preact.ComponentChildren
  const toJobs = () => document.querySelector('[data-film="jobs"]')?.scrollIntoView({ behavior: 'smooth' })
  const toColumns = () => document.querySelector('[data-film="columns"]')?.scrollIntoView({ behavior: 'smooth' })
  const wait = t.waiting > 0 && (
    <>
      {' '}
      {plural(t.waiting, 'row waits', 'rows wait')} for you — the rest don’t have to.{' '}
      <button class="link" onClick={toJobs}>
        Show me
      </button>
    </>
  )
  const joins = ready - add

  const nothingNew = ready > 0 && add === 0 && change === 0
  let label = ''

  if (nothingNew) {
    title = <>Nothing new here</>
    sub = (
      <>
        {plural(ready, 'row is', 'rows are')} about people already in your book, saying the same things. Bringing this in changes nothing.{wait}
      </>
    )
    label = 'Bring it in anyway'
  } else if (ready > 0) {
    title = inBook ? (
      <>{plural(ready, 'more row is', 'more rows are')} ready</>
    ) : detail.undoneAt ? (
      <>Taken back. Your book is as it was.</>
    ) : detail.bookSize ? (
      <>Nothing from this file is in your book yet</>
    ) : (
      <>Nothing is in your book yet</>
    )
    sub = (
      <>
        This will add <b>{num(add)}</b> new {add === 1 ? 'customer' : 'customers'} and change <b>{num(change)}</b> you already have.
        {change > 0 && (
          <>
            {' '}
            <button class="link" onClick={() => document.getElementById('changes')?.scrollIntoView({ behavior: 'smooth' })}>
              See what changes
            </button>
            .
          </>
        )}
        {joins > 0 && <> {plural(joins, 'row is', 'rows are')} about someone already listed, and will be joined, not doubled.</>}
        {wait}
        {!inBook && (
          <>
            {' '}
            ·{' '}
            <button class="link" onClick={toColumns}>
              Check the columns first
            </button>
          </>
        )}
      </>
    )
    label = !add ? `Change ${plural(change, 'customer')}` : change ? `Bring in ${num(add)}, change ${num(change)}` : inBook ? `Bring in ${num(add)} more` : `Bring in ${plural(add, 'customer')}`
  } else if (inBook) {
    title = (
      <>
        <span class="tick">✓</span> Done: {num(detail.added)} added, {num(detail.changed)} changed, {num(t.waiting)} waiting
      </>
    )
    sub = (
      <>
        {t.waiting ? 'Fix the waiting rows whenever you like — today or next week.' : 'Every row in your file is accounted for.'} Changed your mind? The whole import can be taken back.
      </>
    )
  } else {
    title = <>Nothing is in your book yet</>
    sub = t.waiting ? <>Every row needs something first. Put one right and it can come in.</> : <>There is nobody to bring in from this file.</>
  }

  return (
    <div class="actionbar" data-film="bar">
      <div class="inner">
        <div class="says" aria-live="polite">
          <h4>{title}</h4>
          <p>{sub}</p>
        </div>
        <div class="buttons">
          {inBook > 0 && (
            <button class="quiet" data-film="undo" disabled={busy} onClick={actions.onUndo}>
              Take this import back
            </button>
          )}
          {ready > 0 ? (
            <button class={nothingNew ? 'secondary' : 'primary'} data-film="commit" disabled={busy} onClick={actions.onCommit}>
              {busy ? 'Bringing them in…' : label}
            </button>
          ) : (
            inBook > 0 && (
              <>
                {t.waiting > 0 && (
                  <button class="secondary" data-film="open-book" onClick={actions.onBook}>
                    Open your book
                  </button>
                )}
                <button class="primary" data-film={t.waiting ? 'to-jobs' : 'open-book'} onClick={t.waiting ? toJobs : actions.onBook}>
                  {t.waiting ? `Fix the ${plural(t.waiting, 'waiting row')}` : 'Open your book'}
                </button>
              </>
            )
          )}
        </div>
      </div>
    </div>
  )
}

function say(field: string, v: unknown, currency: string): string {
  if (v === null || v === undefined || v === '') return 'nothing'
  if (field === 'owesCents') return money(v as number, currency)
  if (field === 'since') return date(v as string)
  if (field === 'mayEmail') return v ? 'yes' : 'no'
  return String(v)
}

/** Who is already in the book and would be altered, and exactly how. */
function Changes({ detail }: { detail: Detail }) {
  const [all, setAll] = useState(false)
  if (!detail.changes.length) return null
  return (
    <section class="block" data-film="changes" id="changes">
      <header class="block-head">
        <h2>{plural(detail.next.change, 'person', 'people')} in your book will change</h2>
        <p>Where this file says something different from your book, the file wins. Check these before you bring it in.</p>
      </header>
      <ul class="rowsheet">
        {detail.changes.slice(0, all ? 40 : 6).map((c, i) => (
          <li key={i}>
            <strong>{c.name}</strong>
            <span>
              {c.fields.map((f) => (
                <span class="diff" key={f.field}>
                  {FIELD_NAMES[f.field] ?? f.field}: <s>{say(f.field, f.from, detail.currency)}</s> → <b>{say(f.field, f.to, detail.currency)}</b>
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
      {detail.changes.length > 6 && (
        <button class="link" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show ${num(detail.changes.length)} of them`}
        </button>
      )}
    </section>
  )
}

/** Proof of "nobody doubled": who was written more than once. */
function Joined({ detail }: { detail: Detail }) {
  const [all, setAll] = useState(false)
  const twice = detail.joins.filter((j) => j.lines.length > 1)
  if (!twice.length) return null
  const list = (lines: number[]) => `lines ${lines.slice(0, -1).join(', ')} and ${lines[lines.length - 1]}`
  return (
    <section class="block" data-film="joined">
      <header class="block-head">
        <h2>{plural(twice.length, 'person is', 'people are')} written more than once</h2>
        <p>Same name with the same email or phone, so each is one customer. Where both lines say something, the lower line wins.</p>
      </header>
      <ul class="rowsheet">
        {twice.slice(0, all ? 300 : 4).map((j) => (
          <li key={j.lines[0]}>
            <strong>{j.name}</strong>
            <span>
              {list(j.lines)} → one customer
            </span>
          </li>
        ))}
      </ul>
      {twice.length > 4 && (
        <button class="link" onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${num(twice.length)}`}
        </button>
      )}
    </section>
  )
}

export function ImportView({ detail, busy, actions }: { detail: Detail; busy: boolean; actions: Actions }) {
  const twice = detail.joins.some((j) => j.lines.length > 1)
  const t = tally(detail.rows)
  const inBook = t.new + t.joined
  const n = detail.rows.length
  const allKnown = inBook === 0 && t.willAdd === 0 && t.willJoin > 0
  const stillOut = detail.rows.filter((r) => r.status === 'waiting' && !r.known).length
  return (
    <main class="import">
      <section class="headline">
        <p class="file">
          <span class="doc" />
          {detail.name}
        </p>
        {inBook ? (
          <h1 key="in">
            {detail.added > 0 ? (
              <>
                <span class="num">
                  <Count to={detail.added} from={0} />
                </span>{' '}
                {detail.added === 1 ? 'customer is' : 'customers are'} now in your book
              </>
            ) : (
              <>
                All <span class="num">{num(inBook)}</span> matched people already in your book
              </>
            )}
          </h1>
        ) : n && twice ? (
          <h1 key="found">Here are your customers</h1>
        ) : n ? (
          <h1 key="found">
            Here {n === 1 ? 'is your customer' : <>are your <span class="num">{num(n)}</span> customers</>}
          </h1>
        ) : (
          <h1>We couldn’t find any customers in this file</h1>
        )}
        {allKnown && (
          <p class="banner">
            {stillOut ? `You already have ${num(n - stillOut)} of these; ${plural(stillOut, 'has', 'have')} never come in` : 'You already have all of these'}
            {detail.seenBefore?.committedAt ? ` — this same file came in on ${when(detail.seenBefore.committedAt)}` : ''}. Bringing it in again will not make two of anybody.
          </p>
        )}
        {!allKnown && detail.seenBefore && !inBook && <p class="banner">You have brought this same file in before. Nobody will be doubled.</p>}
        {n > 0 && <Ledger detail={detail} />}
        <Noticed detail={detail} />
      </section>
      {n > 0 && <People rows={detail.rows} currency={detail.currency} />}
      <Columns columns={detail.columns} locked={inBook > 0} onField={actions.onField} onOrder={actions.onOrder} />
      <Changes detail={detail} />
      <Jobs rows={detail.rows} currency={detail.currency} onFix={actions.onFix} onUnfix={actions.onUnfix} />
      <Joined detail={detail} />
      <LineMap detail={detail} />
      <p class="another">
        <button class="link" onClick={actions.onAnother}>
          Bring in another file
        </button>
      </p>
      <ActionBar detail={detail} busy={busy} actions={actions} />
    </main>
  )
}
