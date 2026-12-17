// The shop desk: one page that says what is going on, and opens the orders behind every number.
import { createSound } from '/assets/sound.js'

const BASE = (location.pathname.match(/^\/w\/[^/]+/) || [''])[0]
const Q = new URLSearchParams(location.search)
const AUTOPILOT = Q.has('autopilot')
const $ = (id) => document.getElementById(id)
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const money = (cents) => '$' + (Math.round(cents) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
const two = (n) => String(n).padStart(2, '0')
const clock = (t) => { const d = new Date(t); return `${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}` }
const dur = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${two(s % 60)}` }
const durWords = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 1) return 'a moment'
  if (s < 60) return s === 1 ? '1 second' : `${s} seconds`
  const m = Math.floor(s / 60)
  return `${m} min ${two(s % 60)} s`
}
const orders = (k) => (k === 1 ? '1 order' : `${k} orders`)
const n = (set, label) => `<button class="n" type="button" data-set="${set}">${label}</button>`
const setHTML = (el, html) => { if (el.__html !== html) { el.innerHTML = html; el.__html = html } }
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text }

let snap = null
let snapAt = 0
let lastOk = 0
const now = () => (snap ? snap.now + (performance.now() - snapAt) : Date.now())
const sound = createSound()
window.pinwheelSound = sound

// ---- Fetching -------------------------------------------------------------------------------------
async function tick() {
  try {
    const r = await fetch(`${BASE}/api/desk`, { cache: 'no-store' })
    if (!r.ok) throw new Error(String(r.status))
    const s = await r.json()
    const before = snap
    snap = s
    snapAt = performance.now()
    lastOk = Date.now()
    sound.hear(before, s)
    render()
  } catch {
    render()
  }
}

// ---- The sentence ---------------------------------------------------------------------------------
function hero(s, t) {
  const T = s.tollgate, W = s.waiting, D = s.doubt, H = s.held, R = s.refusal, P = s.person, O = s.owed, all = s.totals
  const lastOut = T.outages[T.outages.length - 1]
  const justBack = T.state !== 'down' && lastOut && t - lastOut.to < 25_000
  const behind = justBack && W.rows.some((r) => r.createdAt < lastOut.to)
  const unsteady = T.state === 'unsteady'
  const oldest = W.rows.length ? t - W.rows[0].createdAt : 0
  const certain = (() => {
    const k = W.rows.filter((r) => (r.state === 'doubt' || r.state === 'slow') && r.knownBy).map((r) => r.knownBy)
    return k.length ? Math.max(1, Math.ceil((Math.max(...k) - t) / 1000)) : null
  })()
  const doubtBit = D.count ? `${n('doubt', money(D.cents))} is in doubt, across ${n('doubt', orders(D.count))}: Tollgate has not said whether it took it. ${certain && T.state !== 'down' ? `Its records will settle that within ${certain} s.` : 'Its records will settle that the moment it answers.'}` : ''
  let tone = 'calm', head, say
  if (T.state === 'down') {
    tone = 'doubt'
    head = 'Tollgate is down. Nothing is lost.'
    say = `Tollgate stopped answering <b class="num">${durWords(t - T.since)}</b> ago. `
    if (W.count === 0) say += 'No order is waiting. New orders will be taken and kept until it is back.'
    else {
      say += `${n('waiting', orders(W.count))} ${W.count === 1 ? 'is' : 'are'} waiting${H.count ? `; ${n('held', H.count)} of them ${H.count === 1 ? 'has' : 'have'} had nothing taken` : ''}. `
      say += doubtBit
      say += ` Every customer has been told exactly that, and every order will be finished the moment Tollgate is back.`
    }
  } else if (T.state === 'checking') {
    head = 'Finding out how Tollgate is.'
    say = `The order service has just started and is asking Tollgate whether it is there. ${W.count ? `${n('waiting', orders(W.count))} will be picked up where they were.` : ''}`
  } else if (W.count > 0 && behind) {
    tone = 'doubt'
    head = 'Tollgate is back. Catching up.'
    say = `It was down for ${durWords(lastOut.to - lastOut.from)}. ${n('waiting', orders(W.count))} still to finish, the oldest has waited ${dur(oldest)}. ${doubtBit}`
  } else if (W.count > 0 && (oldest > 12_000 || D.count > 0 || R.count > 0 || unsteady)) {
    tone = D.count || unsteady ? 'doubt' : 'calm'
    head = unsteady ? 'Tollgate is unsteady. Orders are taking longer.' : D.count ? 'Mostly well. A few payments are being checked.' : 'All is well.'
    say = `${unsteady ? 'Tollgate is answering, but many of its answers cannot be trusted right now, so each payment is checked against its records. ' : ''}${n('waiting', orders(W.count))} ${W.count === 1 ? 'is' : 'are'} waiting, the oldest for ${dur(oldest)}. ${doubtBit}`
    if (R.count && !D.count) say += ` ${n('refusal', R.count)} ${R.count === 1 ? 'refusal is' : 'refusals are'} being double-checked against its records before the customer is told.`
  } else if (W.count > 0) {
    head = 'All is well.'
    say = `Tollgate is answering. ${n('waiting', orders(W.count))} going through right now. Of today's ${n('all', all.orders)}, ${n('paid', all.paid)} are paid and ${n('failed', all.failed)} ${all.failed === 1 ? 'was' : 'were'} refused.`
  } else {
    head = justBack ? 'All caught up.' : unsteady ? 'All orders are settled.' : 'All is well.'
    say = justBack ? `Tollgate was down for ${durWords(lastOut.to - lastOut.from)}. Every order taken in the meantime is now settled. ` : `Tollgate is answering${unsteady ? ', though it has been unsteady in the last half minute' : ''}. `
    say += all.orders === 0 ? 'No orders yet today.' : `Every one of today's ${n('all', orders(all.orders))} is settled: ${n('paid', all.paid)} paid, ${n('failed', all.failed)} refused. Nobody is waiting and no money is in doubt.`
  }
  // Refunds on their way are in the "money in doubt" tile; when nothing else is going on they belong here too.
  if (O.count && W.count === 0) say += ` ${n('owed', money(O.cents))} that Tollgate charged twice is being refunded to ${O.count === 1 ? 'the customer' : `${O.count} customers`}.`
  const boot = s.service.boots[s.service.boots.length - 1]
  const note = boot && t - boot.at < 40_000 ? `Our own order service restarted ${durWords(t - boot.at)} ago (it was away ${(boot.awayMs / 1000).toFixed(1)} s) and picked up every order where it was. Nothing was lost.` : ''
  let what = 'Nothing', sub = T.state === 'down' ? (t - T.since > 180_000 ? 'Nothing to fix on your side. New orders are still accepted and kept, and each will be charged once when Tollgate is back. You could let Tollgate know.' : 'New orders are still accepted and kept safe. Nobody ends up paying twice. Send out only orders marked paid.') : W.count ? 'It is being handled. Send out only orders marked paid. This box will say so if you are needed.' : 'Leave this page open. It will say here if it ever needs you.'
  if (P.count) {
    tone = 'bad'
    what = orders(P.count)
    sub = `${P.count === 1 ? 'needs' : 'need'} a person. ${n('person', 'Open ' + (P.count === 1 ? 'it' : 'them'))}`
  }
  return { tone, head, say, what, sub, note }
}

