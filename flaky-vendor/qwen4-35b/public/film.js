const $ = (s) => document.querySelector(s)

const DURATION = 52000

const CAPTIONS = [
  [0, 'Saturday. The wind is good. Orders start coming in.'],
  [2200, 'Tollgate is answering. Most charges land on the first try.'],
  [5200, 'One request became <span class="em">two charges</span>. We refund the extra — the customer pays once.'],
  [7600, 'A decline that was <span class="em">wrong</span>: the money had gone through. We correct it to paid.'],
  [11800, 'This card is genuinely refused. Nothing is taken, and we say so.'],
  [18500, 'Now the wind picks up…'],
  [20000, 'Tollgate goes <span class="em">down</span>. Orders wait. Nobody is charged twice, nobody loses money.'],
  [32000, 'Tollgate comes back. The queue clears, one charge at a time.'],
  [43000, 'Every order resolves exactly once.'],
  [47500, 'Ten paid, one declined, zero charged twice.'],
]

const state = {
  t0: 0,
  tickets: new Map(),
  prevStatus: new Map(),
  prevPutRight: 0,
  prevVendor: null,
  ended: false,
  timer: null,
}

function money(c) {
  return '$' + (Number(c || 0) / 100).toFixed(2)
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
}

function captionFor(el) {
  let cap = CAPTIONS[0][1]
  for (const [t, c] of CAPTIONS) if (el >= t) cap = c
  return cap
}

function renderVendor(d) {
  const v = d.vendor
  const box = $('#vendor-box')
  box.className = 'vendor-box ' + v.state
  const head = { healthy: 'Tollgate is answering', degraded: 'Tollgate is struggling', down: 'Tollgate is not answering', starting: 'Checking Tollgate…' }
  $('#vendor-head').textContent = head[v.state] || 'Tollgate'
  $('#vendor-sub').textContent =
    v.state === 'down' ? 'orders are waiting their turn' : v.state === 'degraded' ? 'some calls are failing' : v.state === 'healthy' ? 'the line is open' : 'the first call of the day'
  if (state.prevVendor !== null && v.state === 'down' && state.prevVendor !== 'down') FilmSound.alarm(true)
  if (v.state !== 'down' && state.prevVendor === 'down') FilmSound.alarm(false)
  state.prevVendor = v.state
}

function renderTally(d) {
  const s = d.stats
  $('#t-paid').textContent = String(s.paid)
  $('#t-working').textContent = String(s.working)
  $('#t-failed').textContent = String(s.failed)
  $('#t-doubt').textContent = String(s.duplicatesRefunded + s.falseDeclinesCorrected)
  const putRight = s.duplicatesRefunded + s.falseDeclinesCorrected
  if (putRight > state.prevPutRight) FilmSound.refund()
  state.prevPutRight = putRight
}

function renderBoard(d) {
  const board = $('#board')
  const seen = new Set()
  for (const o of d.orders || []) {
    seen.add(o.id)
    let el = state.tickets.get(o.id)
    if (!el) {
      el = document.createElement('div')
      el.className = 'ticket'
      el.dataset.id = o.id
      board.appendChild(el)
      state.tickets.set(o.id, el)
    }
    const prev = state.prevStatus.get(o.id)
    if (prev && prev !== o.status) {
      if (o.status === 'paid') FilmSound.paid()
      if (o.status === 'failed') FilmSound.decline()
    }
    state.prevStatus.set(o.id, o.status)
    el.className = 'ticket ' + o.status
    let flags = ''
    if (o.duplicateRefunded) flags += '<span class="flagdot dup" title="double charge refunded"></span>'
    if (o.falseDeclineCorrected) flags += '<span class="flagdot false" title="false decline corrected"></span>'
    el.innerHTML =
      `<div class="st"><span class="badge ${o.status}"><span class="bdot"></span>${o.status}</span>${flags}</div>` +
      `<div class="tc">${esc(o.customer)}</div><div class="ti">${esc(o.item)}</div><div class="ta">${money(o.amountCents)}</div>`
  }
  for (const [id, el] of Array.from(state.tickets)) {
    if (!seen.has(id)) {
      el.remove()
      state.tickets.delete(id)
    }
  }
}

function renderTime(el) {
  const s = Math.floor(el / 1000)
  $('#film-clock').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  $('#fill').style.width = `${Math.min(100, (el / DURATION) * 100)}%`
  const cap = captionFor(el)
  const capEl = $('#cap')
  if (capEl.dataset.cap !== cap) {
    capEl.dataset.cap = cap
    capEl.innerHTML = cap
    capEl.style.animation = 'none'
    void capEl.offsetWidth
    capEl.style.animation = ''
  }
}

function maybeEnd(el) {
  if (!state.ended && el >= DURATION) {
    state.ended = true
    FilmSound.alarm(false)
    FilmSound.setAmbient(false)
    $('#end').classList.remove('hidden')
    $('#end-line').textContent = 'Every order resolved exactly once, through a vendor that lies, waits and disappears.'
  }
}

async function poll() {
  const el = Date.now() - state.t0
  try {
    const res = await fetch('/api/film/state', { cache: 'no-store' })
    const d = await res.json()
    renderVendor(d)
    renderTally(d)
    renderBoard(d)
  } catch { /* keep last */ }
  renderTime(el)
  maybeEnd(el)
}

async function start() {
  state.t0 = Date.now()
  state.ended = false
  state.tickets.forEach((el) => el.remove())
  state.tickets.clear()
  state.prevStatus.clear()
  state.prevPutRight = 0
  state.prevVendor = null
  $('#end').classList.add('hidden')
  try {
    await fetch('/api/film/start', { method: 'POST' })
  } catch { /* ignore */ }
  if (state.timer) clearInterval(state.timer)
  state.timer = setInterval(poll, 400)
  poll()
}

function syncSoundUI() {
  const btn = $('#sound-btn')
  const on = !FilmSound.isMuted() && FilmSound.isReady()
  btn.classList.toggle('on', on)
  btn.textContent = FilmSound.isMuted() ? 'sound off' : 'sound on'
  $('#hint-sound').classList.toggle('hidden', FilmSound.isReady() && !FilmSound.isMuted())
}

$('#sound-btn').onclick = () => {
  FilmSound.ensure()
  FilmSound.setMuted(!FilmSound.isMuted())
  if (!FilmSound.isMuted()) FilmSound.setAmbient(true)
  syncSoundUI()
}

function gesture() {
  FilmSound.ensure()
  if (!FilmSound.isMuted()) FilmSound.setAmbient(true)
  syncSoundUI()
}
window.addEventListener('pointerdown', gesture, { once: false })
window.addEventListener('keydown', gesture, { once: false })

$('#replay').onclick = () => start()

FilmSound.ensure()
syncSoundUI()
setInterval(syncSoundUI, 1000)
start()