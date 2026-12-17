// The pages behind the counter: how Tollgate is doing, which orders wait, what is in doubt, what was put right,
// and one order told all the way through. Every number is a link to the orders behind it.
import { html, useEffect, useState } from '/lib/preact-htm.js'
import { api, ctx, dur, durShort, hms, Link, money, navigate, plural, serverNow, usePoll, useTick } from '/util.js'

const q = (f) => `/status/orders?f=${f}`
const href = (p) => p // film mode keeps links inert via CSS

export function stateWord(st) {
  return { up: 'Answering', shaky: 'Struggling', down: 'Not answering', unknown: 'Checking…' }[st] || st
}
export const stateTone = (st) => ({ up: 'good', shaky: 'warn', down: 'bad', unknown: '' })[st] || ''

export function StatusChip({ r }) {
  const chips = []
  if (r.status === 'paid') chips.push(html`<span class="chip good">Paid</span>`)
  else if (r.status === 'failed') chips.push(html`<span class="chip bad">Refused</span>`)
  else if (r.doubt) chips.push(html`<span class="chip warn">Not sure yet</span>`)
  else chips.push(html`<span class="chip info">Waiting</span>`)
  if (r.returning) chips.push(html`<span class="chip warn">Extra charge coming back</span>`)
  else if (r.fixed && r.status !== 'working') chips.push(html`<span class="chip plain">Put right</span>`)
  if (r.person && r.person.length) chips.push(html`<span class="chip bad">Needs a person</span>`)
  return html`<span style="display:inline-flex;gap:6px;flex-wrap:wrap">${chips}</span>`
}

// ------------------------------------------------------------------ pieces of the dashboard

export function Banner({ s }) {
  useTick(1000)
  const h = s.headline
  const t = s.tollgate
  const now = serverNow()
  const last = t.lastOkAt ? now - t.lastOkAt : null
  const w = t.window
  return html`<section class=${'banner ' + h.tone} aria-live="polite">
    <div>
      <h2><span class=${'dot ' + (h.tone === 'bad' ? 'bad' : h.tone === 'warn' ? 'warn' : h.tone === 'info' ? 'info' : 'good')} style="width:16px;height:16px"></span>${h.title}</h2>
      <p>${h.parts.map((p) => (typeof p === 'string' ? p : html`<${Link} class="n" href=${q(p.filter)}>${p.text}<//>`))}</p>
    </div>
    <div class="vitals">
      <div><b>Tollgate</b><span class="big">${stateWord(t.state)}</span></div>
      <div><b>${t.state === 'down' ? 'Silent for' : 'In this state for'}</b><span class="big">${t.state === 'unknown' ? '—' : durShort(now - t.since)}</span></div>
      <div><b>Last good answer</b><span class="big">${last === null ? 'none yet' : last < 1500 ? 'just now' : durShort(last) + ' ago'}</span></div>
      <div><b>Answered, last minute</b><span class="big">${w.calls ? `${w.answered} of ${w.calls}` : '—'}</span></div>
    </div>
  </section>`
}

function Tile({ k, v, s, f, tone, zero }) {
  return html`<${Link} href=${q(f)} class=${'tile ' + (zero ? 'zero ' : tone ? 'hot ' + tone : '')}>
    <div class="k">${k}<span class="arrow">→</span></div>
    <div class="v" key=${String(v)}>${v}</div>
    <div class="s">${s}</div>
  <//>`
}