// ---- The tab itself: readable from across the room when the page is not in front ------------------
const TONE = { calm: '#1f8a5b', doubt: '#b26a00', bad: '#c2372b', lost: '#8a95a5' }
let iconTone = ''
function tab(tone, title) {
  if (document.title !== title) document.title = title
  if (tone === iconTone) return
  iconTone = tone
  let link = document.querySelector('link[rel="icon"]')
  if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link) }
  link.href = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="${TONE[tone] ?? TONE.calm}"/></svg>`)
}

// ---- Rendering ------------------------------------------------------------------------------------
const PHRASE = {
  asking: (r) => ['asking', r.asks > 1 ? 'first try took nothing · trying again' : 'charging the card now'],
  slow: (r, t) => ['doubt', `in doubt${left(r, t) || ' · till Tollgate answers'}`],
  doubt: (r, t) => ['doubt', `in doubt${left(r, t) || ' · till Tollgate answers'}`],
  refusal: (r, t) => ['doubt', `refused? double-checking${left(r, t)}`],
  held: () => ['held', 'nothing taken · waiting for Tollgate'],
  queued: (r) => ['asking', r.asks ? 'nothing taken · trying again' : 'about to be charged'],
}
const left = (r, t) => (r.knownBy ? ` · certain in ${Math.max(1, Math.ceil((r.knownBy - t) / 1000))} s` : '')
const TAGS = {
  twice: (r) => `charged twice · ${r.owedCents ? `${money(r.owedCents)} being refunded` : `${money(r.backCents)} refunded`}`,
  unsaid: () => 'charged, never confirmed · paid',
  'error-paid': () => 'charged, but “error” · paid',
  'refused-paid': () => 'charged, but “refused” · paid',
  'refused-taken': () => 'refused card charged · refunded',
  'asked-again': () => 'first try took nothing · tried again',
}
const tagLine = (r) => { const main = r.tags.filter((x) => x !== 'asked-again'); return (main.length ? [main[0]] : r.tags).map((x) => TAGS[x]?.(r)).filter(Boolean).join(' · ') }
const CHECK = '<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="10" fill="#e2f3ea"/><path d="M7.500 12.500l3 3 6-6.500" fill="none" stroke="#1f8a5b" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>'

function bump(el, text) {
  if (el.textContent === text) return
  el.textContent = text
  el.classList.remove('bump')
  void el.offsetWidth
  el.classList.add('bump')
}

function render() {
  const t = now()
  setText($('clock'), clock(t))
  const lost = !snap || Date.now() - lastOk > 2_500
  const svc = $('svc')
  const page = $('page')
  if (!snap) {
    // Not even a first answer after a few seconds: say so instead of staying blank.
    if (performance.now() > 3_000) { page.dataset.ready = '1'; page.dataset.tone = 'lost'; setText($('head'), 'This page cannot reach the order service.'); setText($('say'), 'It has not answered yet. This page keeps trying by itself.'); setText($('do-what'), 'Check it is running') }
    return
  }
  const s = snap
  page.dataset.ready = '1'
  page.dataset.stale = lost ? '1' : '0'
  if (lost) {
    svc.dataset.state = 'lost'
    setText(svc.lastElementChild, `Order service not answering · last heard ${durWords(Date.now() - lastOk)} ago`)
    page.dataset.tone = 'lost'
    setText($('head'), 'This page cannot reach the order service.')
    setHTML($('say'), `Last heard from it <b class="num">${durWords(Date.now() - lastOk)}</b> ago, at ${clock(s.now)}. Everything below is as it was then. Orders already taken are on disk and will be picked up where they were the moment it is running again. This page reconnects by itself.`)
    tab('lost', 'Not answering · Pinwheel desk')
    setText($('do-what'), 'Check it is running')
    setHTML($('do-sub'), 'Start it again with the same command. Nothing has to be re-entered.')
    return
  }
  svc.dataset.state = 'live'
  setText(svc.lastElementChild, s.service.restarts ? `Order service live · restarted ${s.service.restarts}× today, nothing lost` : 'Order service live')

  const h = hero(s, t)
  page.dataset.tone = h.tone
  tab(h.tone, `${s.person.count ? `${orders(s.person.count)} need a person` : s.tollgate.state === 'down' ? `Tollgate down · ${s.waiting.count} waiting` : s.waiting.count ? `${s.waiting.count} waiting` : 'All well'} · Pinwheel desk`)
  setText($('head'), h.head)
  setHTML($('say'), h.say)
  setText($('do-what'), h.what)
  setHTML($('do-sub'), h.sub)
  setText($('note'), h.note)

  // Tollgate
  const T = s.tollgate
  const chip = $('tg-chip')
  chip.dataset.state = T.state
  setText(chip.lastElementChild, T.state === 'down' ? `Down for ${dur(t - T.since)}` : T.state === 'unsteady' ? 'Answering, unsteady' : T.state === 'checking' ? 'Checking' : 'Answering')
  drawStrip(T, t)
  const rc = T.recent
  setHTML($('tg-facts'), `last 30 s: <b>${rc.calls}</b> requests, <b>${rc.wrong + rc.gone}</b> went wrong${T.downMs > 0 ? ` · down today <b>${dur(T.outages.reduce((a, o) => a + Math.floor((o.to - o.from) / 1000) * 1000, 0) + (T.state === 'down' ? t - T.since : 0))}</b>` : ''}`)

  // Today
  const A = s.totals
  bump($('t-orders'), String(A.orders))
  const sameDay = new Date(A.since).toDateString() === new Date(t).toDateString()
  setText($('today-since'), A.orders ? `since ${sameDay ? '' : new Date(A.since).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ', '}${clock(A.since).slice(0, 5)}` : '')
  setText($('today-title'), sameDay ? 'Today' : 'Since this journal began')
  setHTML($('t-split'), `<i class="s-paid" style="flex-grow:${A.paid}"></i><i class="s-wait" style="flex-grow:${A.working}"></i><i class="s-failed" style="flex-grow:${A.failed}"></i>`)
  setHTML($('t-facts'), `
    <li><i style="background:var(--ok)"></i>${n('paid', A.paid)} paid <span class="sum">${money(A.paidCents)}</span></li>
    <li><i style="background:var(--sun)"></i>${n('waiting', A.working)} waiting <span class="sum">${money(s.waiting.cents)}</span></li>
    <li><i style="background:var(--ink-3)"></i>${n('failed', A.failed)} card${A.failed === 1 ? '' : 's'} refused, nothing taken <span class="sum">${money(A.failedCents)}</span></li>`)

  // Tiles
  const W = s.waiting, D = s.doubt, H = s.held, R = s.refusal, G = s.righted, P = s.person, O = s.owed
  bump($('w-n'), String(W.count))
  const oldest = W.rows.length ? t - W.rows[0].createdAt : 0
  $('tile-waiting').dataset.tone = W.count === 0 ? 'calm' : oldest > 12_000 || T.state === 'down' ? 'doubt' : 'plain'
  setText($('w-l'), W.count ? `${W.count === 1 ? 'order' : 'orders'} · the oldest for ${dur(oldest)}` : 'Nobody is waiting')
  setHTML($('w-rows'), [
    H.count ? `<div>${n('held', H.count)} nothing taken yet <span class="sum">${money(H.cents)}</span></div>` : '',
    D.count ? `<div>${n('doubt', D.count)} in doubt <span class="sum">${money(D.cents)}</span></div>` : '',
    R.count ? `<div>${n('refusal', R.count)} refusal${R.count === 1 ? '' : 's'} being checked <span class="sum">${money(R.cents)}</span></div>` : '',
  ].join(''))

  bump($('d-n'), money(D.cents))
  $('tile-doubt').dataset.tone = D.cents > 0 || O.cents > 0 ? 'doubt' : 'calm'
  const known = W.rows.filter((r) => (r.state === 'doubt' || r.state === 'slow') && r.knownBy).map((r) => r.knownBy)
  setText($('d-l'), D.count ? `${orders(D.count)} · Tollgate has not said whether it took it` : 'Every cent is accounted for')
  setHTML($('d-rows'), [
    D.count ? `<div>${T.state === 'down' || !known.length ? 'Certain as soon as Tollgate answers' : `Certain within <b class="num">&nbsp;${Math.max(1, Math.ceil((Math.max(...known) - t) / 1000))} s</b>`}</div>` : '',
    D.count ? '<div>Taken once or not at all, never twice</div>' : '',
    O.count ? `<div>${n('owed', O.count)} charged twice, being refunded <span class="sum">${money(O.cents)}</span></div>` : '',
  ].join(''))

  bump($('r-n'), String(G.count))
  $('tile-righted').dataset.tone = G.count ? 'ok' : 'calm'
  setText($('r-l'), G.count ? `${G.count === 1 ? 'mistake' : 'mistakes'} by Tollgate, corrected automatically` : 'Nothing has needed putting right')
  setHTML($('r-rows'), [
    G.twice.count ? `<div>${n('twice', G.twice.count)} charged twice · refunded <span class="sum">${money(G.twice.backCents)}</span></div>` : '',
    G.unsaid.count ? `<div>${n('unsaid', G.unsaid.count)} charged, never confirmed · paid <span class="sum">${money(G.unsaid.cents)}</span></div>` : '',
    G.refusedPaid.count ? `<div>${n('refused-paid', G.refusedPaid.count)} charged, but “refused” · paid <span class="sum">${money(G.refusedPaid.cents)}</span></div>` : '',
  ].join(''))

  bump($('p-n'), String(P.count))
  $('tile-person').dataset.tone = P.count ? 'bad' : 'calm'
  setText($('p-l'), P.count ? `${P.count === 1 ? 'order needs' : 'orders need'} a person` : 'Nobody needs you')
  setHTML($('p-rows'), P.count ? P.rows.slice(0, 2).map((r) => `<div><button class="n mono" type="button" data-order="${esc(r.id)}">${esc(r.id)}</button> ${esc(r.person[0])}</div>`).join('') : '<div>Refunds that will not go through, orders stuck while Tollgate is up, or wrong amounts would show here.</div>')

  // Lists
  const fit = Math.max(4, Math.min(12, Math.floor(($('list-waiting').clientHeight - 64) / 39)))
  setHTML($('lw'), W.count ? W.rows.slice(0, fit).map((r) => {
    const [dot, words] = (PHRASE[r.state] ?? PHRASE.queued)(r, t)
    return `<button class="tr" type="button" data-order="${esc(r.id)}"><span class="age">${dur(t - r.createdAt)}</span><span class="id mono">${esc(r.id)}</span><span class="who">${esc(r.customer)}<small>${esc(r.item)}</small></span><span class="amt">${money(r.cents)}</span><span class="what"><i class="dot ${dot}"></i>${esc(words)}</span></button>`
  }).join('') : `<div class="empty">${CHECK}Nobody is waiting. Orders are going straight through.</div>`)
  setText($('lw-all'), W.count > fit ? `All ${W.count} →` : '')
  $('lr').className = 'table righted'
  setHTML($('lr'), G.rows.length ? G.rows.slice(0, fit).map((r) => `<button class="tr" type="button" data-order="${esc(r.id)}"><span class="age">${clock(r.rightedAt || r.decidedAt || r.createdAt)}</span><span class="id mono">${esc(r.id)}</span><span class="who">${esc(r.customer)}</span><span class="what"><i class="dot ${r.owedCents ? 'doubt' : 'ok'}"></i>${esc(tagLine(r))}</span></button>`).join('') : `<div class="empty">${CHECK}Nothing so far. If Tollgate takes money twice, or takes it without saying so, it will appear here already fixed.</div>`)
  setText($('lr-all'), G.count > fit ? `All ${G.count} →` : '')

  // Practice controls
  const demo = $('demo')
  demo.hidden = !(s.demo && !s.demo.film)
  if (!demo.hidden) {
    for (const b of demo.querySelectorAll('[data-weather]')) b.classList.toggle('on', b.dataset.weather === s.demo.weather || (b.dataset.weather === 'day' && s.demo.weather === 'rough'))
    const tr = $('demo-traffic')
    tr.classList.toggle('on', s.demo.traffic)
    setText(tr, s.demo.traffic ? 'Crowd is ordering · stop' : 'Send a Saturday crowd')
  }
}

function drawStrip(T, t) {
  const S = T.strip, N = S.ok.length, W = 900, H = 96, bw = W / N
  let max = 4
  for (let i = 0; i < N; i++) max = Math.max(max, S.ok[i] + S.wrong[i] + S.gone[i])
  const x = (ms) => Math.max(0, Math.min(W, ((ms - S.from) / 1000) * bw))
  let out = ''
  const bands = T.outages.map((o) => [o.from, o.to])
  if (T.state === 'down') bands.push([T.since, t])
  let labels = ''
  for (const [a, b] of bands) {
    if (b <= S.from) continue
    out += `<rect x="${x(a).toFixed(1)}" y="0" width="${Math.max(2, x(b) - x(a)).toFixed(1)}" height="${H}" fill="#fbe4e0"/>`
    // Say what the shaded stretch is, if there is room for the words.
    if (x(b) - x(a) > 34) labels += `<span style="left:${(((x(a) + x(b)) / 2 / W) * 100).toFixed(2)}%">down ${dur(b - a)}</span>`
  }
  setHTML($('strip-labels'), labels)
  for (let i = 0; i < N; i++) {
    let y = H
    const seg = (count, fill, op) => {
      if (!count) return
      const h = Math.max(5, (count / max) * (H - 8))
      y -= h
      out += `<rect x="${(i * bw + 0.6).toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 1.2).toFixed(1)}" height="${h.toFixed(1)}" fill="${fill}" opacity="${op}" rx="1"/>`
    }
    seg(S.ok[i], '#1f8a5b', 0.78)
    seg(S.wrong[i], '#f0b429', 1)
    seg(S.gone[i], '#c2372b', 1)
  }
  setHTML($('strip'), out)
}

// ---- The drawer -----------------------------------------------------------------------------------
const drawer = { open: false, set: null, order: null, timer: null, q: '' }
const STATUS_WORD = { paid: 'Paid', failed: 'Refused', working: 'Not settled yet' }
function orow(r, t) {
  const [dot, words] = r.status === 'working' ? (PHRASE[r.state] ?? PHRASE.queued)(r, t) : r.status === 'paid' ? ['ok', tagLine(r) || 'paid once'] : ['bad', tagLine(r) || 'card refused, nothing taken']
  return `<button class="orow" type="button" data-order="${esc(r.id)}" data-tags="${esc(r.tags.join(' '))}">
    <span class="o-top"><span class="o-who">${esc(r.customer)}</span><span class="o-id mono">${esc(r.id)}</span></span><span class="o-amt">${money(r.cents)}</span>
    <span class="o-msg"><i class="dot ${dot}"></i><span>${esc(r.item)} · ${r.status === 'working' ? `waiting ${dur(t - r.createdAt)} · ` : `${clock(r.createdAt)} · `}${esc(words)}</span></span></button>`
}
async function loadDrawer() {
  if (!drawer.open) return
  const t = now()
  try {
    if (drawer.order) {
      const r = await fetch(`${BASE}/api/desk/orders/${encodeURIComponent(drawer.order)}`, { cache: 'no-store' })
      if (!r.ok) throw new Error('gone')
      const o = await r.json()
      if (drawer.order !== o.id) return
      setText($('drawer-title'), 'One order, all of it')
      $('drawer-back').hidden = !drawer.set
      const who = { shop: 'Shop', us: 'We did', tollgate: 'Tollgate said', books: "Tollgate's books", decision: 'Decision' }
      setHTML($('drawer-body'), `
        <div class="one-top"><span class="pill ${o.status}">${STATUS_WORD[o.status]}</span><span class="one-id">${esc(o.id)}</span></div>
        <div class="one-title">${esc(o.customer)} · ${esc(o.item)}</div>
        <div class="one-meta">${money(o.cents)} · card ending ${esc(o.card)} · ordered ${clock(o.createdAt)} · card tried ${o.asks === 0 ? 'not yet' : o.asks === 1 ? 'once' : o.asks === 2 ? 'twice' : o.asks + ' times'}${o.person.length ? ` · <b style="color:var(--bad)">needs a person</b>` : ''}</div>
        <div class="say"><h3>What to say on the phone</h3><p>${esc(o.story)}</p></div>
        <div class="say customer"><h3>What their page says right now</h3><p>${esc(o.message)}</p></div>
        ${o.person.map((p) => `<div class="say" style="border-color:var(--bad)"><h3 style="color:var(--bad)">Needs a person</h3><p>${esc(p)}</p></div>`).join('')}
        ${o.charges.length ? `<div class="tl-head">In Tollgate's records for this order</div>${o.charges.map((c) => `<div class="tl-row" data-who="books"><span class="tl-t">${esc(c.id)}</span><span class="tl-m"><i></i></span><span class="tl-x">${money(c.cents)} · ${c.kept ? 'kept: this is the payment' : c.status === 'refunded' ? `refunded at ${clock(c.refundedAt)}` : 'extra: being refunded'}</span></div>`).join('')}` : ''}
        <div class="tl-head">Everything that happened, in order</div>
        <div class="tl-key"><span><i style="border-color:var(--sky)"></i>we did</span><span><i style="border-color:var(--sun)"></i>Tollgate answered</span><span><i style="border-color:var(--ink);border-radius:3px"></i>Tollgate's records, looked up by us</span><span><i style="border-color:var(--ok);background:var(--ok)"></i>decision</span></div>
        <div class="tl">${o.timeline.map((l) => `<div class="tl-row" data-who="${l.who}" data-tone="${l.tone ?? ''}"><span class="tl-t">${clock(l.t)}<small>+${((l.t - o.createdAt) / 1000).toFixed(1)} s</small></span><span class="tl-m"><i></i></span><span class="tl-x">${esc(l.text)}</span></div>`).join('')}</div>`)
    } else if (drawer.set) {
      const r = await fetch(`${BASE}/api/desk/orders?set=${encodeURIComponent(drawer.set)}${drawer.set === 'search' ? `&q=${encodeURIComponent(drawer.q)}` : ''}`, { cache: 'no-store' })
      const d = await r.json()
      if (drawer.order || drawer.set !== d.set || (d.set === 'search' && d.q !== drawer.q)) return
      setText($('drawer-title'), d.title)
      $('drawer-back').hidden = true
      setHTML($('drawer-body'), `<div class="set-sum"><b>${orders(d.count)}</b> · ${money(d.cents)} in all${d.count > d.rows.length ? ` · showing the first ${d.rows.length}` : ''}</div>` + (d.rows.length ? d.rows.map((x) => orow(x, t)).join('') : `<div class="empty">${CHECK}No orders here right now.</div>`))
    }
  } catch {}
}
function openDrawer(set, order) {
  drawer.open = true
  if (set !== undefined) drawer.set = set
  drawer.order = order ?? null
  document.body.classList.add('drawer-open')
  $('drawer').setAttribute('aria-hidden', 'false')
  $('drawer-body').scrollTop = 0
  clearInterval(drawer.timer)
  drawer.timer = setInterval(loadDrawer, 1000)
  void loadDrawer()
}
function closeDrawer() {
  drawer.open = false
  drawer.set = drawer.order = null
  clearInterval(drawer.timer)
  document.body.classList.remove('drawer-open')
  $('drawer').setAttribute('aria-hidden', 'true')
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-set], [data-order], [data-weather], #demo-traffic, #drawer-close, #drawer-back, #sound')
  if (!el) return
  if (el.id === 'drawer-close') return closeDrawer()
  if (el.id === 'drawer-back') return openDrawer(drawer.set, null)
  if (el.id === 'sound') return toggleSound()
  if (el.dataset.order) return openDrawer(drawer.open && !drawer.order ? drawer.set : drawer.set ?? null, el.dataset.order)
  if (el.dataset.set) return openDrawer(el.dataset.set, null)
  if (el.dataset.weather) return void fetch(`${BASE}/api/demo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ weather: el.dataset.weather }) }).then(tick)
  if (el.id === 'demo-traffic') return void fetch(`${BASE}/api/demo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ traffic: !snap?.demo?.traffic }) }).then(tick)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeDrawer(); $('find-q').blur() }
  // "/" goes to the search box, as it does in most places.
  if (e.key === '/' && document.activeElement !== $('find-q')) { e.preventDefault(); $('find-q').focus() }
})
let findTimer = null
const find = () => { const q = $('find-q').value.trim(); if (!q) return; drawer.q = q; openDrawer('search', null) }
$('find').addEventListener('submit', (e) => { e.preventDefault(); find() })
$('find-q').addEventListener('input', () => { clearTimeout(findTimer); findTimer = setTimeout(find, 250) })

function toggleSound(on) {
  const want = on ?? !sound.on
  sound.set(want)
  const b = $('sound')
  b.setAttribute('aria-pressed', String(want))
  b.lastElementChild.textContent = want ? 'Sound is on' : 'Sound is off'
}

// ---- Somebody watching: used for the film, where nobody touches anything ---------------------------
function autopilot() {
  const ptr = $('pointer')
  ptr.hidden = false
  // The pointer is only there while somebody is doing something.
  let px = window.innerWidth * 0.6, py = window.innerHeight + 30
  const place = () => { ptr.style.transform = `translate(${px}px, ${py}px)` }
  place()
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  async function press(find) {
    const el = typeof find === 'function' ? find() : document.querySelector(find)
    if (!el) return false
    el.scrollIntoView({ block: 'nearest' })
    const b = el.getBoundingClientRect()
    px = b.left + Math.min(b.width * 0.5, 70)
    py = b.top + b.height * 0.55
    place()
    await wait(950)
    ptr.classList.add('press')
    // Lists redraw every second: press whatever is under the pointer now.
    const live = () => (typeof find === 'function' ? find() : document.querySelector(find)) ?? el
    live().classList.add('is-pressed')
    await wait(170)
    const target = live()
    target.click()
    ptr.classList.remove('press')
    setTimeout(() => target.classList.remove('is-pressed'), 250)
    return true
  }
  const at = () => (snap?.demo?.startedAt ? now() - snap.demo.startedAt : -1)
  const until = async (ms) => { while (at() < ms) await wait(100) }
  void (async () => {
    await until(27_600)
    if (!(snap.doubt.count && (await press('#d-n')))) await press('#w-n')
    await until(30_600)
    // The second in the list, if there is one: on this morning it is an order Tollgate took money for and never said so.
    await press(() => document.querySelectorAll('#drawer-body .orow')[1] ?? document.querySelector('#drawer-body .orow'))
    await until(41_000)
    await press('#drawer-close')
    await until(43_600)
    await press('#r-n')
    await until(46_200)
    await press(() => document.querySelector('#drawer-body .orow[data-tags~="twice"]') ?? document.querySelector('#drawer-body .orow'))
    await until(52_000)
    await press('#drawer-close')
    await wait(700)
    px = window.innerWidth * 0.6; py = window.innerHeight + 30; place()
  })()
}

// ---- Go ----------------------------------------------------------------------------------------------
const deep = location.pathname.match(/\/order\/([^/]+)$/)
if (deep) openDrawer(null, decodeURIComponent(deep[1]))
if (BASE) $('brand').href = `${BASE}/`
if (Q.has('sound')) toggleSound(true)
if (AUTOPILOT) autopilot()
void tick()
setInterval(tick, AUTOPILOT ? 500 : 1000)
setInterval(render, 250)
