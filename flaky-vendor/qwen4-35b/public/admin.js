const $ = (s) => document.querySelector(s)
const $$ = (s) => Array.from(document.querySelectorAll(s))

const state = {
  data: null,
  filter: 'all',
  selectedId: null,
  rows: new Map(),
  knownIds: new Set(),
  feedSeen: new Set(),
}

function money(cents) {
  return '$' + (Number(cents || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function fmtAge(ms) {
  ms = Math.max(0, ms || 0)
  if (ms < 1000) return `${ms}ms`
  if (ms < 60000) return `${Math.floor(ms / 1000)}s`
  if (ms < 3600000) return `${Math.floor(ms / 60000)}m ${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}s`
  return `${Math.floor(ms / 3600000)}h ${Math.floor((ms % 3600000) / 60000)}m`
}
function fmtClock(ts) {
  return new Date(ts).toLocaleTimeString('en-GB', { hour12: false })
}
function fmtAgo(ts) {
  if (!ts) return '—'
  return `${fmtAge(Date.now() - ts)} ago`
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
}

const VENDOR_LABEL = {
  healthy: ['Tollgate is answering', 'ok'],
  degraded: ['Tollgate is struggling', 'warn'],
  down: ['Tollgate is not answering', 'bad'],
  starting: ['Checking Tollgate…', ''],
}

function renderVendor(d) {
  const v = d.vendor
  const label = VENDOR_LABEL[v.state] || VENDOR_LABEL.starting
  const pill = $('#vendor-pill')
  pill.className = `vendor-pill ${v.state}`
  $('#vendor-pill-text').textContent =
    v.state === 'down' ? 'Tollgate is down' : v.state === 'degraded' ? 'Tollgate is struggling' : v.state === 'healthy' ? 'Tollgate answering' : 'checking…'
  const card = $('#vendor-card')
  card.className = `card vendor-card ${v.state}`
  $('#vendor-headline').textContent = label[0]
  let sub
  if (v.state === 'down') {
    sub = v.downSince ? `not answering for ${fmtAge(d.now - v.downSince)} · last answer ${fmtAgo(v.lastSuccessAt)}` : `not answering · last answer ${fmtAgo(v.lastSuccessAt)}`
  } else if (v.state === 'degraded') {
    sub = `${v.consecutiveFailures} failing in a row · last answer ${fmtAgo(v.lastSuccessAt)}`
  } else if (v.state === 'healthy') {
    sub = `last answer ${fmtAgo(v.lastSuccessAt)} · ${v.window.calls} calls in the last minute`
  } else {
    sub = 'waiting for the first call'
  }
  $('#vendor-sub').textContent = sub
  $('#vm-last').textContent = fmtAgo(v.lastSuccessAt)
  $('#vm-calls').textContent = String(v.window.calls)
  const fails = v.window.calls - v.window.ok
  $('#vm-fail').textContent = String(fails)
  $('#vm-avg').textContent = v.window.avgMs ? `${v.window.avgMs}ms` : '—'
}

function renderStats(d) {
  const s = d.stats
  $('#st-working').textContent = String(s.working)
  $('#st-working-sub').textContent = s.working ? `oldest waiting ${fmtAge(s.waitingOldestMs)}` : 'nothing waiting'
  const wTile = $('.stat[data-filter="working"]')
  wTile.className = `stat${s.working ? ' warn' : ''}${s.waitingOldestMs > 120000 ? ' alert' : ''}${state.filter === 'working' ? ' active' : ''}`
  $('#st-working-bar').style.width = s.total ? `${(s.working / s.total) * 100}%` : '0%'

  $('#st-doubt').textContent = money(s.moneyInDoubtCents)
  const doubtSub = s.ordersInDoubt ? `${s.ordersInDoubt} unresolved${s.refundsPending ? ` · ${s.refundsPending} refunds in flight` : ''}` : 'nothing unresolved'
  $('#st-doubt-sub').textContent = doubtSub
  $('.stat[data-filter="doubt"]').className = `stat${s.moneyInDoubtCents > 0 ? ' alert' : ''}${state.filter === 'doubt' ? ' active' : ''}`
  $('#st-doubt-bar').style.width = s.total ? `${Math.min(100, (s.moneyInDoubtCents / Math.max(1, s.total * 5000)) * 100)}%` : '0%'

  let paidCents = 0
  for (const o of d.orders) if (o.status === 'paid') paidCents += o.amountCents
  $('#st-paid').textContent = String(s.paid)
  $('#st-paid-sub').textContent = `${money(paidCents)} taken`
  $('.stat[data-filter="paid"]').className = `stat${state.filter === 'paid' ? ' active' : ''}`

  $('#st-failed').textContent = String(s.failed)
  $('#st-failed-sub').textContent = s.failed ? 'cards refused' : 'none declined'
  $('.stat[data-filter="failed"]').className = `stat${state.filter === 'failed' ? ' active' : ''}`

  $('#st-person').textContent = String(s.needsPerson)
  $('#st-person-sub').textContent = s.needsPerson ? 'look at these' : 'all clear'
  $('.stat[data-filter="needsPerson"]').className = `stat${s.needsPerson ? ' alert' : ''}${state.filter === 'needsPerson' ? ' active' : ''}`
}

function renderPutRight(d) {
  const s = d.stats
  $('#pr-dup').textContent = String(s.duplicatesRefunded)
  $('#pr-false').textContent = String(s.falseDeclinesCorrected)
  $('#pr-money').textContent = money(s.refundsDoneCents)
  $('#pr-pending').textContent = String(s.refundsPending)
  $$('.putright-item[data-filter]').forEach((el) => {
    el.style.borderColor = state.filter === el.dataset.filter ? 'var(--info)' : ''
  })
}

const INCIDENT_TEXT = {
  slow_order: (det, o) => `Order ${o ? o.id : ''} has been waiting ${fmtAge(det.ageMs || 0)}`,
  refund_stuck: (det) => `A refund keeps failing (${det.chargeId})`,
  keep_refunded: (det) => `The charge we kept for an order was refunded (${det.chargeId})`,
  nothing_held: (det) => `An order is paid but no charge is held (${det.chargeId})`,
  all_refunded: () => `Every charge for an order was refunded`,
  charge_after_failure: (det) => `A declined order had a charge go through (${(det.charges || []).length})`,
}

function renderIncidents(d) {
  const box = $('#incidents')
  const list = d.incidents || []
  box.innerHTML = ''
  if (!list.length) {
    const e = document.createElement('div')
    e.className = 'empty-note'
    e.textContent = 'Nothing needs a person.'
    box.appendChild(e)
    return
  }
  const orderById = new Map(d.orders.map((o) => [o.id, o]))
  for (const inc of list.slice(0, 40)) {
    const det = safeParse(inc.detail)
    const o = inc.order_id ? orderById.get(inc.order_id) : null
    const fn = INCIDENT_TEXT[inc.kind]
    const text = fn ? fn(det, o) : inc.kind
    const danger = ['refund_stuck', 'keep_refunded', 'nothing_held', 'all_refunded', 'charge_after_failure'].includes(inc.kind)
    const el = document.createElement('div')
    el.className = `incident${danger ? ' danger' : ''}`
    el.innerHTML = `<div class="ii"><div class="it">${esc(text)}</div>${inc.order_id ? `<div class="im">${esc(inc.order_id)} · ${o ? o.status : ''}</div>` : ''}</div><div class="iage">${fmtAge(d.now - inc.at)}</div>`
    if (inc.order_id) el.onclick = () => openOrder(inc.order_id)
    box.appendChild(el)
  }
}

function safeParse(s) {
  try {
    return JSON.parse(s)
  } catch {
    return {}
  }
}

const FILTERS = {
  all: () => true,
  working: (o) => o.status === 'working',
  paid: (o) => o.status === 'paid',
  failed: (o) => o.status === 'failed',
  doubt: (o) => o.status === 'working' || o.refundsPending > 0,
  needsPerson: (o) => o.needsPerson,
  duplicate: (o) => o.duplicateRefunded,
  false: (o) => o.falseDeclineCorrected,
  refundsPending: (o) => o.refundsPending > 0,
}
const FILTER_LABEL = {
  all: '',
  working: 'waiting',
  paid: 'paid',
  failed: 'declined',
  doubt: 'money in doubt',
  needsPerson: 'needs a person',
  duplicate: 'double charges refunded',
  false: 'false declines corrected',
  refundsPending: 'refunds in flight',
}

function applyFilter(orders) {
  const fn = FILTERS[state.filter] || FILTERS.all
  return orders.filter(fn)
}

function sortOrders(orders) {
  const rank = { working: 0, paid: 1, failed: 2 }
  return [...orders].sort((a, b) => {
    const r = rank[a.status] - rank[b.status]
    if (r !== 0) return r
    if (a.status === 'working') return b.waitingMs - a.waitingMs
    return (b.resolvedAt || b.createdAt) - (a.resolvedAt || a.createdAt)
  })
}

function updateRow(tr, o, now) {
  if (!tr.dataset.built) {
    tr.innerHTML = '<td class="oid"></td><td class="cust"></td><td class="it"></td><td class="amt"></td><td class="st"></td><td class="age"></td><td class="msg-cell"></td>'
    tr.dataset.built = '1'
  }
  const c = tr.children
  c[0].textContent = o.id
  c[0].title = `key: ${o.key}`
  c[1].textContent = o.customer || '—'
  c[2].textContent = o.item || '—'
  c[3].textContent = money(o.amountCents)
  const badgeCls = o.status
  let flags = ''
  if (o.duplicateRefunded) flags += '<span class="flagdot dup" title="a double charge was refunded"></span>'
  if (o.falseDeclineCorrected) flags += '<span class="flagdot false" title="a false decline was corrected to paid"></span>'
  if (o.needsPerson) flags += '<span class="flagdot person" title="needs a person"></span>'
  c[4].innerHTML = `<span class="badge ${badgeCls}"><span class="bdot"></span>${o.status}</span>${flags}`
  const ageEl = c[5]
  if (o.status === 'working') {
    ageEl.textContent = fmtAge(o.waitingMs)
    ageEl.className = 'age' + (o.waitingMs > 120000 ? ' old' : '') + (o.waitingMs > 240000 ? ' stale' : '')
  } else {
    const took = (o.resolvedAt || now) - o.createdAt
    ageEl.textContent = fmtAge(took)
    ageEl.className = 'age'
    ageEl.title = `resolved ${fmtAgo(o.resolvedAt)}`
  }
  c[6].textContent = o.message
  c[6].title = o.message
}

function renderOrders(d) {
  const tbody = $('#orders-body')
  const all = d.orders || []
  const sorted = sortOrders(applyFilter(all))
  const seen = new Set()
  for (const o of sorted) {
    seen.add(o.id)
    let tr = state.rows.get(o.id)
    if (!tr) {
      tr = document.createElement('tr')
      tr.dataset.id = o.id
      tr.onclick = () => openOrder(o.id)
      state.rows.set(o.id, tr)
      if (!state.knownIds.has(o.id)) {
        tr.classList.add('fresh')
        state.knownIds.add(o.id)
      }
    }
    updateRow(tr, o, d.now)
    tbody.appendChild(tr)
    tr.classList.toggle('selected', o.id === state.selectedId)
  }
  for (const [id, tr] of Array.from(state.rows)) {
    if (!seen.has(id)) {
      tr.remove()
      state.rows.delete(id)
    }
  }
  $('#orders-count').textContent = sorted.length === all.length ? `${all.length} orders` : `${sorted.length} of ${all.length}`
  const chip = $('#filter-chip')
  if (state.filter === 'all') chip.classList.add('hidden')
  else {
    chip.classList.remove('hidden')
    $('#filter-label').textContent = FILTER_LABEL[state.filter] || state.filter
  }
}

function eventText(kind, det) {
  det = det || {}
  switch (kind) {
    case 'created':
      return { t: `Order taken for ${det.customer || 'someone'} — ${det.item || 'an item'}, ${money(det.amountCents)}.`, c: 'info' }
    case 'charge_sent':
      return { t: `Asked Tollgate to charge ${det.amountCents ? money(det.amountCents) : 'the card'} — attempt ${det.attempt}, reference ${det.reference}.`, c: '' }
    case 'charge_answered': {
      if (det.status === 201) return { t: `Tollgate answered 201 — charge ${det.chargeId} taken.`, c: 'ok' }
      if (det.outcome === 'declined') return { t: 'Tollgate answered 402 — declined. Checking its books to be sure.', c: 'warn' }
      if (det.outcome === 'busy') return { t: 'Tollgate was busy or down. Will try again.', c: 'warn' }
      if (det.outcome === 'bad') return { t: 'Tollgate could not take that order.', c: 'bad' }
      if (det.outcome === 'ambiguous') return { t: 'Tollgate did not give a clear answer. Checking its books.', c: 'warn' }
      return { t: `Tollgate answered.`, c: '' }
    }
    case 'vendor_event':
      return { t: `Tollgate sent an event: ${det.event}${det.chargeId ? ` for ${det.chargeId}` : ''}. Treated only as a hint.`, c: 'info' }
    case 'look_failed':
      return { t: `Checking Tollgate's books failed (${det.kind}). Will retry.`, c: 'warn' }
    case 'look_empty_early':
      return { t: 'Checked too early to be sure; waiting for Tollgate\'s books to catch up.', c: '' }
    case 'verified': {
      if (det.action === 'retry') return { t: 'Tollgate\'s books show no charge yet. Trying again.', c: 'warn' }
      return { t: `Tollgate's books show ${det.found} charge(s). Confirmed.`, c: 'ok' }
    }
    case 'paid':
      return { t: `Marked paid — charge ${det.chargeId} ${det.source === 'answer' ? 'confirmed by Tollgate' : 'found in Tollgate books'}.`, c: 'ok' }
    case 'failed':
      return { t: 'Marked declined — nothing was taken.', c: 'bad' }
    case 'duplicate_found':
      return { t: `Found a second charge ${det.chargeId} for ${money(det.amountCents)}.`, c: 'gold' }
    case 'refund_sent':
      return { t: `Asked Tollgate to refund ${det.chargeId} — attempt ${det.attempt}.`, c: 'gold' }
    case 'refund_answered': {
      if (det.status === 200) return { t: 'Refund accepted by Tollgate.', c: 'ok' }
      if (det.kind === 'timeout') return { t: 'Refund did not answer in time; checking the books.', c: 'warn' }
      if (det.status === 500) return { t: 'Refund was refused; will retry.', c: 'warn' }
      return { t: `Refund ${det.kind || det.status}; checking the books.`, c: 'warn' }
    }
    case 'refund_done':
      return { t: `Refund of ${det.chargeId} confirmed.`, c: 'ok' }
    case 'false_decline_corrected':
      return { t: 'The decline was wrong — the charge went through. Corrected to paid.', c: 'info' }
    case 'anomaly':
      return { t: `Needs a person: ${det.kind}.`, c: 'bad' }
    case 'error':
      return { t: 'Internal hiccup; retrying.', c: 'warn' }
    default:
      return { t: kind, c: '' }
  }
}

async function openOrder(id) {
  state.selectedId = id
  const panel = $('#detail')
  panel.classList.remove('hidden')
  requestAnimationFrame(() => panel.classList.remove('enter'))
  await refreshDetail()
  for (const [oid, tr] of state.rows) tr.classList.toggle('selected', oid === id)
}

async function refreshDetail() {
  const id = state.selectedId
  if (!id) return
  try {
    const res = await fetch(`/api/admin/order/${encodeURIComponent(id)}`, { cache: 'no-store' })
    const d = await res.json()
    if (!d || d.error) return
    renderDetail(d)
  } catch {
    /* ignore */
  }
}

function renderDetail(d) {
  const o = d.order
  $('#detail-id').textContent = o.id
  $('#detail-title').textContent = o.customer || 'Order'
  const body = $('#detail-body')
  const badgeCls = o.status
  let html = ''
  html += `<div class="detail-status"><span class="badge ${badgeCls}"><span class="bdot"></span>${o.status}</span></div>`
  html += `<div class="detail-msg">${esc(o.message)}</div>`
  html += '<div class="detail-grid">'
  html += `<div class="dg"><span class="k">Item</span><span class="v">${esc(o.item || '—')}</span></div>`
  html += `<div class="dg"><span class="k">Amount</span><span class="v mono">${money(o.amountCents)}</span></div>`
  html += `<div class="dg"><span class="k">Key</span><span class="v mono">${esc(o.key)}</span></div>`
  html += `<div class="dg"><span class="k">Card</span><span class="v mono">•••• ${esc(o.cardLast4)}</span></div>`
  html += `<div class="dg"><span class="k">Taken</span><span class="v">${fmtClock(o.createdAt)}</span></div>`
  html += `<div class="dg"><span class="k">Attempts</span><span class="v mono">${o.attempts}</span></div>`
  if (o.keepChargeId) html += `<div class="dg"><span class="k">Charge kept</span><span class="v mono">${esc(o.keepChargeId)}</span></div>`
  if (o.resolvedAt) html += `<div class="dg"><span class="k">Resolved</span><span class="v">${fmtClock(o.resolvedAt)} (${fmtAge(o.resolvedAt - o.createdAt)})</span></div>`
  html += '</div>'
  if (o.charges && o.charges.length) {
    html += '<div class="timeline-title">Tollgate\'s charges for this order</div><div class="charges-list">'
    for (const c of o.charges) {
      const keep = c.id === o.keepChargeId ? '<span class="ckeep">kept</span>' : ''
      html += `<div class="charge-row"><span class="cid">${esc(c.id)}</span><span class="camt">${money(c.amountCents)}</span>${keep}<span class="cst ${c.status}">${c.status}</span></div>`
    }
    html += '</div>'
  }
  html += '<div class="timeline-title" style="margin-top:22px">Everything that was sent, answered and decided</div><div class="timeline">'
  for (const e of d.timeline) {
    const { t, c } = eventText(e.kind, safeParse(e.detail))
    html += `<div class="tl-item ${c}"><div class="tl-time">${fmtClock(e.at)}</div><div class="tl-text">${esc(t)}</div></div>`
  }
  html += '</div>'
  body.innerHTML = html
}

function closeDetail() {
  state.selectedId = null
  const panel = $('#detail')
  panel.classList.add('enter')
  setTimeout(() => panel.classList.add('hidden'), 220)
  for (const [, tr] of state.rows) tr.classList.remove('selected')
}

function renderFeed(d) {
  const ul = $('#feed')
  const recent = (d.recent || []).slice(0, 30)
  const orderById = new Map((d.orders || []).map((o) => [o.id, o]))
  let html = ''
  let added = 0
  for (const e of recent) {
    const key = `${e.orderId}:${e.kind}:${safeParse(e.detail).attempt || ''}:${safeParse(e.detail).chargeId || ''}`
    const isNew = !state.feedSeen.has(key)
    if (isNew) {
      state.feedSeen.add(key)
      added++
    }
    const { t } = eventText(e.kind, e.detail)
    const o = orderById.get(e.orderId)
    html += `<li class="${isNew && added < 12 ? 'new' : ''}"><span class="ftime">${fmtClock(e.at)}</span><span class="fkey" data-oid="${esc(e.orderId)}">${esc(o ? o.id.slice(-3) : e.orderId)}</span><span class="ftext">${esc(t)}</span></li>`
  }
  ul.innerHTML = html
  if (state.feedSeen.size > 400) state.feedSeen = new Set(recent.map((e) => `${e.orderId}:${e.kind}`))
  ul.querySelectorAll('.fkey').forEach((el) => {
    el.onclick = () => openOrder(el.dataset.oid)
  })
}

function tickClock() {
  $('#clock').textContent = fmtClock(Date.now())
}

function setFilter(f) {
  state.filter = state.filter === f ? 'all' : f
  if (state.data) renderOrders(state.data)
  if (state.data) {
    renderStats(state.data)
    renderPutRight(state.data)
  }
}

async function poll() {
  try {
    const res = await fetch('/api/admin/state', { cache: 'no-store' })
    const data = await res.json()
    state.data = data
    renderVendor(data)
    renderStats(data)
    renderPutRight(data)
    renderIncidents(data)
    renderOrders(data)
    renderFeed(data)
    if (state.selectedId) refreshDetail()
  } catch {
    /* keep last good state */
  }
}

$$('.stat[data-filter]').forEach((el) => (el.onclick = () => setFilter(el.dataset.filter)))
$$('.putright-item[data-filter]').forEach((el) => (el.onclick = () => setFilter(el.dataset.filter)))
$('#filter-chip').onclick = () => setFilter('all')
$('#detail-close').onclick = closeDetail
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeDetail()
})

tickClock()
setInterval(tickClock, 1000)
poll()
setInterval(poll, 800)