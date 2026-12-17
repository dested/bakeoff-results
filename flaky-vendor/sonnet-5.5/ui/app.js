import { html, render, useEffect, useRef, useState } from '/lib/preact-htm.js'
import { Kite, Pinwheel } from '/kites.js'
import { api, ctx, hm, hms, Link, money, navigate, uuid, usePoll, useRoute, useTick } from '/util.js'
import { OrderDetail, OrdersList, Status } from '/status.js'

export function Header({ tone, path }) {
  const on = (p) => (path === p || (p !== '/' && path.startsWith(p)) ? 'on' : '')
  return html`<header class="top">
    <${Link} class="brand" href="/"><${Pinwheel} size=${28} /> Pinwheel <small>kites</small><//>
    <nav class="nav">
      <${Link} href="/" class=${path === '/' || path.startsWith('/order/') ? 'on' : ''}>Shop<//>
      <${Link} href="/status" class=${on('/status')}>${tone ? html`<span class=${'dot ' + tone}></span>` : null}Shop status<//>
    </nav>
    <span class="spacer"></span>
  </header>`
}

// ---------------------------------------------------------------- the shop
const sessionGet = (k) => { try { return JSON.parse(sessionStorage.getItem(k) || 'null') } catch { return null } }
const sessionSet = (k, v) => { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)) } catch {} }

function Hero({ onShop }) {
  return html`<section class="hero">
    <div class="cloud" style="width:220px;height:46px;top:70px;animation-duration:90s;animation-delay:-30s"></div>
    <div class="cloud" style="width:300px;height:56px;top:170px;animation-duration:140s;animation-delay:-90s;opacity:.6"></div>
    <div class="cloud" style="width:180px;height:38px;top:30px;animation-duration:110s;animation-delay:-5s;opacity:.7"></div>
    <div class="sky-kite" style="right:12%;top:-6px;animation-duration:7s"><${Kite} shape="diamond" colors=${['#ff6b4a', '#ffd23f', '#1d3557']} size=${130} id="h1" /></div>
    <div class="sky-kite" style="right:27%;top:44px;animation-duration:5.5s;animation-delay:-2s"><${Kite} shape="delta" colors=${['#2ec4b6', '#fdfcdc', '#e71d36']} size=${96} id="h2" /></div>
    <div class="sky-kite" style="right:3%;top:130px;animation-duration:8s;animation-delay:-4s"><${Kite} shape="roller" colors=${['#d62ca0', '#ffbe0b', '#3a86ff']} size=${84} id="h3" /></div>
    <div class="hero-in">
      <h1>Kites for windy days.</h1>
      <p>Hand-finished kites that fly straight out of the box. Order today, be in the sky this weekend.</p>
      <div class="cta"><button class="btn accent" onClick=${onShop}>Pick a kite</button><span class="muted" style="font-size:14px">Free flying lesson (a leaflet) in every box.</span></div>
    </div>
  </section>`
}

