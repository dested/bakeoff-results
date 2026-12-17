// What the person running the shop sees: the numbers, the sentence at the top, and the orders behind every number.
import type { Engine } from './engine'
import { cardEnd, customerMessage } from './messages'
import { money, type Order } from './types'

export type Filter = 'all' | 'waiting' | 'doubt' | 'paid' | 'fixed' | 'person' | 'failed' | 'returning'
export const FILTERS: Filter[] = ['all', 'waiting', 'doubt', 'paid', 'fixed', 'person', 'failed', 'returning']

const DOUBT_AFTER_MS = 2_500
const LONG_WAIT_MS = 15 * 60_000
const REFUND_STUCK_MS = 3 * 60_000

export type Row = {
  id: string
  customer: string
  item: string
  amountCents: number
  card: string
  status: 'working' | 'paid' | 'failed'
  createdAt: number
  decidedAt: number
  waitingMs: number
  /** What we know and are doing, for the shop. */
  doing: string
  doubt: boolean
  returning: boolean
  returningCents: number
  fixed: boolean
  attempts: number
  nextAt: number
  person: string[]
  message: string
  tags: string[]
}

type Gate = { open: boolean; calm: number }
const gateOf = (e: Engine, now: number): Gate => ({ open: e.tg.open(), calm: e.tg.calmFor(now) })

export function personReasons(o: Order, now: number, calm: number): string[] {
  const out = [...o.anomalies]
  // A long outage is not a job for a person: the order will finish by itself. Waiting this long while Tollgate is well is.
  if (o.pub.status === 'working' && now - o.createdAt > LONG_WAIT_MS && calm > 3 * 60_000) out.push(`Still not settled after ${Math.round((now - o.createdAt) / 60_000)} minutes, although Tollgate has been answering for a while. Something is stuck.`)
  for (const c of Object.values(o.charges)) {
    if (c.id !== o.keepId && c.status === 'paid' && c.refundAskedAt && now - (o.fixes.find((f) => f.kind === 'duplicate')?.at ?? c.refundAskedAt) > REFUND_STUCK_MS)
      out.push(`The extra charge ${c.id} (${money(c.cents)}) still hasn't come back after ${Math.round((now - c.refundAskedAt) / 60_000) + 1}+ minutes of asking.`)
  }
  return out
}

export function rowOf(e: Engine, o: Order, now = Date.now(), gate: Gate = gateOf(e, now)): Row {
  const open = gate.open
  const p = o.pub
  const sending = o.inflight === 'charge'
  const doubt = p.status === 'working' && o.unsure && (!sending || now - o.sendBy > DOUBT_AFTER_MS)
  const returningCents = p.status === 'paid' ? Math.max(0, p.dupCents - p.returnedCents) : 0
  const person = personReasons(o, now, gate.calm)
  let doing = ''
  const secs = (ms: number) => `${Math.max(0, Math.ceil(ms / 1000))} s`
  if (p.status === 'working') {
    if (sending) doing = `Asking Tollgate now (request ${o.attempts}).`
    else if (o.unsure) doing = `Money may or may not be taken. ${open ? `Checking Tollgate's books ${o.notBefore > now ? `in ${secs(o.notBefore - now)}` : 'now'}.` : `Will check Tollgate's books when it answers.`}`
    else if (!open) doing = `Held back; nothing charged. Goes through when Tollgate is back.`
    else if (o.why === 'busy') doing = `Tollgate was busy; nothing taken. Asking again ${o.notBefore > now ? `in ${secs(o.notBefore - now)}` : 'now'}.`
    else if (o.why === 'retry') doing = `Books checked: nothing taken. Asking again, once.`
    else doing = o.attempts ? `Nothing taken so far. Asking again shortly.` : `Just arrived. Asking Tollgate shortly.`
  } else if (p.status === 'paid') {
    if (returningCents > 0) doing = `Paid. Tollgate charged twice; the extra ${money(returningCents)} is still on its way back.`
    else if (p.dupCents > 0) doing = `Paid. Tollgate charged twice; the extra ${money(p.dupCents)} is back with the customer.`
    else if (o.fixes.length) doing = o.fixes[0]!.text
    else doing = `Paid, once.`
  } else doing = `Card refused. Books show nothing taken.`
  const fixed = o.fixes.length > 0
  const tags: string[] = []
  if (p.status === 'working') tags.push('waiting')
  if (doubt) tags.push('doubt')
  if (returningCents > 0) tags.push('returning')
  if (p.status === 'paid') tags.push('paid')
  if (p.status === 'failed') tags.push('failed')
  if (fixed) tags.push('fixed')
  if (person.length) tags.push('person')
  return {
    id: o.id,
    customer: o.customer,
    item: o.item,
    amountCents: o.amountCents,
    card: cardEnd(o.card),
    status: p.status,
    createdAt: o.createdAt,
    decidedAt: p.decidedAt,
    waitingMs: p.status === 'working' ? now - o.createdAt : p.decidedAt ? p.decidedAt - o.createdAt : 0,
    doing,
    doubt,
    returning: returningCents > 0,
    returningCents,
    fixed,
    attempts: o.attempts,
    nextAt: o.notBefore,
    person,
    message: customerMessage(o, open),
    tags,
  }
}