export function Tiles({ s }) {
  useTick(1000)
  const c = s.counts
  const m = s.money
  const down = s.tollgate.state === 'down'
  const pr = s.puttingRight
  const longest = s.longest ? dur(serverNow() - s.longest.createdAt) : ''
  const fixedBits = []
  if (pr.duplicates) fixedBits.push(`${plural(pr.duplicates, 'double charge')}, ${money(pr.duplicateBackCents)} sent back`)
  if (pr.lostAnswers) fixedBits.push(`${plural(pr.lostAnswers, 'lost answer')}`)
  if (pr.falseDeclines) fixedBits.push(`${plural(pr.falseDeclines, 'false “refused”', 'false “refused”')}`)
  return html`<div class="tiles">
    <${Tile} k="Waiting" f="waiting" v=${c.waiting} zero=${!c.waiting} tone=${down ? 'bad' : 'info'} s=${c.waiting ? html`longest ${longest} · ${money(m.waitingCents)} of orders` : 'No order is waiting'} />
    <${Tile} k="Money in doubt" f="doubt" v=${money(m.doubtCents)} zero=${!c.doubt} tone="warn" s=${c.doubt ? `${plural(c.doubt, 'order')} we asked about and haven’t heard back on. May or may not be charged.` : 'Nothing is in doubt'} />
    <${Tile} k="Paid" f="paid" v=${c.paid} zero=${!c.paid} tone="" s=${c.paid ? `${money(m.paidCents)} taken, each order once` : 'No paid orders yet'} />
    <${Tile} k="Put right" f="fixed" v=${c.fixed} zero=${!c.fixed} tone="good" s=${c.fixed ? fixedBits.join(' · ') + (m.returningCents ? ` · ${money(m.returningCents)} still on its way` : '') : 'Nothing has needed it'} />
    <${Tile} k="Needs a person" f="person" v=${c.person} zero=${!c.person} tone="bad" s=${c.person ? 'Open to see what to do' : 'Nothing needs you'} />
    <${Tile} k="Refused" f="failed" v=${c.failed} zero=${!c.failed} tone="" s=${c.failed ? `Card refused, ${money(m.failedCents)} not taken` : 'No refused cards'} />
  </div>`
}

const KIND = { charge: 'charge', look: 'look-up', probe: 'check', refund: 'refund' }
function callText(x) {
  const k = { ok: ['answered', 'ok'], busy: ['too busy (429)', 'warn'], down: ['unavailable (503)', 'bad'], error: [`error (${x.code})`, 'warn'], silent: ['no answer', 'bad'], refused: ['refused', 'bad'], odd: [`odd (${x.code})`, 'warn'] }[x.outcome] || [x.outcome, 'warn']
  if (x.outcome === 'ok' && x.kind === 'charge' && x.code === 402) return ['refused card (402)', 'ok']
  return k
}

export function TollgatePanel({ s, film }) {
  useTick(1000)
  const t = s.tollgate
  const w = t.window
  const max = Math.max(1, ...t.buckets.map((b) => b.ok + b.bad))
  const tone = stateTone(t.state)
  const since = serverNow() - t.since
  return html`<section class="panel">
    <header><h3>Tollgate right now</h3></header>
    <div class="body">
      <div class="tg-state"><span class=${'dot ' + tone}></span>${stateWord(t.state)}</div>
      <div class="tg-sub">${t.state === 'down' ? `Not answering for ${dur(since)}.` : t.state === 'shaky' ? t.reason : t.state === 'up' ? `Answering normally${since > 5000 ? ` for ${dur(since)}` : ''}.` : 'Waiting for the first answer.'}</div>
      <div class="strip" title="Calls to Tollgate, last 5 minutes. Green: answered. Red: went wrong.">${t.buckets.map((b) => html`<i style=${`height:${Math.max(7, ((b.ok + b.bad) / max) * 100)}%`}><b class="bad" style=${`height:${(b.bad / Math.max(1, b.ok + b.bad)) * 100}%`}></b><b class="ok" style=${`height:${(b.ok / Math.max(1, b.ok + b.bad)) * 100}%`}></b></i>`)}</div>
      <div class="strip-axis"><span>5 min ago</span><span>now</span></div>
      <div class="stats">
        <div class="stat"><b>Answered</b><span>${w.calls ? `${w.answered} of ${w.calls}` : '—'}</span></div>
        <div class="stat"><b>Typical answer</b><span>${w.avgMs ? (w.avgMs < 1000 ? w.avgMs + ' ms' : (w.avgMs / 1000).toFixed(1) + ' s') : '—'}</span></div>
        <div class="stat"><b>No answer / 503</b><span>${w.silent + w.down}</span></div>
        <div class="stat"><b>Errors / busy</b><span>${w.errors + w.busy}</span></div>
      </div>
      ${film ? null : html`<ul class="calls">${t.recent.slice().reverse().slice(0, 7).map((x) => { const [txt, c] = callText(x); return html`<li><span class="t">${hms(x.at)}</span><span>${KIND[x.kind]}</span><span class=${'o ' + c}>${txt}</span><span class="faint">${x.ms >= 1000 ? (x.ms / 1000).toFixed(1) + ' s' : x.ms + ' ms'}</span></li>` })}</ul>`}
    </div>
  </section>`
}

