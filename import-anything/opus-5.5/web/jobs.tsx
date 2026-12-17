import { useEffect, useRef, useState } from 'preact/hooks'
import { api, type View, type Job, type Item, type Like } from './api.ts'
import { num } from './format.ts'
import { sound } from './sound.ts'
import { Tick } from './table.tsx'

type Props = { view: View; latest: { current: View | null }; setView: (v: View) => void; onError: (s: string | null) => void; first: boolean }
const FIRST = 8
let streak = 0

export function Jobs({ view, latest, setView, onError, first }: Props) {
  const [gone, setGone] = useState<Set<number>>(new Set())
  const [offer, setOffer] = useState<{ key: string; list: Like[]; field: string; after: string } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(timer.current), [])

  /** Send what was typed. Rows that are right now leave; the rest say what is still wrong. */
  const send = async (key: string, fixes: { line: number; typed: Record<string, string> }[], ask?: { line: number; field: string; raw: string; typed: string }) => {
    onError(null)
    try {
      const v = await api.fix(view.id, fixes)
      latest.current = v
      const still = new Set(v.jobs.flatMap((j) => j.items.map((i) => i.line)))
      const right = fixes.map((f) => f.line).filter((l) => !still.has(l))
      if (right.length) {
        right.length > 1 ? sound.many(right.length, streak) : sound.right(streak)
        streak = (streak + right.length) % 12
        setGone((g) => new Set([...g, ...right]))
      } else sound.wrong()
      clearTimeout(timer.current)
      timer.current = setTimeout(() => { setView(latest.current!); setGone(new Set()) }, right.length ? 520 + Math.min(right.length, 12) * 45 : 0)
      if (ask && right.length) {
        const list = await api.like(view.id, ask)
        setOffer(list.length ? { key, list, field: ask.field, after: ask.typed } : null)
      } else if (!ask) setOffer(null)
      return right.length === fixes.length
    } catch (e) { onError((e as Error).message); sound.wrong(); return false }
  }
  const total = view.plan.waiting
  return (
    <section class={`jobs ${first ? 'first' : ''}`} id="waiting">
      {total > 0 && <header>
        <h2>{total === 1 ? 'One row waits for you' : `${num(total)} rows wait for you`}</h2>
        <p>Put them right here, or leave them. Your file stays as it is.</p>
      </header>}
      {view.jobs.map((j) => <JobBox key={j.key} job={j} view={view} gone={gone} send={send} offer={offer?.key === j.key ? offer : null} drop={() => setOffer(null)}
        skip={async (line, s) => { try { setView(await api.skip(view.id, line, s)); sound.tear() } catch (e) { onError((e as Error).message) } }} />)}
      {view.skipped.length > 0 && (
        <p class="skipped">You left out {view.skipped.length === 1 ? 'one row' : `${view.skipped.length} rows`}: {view.skipped.map((s) => <span key={s.line}>{s.name ?? 'line ' + s.line} <button class="link" onClick={async () => setView(await api.skip(view.id, s.line, false))}>bring back</button></span>)}</p>
      )}
    </section>
  )
}

type BoxProps = { job: Job; view: View; gone: Set<number>; send: (key: string, fixes: { line: number; typed: Record<string, string> }[], ask?: { line: number; field: string; raw: string; typed: string }) => Promise<boolean>; offer: { list: Like[]; field: string; after: string } | null; drop: () => void; skip: (line: number, s: boolean) => void }

function JobBox({ job, gone, send, offer, drop, skip }: BoxProps) {
  const [all, setAll] = useState(false)
  const items = all || job.items.length <= FIRST + 2 ? job.items : job.items.slice(0, FIRST)
  const suggested = job.items.filter((i) => i.suggestion && !i.also.length)
  const clearable = job.items.filter((i) => i.canClear)
  const box = useRef<HTMLDivElement>(null)
  // A column of numbers copied from somewhere else fills the rows downwards.
  const paste = (line: number, text: string) => {
    const vals = text.split(/\r\n|\r|\n/).map((s) => s.trim()).filter(Boolean)
    const at = job.items.findIndex((i) => i.line === line)
    send(job.key, job.items.slice(at, at + vals.length).map((i, k) => ({ line: i.line, typed: { [i.field]: vals[k] } })))
  }
  const next = (line: number) => {
    const list = [...(box.current?.querySelectorAll<HTMLInputElement>('.fix:not(.gone) input') ?? [])]
    const at = list.findIndex((x) => x.closest('[data-line]')?.getAttribute('data-line') === String(line))
    ;(list[at + 1] ?? list.find((x) => x.closest('[data-line]')?.getAttribute('data-line') !== String(line)))?.focus()
  }
  return (
    <div class="job" ref={box} data-film={'job-' + job.key}>
      <div class="jobhead">
        <div><h3>{job.title}</h3><p>{job.hint}</p></div>
        <div class="batch">
          {suggested.length > 1 && <button class="key small" data-film="suggest-all" onClick={() => send(job.key, suggested.map((i) => ({ line: i.line, typed: { [i.field]: i.suggestion! } })))}>Use our {num(suggested.length)} suggestions</button>}
          {clearable.length > 1 && <button class="key small plain" data-film="clear-all" onClick={() => send(job.key, clearable.map((i) => ({ line: i.line, typed: { [i.field]: '' } })))}>{job.clearText} <span>{clearable.length === job.items.length ? `all ${num(clearable.length)}` : num(clearable.length)}</span></button>}
        </div>
      </div>
      {offer && (
        <div class="offer">
          <p>{offer.after === '' ? `Leave it empty for the other ${num(offer.list.length)} too?` : offer.list.length === 1 ? 'The same fix puts one more right:' : `The same fix puts ${num(offer.list.length)} more right:`}</p>
          {offer.after !== '' && <ul>{offer.list.slice(0, 3).map((l) => <li key={l.line}><b>{l.name}</b> {l.value}</li>)}{offer.list.length > 3 && <li>and {num(offer.list.length - 3)} more</li>}</ul>}
          <button class="key small" data-film="offer" onClick={() => { send(job.key, offer.list.map((l) => ({ line: l.line, typed: { [offer.field]: l.value } }))); drop() }}>{offer.list.length === 1 ? 'Fix that one too' : `Fix those ${num(offer.list.length)} too`}</button>
          <button class="link" onClick={drop}>No, I’ll do them myself</button>
        </div>
      )}
      <ul class="fixes">
        {items.map((i) => <Fix key={i.line} item={i} gone={gone.has(i.line)} at={[...gone].indexOf(i.line)} send={(t, ask) => send(job.key, [{ line: i.line, typed: t }], ask)} next={() => next(i.line)} paste={(t) => paste(i.line, t)} skip={() => skip(i.line, true)} />)}
      </ul>
      {items.length < job.items.length && <button class="link more" onClick={() => setAll(true)}>Show the other {num(job.items.length - items.length)}</button>}
    </div>
  )
}

