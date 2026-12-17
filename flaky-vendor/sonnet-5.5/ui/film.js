// The film. It starts by itself: a fresh shop and a fresh Tollgate, a windy morning played by the real service,
// the real status page watching it, and sound made from what is really happening.
import { html, render, useEffect, useRef, useState } from '/lib/preact-htm.js'
import { Kite, Pinwheel } from '/kites.js'
import { api, ctx, hms, money, usePoll, useTick } from '/util.js'
import { Banner, FeedPanel, HistoryPanel, PersonPanel, Tiles, TollgatePanel, WaitingPanel } from '/status.js'
import { Sonic } from '/sound.js'

function Floor({ rows, catalog }) {
  const kite = (name) => catalog.find((k) => k.name === name) || catalog[0]
  const short = (r) => r.message
  return html`<aside class="floor">
    <header><h3>Customers, as they see it</h3><span class="num">${rows.length ? `latest ${Math.min(rows.length, 12)}` : ''}</span></header>
    <ol>${rows.slice(0, 12).map((r) => { const k = kite(r.item); return html`<li key=${r.id} class=${r.status}>
      <div class="art">${k ? html`<${Kite} shape=${k.shape} colors=${k.colors} size=${28} id=${'f' + r.id} />` : null}</div>
      <div><b>${r.customer}</b><small>${r.item} · ${money(r.amountCents)}</small><small>${short(r)}</small></div>
      <div class="st">${r.status === 'paid' ? html`<span class="chip good">Paid</span>` : r.status === 'failed' ? html`<span class="chip bad">Refused</span>` : r.doubt ? html`<span class="chip warn">Not sure yet</span>` : html`<span class="chip info">Waiting</span>`}</div>
    </li>` })}</ol>
  </aside>`
}

function Film({ sonic }) {
  const status = usePoll('/api/status', 700)
  const list = usePoll('/api/staff/orders?f=all', 900)
  const [catalog, setCatalog] = useState([])
  useTick(1000)
  useEffect(() => { fetch('/api/catalog').then((r) => r.json()).then(setCatalog).catch(() => {}) }, [])
  useEffect(() => { if (status.data) sonic.feed(status.data) }, [status.data])
  const s = status.data
  const now = new Date()
  const [fit, setFit] = useState(() => ({ k: 1, x: 0, y: 0 }))
  useEffect(() => {
    const f = () => {
      const k = Math.min(innerWidth / 1920, innerHeight / 1080)
      setFit({ k, x: (innerWidth - 1920 * k) / 2, y: (innerHeight - 1080 * k) / 2 })
    }
    f()
    addEventListener('resize', f)
    return () => removeEventListener('resize', f)
  }, [])
  return html`<div class="filmroot" style=${`transform: translate(${fit.x}px, ${fit.y}px) scale(${fit.k})`}>
    <header class="top">
      <span class="brand"><${Pinwheel} size=${28} /> Pinwheel <small>shop status</small></span>
      <span class="spacer"></span>
      <span class="clock num">${s ? html`<span class=${'dot ' + ({ up: 'good', shaky: 'warn', down: 'bad' }[s.tollgate.state] || '')} style="margin-right:8px"></span>` : null}${hms(now.getTime())}</span>
    </header>
    <main class="ops">
      ${s ? html`<${Banner} s=${s} /><${Tiles} s=${s} />
        <div class="cols">
          <div class="side"><${TollgatePanel} s=${s} film=${true} /><${HistoryPanel} s=${s} /><${PersonPanel} s=${s} /></div>
          <div class="side"><${WaitingPanel} s=${s} limit=${5} /><${FeedPanel} s=${s} limit=${3} /></div>
        </div>` : html`<div class="muted" style="padding:40px">Opening the shop…</div>`}
    </main>
    <${Floor} rows=${list.data ? list.data.rows : []} catalog=${catalog} />
  </div>`
}

export async function mountFilm(el) {
  document.title = 'Pinwheel — a windy morning'
  const sonic = new Sonic()
  window.__sonic = sonic
  let started = null
  for (let i = 0; i < 40 && !started; i++) {
    try {
      const r = await fetch('/film/start', { method: 'POST' })
      started = await r.json()
    } catch { await new Promise((r) => setTimeout(r, 250)) }
  }
  if (!started) { el.textContent = 'Could not start the film.'; return }
  ctx.base = started.base
  ctx.film = true
  render(html`<${Film} sonic=${sonic} />`, el)
}