function Checkout({ kite, onClose }) {
  const [name, setName] = useState(() => { try { return localStorage.getItem('pw.name') || '' } catch { return '' } })
  const [card, setCard] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const nameRef = useRef(null)
  useEffect(() => { nameRef.current && nameRef.current.focus() }, [])
  useEffect(() => { const f = (e) => e.key === 'Escape' && !busy && onClose(); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f) }, [busy])
  const digits = card.replace(/\D/g, '')
  const valid = name.trim().length > 0 && digits.length >= 12
  const submit = async (e) => {
    e.preventDefault()
    if (!valid || busy) return
    setBusy(true)
    setNote('')
    // The same key for the same purchase: pressing again, or retrying after a hiccup, is the same order.
    const sig = `${kite.id}|${name.trim()}|${digits}`
    let pending = sessionGet('pw.pending')
    if (!pending || pending.sig !== sig) pending = { sig, key: uuid() }
    sessionSet('pw.pending', pending)
    try { localStorage.setItem('pw.name', name.trim()) } catch {}
    try {
      const r = await api('/api/orders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: pending.key, customer: name.trim(), item: kite.name, card: digits, amountCents: kite.cents }), signal: AbortSignal.timeout(10000) })
      if (r.status !== 200 || !r.body || !r.body.id) throw new Error(r.body?.error || 'HTTP ' + r.status)
      sessionSet('pw.pending', null)
      navigate('/order/' + r.body.id)
    } catch (err) {
      setNote(`We couldn't confirm your order just now (${String(err.message || err)}). Nothing has been charged twice and pressing Pay again is safe: it will not create a second order.`)
      setBusy(false)
    }
  }
  return html`<div class="scrim" onMouseDown=${(e) => e.target === e.currentTarget && !busy && onClose()}>
    <form class="modal" onSubmit=${submit}>
      <h2>Order the ${kite.name}</h2>
      <div class="sum"><${Kite} shape=${kite.shape} colors=${kite.colors} size=${44} id="co" /><div><b>${kite.name}</b><div class="muted" style="font-size:13px">One kite, shipped free</div></div><div class="price">${money(kite.cents)}</div></div>
      ${note ? html`<div class="notice warn">${note}</div>` : null}
      <label class="field"><span>Your name</span><input ref=${nameRef} value=${name} onInput=${(e) => setName(e.target.value)} autocomplete="name" placeholder="Alex Rivera" /></label>
      <label class="field"><span>Card number</span><input inputmode="numeric" value=${card} onInput=${(e) => setCard(e.target.value.replace(/[^\d ]/g, '').replace(/\s+/g, ' ').slice(0, 23))} autocomplete="cc-number" placeholder="4242 4242 4242 4242" />
        <small>This is a demo shop. Any card number works, except one ending in <b>0000</b>, which the payment company always refuses.</small></label>
      <div class="row"><button type="button" class="btn ghost" disabled=${busy} onClick=${onClose}>Cancel</button><button class="btn accent" disabled=${!valid || busy}>${busy ? html`<span class="spinner"></span> Placing order…` : `Pay ${money(kite.cents)}`}</button></div>
    </form>
  </div>`
}

function Shop({ query }) {
  const [catalog, setCatalog] = useState([])
  const [pick, setPick] = useState(null)
  const grid = useRef(null)
  useEffect(() => { api('/api/catalog').then((r) => setCatalog(r.body || [])).catch(() => {}) }, [])
  useEffect(() => { const b = query.get('buy'); if (b && catalog.length) { const k = catalog.find((c) => c.name === b); if (k) setPick(k) } }, [catalog.length])
  return html`<div>
    <${Hero} onShop=${() => grid.current && grid.current.scrollIntoView({ behavior: 'smooth', block: 'start' })} />
    <div class="shelf" ref=${grid}>
      <div class="grid">${catalog.map((k) => html`<article class="kite-card" key=${k.id}>
        <div class="art"><${Kite} shape=${k.shape} colors=${k.colors} size=${92} id=${'c' + k.id} /></div>
        <div><h3>${k.name}</h3><p>${k.blurb}</p><div class="foot"><span class="price">${money(k.cents)}</span><button class="btn" onClick=${() => setPick(k)}>Order</button></div></div>
      </article>`)}</div>
    </div>
    <div class="shop-foot"><span>Pinwheel Kites · every order is confirmed on its own page, and pressing buttons twice is always safe.</span><${Link} href="/status">Behind the counter: shop status →<//></div>
    ${pick ? html`<${Checkout} kite=${pick} onClose=${() => setPick(null)} />` : null}
  </div>`
}