export function listOrders(e: Engine, f: Filter, q = '', now = Date.now()) {
  const rows: Row[] = []
  const counts: Record<string, number> = { all: 0, waiting: 0, doubt: 0, paid: 0, fixed: 0, person: 0, failed: 0, returning: 0 }
  const needle = q.trim().toLowerCase()
  const gate = gateOf(e, now)
  for (const o of e.orders.values()) {
    const r = rowOf(e, o, now, gate)
    counts.all!++
    for (const t of r.tags) counts[t] = (counts[t] ?? 0) + 1
    if (f !== 'all' && !r.tags.includes(f)) continue
    if (needle && !`${r.id} ${r.customer} ${r.item} ${r.card}`.toLowerCase().includes(needle)) continue
    rows.push(r)
  }
  rows.sort((a, b) => (f === 'waiting' || f === 'doubt' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt))
  return { rows, counts }
}

type Part = string | { text: string; filter: Filter }

export function statusOf(e: Engine, now = Date.now()) {
  const h = e.tg.health(now)
  const rows: Row[] = []
  const gate = gateOf(e, now)
  for (const o of e.orders.values()) rows.push(rowOf(e, o, now, gate))
  const by = (t: string) => rows.filter((r) => r.tags.includes(t))
  const sum = (rs: Row[]) => rs.reduce((a, r) => a + r.amountCents, 0)
  const waiting = by('waiting')
  const doubt = by('doubt')
  const paid = by('paid')
  const failed = by('failed')
  const fixed = by('fixed')
  const person = by('person')
  const returning = by('returning')
  const returningCents = returning.reduce((a, r) => a + r.returningCents, 0)
  const doubtCents = sum(doubt)
  waiting.sort((a, b) => a.createdAt - b.createdAt)
  const longest = waiting[0]
  let dupCount = 0
  let dupCents = 0
  let dupBack = 0
  let falseDecline = 0
  let lostAnswer = 0
  for (const o of e.orders.values()) {
    if (o.pub.dupCents > 0) {
      dupCount++
      dupCents += o.pub.dupCents
      dupBack += o.pub.returnedCents
    }
    for (const f of o.fixes) {
      if (f.kind === 'false-decline') falseDecline++
      if (f.kind === 'lost-answer') lostAnswer++
    }
  }
  // What was put right, newest first.
  const feed: { at: number; id: string; text: string; cents: number; done: boolean; kind: string; customer: string }[] = []
  for (const o of e.orders.values()) {
    for (const f of o.fixes) {
      const isDup = f.kind === 'duplicate'
      const done = !isDup || o.pub.returnedCents >= o.pub.dupCents
      feed.push({ at: f.at, id: o.id, kind: f.kind, cents: f.cents, done, customer: o.customer, text: isDup ? (done ? `Charged twice. The extra ${money(f.cents)} is back with the customer.` : `Charged twice. The extra ${money(f.cents)} has been asked back.`) : f.text })
    }
  }
  feed.sort((a, b) => b.at - a.at)

  const dur = (ms: number) => (ms < 90_000 ? `${Math.round(ms / 1000)} s` : ms < 90 * 60_000 ? `${Math.floor(ms / 60_000)} min ${String(Math.round((ms % 60_000) / 1000)).padStart(2, '0')} s` : `${(ms / 3_600_000).toFixed(1)} h`)
  const n = (c: number, one: string, many = `${one}s`) => `${c} ${c === 1 ? one : many}`
  let tone: 'good' | 'info' | 'warn' | 'bad' = 'good'
  let title = ''
  const parts: Part[] = []
  if (person.length) {
    tone = 'bad'
    title = person.length === 1 ? 'One order needs a person' : `${person.length} orders need a person`
    parts.push({ text: n(person.length, 'order'), filter: 'person' }, ' can’t be settled by the system alone. Open it for what to do. ')
  }
  if (h.state === 'down') {
    if (tone !== 'bad') {
      tone = 'bad'
      title = 'Tollgate is not answering'
    } else title += ' · Tollgate is not answering'
    parts.push(`Tollgate has not answered for ${dur(now - h.since)}. `)
    if (waiting.length) parts.push({ text: n(waiting.length, 'order'), filter: 'waiting' }, ` ${waiting.length === 1 ? 'is' : 'are'} waiting${longest ? `, the longest for ${dur(now - longest.createdAt)}` : ''}. `)
    else parts.push('No orders are waiting. ')
    if (doubt.length) parts.push({ text: money(doubtCents), filter: 'doubt' }, ` is in doubt (${n(doubt.length, 'order')} we asked about before it went quiet). `)
    else if (waiting.length) parts.push('No money has been asked for these, so none is in doubt. ')
    parts.push('Every order is saved and will be finished on its own when Tollgate is back. Nobody needs to do anything.')
  } else if (h.state === 'shaky') {
    if (tone === 'good') {
      tone = 'warn'
      title = 'Tollgate is struggling'
    } else title += ' · Tollgate is struggling'
    parts.push(`${h.reason} `)
    if (waiting.length) parts.push({ text: n(waiting.length, 'order'), filter: 'waiting' }, ` ${waiting.length === 1 ? 'is' : 'are'} being settled, the longest for ${dur(now - (longest?.createdAt ?? now))}. `)
    if (doubt.length) parts.push({ text: money(doubtCents), filter: 'doubt' }, ' is in doubt while we check. ')
    parts.push('Nothing is asked twice and nothing is lost. The system is handling it.')
  } else if (h.state === 'unknown' && rows.length) {
    if (tone === 'good') {
      tone = 'info'
      title = 'Checking on Tollgate…'
    } else title += ' · checking on Tollgate'
    parts.push('The shop has only just started and has not heard from Tollgate yet. ')
    if (waiting.length) parts.push({ text: n(waiting.length, 'order'), filter: 'waiting' }, ` ${waiting.length === 1 ? 'is' : 'are'} waiting for the first answer. `)
    parts.push('Nothing is lost; orders go on as soon as it answers.')
  } else if (waiting.length || returning.length || doubt.length) {
    // Orders being paid right now are the shop working, not a problem: stay calm until something has really waited.
    const slow = longest ? now - longest.createdAt > 10_000 : false
    if (tone === 'good') {
      tone = slow ? 'info' : 'good'
      title = slow ? 'Tollgate is answering. Orders are settling' : 'All good'
    } else title += ' · Tollgate is answering'
    if (!slow && tone === 'good') parts.push('Tollgate is answering normally. ')
    if (waiting.length) parts.push({ text: n(waiting.length, 'order'), filter: 'waiting' }, slow ? ` ${waiting.length === 1 ? 'is' : 'are'} still being settled (the longest for ${dur(now - (longest?.createdAt ?? now))}). ` : ` ${waiting.length === 1 ? 'is' : 'are'} being paid right now. `)
    if (doubt.length) parts.push({ text: money(doubtCents), filter: 'doubt' }, ' is in doubt while we check the books. ')
    if (returning.length) parts.push({ text: money(returningCents), filter: 'returning' }, ` of double charges is on its way back to customers. `)
    if (slow && tone !== 'bad') parts.push('This is normal and needs nobody.')
  } else if (tone === 'good') {
    title = h.state === 'unknown' ? 'Checking on Tollgate…' : 'All good'
    parts.push(
      h.state === 'unknown' ? 'Waiting for the first answer from Tollgate.' : 'Tollgate is answering normally and every order is settled. ',
      rows.length ? '' : 'No orders yet today.',
    )
    if (rows.length && fixed.length) parts.push({ text: n(fixed.length, 'order'), filter: 'fixed' }, ' needed putting right earlier today, and it was. ')
  }

  const counts = { all: rows.length, waiting: waiting.length, doubt: doubt.length, paid: paid.length, failed: failed.length, fixed: fixed.length, person: person.length, returning: returning.length }
  return {
    now,
    startedAt: e.started,
    headline: { tone, title, parts },
    tollgate: h,
    counts,
    money: { paidCents: sum(paid), waitingCents: sum(waiting), doubtCents, returningCents, failedCents: sum(failed) },
    longest: longest ? { id: longest.id, createdAt: longest.createdAt, waitingMs: now - longest.createdAt } : null,
    puttingRight: { duplicates: dupCount, duplicateCents: dupCents, duplicateBackCents: dupBack, falseDeclines: falseDecline, lostAnswers: lostAnswer },
    waiting: waiting.slice(0, 40),
    feed: feed.slice(0, 40),
    person: person.slice(0, 30).map((r) => ({ id: r.id, customer: r.customer, amountCents: r.amountCents, reasons: r.person })),
    events: { seen: e.eventsSeen },
    history: e.history.filter((h) => now - h.t <= 5 * 60_000 + 2_000),
  }
}

export function detailOf(e: Engine, o: Order, now = Date.now()) {
  const row = rowOf(e, o, now)
  return {
    ...row,
    key: o.key,
    keepId: o.keepId,
    charges: Object.values(o.charges).map((c) => ({ id: c.id, cents: c.cents, status: c.status, kept: c.id === o.keepId, refundAsks: c.refundAsks })),
    fixes: o.fixes,
    log: o.log,
  }
}