function Area({ points, max, color, now, span }) {
  const W = 300, H = 44
  const t0 = now - span
  const x = (t) => Math.max(0, Math.min(W, ((t - t0) / span) * W))
  const y = (v) => H - 2 - (Math.min(v, max) / max) * (H - 6)
  let d = ''
  const pts = points.filter((p) => p.t >= t0 - 3000)
  if (pts.length) {
    d = `M${x(pts[0].t).toFixed(1)} ${H}`
    for (const p of pts) d += ` L${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`
    d += ` L${x(pts[pts.length - 1].t).toFixed(1)} ${H} Z`
  }
  const line = pts.length ? 'M' + pts.map((p) => `${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' L') : ''
  const bands = []
  for (let i = 0; i < pts.length; i++) if (pts[i].down) { const a = x(pts[i].t), b = i + 1 < pts.length ? x(pts[i + 1].t) : x(now); bands.push(html`<rect x=${a} y="0" width=${Math.max(1, b - a + 0.5)} height=${H} fill="#d9382e" opacity=".13" />`) }
  return html`<svg class="area" viewBox=${`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img">${bands}<path d=${d} fill=${color} opacity=".22" /><path d=${line} fill="none" stroke=${color} stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linejoin="round" /></svg>`
}

export function HistoryPanel({ s }) {
  useTick(2000)
  const now = serverNow()
  const h = s.history || []
  // The window grows with what we have, from a minute up to five.
  const span = Math.max(60_000, Math.min(5 * 60_000, h.length ? now - h[0].t + 4_000 : 0))
  const label = span >= 150_000 ? `${Math.round(span / 60_000)} min ago` : `${Math.round(span / 1000)} s ago`
  const maxW = Math.max(4, ...h.map((p) => p.w))
  const maxD = Math.max(10000, ...h.map((p) => p.d))
  const wasDown = h.some((p) => p.down)
  return html`<section class="panel">
    <header><h3>Recently</h3></header>
    <div class="body hist">
      <div class="hrow"><span>Orders waiting</span><${Link} href=${q('waiting')}><b class="num">${s.counts.waiting}</b><//></div>
      <${Area} points=${h.map((p) => ({ t: p.t, v: p.w, down: p.down }))} max=${maxW} color="#2f6fd1" now=${now} span=${span} />
      <div class="hrow"><span>Money in doubt</span><${Link} href=${q('doubt')}><b class="num">${money(s.money.doubtCents)}</b><//></div>
      <${Area} points=${h.map((p) => ({ t: p.t, v: p.d, down: p.down }))} max=${maxD} color="#c47a05" now=${now} span=${span} />
      <div class="strip-axis"><span>${label}</span>${wasDown ? html`<span style="color:#c0352b">▮ Tollgate not answering</span>` : html`<span></span>`}<span>now</span></div>
    </div>
  </section>`
}

export function WaitingPanel({ s, limit = 12 }) {
  useTick(1000)
  const rows = s.waiting.slice(0, limit)
  const now = serverNow()
  return html`<section class="panel">
    <header><h3>Orders waiting <span class="muted num" style="font-weight:500">${s.counts.waiting ? `· ${s.counts.waiting}` : ''}</span></h3>${s.counts.waiting > limit ? html`<${Link} href=${q('waiting')}>See all ${s.counts.waiting} →<//>` : html`<${Link} href=${q('all')}>All orders →<//>`}</header>
    ${rows.length === 0
      ? html`<div class="empty"><span class="tick">✓</span> No order is waiting. Everything that came in is settled.</div>`
      : html`<table class="rows"><thead><tr><th>Order</th><th class="r">Amount</th><th class="r">Waiting</th><th>What is happening</th></tr></thead><tbody>
        ${rows.map((r) => { const ms = now - r.createdAt; const cls = ms > 120000 ? 'bad' : ms > 30000 ? 'warn' : ''; return html`<tr key=${r.id} onClick=${() => navigate(`/status/orders/${r.id}`)}>
          <td class="who"><b>${r.customer}</b><small>${r.item} · ${r.id}</small></td>
          <td class="r num">${money(r.amountCents)}</td>
          <td class="r"><span class=${'wait ' + cls}>${durShort(ms)}</span></td>
          <td><div class="doing">${r.doubt ? html`<span class="chip warn" style="margin-right:6px">Not sure yet</span>` : null}${r.doing}</div></td></tr>` })}
      </tbody></table>`}
  </section>`
}

export function PersonPanel({ s }) {
  const p = s.person
  if (!p.length) return html`<section class="panel"><div class="empty"><span class="tick">✓</span> Nothing needs a person. The system is handling everything.</div></section>`
  return html`<section class="panel">
    <header><h3>Needs a person · ${p.length}</h3><${Link} href=${q('person')}>Open →<//></header>
    ${p.slice(0, 5).map((x) => html`<div class="person"><${Link} href=${`/status/orders/${x.id}`}>${x.customer} · ${x.id} · ${money(x.amountCents)}<//><div style="margin-top:3px">${x.reasons.map((r) => html`<div>${r}</div>`)}</div></div>`)}
  </section>`
}

export function FeedPanel({ s, limit = 8 }) {
  const f = s.feed.slice(0, limit)
  const pr = s.puttingRight
  return html`<section class="panel">
    <header><h3>What was put right</h3><${Link} href=${q('fixed')}>All ${s.counts.fixed || ''} →<//></header>
    ${f.length === 0
      ? html`<div class="empty">Nothing has needed putting right yet. When Tollgate charges twice, loses an answer or says “refused” by mistake, it shows up here.</div>`
      : html`<ul class="feed">${f.map((x) => html`<li key=${x.id + x.at}><span class="t num">${hms(x.at).slice(0, 5)}<br />${hms(x.at).slice(6)}</span><span><${Link} class="idlink id mono" href=${`/status/orders/${x.id}`}>${x.id}<//> <span class="muted">· ${x.customer}</span><br />${x.text}${x.done ? '' : html` <span class="chip warn" style="margin-left:4px">in progress</span>`}</span></li>`)}</ul>`}
  </section>`
}

export function StatusView({ s }) {
  return html`<${Banner} s=${s} /><${Tiles} s=${s} />
    <div class="cols">
      <div><${TollgatePanel} s=${s} /><${HistoryPanel} s=${s} /></div>
      <div><${WaitingPanel} s=${s} /></div>
      <div><${PersonPanel} s=${s} /><${FeedPanel} s=${s} /></div>
    </div>`
}

export function Status({ onTone }) {
  const { data, error, at } = usePoll('/api/status', 1000)
  useTick(1000)
  useEffect(() => {
    if (!data) return
    onTone && onTone(data.counts.person ? 'bad' : stateTone(data.tollgate.state))
  }, [data && data.tollgate.state, data && data.counts.person])
  const stale = at && Date.now() - at > 6000
  return html`<main class="ops">
    <div class="ops-title"><h1>Shop status</h1><span class="sub">Updates every second. Safe to leave open all day.</span></div>
    ${stale || (error && !data) ? html`<div class="errorbar">Can't reach the shop service right now. Orders are safe on disk; this page keeps trying and the numbers below may be out of date.</div>` : null}
    ${data ? html`<${StatusView} s=${data} />` : html`<div class="muted">Loading…</div>`}
  </main>`
}

// ------------------------------------------------------------------ the orders behind the numbers

const FILTER_NAMES = { all: 'All orders', waiting: 'Waiting', doubt: 'Money in doubt', paid: 'Paid', fixed: 'Put right', person: 'Needs a person', failed: 'Refused', returning: 'Extra charge coming back' }
const FILTER_ABOUT = {
  all: 'Every order, newest first.',
  waiting: 'Orders that are not settled yet. Longest wait first.',
  doubt: 'We asked Tollgate for the money and did not get a clear answer, so we do not know if the card was charged. We will not ask again until we have looked in its books.',
  paid: 'Orders where Tollgate holds the money, once.',
  fixed: 'Orders where Tollgate charged twice, lost an answer, or said “refused” by mistake, and we put it right without anyone asking.',
  person: 'Orders the system cannot settle alone. Each says what to do.',
  failed: 'The card was refused. Nothing was taken.',
  returning: 'Tollgate charged these customers twice. The extra charge has been asked back and is not yet confirmed returned.',
}

export function OrdersList({ filter, q: search }) {
  const [text, setText] = useState(search)
  const [term, setTerm] = useState(search)
  useEffect(() => { const t = setTimeout(() => setTerm(text), 250); return () => clearTimeout(t) }, [text])
  const path = `/api/staff/orders?f=${encodeURIComponent(filter)}&q=${encodeURIComponent(term)}`
  const { data, error } = usePoll(path, 2000)
  useTick(1000)
  const now = serverNow()
  const counts = data ? data.counts : {}
  return html`<main class="ops">
    <div class="crumbs"><${Link} href="/status">Shop status<//> › Orders</div>
    <div class="ops-title"><h1>${FILTER_NAMES[filter] || 'Orders'}${data ? html` <span class="muted num" style="font-weight:500">· ${data.rows.length}</span>` : ''}</h1><span class="sub">${FILTER_ABOUT[filter] || ''}</span></div>
    <div class="toolbar">
      ${['all', 'waiting', 'doubt', 'paid', 'fixed', 'person', 'failed'].map((f) => html`<${Link} href=${q(f)} class=${'chipbtn ' + (f === filter ? 'on' : '')}>${FILTER_NAMES[f]} <i class="num">${counts[f] ?? ''}</i><//>`)}
      <input placeholder="Find a name, kite or order number" value=${text} onInput=${(e) => setText(e.target.value)} />
    </div>
    ${error && !data ? html`<div class="errorbar">Can't reach the shop service right now.</div>` : null}
    ${!data ? html`<div class="muted">Loading…</div>` : data.rows.length === 0 ? html`<section class="panel"><div class="empty">No orders here. ${filter !== 'all' ? html`<${Link} class="idlink" href=${q('all')}>See all orders<//>` : ''}</div></section>` : html`<section class="panel"><table class="rows">
      <thead><tr><th>Placed</th><th>Customer</th><th class="r">Amount</th><th>State</th><th>What is happening</th><th class="r">${filter === 'waiting' || filter === 'doubt' ? 'Waiting' : 'Took'}</th></tr></thead>
      <tbody>${data.rows.map((r) => html`<tr key=${r.id} onClick=${() => navigate(`/status/orders/${r.id}`)}>
        <td class="num" style="white-space:nowrap">${hms(r.createdAt)}<small class="muted" style="display:block;font-size:12px">${r.id}</small></td>
        <td class="who"><b>${r.customer}</b><small>${r.item} · card ····${r.card}</small></td>
        <td class="r num">${money(r.amountCents)}</td>
        <td><${StatusChip} r=${r} /></td>
        <td><div class="doing">${r.doing}</div></td>
        <td class="r"><span class="wait">${r.status === 'working' ? durShort(now - r.createdAt) : r.decidedAt ? durShort(r.decidedAt - r.createdAt) : '—'}</span></td></tr>`)}</tbody>
    </table></section>`}
  </main>`
}

// ------------------------------------------------------------------ one order, all of it

export function OrderDetail({ id }) {
  const { data: d, error } = usePoll(`/api/staff/orders/${encodeURIComponent(id)}`, 1500)
  useTick(1000)
  if (!d) return html`<main class="ops"><div class="crumbs"><${Link} href="/status">Shop status<//> › <${Link} href="/status/orders">Orders<//></div>${error ? html`<div class="errorbar">Can't reach the shop service right now.</div>` : html`<div class="muted">Loading…</div>`}</main>`
  if (d.error) return html`<main class="ops"><div class="crumbs"><${Link} href="/status">Shop status<//> › <${Link} href="/status/orders">Orders<//></div><section class="panel"><div class="empty">There is no order called ${id}.</div></section></main>`
  const tone = d.status === 'paid' ? 'good' : d.status === 'failed' ? 'bad' : d.doubt ? 'warn' : 'info'
  const t0 = d.createdAt
  const books = d.charges
  return html`<main class="ops">
    <div class="crumbs"><${Link} href="/status">Shop status<//> › <${Link} href="/status/orders">Orders<//> › <span class="mono">${d.id}</span></div>
    <div class="detail-head">
      <div>
        <h1>${d.customer} · ${d.item} <${StatusChip} r=${d} /></h1>
        <div class="muted" style="margin-top:6px">${money(d.amountCents)} · card ····${d.card} · order <span class="mono">${d.id}</span> · placed ${hms(d.createdAt)}${d.status === 'working' ? ` · waiting ${dur(serverNow() - d.createdAt)}` : d.decidedAt ? ` · settled after ${dur(d.decidedAt - d.createdAt)}` : ''}</div>
      </div>
    </div>
    ${error ? html`<div class="errorbar">Can't reach the shop service right now; showing the last thing we knew.</div>` : null}
    ${d.person.length ? html`<div class="say bad"><small>Needs a person</small>${d.person.map((p) => html`<div>${p}</div>`)}</div>` : null}
    <div class=${'say ' + tone}><small>In one line</small>${d.doing}</div>
    <div class="say" style="margin-top:12px;border-left-color:#aab3be"><small>What the customer is being told</small>“${d.message}”</div>
    <div class="dgrid" style="margin-top:18px">
      <div>
        <section class="panel"><header><h3>The order</h3></header>
          <dl class="kv">
            <dt>Customer</dt><dd>${d.customer}</dd><dt>Kite</dt><dd>${d.item}</dd><dt>Amount</dt><dd>${money(d.amountCents)}</dd><dt>Card</dt><dd>···· ${d.card}</dd>
            <dt>Order number</dt><dd class="mono">${d.id}</dd><dt>Customer's key</dt><dd class="mono">${d.key}</dd><dt>Requests to Tollgate</dt><dd>${d.attempts}</dd>
          </dl>
        </section>
        <section class="panel"><header><h3>Tollgate's books for this order</h3></header>
          ${books.length === 0 ? html`<div class="empty">Nothing in Tollgate's books for this order${d.status === 'working' ? ' (as far as we have been able to see)' : ''}.</div>` : html`<div class="charges">${books.map((c) => html`<div class="charge"><span><b class="mono">${c.id}</b> · ${money(c.cents)}</span><span style="display:flex;gap:6px">${c.kept ? html`<span class="chip good">the one we keep</span>` : ''}<span class=${'chip ' + (c.status === 'paid' ? (c.kept ? 'plain' : 'warn') : 'good')}>${c.status === 'paid' ? (c.kept ? 'paid' : 'extra: paid') : 'refunded'}</span></span></div>`)}</div>`}
        </section>
      </div>
      <section class="panel"><header><h3>What happened, in order</h3><span class="muted" style="font-size:13px">${d.log.length} entries</span></header>
        <ol class="timeline">${d.log.map((e) => html`<li key=${e.n} class=${`${e.tone} k-${e.kind}`}>
          <div class="at num">${hms(e.at)}<em>+${((e.at - t0) / 1000).toFixed(1)} s</em></div><div class="pin"></div>
          <div class="txt">${e.text}${e.detail ? html`<small class="mono">${e.detail}</small>` : ''}</div></li>`)}</ol>
      </section>
    </div>
  </main>`
}