const LABEL: Record<string, string> = { name: 'Name', email: 'Email', phone: 'Phone', street: 'Street', city: 'Town', postcode: 'Postcode', since: 'Customer since', owesCents: 'Owes you', mayEmail: 'May email' }
const PLACE: Record<string, string> = { name: 'First and last name', email: 'name@somewhere.com', phone: 'Phone number', street: 'Street and number', city: 'Town', postcode: 'Postcode', since: 'Like 5 Aug 2019', owesCents: 'Like 12.50', mayEmail: 'yes or no' }

function Fix({ item, gone, at, send, next, paste, skip }: { item: Item; gone: boolean; at: number; send: (t: Record<string, string>, ask?: { line: number; field: string; raw: string; typed: string }) => Promise<boolean>; next: () => void; paste: (t: string) => void; skip: () => void }) {
  const who = [item.name && item.field !== 'name' ? null : item.email, item.phone, item.city].filter(Boolean).join(' · ')
  const bads = [{ field: item.field, raw: item.raw, reason: item.reason, suggestion: item.suggestion }, ...item.also]
  return (
    <li class={`fix ${gone ? 'gone' : ''}`} data-line={item.line} style={{ '--at': Math.max(0, at) }}>
      <div class="person"><b>{item.name ?? 'No name'}</b><small>line {item.line}{who ? ' · ' + who : item.street ? ' · ' + item.street : ''}</small></div>
      <div class="inputs">
        {item.reason && bads.map((b) => <One key={b.field} bad={b} item={item} send={send} next={next} paste={paste} contact={b.field === 'email' && b.raw === '' } />)}
      </div>
      <div class="else">
        {item.choices.map((c) => <button key={c} class="chip" onClick={() => send({ [item.field]: c })}>{c}</button>)}
        {item.canClear && <button class="link" onClick={() => send({ [item.field]: '' }, { line: item.line, field: item.field, raw: item.raw, typed: '' })}>Leave it empty</button>}
        <button class="link quiet" onClick={skip}>Leave this row out</button>
      </div>
      <span class="ticked"><Tick /></span>
    </li>
  )
}

function One({ bad, item, send, next, paste, contact }: { bad: { field: string; raw: string; reason: string; suggestion: string | null }; item: Item; send: (t: Record<string, string>, ask?: { line: number; field: string; raw: string; typed: string }) => Promise<boolean>; next: () => void; paste: (t: string) => void; contact: boolean }) {
  const keep = /^(email|since|name|owesCents)$/.test(bad.field) && !bad.raw.startsWith('#')
  const [v, setV] = useState(keep ? bad.raw : '')
  const sent = useRef(keep ? bad.raw : '')
  const original = useRef(bad.raw)
  const [busy, setBusy] = useState(false)
  const go = async (text: string, move: boolean) => {
    if (busy || text.trim() === sent.current.trim()) return
    sent.current = text
    setBusy(true)
    // No email and no phone: whichever was typed goes where it belongs.
    const field = contact && !text.includes('@') && /\d{3}/.test(text) ? 'phone' : bad.field
    const ok = await send({ [field]: text }, { line: item.line, field: bad.field, raw: original.current, typed: text })
    setBusy(false)
    if (ok && move) next()
  }
  return (
    <div class="one">
      <label>
        <span class="vh">{LABEL[bad.field]} for {item.name ?? `line ${item.line}`}</span>
        <input value={v} placeholder={contact ? 'Email or phone number' : PLACE[bad.field]} inputMode={bad.field === 'phone' ? 'tel' : bad.field === 'email' && !contact ? 'email' : 'text'} autoComplete="off" spellcheck={false}
          onInput={(e) => setV(e.currentTarget.value)}
          onPaste={(e) => { const t = e.clipboardData?.getData('text') ?? ''; if (/[\r\n]\S/.test(t)) { e.preventDefault(); paste(t) } }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); sent.current === v && keep ? null : go(v, true) } }}
          onBlur={() => { if (v.trim()) go(v, false) }} />
        <button class="ok" tabIndex={-1} disabled={busy || !v.trim() || v.trim() === sent.current.trim()} onClick={() => go(v, true)}>Done</button>
      </label>
      <p class="why">{bad.reason}</p>
      {bad.suggestion && <button class="chip" data-film="suggest" onMouseDown={(e) => e.preventDefault()} onClick={() => { setV(bad.suggestion!); go(bad.suggestion!, true) }}>Did you mean <b>{bad.suggestion}</b>?</button>}
    </div>
  )
}
