// Words and numbers: what the customer reads, what the shop sees, and one order told in full.
// Everything here is derived from the engine's state; nothing is stored.

export const money = (cents) => {
  const n = Math.round(Number(cents) || 0)
  const s = (Math.abs(n) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${n < 0 ? '-' : ''}$${s}`
}
const two = (n) => String(n).padStart(2, '0')
export const clock = (t) => { const d = new Date(t); return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}` }
const secs = (ms) => { if (ms < 1000) return `${Math.max(1, Math.round(ms))} ms`; const s = ms / 1000; return s < 10 ? `${s.toFixed(1)} s` : `${Math.round(s)} s` }
const text = (v, fallback) => (v == null || v === '' ? fallback : typeof v === 'string' ? v : typeof v === 'object' ? (v.name ?? v.title ?? JSON.stringify(v)) : String(v))
const last4 = (card) => String(card ?? '').replace(/\s+/g, '').slice(-4)
const AMBIGUOUS = { silent: 'gave no answer', lost: 'was asked just as our service restarted', broken: 'dropped the connection', '500': 'answered with an error', '503': 'said it was unavailable', '429': 'said it was too busy', sent: 'had not answered yet' }

/** Where a working order stands. */
export function standing(o, engine, now) {
  const a = o.attempts[o.attempts.length - 1]
  const down = engine.health.state !== 'well'
  if (o.status !== 'working') return { state: o.status }
  if (a && !a.cleared) {
    const knownBy = down ? null : Math.max(a.quietAt, now) + 300
    // Answered "paid", or the money is already in sight: the decision is being written down this instant.
    if (a.outcome === '201' || [...o.charges.values()].some((c) => c.status === 'paid')) return { state: 'asking' }
    if (a.outcome === 'sent') return now - a.sentAt < 2_000 ? { state: 'asking', again: o.attempts.filter((x) => x.outcome !== 'unsent').length > 1 } : { state: 'slow', knownBy }
    if (a.outcome === '402') return { state: 'refusal', knownBy }
    return { state: 'doubt', knownBy, said: a.outcome }
  }
  if (down) return { state: 'held' }
  return { state: 'queued', again: !!a }
}
const about = (ms) => { const s = Math.max(1, Math.ceil(ms / 1000)); return s === 1 ? 'about a second' : `about ${s} seconds` }

/** The sentence the person reads. */
export function message(o, engine, now = Date.now()) {
  const amt = money(o.amountCents)
  if (o.status === 'paid') {
    const extras = [...o.charges.values()].filter((c) => c.id !== o.keep)
    const pending = extras.filter((c) => c.status === 'paid')
    if (pending.length) return `Paid: ${amt}. Tollgate, our payment company, took it more than once by mistake. We are sending the extra ${money(pending.reduce((s, c) => s + (c.amountCents ?? o.amountCents), 0))} back to your card right now, so you will have paid exactly once.`
    if (extras.length) return `Paid: ${amt}. Tollgate, our payment company, took it twice by mistake, and the extra ${money(extras.reduce((s, c) => s + (c.amountCents ?? o.amountCents), 0))} has already been sent back to your card. You have paid exactly once.`
    const a = o.attempts[o.attempts.length - 1]
    // "Exactly once" is only said when the books can no longer show anything else.
    return a && !a.cleared ? `Paid: ${amt}. Thank you, your kite is on its way.` : `Paid: ${amt}, taken exactly once. Thank you, your kite is on its way.`
  }
  if (o.status === 'failed') {
    if (o.after && o.after !== '402') return `This order could not be paid: Tollgate, our payment company, would not accept the payment details. Nothing was taken.`
    if (o.charges.size) return `Your card was refused. Tollgate, our payment company, briefly took ${amt} anyway, and it ${[...o.charges.values()].some((c) => c.status === 'paid') ? 'is being' : 'has been'} sent back. You are welcome to try another card.`
    return `Your card was refused and nothing was taken. You are welcome to try again with another card.`
  }
  const st = standing(o, engine, now)
  const when = st.knownBy ? `We will know for certain in ${about(st.knownBy - now)}` : `We will know for certain as soon as Tollgate answers again`
  switch (st.state) {
    case 'asking': return st.again
      ? `Tollgate, our payment company, did not take the payment the first time (we checked its records: nothing was taken). We are asking again now. There is nothing you need to do.`
      : `We have your order and are asking Tollgate, our payment company, for ${amt} now.`
    case 'slow': return `Tollgate, our payment company, is slow to answer. Your order is safe and there is nothing you need to do. Pressing Pay again cannot charge you twice.`
    case 'refusal': return `Tollgate, our payment company, says your card was refused. It is sometimes wrong about that, so we are checking its records before we tell you for certain. ${when}.`
    case 'doubt': return `Tollgate, our payment company, did not tell us clearly whether it took your ${amt}, so nobody knows yet. ${when}. If it was taken, your order is paid; if not, we will ask again. You will not be charged twice, whatever you press, and there is nothing you need to do.`
    case 'held': return `Tollgate, our payment company, is not answering right now. Your order is safe and nothing has been taken. We will take payment the moment Tollgate is back. You don't need to do anything, and you can close this page.`
    default: return st.again
      ? `Tollgate, our payment company, did not take the payment the first time (we checked its records: nothing was taken). We are asking again now. There is nothing you need to do.`
      : `We have your order and are about to ask Tollgate, our payment company, for ${amt}.`
  }
}

/** What happened to this order that we had to put right, as tags. */
function tags(o) {
  const t = []
  const extras = [...o.charges.values()].filter((c) => c.id !== o.keep)
  if (o.status === 'paid' && extras.length) t.push('twice')
  if (o.status === 'paid' && o.via === 'books') t.push(o.after === '402' ? 'refused-paid' : o.after === '500' || o.after === '503' || o.after === '429' ? 'error-paid' : 'unsaid')
  if (o.status === 'failed' && o.charges.size) t.push('refused-taken')
  if (o.attempts.filter((a) => a.outcome !== 'unsent').length > 1) t.push('asked-again')
  return t
}
const RIGHTED = new Set(['twice', 'refused-paid', 'error-paid', 'unsaid', 'refused-taken'])
export const TAG_WORDS = {
  twice: 'Taken twice, extra sent back',
  'refused-paid': 'Said refused, but took the money',
  'error-paid': 'Said error, but took the money',
  unsaid: 'Took the money without saying so',
  'refused-taken': 'Took money on a refused card, sent back',
  'asked-again': 'First ask took nothing; asked again once that was certain',
}

function row(o, engine, now) {
  const st = standing(o, engine, now)
  const extras = [...o.charges.values()].filter((c) => o.status !== 'working' && c.id !== o.keep)
  const owed = extras.filter((c) => c.status === 'paid').reduce((s, c) => s + (c.amountCents ?? o.amountCents), 0)
  const back = extras.filter((c) => c.status === 'refunded').reduce((s, c) => s + (c.amountCents ?? o.amountCents), 0)
  const lastRefund = Math.max(0, ...extras.map((c) => c.refundedAt || 0))
  return {
    id: o.id, customer: text(o.customer, 'A customer'), item: text(o.item, 'an order'), cents: o.amountCents, status: o.status,
    state: st.state, knownBy: st.knownBy ?? null, createdAt: o.createdAt, decidedAt: o.decidedAt, ageMs: (o.decidedAt ?? now) - o.createdAt,
    asks: o.attempts.filter((a) => a.outcome !== 'unsent').length, tags: tags(o), owedCents: owed, backCents: back,
    rightedAt: Math.max(lastRefund, RIGHTED.has(tags(o)[0]) || tags(o).some((x) => RIGHTED.has(x)) ? o.decidedAt ?? 0 : 0),
    flags: o.flags.map((f) => f.what), message: message(o, engine, now),
  }
}
function needsPerson(o, r, engine, now) {
  const why = [...r.flags]
  const wellFor = engine.health.state === 'well' ? now - engine.health.since : 0
  if (r.owedCents > 0) {
    const oldest = Math.min(...[...o.charges.values()].filter((c) => c.id !== o.keep && c.status === 'paid').map((c) => c.seenAt))
    if (wellFor > 60_000 && now - oldest > 90_000) why.push(`An extra charge has not gone back after ${Math.round((now - oldest) / 1000)} s although Tollgate is answering.`)
  }
  if (o.status === 'working' && wellFor > 120_000 && now - o.createdAt > 180_000) why.push('Still not settled although Tollgate has been answering for two minutes.')
  for (const c of o.charges.values()) if (c.amountCents != null && c.amountCents !== o.amountCents) why.push(`Tollgate charged ${money(c.amountCents)} (${c.id}) for an order of ${money(o.amountCents)}.`)
  return why
}

const SETS = {
  all: () => true,
  paid: (r) => r.status === 'paid',
  failed: (r) => r.status === 'failed',
  waiting: (r) => r.status === 'working',
  doubt: (r) => r.state === 'doubt' || r.state === 'slow',
  refusal: (r) => r.state === 'refusal',
  held: (r) => r.state === 'held' || r.state === 'queued' || r.state === 'asking',
  owed: (r) => r.owedCents > 0,
  righted: (r) => r.tags.some((t) => RIGHTED.has(t)),
  // Each corrected order is counted under one heading only, so the headings add up.
  twice: (r) => r.tags.includes('twice') || r.tags.includes('refused-taken'),
  unsaid: (r) => (r.tags.includes('unsaid') || r.tags.includes('error-paid')) && !r.tags.includes('twice'),
  'refused-paid': (r) => r.tags.includes('refused-paid') && !r.tags.includes('twice'),
  'asked-again': (r) => r.tags.includes('asked-again'),
  person: (r) => r.person && r.person.length > 0,
}
export const SET_TITLES = {
  all: 'Every order today', paid: 'Paid orders', failed: 'Refused orders', waiting: 'Orders waiting', doubt: 'Money in doubt',
  refusal: 'Refusals being double-checked', held: 'Waiting, nothing taken', owed: 'Charged twice, refund on its way', righted: 'Put right',
  twice: 'Tollgate charged twice; refunded', unsaid: 'Tollgate charged without confirming; marked paid', 'refused-paid': 'Tollgate charged but said “refused”; marked paid',
  'asked-again': 'Tried a second time, after the first took nothing', person: 'Needs a person',
}

function rows(engine, now) {
  const out = []
  for (const o of engine.orders.values()) {
    const r = row(o, engine, now)
    r.person = needsPerson(o, r, engine, now)
    out.push(r)
  }
  return out
}

export function listSet(engine, set, now = Date.now(), q = '') {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  // Finding one order for somebody on the phone: by its id, the name, the kite, or the last digits of the card.
  const found = (r) => { const o = engine.get(r.id); const hay = `${r.id} ${r.customer} ${r.item} ${typeof o.key === 'string' ? o.key : JSON.stringify(o.key)} ${last4(o.card)} ${money(r.cents)}`.toLowerCase(); return words.every((w) => hay.includes(w)) }
  const f = set === 'search' ? found : SETS[set] ?? SETS.all
  const all = rows(engine, now).filter(f)
  if (set === 'waiting' || set === 'doubt' || set === 'held' || set === 'refusal') all.sort((a, b) => a.createdAt - b.createdAt)
  else if (set === 'righted' || set === 'twice') all.sort((a, b) => b.rightedAt - a.rightedAt)
  else all.sort((a, b) => b.createdAt - a.createdAt)
  return { set, q, title: set === 'search' ? `Orders matching “${q}”` : SET_TITLES[set] ?? SET_TITLES.all, count: all.length, cents: all.reduce((s, r) => s + r.cents, 0), rows: all.slice(0, 400) }
}

/** The whole status page in one answer. */
export function snapshot(engine, now = Date.now()) {
  const h = engine.health
  const all = rows(engine, now)
  const sum = (list, f = (r) => r.cents) => list.reduce((s, r) => s + f(r), 0)
  const pickSet = (name) => all.filter(SETS[name])
  const waiting = pickSet('waiting').sort((a, b) => a.createdAt - b.createdAt)
  const doubt = pickSet('doubt')
  const refusal = pickSet('refusal')
  const held = pickSet('held')
  const owed = pickSet('owed')
  const righted = pickSet('righted').sort((a, b) => b.rightedAt - a.rightedAt)
  const person = pickSet('person')
  const paid = pickSet('paid')
  const failed = pickSet('failed')
  const twice = pickSet('twice')

  // Tollgate, second by second, for the last three minutes.
  const SPAN = 180
  const from = Math.floor(now / 1000) - SPAN + 1
  const ok = new Array(SPAN).fill(0), wrong = new Array(SPAN).fill(0), gone = new Array(SPAN).fill(0)
  let n30 = 0, bad30 = 0, gone30 = 0, asks = 0, asksWrong = 0
  const sinceWell = h.state === 'well' ? h.since : 0
  const times = []
  for (let i = h.calls.length - 1; i >= 0; i--) {
    const c = h.calls[i]
    const b = Math.floor(c.t / 1000) - from
    if (b < 0) { if (now - c.t > 200_000) break; continue }
    if (b >= SPAN) continue
    const isGone = c.out === 'silent' || c.out === 'down' || c.out === 'unreachable' || c.out === 'broken'
    const isWrong = c.out === 'error' || c.out === 'busy'
    if (isGone) gone[b]++
    else if (isWrong) wrong[b]++
    else ok[b]++
    if (now - c.t <= 30_000 && c.t >= sinceWell) {
      n30++
      if (isGone) gone30++; else if (isWrong) bad30++; else if (c.ms != null) times.push(c.ms)
      if (c.kind === 'charge') { asks++; if (isGone || isWrong) asksWrong++ }
    }
  }
  times.sort((a, b) => a - b)
  // Unsteady: a fair share of the asks for money go wrong. Slow to say so, slow to take it back.
  const share = asks >= 8 ? asksWrong / asks : 0
  h.unsteady = h.state === 'well' && (h.unsteady ? share >= 0.07 : share >= 0.15)
  const state = h.state === 'down' ? 'down' : h.state === 'checking' ? 'checking' : h.unsteady ? 'unsteady' : 'well'
  const dayStart = Math.min(now, ...all.map((r) => r.createdAt))
  return {
    now,
    tollgate: {
      state, since: h.since, lastAnswerAt: h.lastAnswerAt || null,
      recent: { calls: n30, wrong: bad30, gone: gone30, asks, asksWrong, medianMs: times.length ? times[Math.floor(times.length / 2)] : null },
      strip: { from: from * 1000, ok, wrong, gone },
      outages: h.outages.slice(-6), downMs: h.outages.reduce((s, o) => s + (o.to - o.from), 0) + (h.state === 'down' ? now - h.since : 0),
      strays: h.strays,
    },
    service: { boots: h.boots.slice(-4), restarts: h.boots.length },
    totals: { orders: all.length, since: dayStart, paid: paid.length, paidCents: sum(paid), failed: failed.length, failedCents: sum(failed), working: waiting.length },
    waiting: { count: waiting.length, cents: sum(waiting), oldestMs: waiting.length ? now - waiting[0].createdAt : 0, rows: waiting.slice(0, 40) },
    doubt: { count: doubt.length, cents: sum(doubt) },
    refusal: { count: refusal.length, cents: sum(refusal) },
    held: { count: held.length, cents: sum(held) },
    owed: { count: owed.length, cents: sum(owed, (r) => r.owedCents) },
    righted: {
      count: righted.length,
      twice: { count: twice.length, backCents: sum(twice, (r) => r.backCents) },
      unsaid: { count: pickSet('unsaid').length, cents: sum(pickSet('unsaid')) },
      refusedPaid: { count: pickSet('refused-paid').length, cents: sum(pickSet('refused-paid')) },
      askedAgain: { count: pickSet('asked-again').length },
      rows: righted.slice(0, 12),
    },
    person: { count: person.length, rows: person.slice(0, 20) },
  }
}

// ---- One order, all of it ----------------------------------------------------------------------
function line(rec, o) {
  const amt = money(o.amountCents)
  const list = (cs) => cs.map((c) => `${c.id} (${c.status})`).join(', ')
  switch (rec.e) {
    case 'order.created': return { who: 'shop', text: `Order taken: ${text(o.item, 'an order')}, ${amt}, card ending ${last4(o.card)}, for ${text(o.customer, 'a customer')}.` }
    case 'charge.sent': return { who: 'us', text: `Asked Tollgate to charge ${amt} (try no. ${rec.n}).` }
    case 'charge.answer':
      if (rec.code === 201) return { who: 'tollgate', tone: 'ok', text: `Tollgate answered after ${secs(rec.ms)}: paid, charge ${rec.charge}.` }
      if (rec.code === 402) return { who: 'tollgate', tone: 'doubt', text: `Tollgate answered after ${secs(rec.ms)}: card refused. Not believed until its records agree that nothing was taken.` }
      if (rec.code === 429) return { who: 'tollgate', tone: 'doubt', text: `Tollgate answered: too busy (code 429). We check its records before trying again.` }
      if (rec.code === 503) return { who: 'tollgate', tone: 'doubt', text: `Tollgate answered: unavailable (code 503). It may be down. Whether it took the money is not known yet.` }
      if (rec.code >= 500) return { who: 'tollgate', tone: 'doubt', text: `Tollgate answered after ${secs(rec.ms)} with an error (code ${rec.code}). That tells us nothing: it may have taken the money.` }
      return { who: 'tollgate', tone: 'doubt', text: `Tollgate answered ${rec.code}${rec.said ? ` (“${rec.said}”)` : ''}.` }
    case 'charge.silent': return { who: 'tollgate', tone: 'doubt', text: `No answer after ${secs(rec.ms)}. We stopped waiting. Whether it took the money is not known yet.` }
    case 'charge.broken': return { who: 'tollgate', tone: 'doubt', text: `The connection to Tollgate broke before it answered. Whether it took the money is not known yet.` }
    case 'charge.unsent': return rec.why === 'held'
      ? { who: 'us', text: `Try no. ${rec.n} was held back and never sent (our own disk was slow). Nothing can have been taken.` }
      : { who: 'us', text: `Try no. ${rec.n} never left: Tollgate could not be reached at all. Nothing can have been taken.` }
    case 'charge.left': return { who: 'us', text: `Try no. ${rec.n} left us later than it was written down (our own process was slow), so the wait for certainty is counted from when it really left.` }
    case 'charge.lost': return { who: 'us', tone: 'doubt', text: `Our service was restarted while try no. ${rec.n} was out, so its answer was never seen. Treated as unknown until Tollgate's records say.` }
    case 'look.ok': {
      const what = rec.charges.length === 0 ? 'no charge' : rec.charges.length === 1 ? `one charge, ${list(rec.charges)}` : `${rec.charges.length} charges: ${list(rec.charges)}`
      if (rec.settles) return { who: 'books', tone: rec.charges.length ? 'ok' : 'plain', text: `Looked in Tollgate's records: ${what}. This look came late enough to be final for try no. ${rec.settles}${rec.charges.length ? '' : ': it took nothing and never will'}.` }
      return { who: 'books', tone: rec.charges.length ? 'ok' : 'plain', text: `Looked in Tollgate's records: ${what}${rec.charges.length ? '.' : ' so far. Too early to be sure.'}` }
    }
    case 'look.failed': return { who: 'books', tone: 'doubt', text: `Tried to look in Tollgate's records: ${rec.out === 'silent' ? 'no answer' : rec.out === 'down' ? 'unavailable (code 503)' : rec.out === 'unreachable' ? 'could not connect' : `error${rec.code ? ` (code ${rec.code})` : ''}`}.` }
    case 'hint': return { who: 'tollgate', tone: 'plain', text: `Tollgate sent an event: ${rec.event}${rec.charge ? ` for ${rec.charge}` : ''}. Events are often late or wrong, so it is only a reason to look in its records.` }
    case 'decided':
      if (rec.status === 'paid') return { who: 'decision', tone: 'ok', text: rec.via === 'answer' ? `Decided: PAID. Charge ${rec.keep} is this order's payment.` : `Decided: PAID. Tollgate never confirmed it, but charge ${rec.keep} is in its records. That is this order's payment.` }
      return { who: 'decision', tone: 'bad', text: rec.after && rec.after !== '402' ? `Decided: FAILED. Tollgate rejected the payment details and its records show nothing was taken.` : `Decided: REFUSED. Tollgate refused the card and its records show nothing was taken.` }
    case 'refund.sent': return { who: 'us', text: `Asked Tollgate to refund the extra charge ${rec.charge} (${money(rec.amountCents ?? o.amountCents)})${rec.n > 1 ? `, try no. ${rec.n}` : ''}.` }
    case 'refund.answer': return { who: 'tollgate', tone: 'doubt', text: `Refund of ${rec.charge} not confirmed (${rec.out === 'silent' ? 'no answer' : `error${rec.code ? `, code ${rec.code}` : ''}`}). Asking again: refunding twice only gives the money back once.` }
    case 'refund.done': return { who: 'tollgate', tone: 'ok', text: `Tollgate confirmed: ${rec.charge} is refunded.` }
    case 'flag': return { who: 'decision', tone: 'bad', text: `Needs a person: ${rec.what}` }
    default: return { who: 'us', text: rec.e }
  }
}

/** What to say on the phone. */
function story(o, engine, now) {
  // Short enough to say aloud: what they ordered, what happened to the money, where it stands.
  const s = []
  const hm = (t) => clock(t).slice(0, 5)
  s.push(`${text(o.customer, 'The customer')} ordered ${text(o.item, 'an order')} for ${money(o.amountCents)} at ${hm(o.createdAt)}.`)
  const tries = o.attempts.filter((a) => a.outcome !== 'unsent')
  const a = tries[tries.length - 1]
  const earlier = tries.length - 1
  if (earlier === 1) s.push(`The first try to charge the card took nothing; we made sure of that in Tollgate's records before trying again.`)
  else if (earlier > 1) s.push(`The first ${earlier} tries to charge the card took nothing; each time we made sure of that in Tollgate's records before trying again.`)
  if (o.status === 'paid') {
    if (o.via === 'answer') s.push(`Tollgate confirmed the payment at ${hm(o.decidedAt)}.`)
    else s.push(`${earlier ? 'On the last try ' : ''}Tollgate ${o.after === '402' ? 'said the card was refused' : (AMBIGUOUS[o.after] ?? 'did not confirm')}, but its records show the payment, so the order is paid.`)
    const extras = [...o.charges.values()].filter((c) => c.id !== o.keep)
    if (extras.length) {
      const pending = extras.filter((c) => c.status === 'paid')
      s.push(`Tollgate charged them ${extras.length + 1 === 2 ? 'twice' : `${extras.length + 1} times`}. ${pending.length ? 'The extra is being refunded right now.' : `The extra was refunded at ${hm(Math.max(...extras.map((c) => c.refundedAt || 0)))}.`} They pay exactly once.`)
    } else s.push(`They have paid exactly once.`)
  } else if (o.status === 'failed') {
    s.push(`Tollgate refused the card, and its records confirm that nothing was taken. They can order again with another card.`)
  } else {
    const st = standing(o, engine, now)
    const when = st.knownBy ? `That will be certain in ${about(st.knownBy - now)}.` : `That will be certain as soon as Tollgate answers again.`
    const NOW = {
      asking: `We are charging the card right now.`,
      slow: `Tollgate is slow to answer, so nobody knows yet whether the money was taken. ${when} There is nothing they need to do, and pressing Pay again cannot charge them twice.`,
      refusal: `Tollgate says the card was refused. It is sometimes wrong about that, so we are double-checking its records before telling the customer. ${when}`,
      doubt: `${earlier ? 'On the last try ' : ''}Tollgate ${AMBIGUOUS[a?.outcome] ?? 'did not answer clearly'}, so nobody knows yet whether the money was taken. ${when} If it was taken, the order is paid; if not, we try again. They will not pay twice and there is nothing they need to do.`,
      held: `Tollgate is not answering right now. Nothing has been taken. We will charge the card the moment it is back; there is nothing they need to do.`,
      queued: tries.length ? `Nothing has been taken so far. We are trying again now.` : `We are about to charge the card.`,
    }
    s.push(NOW[st.state] ?? NOW.queued)
  }
  return s.join(' ')
}

/** The order's own record, with what happened around it while it was open: Tollgate going down and coming back, and our own restarts. */
function timeline(o, engine, now) {
  const h = engine.health
  const lines = o.timeline.map((rec) => ({ t: rec.t, e: rec.e, ...line(rec, o) }))
  const lastAsk = o.attempts[o.attempts.length - 1]
  // Open until decided and, after that, until the books can show nothing new.
  const openUntil = o.status === 'working' || (lastAsk && !lastAsk.cleared) ? now : Math.max(o.decidedAt ?? 0, lastAsk?.clearedAt ?? 0, ...[...o.charges.values()].map((c) => c.refundedAt || 0))
  const during = (t) => t >= o.createdAt && t <= openUntil
  const outages = [...h.outages]
  if (h.state === 'down') outages.push({ from: h.since, to: null })
  for (const out of outages) {
    if (during(out.from)) lines.push({ t: out.from, e: 'tollgate.down', who: 'tollgate', tone: 'doubt', text: `Tollgate stopped answering. No card is charged while it is down; this order waits, and so does any look in its records.` })
    if (out.to && during(out.to)) lines.push({ t: out.to, e: 'tollgate.up', who: 'tollgate', tone: 'plain', text: `Tollgate is answering again${out.from < o.createdAt ? '' : ` after ${secs(out.to - out.from)}`}.` })
  }
  for (const b of h.boots) if (during(b.at)) lines.push({ t: b.at, e: 'boot', who: 'us', tone: 'plain', text: `Our order service was restarted (it was away ${secs(b.awayMs)}) and picked this order up from its record.` })
  return lines.sort((a, b) => a.t - b.t)
}

export function detail(o, engine, now = Date.now()) {
  const r = row(o, engine, now)
  r.person = needsPerson(o, r, engine, now)
  return {
    ...r, key: o.key, card: last4(o.card), keep: o.keep,
    charges: [...o.charges.values()].map((c) => ({ id: c.id, status: c.status, kept: c.id === o.keep, cents: c.amountCents ?? o.amountCents, seenAt: c.seenAt, refundedAt: c.refundedAt })),
    story: story(o, engine, now),
    timeline: timeline(o, engine, now),
  }
}