// ---------------------------------------------------------------- the order, as the person sees it
function OrderPage({ id }) {
  const { data, error } = usePoll(`/api/shop/orders/${encodeURIComponent(id)}`, 1200)
  useTick(1000)
  if (!data) return html`<div class="page">${error ? html`<div class="conn">We can't reach the shop at the moment. Your order is saved; this page will try again by itself.</div>` : html`<div class="muted">Loading your order…</div>`}</div>`
  if (data.error) return html`<div class="page"><div class="order-card"><div class="order-head failed"><h1>We can't find that order</h1><p class="msg">Check the link, or <${Link} href="/">go back to the shop<//>.</p></div></div></div>`
  const s = data.status
  const title = s === 'paid' ? 'Paid. Thank you!' : s === 'failed' ? 'Your card was refused' : 'Order received'
  const chip = s === 'paid' ? html`<span class="chip good">Paid</span>` : s === 'failed' ? html`<span class="chip bad">Not paid</span>` : html`<span class="chip info"><span class="spinner dark" style="width:11px;height:11px;border-width:2px"></span> Payment in progress</span>`
  return html`<div class="page">
    ${error ? html`<div class="conn">We can't reach the shop for a moment. What you see below was true a moment ago; it updates by itself.</div>` : null}
    <div class="order-card">
      <div class=${'order-head ' + s}>
        ${chip}
        <h1>${title}</h1>
        <p class="msg" aria-live="polite">${data.message}</p>
      </div>
      <div class="steps">
        <div class="step done">Order received</div>
        <div class=${'step ' + (s === 'paid' ? 'done' : s === 'failed' ? 'bad' : 'active')}>${s === 'failed' ? 'Card refused' : s === 'paid' ? 'Paid' : 'Payment'}</div>
        <div class=${'step ' + (s === 'paid' ? 'active' : '')}>${s === 'paid' ? 'Packing your kite' : 'Packing'}</div>
      </div>
      <div class="facts">
        <div class="fact"><b>Kite</b>${data.item}</div>
        <div class="fact"><b>Total</b>${money(data.amountCents)}</div>
        <div class="fact"><b>Card</b>···· ${data.card}</div>
        <div class="fact"><b>Name</b>${data.customer}</div>
      </div>
      <div class="order-foot">
        <span>Order <span class="mono">${data.id}</span> · placed ${hms(data.createdAt)}</span>
        <span style="display:flex;gap:10px">${s === 'failed' ? html`<${Link} class="btn accent" href=${'/?buy=' + encodeURIComponent(data.item)}>Try another card<//>` : null}<${Link} class="btn ghost" href="/">Back to the shop<//></span>
      </div>
    </div>
    ${s === 'working' ? html`<p class="muted" style="margin:16px 4px;font-size:14px">You can close this page: your order is saved and we will finish it either way. Pressing buttons again is safe and never makes a second order or a second charge.</p>` : null}
  </div>`
}

// ---------------------------------------------------------------- root
function App() {
  const { path, query } = useRoute()
  const [tone, setTone] = useState(null)
  let page
  let m
  if (['/status', '/dashboard', '/admin', '/ops', '/shop-status'].includes(path.replace(/\/$/, ''))) page = html`<${Status} onTone=${setTone} />`
  else if (path === '/status/orders') page = html`<${OrdersList} filter=${query.get('f') || 'all'} q=${query.get('q') || ''} />`
  else if ((m = /^\/status\/orders\/([^/]+)$/.exec(path))) page = html`<${OrderDetail} id=${decodeURIComponent(m[1])} />`
  else if ((m = /^\/order\/([^/]+)$/.exec(path))) page = html`<${OrderPage} id=${decodeURIComponent(m[1])} key=${m[1]} />`
  else page = html`<${Shop} query=${query} />`
  return html`<${Header} tone=${path.startsWith('/status') ? tone : null} path=${path} />${page}`
}

const params = new URLSearchParams(location.search)
if (params.get('film')) {
  document.body.classList.add('film')
  import('/film.js').then((m) => m.mountFilm(document.getElementById('app')))
} else {
  render(html`<${App} />`, document.getElementById('app'))
}
