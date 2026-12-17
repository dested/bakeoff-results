(() => {
  const IS_FILM = new URLSearchParams(location.search).get('film') === '1'
  const API_MAIN = '/api'
  const API_FILM = '/api/film'
  let API = API_MAIN

  const KITES = [
    { name: 'Delta Kite', cents: 4200 },
    { name: 'Box Kite', cents: 5600 },
    { name: 'Sled Kite', cents: 3400 },
    { name: 'Rainbow Parafoil', cents: 7800 },
    { name: 'Stunt Kite', cents: 6400 },
    { name: 'Pocket Parafoil', cents: 2800 },
    { name: 'Buoyant Bumblebee', cents: 4800 },
    { name: 'Dragon Kite', cents: 8800 },
  ]

  const VIEW_META = {
    'in-doubt': ['Money in doubt', 'Orders whose payment is not yet confirmed in Tollgate’s books.'],
    working: ['Waiting on Tollgate', 'Every order still being worked on, oldest first.'],
    paid: ['Paid orders', 'Orders where Tollgate has the money exactly once.'],
    failed: ['Refused orders', 'Orders where the card was really refused and nothing was taken.'],
    all: ['All orders', 'Everything Pinwheel has taken.'],
    'needs-person': ['Needs a person', 'Orders waiting too long, or refunds that have not come back yet.'],
    duplicates: ['Orders with duplicates', 'Orders where Tollgate created more than one charge.'],
    refunded: ['Duplicate charges returned', 'Orders where an extra charge was put back on the card.'],
    'refunds-pending': ['Refunds on their way back', 'Extra charges whose refund is still being confirmed.'],
    'false-declines': ['False declines caught', 'Tollgate said no, but its books showed the charge.'],
    timeouts: ['Timed-out payments found', 'Unanswered requests that were checked in the books instead of retried blindly.'],
    settled: ['Settled orders', 'Paid orders whose books check is complete.'],
    fixed: ['Everything put right', 'Orders where Pinwheel returned a duplicate, caught a false decline, or found a timed-out payment.'],
  }

  const state = {
    view: 'floor',
    path: IS_FILM ? '/' : location.pathname,
    orderId: null,
    shop: null,
    orderDetail: null,
    connected: true,
  }

  let pollGen = 0
  let pollTimer = null
  let drawerFetching = false
  let drawerSeq = 0
  const drawer = {
    open: false,
    mode: null,
    view: null,
    label: '',
    sub: '',
    back: null,
    orderId: null,
    list: null,
    detail: null,
  }

  // ---------- helpers ----------

  const $ = (sel, root = document) => root.querySelector(sel)
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel))

  const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
  function esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, (c) => ESC_MAP[c])
  }

  const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
  function money(cents) {
    return usd.format((Number(cents) || 0) / 100)
  }

  function pad2(n) {
    return String(n).padStart(2, '0')
  }

  function fmtTime(ts) {
    if (!ts) return '—'
    const d = new Date(ts)
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
  }

  function fmtClock(d = new Date()) {
    return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
  }

  function fmtDur(ms) {
    const s = Math.max(0, Math.floor((Number(ms) || 0) / 1000))
    if (s < 60) return `${s}s`
    const m = Math.floor(s / 60)
    const r = s % 60
    if (m < 60) return `${m}m ${pad2(r)}s`
    const h = Math.floor(m / 60)
    return `${h}h ${pad2(m % 60)}m`
  }

  function ago(ts) {
    if (!ts) return 'never'
    const ms = Date.now() - ts
    if (ms < 1800) return 'just now'
    if (ms < 60000) return `${Math.floor(ms / 1000)}s ago`
    return `${Math.floor(ms / 60000)}m ago`
  }

  function initials(name) {
    const parts = String(name || '?').trim().split(/\s+/)
    return (parts[0]?.[0] || '?').toUpperCase()
  }

  function setHTML(el, html) {
    if (!el) return
    if (el.__lastHTML === html) return
    el.__lastHTML = html
    el.innerHTML = html
  }

  function kiteSVG(extraClass = '') {
    return `<svg class="${extraClass}" viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">
      <g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round">
        <path d="M24 24 L24 4 L39 13 L24 24" fill="#e8a13a" fill-opacity=".85"/>
        <path d="M24 24 L39 13 L44 27 L24 24" fill="#d96b4a" fill-opacity=".8"/>
        <path d="M24 24 L44 27 L33 38 L24 24" fill="#2f8f76" fill-opacity=".8"/>
        <path d="M24 24 L33 38 L19 37 L24 24" fill="#3d6f96" fill-opacity=".8"/>
        <path d="M24 24 L19 37 L8 27 L24 24" fill="#d6b14a" fill-opacity=".85"/>
        <path d="M24 24 L8 27 L4 13 L24 24" fill="#c65a3e" fill-opacity=".75"/>
        <path d="M24 24 L4 13 L17 6 L24 24" fill="#559c8a" fill-opacity=".8"/>
        <path d="M24 24 C25 33 20 39 24 46" stroke-linecap="round"/>
      </g>
      <circle cx="24" cy="24" r="2" fill="currentColor"/>
    </svg>`
  }

  async function fetchJSON(url, opts = {}) {
    const res = await fetch(url, {
      cache: 'no-store',
      ...opts,
      headers: { accept: 'application/json', ...(opts.headers || {}) },
    })
    const text = await res.text()
    let data = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = null
    }
    if (!res.ok) {
      const err = new Error((data && data.error) || `HTTP ${res.status}`)
      err.status = res.status
      err.data = data
      throw err
    }
    return data
  }

  function statusPill(status, label) {
    const text = label || status
    return `<span class="status-pill ${esc(status)}">${esc(text)}</span>`
  }

  function timelineHTML(items, emptyText = 'Nothing has happened yet.') {
    if (!items || items.length === 0) {
      return `<li class="tl-empty">${esc(emptyText)}</li>`
    }
    return items
      .map((t) => {
        const kind = String(t.kind || 'note')
          .replace(/[^a-zA-Z0-9.-]/g, '-')
          .replace(/\./g, '-')
        const decision = t.data && t.data.decision ? ` decision-${String(t.data.decision).replace(/[^a-z]/gi, '')}` : ''
        return `<li class="tl-item kind-${esc(kind)}${esc(decision)}">
          <span class="tl-time">${fmtTime(t.at)}</span>
          <span class="tl-dot"></span>
          <div class="tl-text">${esc(t.text)}</div>
        </li>`
      })
      .join('')
  }

  // ---------- routing ----------

  function resolveView(path) {
    if (path === '/shop') return 'shop'
    if (/^\/order\/[^/]+\/?$/.test(path)) return 'order'
    return 'floor'
  }

  function updateNav() {
    const floor = $('#navFloor')
    const shop = $('#navShop')
    if (floor) floor.classList.toggle('active', state.view === 'floor')
    if (shop) shop.classList.toggle('active', state.view === 'shop')
  }

  function navigate(href, replace = false) {
    if (replace) history.replaceState({}, '', href)
    else history.pushState({}, '', href)
    state.path = href.split('?')[0]
    renderRoute()
  }

  function renderRoute() {
    stopPolling()
    closeDrawer(true)
    state.view = resolveView(state.path)
    state.orderDetail = null
    updateNav()
    if (state.view === 'floor') {
      document.title = IS_FILM ? 'Pinwheel Kites — Live shop floor' : 'Pinwheel Kites — Shop floor'
      renderFloorSkeleton()
      startFloorPolling()
    } else if (state.view === 'shop') {
      document.title = 'Order a kite — Pinwheel Kites'
      renderShop()
    } else {
      const m = /^\/order\/([^/]+)\/?$/.exec(state.path)
      state.orderId = m ? decodeURIComponent(m[1]) : ''
      document.title = 'Your order — Pinwheel Kites'
      renderOrderPage()
      startOrderPolling()
    }
  }

  function stopPolling() {
    pollGen += 1
    if (pollTimer) clearTimeout(pollTimer)
    pollTimer = null
  }

  // ---------- floor view ----------

  function renderFloorSkeleton() {
    const main = $('#main')
    main.innerHTML = `
      <section class="floor-view">
        <div class="floor-head">
          <div class="floor-title">
            <h1>Shop floor</h1>
            <p>Saturday at Pinwheel · every payment is checked against Tollgate’s books, never its word.</p>
          </div>
          <div class="today-strip" id="todayStrip"></div>
        </div>
        <div class="incident-banner" id="incidentBanner" hidden></div>
        <div class="metrics">
          <div class="card metric span-4 health-card" id="healthCard"></div>
          <div class="card metric span-3 clickable" id="moneyCard" data-view="in-doubt"></div>
          <div class="card metric span-3 pr-card" id="putRightCard"></div>
          <div class="card metric span-2 clickable needs-card" id="needsCard" data-view="needs-person"></div>
        </div>
        <div class="floor-grid">
          <div class="main-stack">
            <section class="card panel">
              <div class="panel-head">
                <h2>Waiting on Tollgate</h2>
                <div class="panel-note" id="waitingNote"></div>
              </div>
              <div id="waitingBody"></div>
            </section>
            <section class="card panel">
              <div class="panel-head">
                <h2>Recently finished</h2>
                <div class="panel-note" id="recentNote"></div>
              </div>
              <div id="recentBody"></div>
            </section>
          </div>
          <div class="side-stack">
            <section class="card panel">
              <div class="panel-head">
                <h2>Needs a person</h2>
                <div class="panel-note" id="needsNote"></div>
              </div>
              <div id="needsBody"></div>
            </section>
            <section class="card panel">
              <div class="panel-head">
                <h2>Put right</h2>
                <div class="panel-note">straightened out by Pinwheel</div>
              </div>
              <div id="fixesBody"></div>
            </section>
          </div>
        </div>
      </section>`
  }

  function startFloorPolling() {
    const gen = ++pollGen
    const interval = IS_FILM ? 480 : 650
    const loop = async () => {
      if (gen !== pollGen) return
      await loadShop()
      if (gen !== pollGen) return
      await refreshDrawerIfOpen()
      if (gen !== pollGen) return
      pollTimer = setTimeout(loop, interval)
    }
    loop()
  }

  async function loadShop() {
    try {
      const shop = await fetchJSON(`${API}/shop`)
      state.shop = shop
      state.connected = true
      updateFloor(shop)
      if (IS_FILM) filmObserveShop(shop)
    } catch {
      state.connected = false
      const note = $('#waitingNote')
      if (note) setHTML(note, '<span style="color:var(--red)">reconnecting to Pinwheel…</span>')
    }
  }

  function codeLabel(code) {
    if (!code) return 'no answer'
    if (code === 'timeout') return 'no answer in time'
    if (code === 'network') return 'connection failed'
    if (code === '503') return '503 service unavailable'
    if (code === '429') return '429 too busy'
    if (code === '500') return '500 internal error'
    return String(code)
  }

  function healthCopy(vendor) {
    const stateName = vendor.state
    if (stateName === 'healthy') {
      return {
        cls: 'is-healthy',
        label: 'Answering normally',
        detail: `Last check ${ago(vendor.lastOkAt)}${vendor.latencyMs != null ? ` · answered in ${Math.max(1, Math.round(vendor.latencyMs))} ms` : ''}. Every charge and refund is confirmed in its books.`,
      }
    }
    if (stateName === 'flaky') {
      return {
        cls: 'is-flaky',
        label: 'Stumbling a little',
        detail: `Last check ${ago(vendor.lastProbeAt)} failed (${codeLabel(vendor.lastCode)}). Some requests are slow or failing; Pinwheel keeps retrying safely.`,
      }
    }
    if (stateName === 'down') {
      return {
        cls: 'is-down',
        label: 'Down right now',
        detail: `Since ${fmtTime(vendor.since)} · last check ${ago(vendor.lastProbeAt)}: ${codeLabel(vendor.lastCode)}. Orders are saved and will finish by themselves when Tollgate returns.`,
      }
    }
    return {
      cls: 'is-unknown',
      label: 'Checking on it…',
      detail: 'The first health check is on its way.',
    }
  }

  function updateFloor(shop) {
    const vendor = shop.vendor
    const vc = healthCopy(vendor)
    const now = Date.now()

    // Today strip
    setHTML(
      $('#todayStrip'),
      `<button class="strip-stat is-paid" data-view="paid"><strong>${shop.counts.paid}</strong><span>paid</span></button>
       <button class="strip-stat is-failed" data-view="failed"><strong>${shop.counts.failed}</strong><span>refused</span></button>
       <button class="strip-stat" data-view="working"><strong>${shop.counts.working}</strong><span>waiting</span></button>
       <button class="strip-stat" data-view="all"><strong>${shop.counts.total}</strong><span>orders</span></button>`,
    )

    // Incident banner
    const banner = $('#incidentBanner')
    if (vendor.state === 'healthy') {
      banner.hidden = true
      banner.className = 'incident-banner'
      banner.innerHTML = ''
    } else if (vendor.state === 'down') {
      banner.hidden = false
      banner.className = 'incident-banner is-down'
      setHTML(
        banner,
        `<div class="incident-icon">!</div>
         <div>
           <div class="incident-title">Tollgate is down. Pinwheel is still taking orders.</div>
           <p class="incident-text">Nothing is lost and nobody is charged twice. Every waiting order is saved on disk and will be checked against Tollgate’s books automatically when it is back — nobody needs to press anything.</p>
         </div>`,
      )
    } else if (vendor.state === 'flaky') {
      banner.hidden = false
      banner.className = 'incident-banner is-flaky'
      setHTML(
        banner,
        `<div class="incident-icon">~</div>
         <div>
           <div class="incident-title">Tollgate is stumbling.</div>
           <p class="incident-text">Some requests are failing or taking too long. Pinwheel is retrying safely and checking the books; the money in doubt below is what has not been confirmed yet.</p>
         </div>`,
      )
    } else {
      banner.hidden = false
      banner.className = 'incident-banner is-unknown'
      setHTML(
        banner,
        `<div class="incident-icon">…</div>
         <div>
           <div class="incident-title">Checking on Tollgate…</div>
           <p class="incident-text">The first live health check is on its way.</p>
         </div>`,
      )
    }

    // Health card
    const recent = (vendor.recent || []).slice(-46)
    const bars = recent
      .map((r) => {
        const cls = r.ok ? '' : r.code === 'timeout' ? 'timeout' : 'fail'
        const h = r.ok ? `${Math.min(70, 28 + Math.max(0, r.ms || 0) * 2)}%` : r.code === 'timeout' ? '84%' : '100%'
        return `<span class="spark-bar ${cls}" style="height:${h}" title="${fmtTime(r.t)} · ${r.ok ? 'answered' : codeLabel(r.code)}"></span>`
      })
      .join('')
    setHTML(
      $('#healthCard'),
      `<div class="health-card-inner ${vc.cls}" style="display:flex;flex-direction:column;height:100%">
        <div class="health-head">
          <span class="kicker">Tollgate · live health</span>
          <span class="health-dot" title="${esc(vendor.state)}"></span>
        </div>
        <div class="health-state">${esc(vc.label)}</div>
        <div class="health-detail">${esc(vc.detail)}</div>
        <div class="sparkline" aria-hidden="true">${bars || '<span class="spark-bar"></span>'}</div>
        <div class="health-meta"><span>probed every second</span><span>last ok ${fmtTime(vendor.lastOkAt)}</span></div>
      </div>`,
    )
    const hc = $('#healthCard')
    hc.className = `card metric span-4 health-card ${vc.cls}`

    // Money in doubt
    const w = shop.working
    const moneySub = w.count
      ? `across ${w.count} order${w.count === 1 ? '' : 's'} still waiting on Tollgate${w.oldestMs ? ` · oldest ${fmtDur(w.oldestMs)}` : ''}`
      : 'Nothing in doubt — every payment is confirmed.'
    const moneyFoot = shop.putRight.duplicatesPending
      ? `<span>plus ${money(shop.money.refundPendingCents)} in duplicate charges being returned</span>`
      : `<span>payments not yet confirmed in its books</span>`
    setHTML(
      $('#moneyCard'),
      `<div class="kicker">Money in doubt <span class="hint-dot"></span></div>
       <div class="big-number money">${money(shop.money.inDoubtCents)}</div>
       <div class="big-sub">${esc(moneySub)}</div>
       <div class="metric-foot">${moneyFoot}</div>`,
    )

    // Put right
    const pr = shop.putRight
    const fixed = pr.duplicatesReturned + pr.falseDeclinesRecovered + pr.timeoutsRecovered
    setHTML(
      $('#putRightCard'),
      `<div class="kicker">Put right <span class="hint-dot"></span></div>
       <div class="big-number"><button class="big-link" data-view="fixed">${fixed} <small>${fixed === 1 ? 'thing fixed' : 'things fixed'}</small></button></div>
       <div class="pr-list">
         <div class="pr-row"><span class="pr-label">Duplicates returned</span><button class="link-stat" data-view="refunded">${pr.duplicatesReturned}${pr.duplicatesReturned ? ` · ${money(pr.duplicatesReturnedCents)}` : ''}</button></div>
         ${pr.duplicatesPending ? `<div class="pr-row"><span class="pr-label">Refunds on the way</span><button class="link-stat" data-view="refunds-pending">${pr.duplicatesPending} · ${money(pr.duplicatesPendingCents)}</button></div>` : ''}
         <div class="pr-row"><span class="pr-label">False declines caught</span><button class="link-stat" data-view="false-declines">${pr.falseDeclinesRecovered}</button></div>
         <div class="pr-row"><span class="pr-label">Timeouts found paid</span><button class="link-stat" data-view="timeouts">${pr.timeoutsRecovered}</button></div>
       </div>`,
    )

    // Needs person
    const needs = shop.needsPerson
    setHTML(
      $('#needsCard'),
      `<div class="kicker">Needs a person <span class="hint-dot"></span></div>
       <div class="big-number ${needs.count === 0 ? 'is-zero' : ''}">${needs.count}</div>
       <div class="big-sub">${needs.count === 0 ? 'Nothing needs a person — Pinwheel is handling it.' : esc(needs.orders[0]?.needsReason || 'An order has been waiting too long.')}</div>
       <div class="metric-foot"><span>opens the orders behind it</span></div>`,
    )

    // Waiting table
    const waiting = w.orders || []
    const waitNote = w.count > waiting.length ? `showing oldest ${waiting.length} of ${w.count}` : `${w.count} waiting`
    setHTML(
      $('#waitingNote'),
      `<button class="link-stat" data-view="working">${esc(waitNote)}</button>${vendor.state === 'down' ? ' · Tollgate down, will resume automatically' : ''}`,
    )
    if (waiting.length === 0) {
      const title =
        vendor.state === 'healthy' ? 'All caught up' : vendor.state === 'down' ? 'Tollgate is down, but nothing is waiting' : 'Nothing waiting right now'
      const sub =
        vendor.state === 'healthy'
          ? 'No orders are waiting on Tollgate. New orders will appear here the moment they arrive.'
          : 'Every order taken so far is settled. New orders will still be saved and worked on automatically.'
      setHTML(
        $('#waitingBody'),
        `<div class="empty-state">
           ${kiteSVG('empty-kite')}
           <strong>${esc(title)}</strong>
           <span>${esc(sub)}</span>
         </div>`,
      )
    } else {
      setHTML(
        $('#waitingBody'),
        `<table class="orders-table">
          <thead><tr><th>Order</th><th>Kite</th><th class="num">Amount</th><th class="num">Waiting</th><th>What’s happening</th></tr></thead>
          <tbody>${waiting
            .map((o) => {
              const age = Math.max(0, now - o.createdAt)
              const long = age >= 60000
              return `<tr class="clickable" data-order="${esc(o.id)}">
                <td><div class="order-who"><strong>${esc(o.customer)}</strong><span class="order-id">${esc(o.id)}</span></div></td>
                <td><div class="order-who"><small style="margin-top:0">${esc(o.item)}</small></div></td>
                <td class="num amount-cell">${money(o.amountCents)}</td>
                <td class="num wait-cell ${long ? 'is-long' : ''}">${fmtDur(age)}</td>
                <td><div class="step-cell"><span class="step-dot phase-${esc(o.phase || '')}"></span><span>${esc(o.step)}</span></div></td>
              </tr>`
            })
            .join('')}</tbody>
        </table>`,
      )
    }

    // Recently finished
    const recentOrders = shop.recent || []
    setHTML($('#recentNote'), recentOrders.length ? 'latest first' : '')
    if (recentOrders.length === 0) {
      setHTML(
        $('#recentBody'),
        `<div class="empty-state" style="padding:24px 26px 28px">
           <span>Nothing has finished yet. Paid and refused orders will collect here.</span>
         </div>`,
      )
    } else {
      setHTML(
        $('#recentBody'),
        `<table class="orders-table">
          <thead><tr><th>Order</th><th class="num">Amount</th><th>Result</th><th>Finished</th></tr></thead>
          <tbody>${recentOrders
            .slice(0, 8)
            .map((o) => {
              const fixedBits = []
              if (o.hadDuplicate) fixedBits.push(o.pendingRefunds > 0 ? 'refund on way' : 'duplicate returned')
              if (o.falseDeclineRecovered) fixedBits.push('false decline caught')
              if (o.timeoutRecovered) fixedBits.push('timeout found')
              return `<tr class="clickable" data-order="${esc(o.id)}">
                <td><div class="order-who"><strong>${esc(o.customer)}</strong><span class="order-id">${esc(o.id)} · ${esc(o.item)}</span></div></td>
                <td class="num amount-cell">${money(o.amountCents)}</td>
                <td>${statusPill(o.status)}${fixedBits.length ? `<span class="quiet-tag">${esc(fixedBits.join(' · '))}</span>` : ''}</td>
                <td class="wait-cell">${fmtTime(o.resolvedAt || o.paidAt || o.updatedAt)}</td>
              </tr>`
            })
            .join('')}</tbody>
        </table>`,
      )
    }

    // Needs a person panel
    const needList = needs.orders || []
    setHTML(
      $('#needsNote'),
      needs.count ? `<button class="link-stat" data-view="needs-person">${needs.count} flagged</button>` : 'clear',
    )
    if (needList.length === 0) {
      setHTML(
        $('#needsBody'),
        `<div class="side-empty">Nothing needs a person. Orders waiting more than a minute, orders stuck while Tollgate is answering, and refunds not back after a minute appear here with a reason.</div>`,
      )
    } else {
      setHTML(
        $('#needsBody'),
        `<div class="list-body">${needList
          .slice(0, 8)
          .map(
            (o) => `<button class="correction-item" data-order="${esc(o.id)}">
              <span class="correction-icon amber">!</span>
              <span class="correction-main">
                <span class="correction-title">${esc(o.customer)} · ${esc(o.item)}</span>
                <span class="correction-sub">${esc(o.needsReason || 'Waiting')} · ${money(o.amountCents)}</span>
                <span class="correction-time">${esc(o.id)}</span>
              </span>
            </button>`,
          )
          .join('')}</div>`,
      )
    }

    // Put right log
    const items = []
    for (const o of shop.corrections || []) {
      if (o.hadDuplicate) {
        if (o.pendingRefunds > 0) {
          items.push({
            cls: 'amber',
            icon: '↩',
            title: `Returning a duplicate charge for ${o.customer}`,
            sub: `${money(o.pendingRefundCents)} on its way back · ${o.id}`,
            at: o.updatedAt,
            order: o.id,
          })
        } else if (o.doneRefunds > 0) {
          items.push({
            cls: '',
            icon: '↩',
            title: `Returned a duplicate charge for ${o.customer}`,
            sub: `${o.doneRefunds} duplicate charge${o.doneRefunds === 1 ? '' : 's'} refunded · ${o.id}`,
            at: o.updatedAt,
            order: o.id,
          })
        }
      }
      if (o.falseDeclineRecovered) {
        items.push({
          cls: '',
          icon: '✓',
          title: `Caught a false decline for ${o.customer}`,
          sub: `Tollgate said no, its books showed the charge · ${o.id}`,
          at: o.updatedAt,
          order: o.id,
        })
      }
      if (o.timeoutRecovered) {
        items.push({
          cls: 'blue',
          icon: '◷',
          title: `Found a timed-out payment for ${o.customer}`,
          sub: `Checked the books instead of charging again · ${o.id}`,
          at: o.updatedAt,
          order: o.id,
        })
      }
    }
    if (items.length === 0) {
      setHTML(
        $('#fixesBody'),
        `<div class="side-empty">Nothing has needed fixing yet today. Duplicate charges, false declines and timed-out payments are logged here as Pinwheel puts them right.</div>`,
      )
    } else {
      setHTML(
        $('#fixesBody'),
        `<div class="list-body">${items
          .slice(0, 6)
          .map(
            (it) => `<button class="correction-item" data-order="${esc(it.order)}">
              <span class="correction-icon ${it.cls}">${it.icon}</span>
              <span class="correction-main">
                <span class="correction-title">${esc(it.title)}</span>
                <span class="correction-sub">${esc(it.sub)}</span>
                <span class="correction-time">${fmtTime(it.at)}</span>
              </span>
            </button>`,
          )
          .join('')}</div>`,
      )
    }
  }

  // ---------- drawer ----------

  function openDrawerDom() {
    const d = $('#drawer')
    const b = $('#drawerBackdrop')
    b.hidden = false
    requestAnimationFrame(() => b.classList.add('open'))
    d.classList.add('open')
    d.setAttribute('aria-hidden', 'false')
    drawer.open = true
  }

  function closeDrawer(immediate = false) {
    const d = $('#drawer')
    const b = $('#drawerBackdrop')
    if (!d) return
    d.classList.remove('open')
    d.setAttribute('aria-hidden', 'true')
    b.classList.remove('open')
    if (immediate) b.hidden = true
    else setTimeout(() => { if (!drawer.open) b.hidden = true }, 280)
    drawer.open = false
    drawer.mode = null
    drawer.view = null
    drawer.orderId = null
    drawer.list = null
    drawer.detail = null
    drawer.back = null
  }

  function openView(view) {
    const meta = VIEW_META[view] || [view, '']
    drawerFetching = false
    drawer.open = true
    drawer.mode = 'list'
    drawer.view = view
    drawer.label = meta[0]
    drawer.sub = meta[1]
    drawer.back = null
    drawer.orderId = null
    drawer.list = null
    drawer.detail = null
    openDrawerDom()
    $(`#drawerInner`).innerHTML = `<div class="drawer-top"><span class="drawer-top-label">Shop floor</span><button class="icon-btn" id="drawerClose">Close ✕</button></div><h2 class="drawer-title">${esc(meta[0])}</h2><p class="drawer-sub">Loading orders…</p>`
    refreshDrawer(true)
  }

  function openOrder(id, back = undefined) {
    drawerFetching = false
    if (drawer.open && drawer.mode === 'list' && back === undefined) {
      drawer.back = { view: drawer.view, label: drawer.label, sub: drawer.sub }
    } else if (back !== undefined) {
      drawer.back = back
    } else if (!drawer.open) {
      drawer.back = null
    }
    drawer.open = true
    drawer.mode = 'detail'
    drawer.orderId = id
    drawer.detail = null
    openDrawerDom()
    $('#drawerInner').innerHTML = `<div class="drawer-top"><span class="drawer-top-label">Order</span><button class="icon-btn" id="drawerClose">Close ✕</button></div><p class="drawer-sub">Loading the full record…</p>`
    refreshDrawer(true)
  }

  async function refreshDrawerIfOpen() {
    if (!drawer.open || drawerFetching) return
    await refreshDrawer(false)
  }

  async function refreshDrawer(force) {
    if (!drawer.open) return
    if (drawerFetching && !force) return
    const seq = ++drawerSeq
    drawerFetching = true
    try {
      if (drawer.mode === 'list' && drawer.view) {
        const wantView = drawer.view
        const list = await fetchJSON(`${API}/shop/orders?view=${encodeURIComponent(wantView)}`)
        if (seq !== drawerSeq || !drawer.open || drawer.mode !== 'list' || drawer.view !== wantView) return
        drawer.list = list
        renderDrawerList()
      } else if (drawer.mode === 'detail' && drawer.orderId) {
        const wantId = drawer.orderId
        const detail = await fetchJSON(`${API}/orders/${encodeURIComponent(wantId)}/timeline`)
        if (seq !== drawerSeq || !drawer.open || drawer.mode !== 'detail' || drawer.orderId !== wantId) return
        drawer.detail = detail
        renderDrawerDetail()
      }
    } catch (e) {
      // next poll can try again
    } finally {
      if (seq === drawerSeq) drawerFetching = false
    }
  }

  function drawerTop(label, withBack) {
    return `<div class="drawer-top">
      <div style="display:flex;gap:8px;align-items:center">
        ${withBack ? `<button class="icon-btn" id="drawerBack">← Back</button>` : ''}
        <span class="drawer-top-label">${esc(label)}</span>
      </div>
      <button class="icon-btn" id="drawerClose">Close ✕</button>
    </div>`
  }

  function renderDrawerList() {
    const inner = $('#drawerInner')
    const items = drawer.list || []
    const rows = items.length
      ? items
          .map((o) => {
            const fixedBits = []
            if (o.hadDuplicate) fixedBits.push(o.pendingRefunds > 0 ? 'duplicate charge refund on the way' : 'duplicate charge returned')
            if (o.falseDeclineRecovered) fixedBits.push('false decline caught')
            if (o.timeoutRecovered) fixedBits.push('timed-out payment found')
            const extra = o.needsReason || (fixedBits.length ? fixedBits.join(' · ') : o.pendingRefunds > 0 ? `${o.pendingRefunds} refund pending` : o.step || o.message)
            const rightMeta =
              o.status === 'working'
                ? `waiting ${fmtDur(o.waitingMs)}`
                : fmtTime(o.resolvedAt || o.paidAt || o.updatedAt)
            return `<button class="behind-row" data-order="${esc(o.id)}">
              <span class="behind-main">
                <span class="behind-name">${esc(o.customer)} · ${esc(o.item)}</span>
                <span class="behind-sub">${esc(o.id)} · ${esc(extra)}</span>
              </span>
              <span class="behind-right">
                <span class="behind-amount">${money(o.amountCents)}</span>
                <span class="behind-meta">${esc(o.status)} · ${esc(rightMeta)}</span>
              </span>
            </button>`
          })
          .join('')
      : `<div class="drawer-empty">No orders behind this number right now.<br/>When something lands here, it will appear with its full record.</div>`
    setHTML(
      inner,
      `${drawerTop('Shop floor', false)}
       <h2 class="drawer-title">${esc(drawer.label)}</h2>
       <p class="drawer-sub">${esc(drawer.sub)} · ${items.length} order${items.length === 1 ? '' : 's'}</p>
       <div class="behind-list">${rows}</div>`,
    )
  }

  function renderDrawerDetail() {
    const inner = $('#drawerInner')
    const d = drawer.detail
    if (!d) return
    const o = d.order
    const scrollTop = inner.scrollTop
    const charges = d.charges || []
    const refunds = d.refunds || []
    const refundByCharge = new Map(refunds.map((r) => [r.chargeId, r]))
    const chips = charges
      .map((c) => {
        const r = refundByCharge.get(c.id)
        if (c.keeper) {
          return `<span class="charge-chip kept">kept ${esc(c.id)} · ${esc(c.status)} · ${money(c.amountCents)}</span>`
        }
        if (!r || r.state === 'pending') {
          return `<span class="charge-chip pending">duplicate ${esc(c.id)} · refunding · ${money(c.amountCents)}</span>`
        }
        return `<span class="charge-chip returned">duplicate ${esc(c.id)} · refunded${r.confirmedByLook ? '' : ' (verifying)'} · ${money(c.amountCents)}</span>`
      })
      .join('')
    const needsBit = o.needsReason ? `<div class="form-error" style="margin-bottom:12px">Needs a person: ${esc(o.needsReason)}</div>` : ''
    setHTML(
      inner,
      `${drawerTop('Order record', !!drawer.back)}
       <div class="detail-card card">
         <div class="detail-topline">
           ${statusPill(o.status)}
           <span class="order-id" style="margin:0">${esc(o.id)}</span>
           ${o.settledAt ? '<span class="quiet-tag">settled</span>' : ''}
         </div>
         <h2 class="detail-customer">${esc(o.customer)}</h2>
         <p class="detail-item">${esc(o.item)} · ${money(o.amountCents)} · card ${esc(o.cardMasked)}</p>
         <p class="detail-message">${esc(o.message)}</p>
         ${needsBit}
         <div class="detail-grid">
           <div class="fact"><div class="fact-label">Placed</div><div class="fact-value">${fmtTime(o.createdAt)}</div></div>
           <div class="fact"><div class="fact-label">${o.status === 'working' ? 'Waiting' : o.status === 'paid' ? 'Paid at' : 'Resolved'}</div><div class="fact-value">${o.status === 'working' ? fmtDur(o.waitingMs) : fmtTime(o.paidAt || o.resolvedAt || o.updatedAt)}</div></div>
           <div class="fact"><div class="fact-label">Key</div><div class="fact-value">${esc(o.key)}</div></div>
           <div class="fact"><div class="fact-label">Step</div><div class="fact-value" style="font-family:var(--sans);font-size:12.5px">${esc(o.step)}</div></div>
           <div class="fact"><div class="fact-label">Charges in books</div><div class="fact-value">${charges.length}</div></div>
           <div class="fact"><div class="fact-label">Refunds</div><div class="fact-value">${refunds.filter((r) => r.state === 'done').length} done${refunds.some((r) => r.state === 'pending') ? ' · ' + refunds.filter((r) => r.state === 'pending').length + ' pending' : ''}</div></div>
         </div>
         ${chips ? `<div class="detail-charges">${chips}</div>` : ''}
       </div>
       <div class="section-label">Everything sent, answered and decided — in order</div>
       <ol class="timeline">${timelineHTML(d.timeline, 'No activity recorded yet.')}</ol>`,
    )
    inner.scrollTop = scrollTop
  }

  // ---------- order status page (customer) ----------

  function renderOrderPage() {
    $('#main').innerHTML = `<div class="loading-screen">Looking up your order…</div>`
  }

  async function loadOrderPage() {
    const id = state.orderId
    try {
      const d = await fetchJSON(`${API}/orders/${encodeURIComponent(id)}/timeline`)
      state.orderDetail = d
      renderOrderDetail(d)
    } catch (e) {
      if (e.status === 404) renderOrderNotFound()
      else {
        const main = $('#main')
        if (main.querySelector('.loading-screen')) {
          main.innerHTML = `<div class="order-page"><div class="card not-found"><h1>We can’t reach the shop right now</h1><p>Your order is safe. Trying again in a moment…</p></div></div>`
        }
      }
    }
  }

  function startOrderPolling() {
    const gen = ++pollGen
    const loop = async () => {
      if (gen !== pollGen) return
      await loadOrderPage()
      if (gen !== pollGen) return
      pollTimer = setTimeout(loop, 800)
    }
    loop()
  }

  function renderOrderNotFound() {
    $('#main').innerHTML = `<div class="order-page">
      <div class="card not-found">
        <h1>We can’t find that order</h1>
        <p>Check the order id, or start a new order.</p>
        <div class="order-actions" style="justify-content:center">
          <a class="btn btn-primary" href="/shop">Order a kite</a>
          <a class="btn btn-ghost" href="/">Shop floor</a>
        </div>
      </div>
    </div>`
  }

  function renderOrderDetail(d) {
    const o = d.order
    const main = $('#main')
    const note =
      o.status === 'working'
        ? `What happens next: Pinwheel keeps checking Tollgate’s books automatically, even if you close this page. You do not need to do anything, and pressing the order button again or refreshing is safe.`
        : o.status === 'paid'
          ? o.pendingRefunds > 0
            ? 'A duplicate charge is on its way back to your card. You do not need to do anything.'
            : 'Your kite is on its way. There is nothing else to do.'
          : 'Nothing was taken from your card. You can try another card, or head back to the shop.'
    const html = `<div class="order-page">
      <div class="card order-hero ${o.status === 'paid' ? 'is-paid' : o.status === 'failed' ? 'is-failed' : ''}">
        <div class="order-hero-top">
          ${statusPill(o.status)}
          <span class="order-id" style="margin:0">order ${esc(o.id)}</span>
        </div>
        <h1 class="customer-title">${esc(o.item)} for ${esc(o.customer)}</h1>
        <p class="order-message">${esc(o.message)}</p>
        <p class="big-sub" style="margin-top:-10px;margin-bottom:18px">${esc(note)}</p>
        <div class="order-facts">
          <div class="fact"><div class="fact-label">Amount</div><div class="fact-value">${money(o.amountCents)}</div></div>
          <div class="fact"><div class="fact-label">Card</div><div class="fact-value">${esc(o.cardMasked)}</div></div>
          <div class="fact"><div class="fact-label">Placed</div><div class="fact-value">${fmtTime(o.createdAt)}</div></div>
          <div class="fact"><div class="fact-label">${o.status === 'working' ? 'Waiting' : o.status === 'paid' ? 'Paid' : 'Result'}</div><div class="fact-value">${o.status === 'working' ? fmtDur(o.waitingMs) : fmtTime(o.paidAt || o.resolvedAt || o.updatedAt)}</div></div>
        </div>
        <div class="order-actions">
          ${o.status === 'working' ? '<button class="btn btn-ghost" id="orderRefresh">Check again now</button>' : ''}
          <a class="btn btn-primary" href="/shop">Order another kite</a>
          <a class="btn btn-ghost" href="/">Shop floor</a>
        </div>
      </div>
      <section class="card order-section">
        <h2>What happened, in order</h2>
        <p class="section-sub">The same complete record the shop reads from — every request, answer, silence and decision.</p>
        <ol class="timeline">${timelineHTML(d.timeline)}</ol>
      </section>
    </div>`
    setHTML(main, html)
  }

  // ---------- storefront ----------

  function kiteSceneSVG() {
    return `<div class="kite-scene" aria-hidden="true">
      <svg viewBox="0 0 580 250" fill="none">
        <g stroke="#c8bca4" stroke-width="1.4" stroke-dasharray="3 9" opacity=".75">
          <path d="M-10 52 C120 22, 240 88, 590 32"/>
          <path d="M-10 168 C150 132, 310 196, 590 128"/>
          <path d="M-10 222 C190 196, 360 236, 590 206" opacity=".55"/>
        </g>
        <g transform="translate(120 34)">
          <g class="kite-drift">
            <path d="M48 0 L96 44 L48 88 L0 44 Z" fill="#e8a13a" stroke="#1c2a33" stroke-width="2"/>
            <path d="M48 0 L48 88" stroke="#1c2a33" stroke-width="1.6"/>
            <path d="M0 44 L96 44" stroke="#1c2a33" stroke-width="1.6"/>
            <path d="M48 88 C40 118 62 134 50 166" stroke="#1c2a33" stroke-width="1.6" stroke-linecap="round"/>
            <path d="M52 112 L68 120 L52 128 L36 120 Z" fill="#d96b4a"/>
            <path d="M50 142 L64 149 L50 156 L36 149 Z" fill="#2f8f76"/>
          </g>
        </g>
        <g transform="translate(378 42) scale(.82)">
          <g class="kite-drift two">
            <path d="M0 34 L42 0 L84 34 L60 84 L24 84 Z" fill="#d96b4a" stroke="#1c2a33" stroke-width="2"/>
            <path d="M42 0 L42 84" stroke="#1c2a33" stroke-width="1.5"/>
            <path d="M0 34 L84 34" stroke="#1c2a33" stroke-width="1.5"/>
            <path d="M42 84 C54 112 32 132 46 164" stroke="#1c2a33" stroke-width="1.5" stroke-linecap="round"/>
            <path d="M46 110 L60 117 L46 124 L32 117 Z" fill="#d6b14a"/>
          </g>
        </g>
        <g transform="translate(268 146) scale(.56)">
          <g class="kite-drift three">
            <path d="M0 22 L38 0 L76 22 L58 76 L18 76 Z" fill="#2f8f76" stroke="#1c2a33" stroke-width="2"/>
            <path d="M38 0 L38 76" stroke="#1c2a33" stroke-width="1.5"/>
            <path d="M0 22 L76 22" stroke="#1c2a33" stroke-width="1.5"/>
            <path d="M38 76 C28 100 48 116 36 144" stroke="#1c2a33" stroke-width="1.5" stroke-linecap="round"/>
            <path d="M38 100 L50 106 L38 112 L26 106 Z" fill="#e8a13a"/>
          </g>
        </g>
      </svg>
    </div>`
  }

  function renderShop() {
    const key = `web_${crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36)}`
    const first = KITES[0]
    const options = KITES.map((k, i) => `<option value="${esc(k.name)}" data-cents="${k.cents}" ${i === 0 ? 'selected' : ''}>${esc(k.name)} — ${money(k.cents)}</option>`).join('')
    $('#main').innerHTML = `<div class="shop-page">
      <div class="shop-hero">
        <div class="shop-copy">
          <div class="eyebrow">Pinwheel Kites · Saturday morning</div>
          <h1>Kites for the <em>windiest</em> Saturdays.</h1>
          <p class="lede">Order a kite in a few seconds. Your order is saved before we even talk to the card processor, so a slow or grumpy Tollgate can never lose it — or charge you twice.</p>
          <ul class="shop-points">
            <li><span class="tick">✓</span><span>Saved on disk the moment you press the button — before Tollgate hears a word.</span></li>
            <li><span class="tick">✓</span><span>Never charged twice. If Tollgate ever makes a duplicate, it goes straight back.</span></li>
            <li><span class="tick">✓</span><span>Pressing the button again is safe: it reuses this order’s key.</span></li>
          </ul>
          ${kiteSceneSVG()}
        </div>
        <div class="card order-card">
          <h2>Order a kite</h2>
          <p class="card-sub">Windy Saturday dispatch. We’ll keep you posted at every step.</p>
          <form id="orderForm" data-key="${esc(key)}" autocomplete="off">
            <div class="field">
              <label for="customer">Your name</label>
              <input id="customer" name="customer" required maxlength="120" placeholder="e.g. Maya Chen" />
            </div>
            <div class="field-row">
              <div class="field">
                <label for="kiteSelect">Kite</label>
                <select id="kiteSelect" name="item">${options}</select>
              </div>
              <div class="field">
                <label for="card">Card number</label>
                <input id="card" name="card" required inputmode="numeric" maxlength="32" placeholder="4242 4242 4242 4242" />
              </div>
            </div>
            <div class="field-help">Any card ending in 0000 is refused; 4242 4242 4242 4242 works.</div>
            <div class="price-line"><span>One kite, delivered by wind</span><strong id="priceDisplay">${money(first.cents)}</strong></div>
            <button class="btn btn-primary btn-wide" id="orderSubmit" type="submit">Send it up — pay ${money(first.cents)}</button>
            <div id="formError" class="form-error" hidden></div>
            <div class="form-note">Safe to press again if the shop is slow to answer — this form keeps one order key until the order is accepted.</div>
          </form>
        </div>
      </div>
      <div class="shop-footer">
        <div class="card track-box">
          <h3>Already ordered? Track an order</h3>
          <form id="trackForm" style="display:flex;gap:8px;flex:1;flex-wrap:wrap">
            <input id="trackId" name="orderId" placeholder="ord_…" aria-label="Order id" />
            <button class="btn btn-ghost btn-small" type="submit">Look it up</button>
          </form>
        </div>
        <div class="card track-box">
          <h3>For whoever is running the shop</h3>
          <p class="big-sub" style="margin:0 0 10px">Live Tollgate health, orders waiting, money in doubt, and everything put right.</p>
          <a class="btn btn-ghost btn-small" href="/">Open the shop floor</a>
        </div>
      </div>
    </div>`
  }

  async function submitShopOrder(form) {
    const key = form.dataset.key
    const customerEl = form.elements.namedItem('customer')
    const itemEl = form.elements.namedItem('item')
    const cardEl = form.elements.namedItem('card')
    const customer = (customerEl?.value || '').trim()
    const item = itemEl?.value || ''
    const opt = itemEl?.selectedOptions?.[0]
    const amountCents = Number(opt?.dataset.cents || 0)
    const card = (cardEl?.value || '').replace(/[\s-]/g, '')
    const errEl = $('#formError')
    const btn = $('#orderSubmit')
    errEl.hidden = true
    if (!customer || !card || !amountCents) {
      errEl.hidden = false
      errEl.textContent = 'Please fill in your name and card number.'
      return
    }
    btn.disabled = true
    btn.textContent = 'Sending your order…'
    try {
      const res = await fetchJSON(`${API}/orders`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key, customer, item, card, amountCents }),
      })
      if (res && res.id) {
        navigate(`/order/${encodeURIComponent(res.id)}`)
        return
      }
      throw new Error('No order id in reply')
    } catch (e) {
      errEl.hidden = false
      if (e && e.status === 400) {
        errEl.textContent = e.message || 'That order could not be accepted.'
      } else {
        errEl.textContent = 'We didn’t get an answer from the shop. Pressing the button again is safe — it will not make a second order.'
      }
      btn.disabled = false
      const itemNow = form.elements.namedItem('item')
      const optNow = itemNow?.selectedOptions?.[0]
      btn.textContent = `Send it up — pay ${money(Number(optNow?.dataset.cents || 0))}`
    }
  }

  // ---------- global events ----------

  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]')
    if (a) {
      const href = a.getAttribute('href')
      if (href && href.startsWith('/') && !a.target) {
        e.preventDefault()
        if (IS_FILM) return
        navigate(href)
        return
      }
    }
    if (e.target.closest('#drawerClose')) {
      closeDrawer()
      return
    }
    if (e.target.closest('#drawerBack')) {
      if (drawer.back) {
        const b = drawer.back
        openView(b.view)
      } else closeDrawer()
      return
    }
    if (e.target.id === 'drawerBackdrop') {
      closeDrawer()
      return
    }
    if (e.target.closest('#orderRefresh')) {
      e.preventDefault()
      loadOrderPage()
      return
    }
    const viewBtn = e.target.closest('[data-view]')
    if (viewBtn) {
      e.preventDefault()
      openView(viewBtn.dataset.view)
      return
    }
    const orderEl = e.target.closest('[data-order]')
    if (orderEl) {
      e.preventDefault()
      openOrder(orderEl.dataset.order)
      return
    }
    const track = e.target.closest('#trackBtn')
    if (track) {
      const input = $('#trackId')
      const id = input && input.value.trim()
      if (id) navigate(`/order/${encodeURIComponent(id)}`)
    }
  })

  document.addEventListener('submit', (e) => {
    if (e.target.id === 'orderForm') {
      e.preventDefault()
      submitShopOrder(e.target)
    } else if (e.target.id === 'trackForm') {
      e.preventDefault()
      const id = e.target.orderId.value.trim()
      if (id) navigate(`/order/${encodeURIComponent(id)}`)
    }
  })

  document.addEventListener('change', (e) => {
    if (e.target.id === 'kiteSelect') {
      const form = e.target.closest('form')
      if (!form) return
      const opt = e.target.selectedOptions[0]
      const cents = Number(opt?.dataset.cents || 0)
      const price = $('#priceDisplay')
      if (price) price.textContent = money(cents)
      const btn = $('#orderSubmit')
      if (btn && !btn.disabled) btn.textContent = `Send it up — pay ${money(cents)}`
    }
  })

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.open) closeDrawer()
    if (IS_FILM) filmAudio?.resume?.()
  })
  document.addEventListener('pointerdown', () => {
    if (IS_FILM) filmAudio?.resume?.()
  })

  window.addEventListener('popstate', () => {
    state.path = location.pathname
    renderRoute()
  })

  setInterval(() => {
    const c = $('#clock')
    if (c) c.textContent = fmtClock()
  }, 1000)

  // ---------- film: sound + self-driving ----------

  class FilmAudio {
    constructor() {
      this.ctx = null
      this.master = null
      this.ready = false
      this.oscs = []
    }
    start() {
      if (this.ctx) return
      try {
        const AC = window.AudioContext || window.webkitAudioContext
        if (!AC) return
        this.ctx = new AC()
        this.master = this.ctx.createGain()
        this.master.gain.value = 0
        this.master.connect(this.ctx.destination)
        const t = this.ctx.currentTime
        this.master.gain.linearRampToValueAtTime(0.74, t + 1.4)

        const padGain = this.ctx.createGain()
        padGain.gain.value = 0.032
        padGain.connect(this.master)
        const filt = this.ctx.createBiquadFilter()
        filt.type = 'lowpass'
        filt.frequency.value = 520
        filt.connect(padGain)
        for (const [f, g] of [
          [130.81, 0.5],
          [196.0, 0.32],
          [261.63, 0.17],
        ]) {
          const o = this.ctx.createOscillator()
          o.type = 'sine'
          o.frequency.value = f
          const og = this.ctx.createGain()
          og.gain.value = g
          o.connect(og)
          og.connect(filt)
          o.start()
          this.oscs.push(o)
        }

        const len = Math.floor(this.ctx.sampleRate * 3)
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate)
        const d = buf.getChannelData(0)
        let last = 0
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1
          last = (last + 0.02 * white) / 1.02
          d[i] = last * 3.2
        }
        const noise = this.ctx.createBufferSource()
        noise.buffer = buf
        noise.loop = true
        const nf = this.ctx.createBiquadFilter()
        nf.type = 'bandpass'
        nf.frequency.value = 430
        nf.Q.value = 0.7
        const ng = this.ctx.createGain()
        ng.gain.value = 0.036
        noise.connect(nf)
        nf.connect(ng)
        ng.connect(this.master)
        noise.start()
        const lfo = this.ctx.createOscillator()
        lfo.frequency.value = 0.11
        const lfoG = this.ctx.createGain()
        lfoG.gain.value = 0.016
        lfo.connect(lfoG)
        lfoG.connect(ng.gain)
        lfo.start()

        this.ready = true
        this.resume()
      } catch {}
    }
    resume() {
      try {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume()
      } catch {}
    }
    tone(freq, when = 0, dur = 0.35, gain = 0.08, type = 'sine') {
      if (!this.ctx || !this.master) return
      try {
        const t = this.ctx.currentTime + when
        const o = this.ctx.createOscillator()
        o.type = type
        o.frequency.setValueAtTime(freq, t)
        const g = this.ctx.createGain()
        g.gain.setValueAtTime(0, t)
        g.gain.linearRampToValueAtTime(gain, t + 0.018)
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
        o.connect(g)
        g.connect(this.master)
        o.start(t)
        o.stop(t + dur + 0.06)
      } catch {}
    }
    orderNote(i) {
      const scale = [392, 440, 523.25, 587.33, 659.25, 783.99]
      const f = scale[i % scale.length]
      this.tone(f, 0, 0.5, 0.052, 'triangle')
      this.tone(f * 2, 0.02, 0.3, 0.017, 'sine')
    }
    paidNote() {
      this.tone(523.25, 0, 0.35, 0.045, 'sine')
      this.tone(783.99, 0.09, 0.55, 0.04, 'sine')
    }
    failNote() {
      this.tone(246.94, 0, 0.45, 0.05, 'triangle')
    }
    downAlert() {
      this.tone(329.63, 0, 0.7, 0.072, 'sine')
      this.tone(246.94, 0.35, 0.95, 0.066, 'sine')
    }
    recoverChord() {
      ;[392, 493.88, 587.33, 783.99].forEach((f, i) => this.tone(f, i * 0.11, 1.3, 0.05, 'sine'))
    }
    sparkle() {
      this.tone(880, 0, 0.25, 0.032, 'sine')
      this.tone(1174.66, 0.08, 0.35, 0.028, 'sine')
    }
  }

  const FILM_TIMES = [1200, 1800, 2500, 3100, 3800, 4500, 5300, 6100, 7000, 7900, 8800, 9700, 10600, 11600, 12600, 13600, 14700, 15800, 16800, 17900, 19000, 20200, 21400, 22700, 24000, 25300, 26700, 28100, 29500]
  const FILM_CUSTOMERS = [
    'Maya Chen', 'Jonah Reed', 'Priya Nair', 'Elena Rossi', 'Theo Brooks', 'Amara Okafor', 'Luis Vega',
    'Sofia Lind', 'Noah Park', 'Iris Bennett', 'Owen Clarke', 'Hana Sato', 'Marcus Hale', 'Zoe Quinn',
    'Felix Hart', 'Nadia Rahman', 'Sam Porter', 'Leila Haddad', 'Ben Okafor', 'Clara Jensen', 'Ravi Shah',
    'Tessa Morgan', 'Omar Farouk', 'June Wilder', 'Eli Navarro', 'Maeve Kelly', 'Dante Cruz', 'Ada Mensah',
    'Wren Ellis',
  ]
  const FILM_CARDS = [
    '4242424242421002', '4242424242421005', '4242424242421009', '4242424242421010', '4242424242421014',
    '40000000000010160000', '4242424242421033', '4242424242421036', '4242424242421045', '4242424242421047',
    '4242424242421059', '4242424242421060', '4242424242421072', '4242424242421080', '4242424242421083',
    '4242424242421085', '4242424242421086', '4242424242421087', '4242424242421091', '4242424242421092',
    '40000000000010930000', '4242424242421095', '4242424242421106', '4242424242421108', '4242424242421120',
    '4242424242421123', '4242424242421124', '4242424242421134', '4242424242421141',
  ]
  const FILM_ORDERS = FILM_TIMES.map((at, i) => {
    const kite = KITES[i % KITES.length]
    return {
      at,
      key: `film-${String(i + 1).padStart(2, '0')}`,
      customer: FILM_CUSTOMERS[i],
      item: kite.name,
      card: FILM_CARDS[i],
      amountCents: kite.cents,
    }
  })

  let filmAudio = null
  let filmAutoDrawer = false
  const filmPrev = {
    vendor: null,
    total: 0,
    putTotal: 0,
    recentMap: new Map(),
    noteIndex: 0,
    observed: false,
  }

  function filmObserveShop(shop) {
    if (!filmAudio) return
    const stateName = shop.vendor.state
    if (filmPrev.vendor === null) {
      filmPrev.vendor = stateName
    } else if (filmPrev.vendor !== stateName) {
      if (stateName === 'down') filmAudio.downAlert()
      else if (stateName === 'healthy' && (filmPrev.vendor === 'down' || filmPrev.vendor === 'flaky')) filmAudio.recoverChord()
      filmPrev.vendor = stateName
    }
    if (shop.counts.total > filmPrev.total) {
      const n = Math.min(2, shop.counts.total - filmPrev.total)
      for (let k = 0; k < n; k++) {
        const idx = filmPrev.noteIndex++
        setTimeout(() => filmAudio.orderNote(idx), k * 70)
      }
      filmPrev.total = shop.counts.total
    }
    let paidNew = 0
    let failedNew = 0
    for (const o of shop.recent || []) {
      const prev = filmPrev.recentMap.get(o.id)
      if (prev === undefined) {
        if (filmPrev.observed) {
          if (o.status === 'paid') paidNew++
          else if (o.status === 'failed') failedNew++
        }
      } else if (prev !== o.status) {
        if (o.status === 'paid') paidNew++
        else if (o.status === 'failed') failedNew++
      }
      filmPrev.recentMap.set(o.id, o.status)
    }
    if (paidNew > 0) filmAudio.paidNote()
    if (failedNew > 0) filmAudio.failedNote()
    filmPrev.observed = true
    const putTotal =
      shop.putRight.duplicatesReturned + shop.putRight.falseDeclinesRecovered + shop.putRight.timeoutsRecovered
    if (putTotal > filmPrev.putTotal) filmAudio.sparkle()
    filmPrev.putTotal = putTotal
  }

  function startFilmDirector() {
    const t0 = performance.now()
    for (const o of FILM_ORDERS) {
      const delay = Math.max(0, o.at - (performance.now() - t0))
      setTimeout(() => {
        fetchJSON(`${API}/orders`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ key: o.key, customer: o.customer, item: o.item, card: o.card, amountCents: o.amountCents }),
        }).catch(() => {})
      }, delay)
    }
    setTimeout(async () => {
      try {
        const list = await fetchJSON(`${API}/shop/orders?view=all`)
        const scored = list
          .filter((o) => o.status !== 'working')
          .map((o) => ({
            o,
            score:
              (o.hadDuplicate ? 5 : 0) +
              (o.falseDeclineRecovered ? 3 : 0) +
              (o.timeoutRecovered ? 2 : 0) +
              (o.status === 'paid' ? 1 : 0),
          }))
        scored.sort((a, b) => b.score - a.score || b.o.createdAt - a.o.createdAt)
        const pick = scored[0]?.o
        if (pick) {
          openOrder(pick.id)
          filmAutoDrawer = true
        }
      } catch {}
    }, 43100)
    setTimeout(() => {
      if (filmAutoDrawer) {
        closeDrawer()
        filmAutoDrawer = false
      }
    }, 53700)
  }

  async function boot() {
    const c = $('#clock')
    if (c) c.textContent = fmtClock()
    if (IS_FILM) {
      const fb = $('#filmBadge')
      if (fb) fb.hidden = false
      filmAudio = new FilmAudio()
      filmAudio.start()
      $('#main').innerHTML = `<div class="loading-screen">Opening the shop for a windy Saturday…</div>`
      try {
        await fetchJSON(`${API_FILM}/start`, { method: 'POST' })
        API = API_FILM
        filmAudio.resume()
        state.path = '/'
        renderRoute()
        startFilmDirector()
      } catch (e) {
        $('#main').innerHTML = `<div class="loading-screen">Could not start the film. Reload to try again.</div>`
      }
      return
    }
    renderRoute()
  }

  boot()
})()
