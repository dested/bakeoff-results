const $ = (s) => document.querySelector(s)

const KITES = [
  { id: 'streak', name: 'Streak 3m', desc: 'The steady everyday kite. Forgiving in light wind.', price: 1250, hue: 8 },
  { id: 'flex', name: 'Flex 2m', desc: 'Small and quick. Good for gusts and beginners.', price: 1500, hue: 40 },
  { id: 'zephyr', name: 'Zephyr 4m', desc: 'Our favourite. Lifts like nothing, lands like nothing.', price: 3250, hue: 170 },
  { id: 'bolt', name: 'Bolt 2.5m', desc: 'Fast delta for strong wind. Holds its line.', price: 8500, hue: 210 },
  { id: 'cloud9', name: 'Cloud9 3.5m', desc: 'Big parafoil. Calm, slow, roomy.', price: 3500, hue: 265 },
  { id: 'dart', name: 'Dart 1.8m', desc: 'Pocket kite for truly windy days.', price: 2500, hue: 330 },
]

const state = {
  selected: null,
  key: null,
  fingerprint: null,
  pollTimer: null,
}

function money(c) {
  return '$' + (Number(c || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
}
function newKey() {
  return 'web-' + (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))
}

function renderKites() {
  const box = $('#kites')
  for (const k of KITES) {
    const el = document.createElement('button')
    el.className = 'kite-card'
    el.dataset.id = k.id
    el.innerHTML =
      `<div class="kite-art"><img src="/kite.svg" alt="" style="width:56px;height:74px;filter:hue-rotate(${k.hue}deg) drop-shadow(0 4px 8px #0002)"></div>` +
      `<div class="kite-name">${esc(k.name)}</div><div class="kite-desc">${esc(k.desc)}</div><div class="kite-price">${money(k.price)}</div>`
    el.onclick = () => select(k.id)
    box.appendChild(el)
  }
}

function select(id) {
  state.selected = KITES.find((k) => k.id === id) || null
  document.querySelectorAll('.kite-card').forEach((el) => el.classList.toggle('selected', el.dataset.id === id))
  updateBuy()
}

function fingerprint() {
  if (!state.selected) return null
  return [state.selected.id, $('#f-name').value.trim(), $('#f-card').value.replace(/\s/g, '')].join('|')
}

function updateBuy() {
  const btn = $('#buy')
  const ok = !!state.selected && $('#f-name').value.trim().length > 0 && $('#f-card').value.replace(/\s/g, '').length >= 12
  btn.disabled = !ok
  btn.textContent = state.selected ? `Pay ${money(state.selected.price)}` : 'Pay $0.00'
  $('#op-title').textContent = state.selected ? `Your kite: ${state.selected.name}` : 'Choose a kite to begin'
  $('#op-sub').textContent = state.selected ? state.selected.desc : 'Select one above, then fill in your details.'
}

function setBadge(status) {
  const badge = $('#r-badge')
  badge.className = 'badge ' + status
  $('#r-status').textContent = status
}

function showWorking() {
  $('#result').classList.remove('hidden')
  $('#r-spin').style.display = ''
  $('#r-line-text').textContent = 'confirming with our payment partner…'
  setBadge('working')
}

function showFinal(o) {
  $('#result').classList.remove('hidden')
  $('#r-id').textContent = o.id
  $('#r-title').textContent = o.status === 'paid' ? 'You have a kite!' : o.status === 'failed' ? 'No charge, no kite' : 'Still working'
  $('#r-msg').textContent = o.message
  setBadge(o.status)
  const done = o.status !== 'working'
  $('#r-spin').style.display = done ? 'none' : ''
  $('#r-line-text').textContent = done ? (o.status === 'paid' ? 'charged exactly once' : 'resolved') : 'confirming with our payment partner…'
}

function startPoll(id) {
  if (state.pollTimer) clearInterval(state.pollTimer)
  const tick = async () => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, { cache: 'no-store' })
      const o = await res.json()
      if (o && o.id) {
        showFinal(o)
        if (o.status !== 'working' && state.pollTimer) {
          clearInterval(state.pollTimer)
          state.pollTimer = null
        }
      }
    } catch { /* keep polling */ }
  }
  tick()
  state.pollTimer = setInterval(tick, 800)
}

async function buy() {
  if (!state.selected) return
  const fp = fingerprint()
  if (fp !== state.fingerprint || !state.key) {
    state.fingerprint = fp
    state.key = newKey()
  }
  const card = $('#f-card').value.replace(/\s/g, '')
  showWorking()
  $('#r-id').textContent = 'placing order…'
  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ key: state.key, customer: $('#f-name').value.trim(), item: state.selected.name, card, amountCents: state.selected.price }),
    })
    const o = await res.json()
    if (o && o.id) {
      $('#r-id').textContent = o.id
      startPoll(o.id)
    } else {
      $('#r-title').textContent = 'Something went wrong'
      $('#r-msg').textContent = o.error || 'please try again'
      $('#r-spin').style.display = 'none'
    }
  } catch {
    $('#r-title').textContent = 'Could not reach us'
    $('#r-msg').textContent = 'check your connection and press again — it is safe.'
    $('#r-spin').style.display = 'none'
  }
}

async function track(id) {
  const box = $('#tracked')
  box.textContent = 'looking…'
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, { cache: 'no-store' })
    const o = await res.json()
    if (o && o.id) {
      box.innerHTML = `<div class="order-result"><div class="or-head"><div><div class="or-id">${esc(o.id)}</div><h3>${esc(o.status)}</h3></div><span class="badge ${o.status}"><span class="bdot"></span>${o.status}</span></div><div class="or-msg">${esc(o.message)}</div></div>`
    } else {
      box.innerHTML = `<div class="empty-note">${esc(o.error || 'no such order')}</div>`
    }
  } catch {
    box.innerHTML = '<div class="empty-note">could not reach the server</div>'
  }
}

$('#buy').onclick = buy
$('#track').onclick = () => {
  const id = $('#f-track').value.trim()
  if (id) track(id)
}
$('#f-track').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const id = $('#f-track').value.trim()
    if (id) track(id)
  }
})
$('#f-name').addEventListener('input', updateBuy)
$('#f-card').addEventListener('input', updateBuy)

renderKites()
updateBuy()