import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { Pinwheel, clock, dur, durShort, money, moneyShort, navigate, usePoll, useNow, kiteFor, KiteArt } from './ui'
import { sound } from './sound'

type Bucket = { t: number; ok: number; declined: number; busy: number; error: number; silent: number; down: number }
type Snap = { t: number; doubt: number; waiting: number; working: number; placed: number; paid: number; failed: number }
export type Summary = {
  now: number
  health: {
    state: 'up' | 'shaky' | 'down'
    since: number
    outageFrom: number | null
    outages: { from: number; to: number | null }[]
    last60: { calls: number; ok: number; declined: number; busy: number; error: number; silent: number; down: number; p50: number | null; p95: number | null }
    lastCallAt: number | null
    lastGoodAt: number | null
    parked: number
  }
  buckets: Bucket[]
  bucketMs: number
  span: number
  counts: { total: number; paid: number; failed: number; working: number; doubt: number; waitingNoRisk: number }
  waiting: { count: number; oldestMs: number; cents: number; over30s: number; over2m: number; ages: number[] }
  doubt: { count: number; cents: number; oldestMs: number }
  money: { paidCents: number; refundedCents: number; refundPendingCents: number; refundPending: number }
  putRight: { doubles: number; doublesCents: number; falseDeclines: number; falseDeclinesCents: number; silent: number; silentCents: number; retried: number; restart: number; total: number }
  attention: { count: number; items: { id: string; why: string }[] }
  snaps: Snap[]
  engine: { startedAt: number; restarts: number; events: number; wrongEvents: number; unknownEvents: number; lastEvent: number }
  film: { began: number } | null
}
type Row = { id: string; created: number; customer: string; item: string; amount: number; status: string; kind: string; label: string; waited: number; fixes: string[]; attention: string | null; final: number | null; refunded: number; card: string; knowBy: number | null; tries: number }
type Detail = {
  order: Row & { key: string; keptCharge: string | null; message: string }
  attempts: { n: number; sent_at: number; outcome: string | null; answered_at: number | null; charge_id: string | null }[]
  charges: { id: string; amount: number; status: string; seen_at: number; refunded_at: number | null; kept: number }[]
  log: { seq: number; at: number; kind: string; text: string }[]
  story: string
}

export type DeskCtl = { search?: (q: string) => void; filter?: (f: string) => void; open?: (id: string | null) => void; ids?: () => string[]; summary?: () => Summary | null; scrollDrawer?: (y: number) => void }

const FILTERS: { f: string; label: string; count: (s: Summary) => number }[] = [
  { f: 'working', label: 'Waiting', count: (s) => s.counts.working },
  { f: 'doubt', label: 'Money in doubt', count: (s) => s.counts.doubt },
  { f: 'fixed', label: 'Put right', count: (s) => s.putRight.total },
  { f: 'attention', label: 'Needs a person', count: (s) => s.attention.count },
  { f: 'paid', label: 'Paid', count: (s) => s.counts.paid },
  { f: 'failed', label: 'Declined', count: (s) => s.counts.failed },
  { f: 'all', label: 'All', count: (s) => s.counts.total },
]
const FILTER_NAMES: Record<string, string> = {
  working: 'Orders waiting to be settled',
  doubt: 'Orders where money may have been taken and Tollgate hasn’t said',
  waiting: 'Orders waiting, nothing taken yet',
  fixed: 'Orders put right automatically',
  double: 'Orders Tollgate charged twice (extra refunded)',
  'false-decline': 'Orders Tollgate called declined but had paid',
  silent: 'Orders paid without Tollgate saying so',
  retried: 'Orders asked again after an unclear answer',
  restart: 'Orders that went through a restart of our service',
  'refund-pending': 'Orders with a refund on its way',
  attention: 'Orders that need a person',
  paid: 'Paid orders',
  failed: 'Declined orders (nothing taken)',
  all: 'Every order',
  'calls:bad': 'Orders that got a bad answer from Tollgate in the last minute',
  'calls:ok': 'Orders that got a clear answer from Tollgate in the last minute',
}

const SPANS = { '10 min': { span: 600, bucket: 5 }, '1 hour': { span: 3600, bucket: 30 } } as const
const FILM_SPAN = { span: 64, bucket: 1 }

export function Desk({ base = '', ctl, film = false }: { base?: string; ctl?: DeskCtl; film?: boolean }) {
  const [spanName, setSpanName] = useState<keyof typeof SPANS>('10 min')
  const span = film ? FILM_SPAN : SPANS[spanName]
  const { data: s, error } = usePoll<Summary>(`${base}/api/desk?span=${span.span}&bucket=${span.bucket}`, 1000)
  const [filter, setFilter] = useState<string>('working')
  const [open, setOpen] = useState<string | null>(() => (typeof location !== 'undefined' && !film ? new URLSearchParams(location.search).get('order') : null))
  const [q, setQ] = useState('')
  const { data: list } = usePoll<{ total: number; rows: Row[] }>(`${base}/api/desk/orders?f=${encodeURIComponent(filter)}&q=${encodeURIComponent(q.trim())}&limit=300`, 1000)
  const [soundOn, setSoundOn] = useState(film || sound.wanted())
  const now = useNow(500)
  const tableRef = useRef<HTMLDivElement>(null)

  if (ctl) {
    ctl.filter = (f) => (setFilter(f), setQ(''))
    ctl.search = (v) => setQ(v)
    ctl.open = (id) => setOpen(id)
    ctl.ids = () => list?.rows.map((r) => r.id) ?? []
    ctl.summary = () => s
  }
  useEffect(() => {
    if (!film) {
      const u = new URL(location.href)
      if (open) u.searchParams.set('order', open)
      else u.searchParams.delete('order')
      history.replaceState(null, '', u)
    }
  }, [open])
  useEffect(() => {
    if (s) sound.desk(s, soundOn)
  }, [s, soundOn])

  const pick = (f: string) => {
    setFilter(f)
    setQ('')
    tableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  return (
    <div class={`desk ${film ? 'film' : ''} ${s ? `h-${s.health.state}` : ''} ${error && s ? 'frozen' : ''}`}>
      <header class="desk-head">
        <a class="brand" href="/" onClick={(e) => (film ? e.preventDefault() : (e.preventDefault(), navigate('/')))}>
          <Pinwheel size={26} spin={!!s && s.health.state !== 'down'} speed={s?.health.state === 'shaky' ? 2 : 5} />
          <span>Pinwheel</span>
          <span class="desk-name">Shop desk</span>
        </a>
        <div class="head-right">

          {s && !film && !error && (
            <span class="uptime" title="When our own service last started. Orders in progress carry on across restarts.">
              {s.engine.restarts > 0 ? `Restarted ${dur(now - s.engine.startedAt)} ago, picked up where it left off` : `Running for ${dur(now - s.engine.startedAt)}`}
            </span>
          )}
          <span class="clock">{clock(now)}</span>
          {!film && (
            <button
              class={`sound-btn ${soundOn ? 'on' : ''}`}
              onClick={() => {
                const v = !soundOn
                setSoundOn(v)
                sound.want(v)
              }}
              title="Sounds: a soft note for each paid order, a low tone if Tollgate goes down"
            >
              {soundOn ? 'Sound on' : 'Sound off'}
            </button>
          )}
          {!film && (
            <a class="to-shop" href="/" onClick={(e) => (e.preventDefault(), navigate('/'))}>
              Open the shop
            </a>
          )}
        </div>
      </header>
      {!s ? (
        <div class="desk-loading">
          <Pinwheel size={40} spin speed={1.5} />
          <p>Reading the books…</p>
        </div>
      ) : (
        <>
          {error ? (
            <section class="headline tone-gone" aria-live="polite">
              <div class="headline-dot" aria-hidden="true" />
              <div>
                <h1>Can't reach our own order service since {clock(s.now)}.</h1>
                <p>It may be restarting. The numbers below are frozen at that moment and will catch up by themselves. Orders in progress are on disk and carry on when it is back.</p>
              </div>
            </section>
          ) : (
            <Headline s={s} now={now} pick={pick} />
          )}
          <Tiles s={s} pick={pick} now={now} openOrder={setOpen} />
          <div class="charts">
            <AnswersChart s={s} pick={pick} spans={film ? null : { name: spanName, set: setSpanName }} />
            <DoubtChart s={s} />
          </div>
          <div class="orders-panel" ref={tableRef}>
            <div class="orders-head">
              <h2>{q.trim() ? `Every order matching “${q.trim()}”` : filter.startsWith('window:') ? `Orders Tollgate was asked about between ${clock(Number(filter.split(':')[1]))} and ${clock(Number(filter.split(':')[2]))}` : (FILTER_NAMES[filter] ?? 'Orders')}</h2>
              <input class="search" type="search" placeholder="Find: name, PW-…, last 4 digits" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} aria-label="Find an order" />
              <div class="chips" role="tablist">
                {FILTERS.map((x) => (
                  <button role="tab" aria-selected={filter === x.f && !q} class={`chip ${filter === x.f && !q.trim() ? 'on' : ''} ${x.f === 'attention' && x.count(s) > 0 ? 'alert' : ''}`} onClick={() => (setFilter(x.f), setQ(''))}>
                    {x.label} <b>{x.count(s).toLocaleString()}</b>
                  </button>
                ))}
                {!FILTERS.some((x) => x.f === filter) && (
                  <button class="chip on" onClick={() => setFilter('working')}>
                    {filter.startsWith('window:') ? `${clock(Number(filter.split(':')[1]))}–${clock(Number(filter.split(':')[2]))}` : (FILTER_NAMES[filter]?.replace(/^Orders /, '') ?? filter)} <b>{list?.total ?? '…'}</b> ✕
                  </button>
                )}
              </div>
            </div>
            <OrderTable rows={list?.rows ?? []} total={list?.total ?? 0} filter={filter} q={q.trim()} open={open} setOpen={setOpen} now={now} />
          </div>
          {!film && (
            <footer class="desk-foot">
              <p>
                <b>How the money stays safe.</b> Tollgate's answers are often wrong or missing, but its books are always right within 2 seconds, and it never takes money more than 6
                seconds after we ask. So when an answer is unclear, we read its books; 9 seconds after asking they are final. We only ask again once the books prove nothing was
                taken, and we give back anything it took twice.
              </p>
              <p>
                <b>Money in doubt</b> is money Tollgate may have taken without saying. It always resolves by itself. <b>Needs a person</b> is only for what the desk can't settle on
                its own.
              </p>
            </footer>
          )}
          {open && <Drawer base={base} id={open} close={() => setOpen(null)} ctl={ctl} />}
        </>
      )}
    </div>
  )
}

function Headline({ s, now, pick }: { s: Summary; now: number; pick: (f: string) => void }) {
  const h = s.health
  const lastOutage = h.outages[h.outages.length - 1]
  const recovered = lastOutage && lastOutage.to && now - lastOutage.to < 45_000 ? lastOutage : null
  let tone: 'calm' | 'warn' | 'bad' | 'alert' = 'calm'
  let title: string
  let lines: preact.ComponentChildren[] = []
  const W = (f: string, text: string) => (
    <button class="inline-num" onClick={() => pick(f)}>
      {text}
    </button>
  )
  if (h.state === 'down') {
    tone = 'bad'
    title = `Tollgate is down, for ${dur(now - (h.outageFrom ?? h.since))} so far.`
    lines = [
      <>
        {W('working', `${s.counts.working} order${s.counts.working === 1 ? ' is' : 's are'} waiting`)} ({money(s.waiting.cents)}).{' '}
        {s.doubt.count > 0 ? (
          <>
            For {W('doubt', `${s.doubt.count} of them, ${money(s.doubt.cents)}`)}, Tollgate may have taken the money without saying.
          </>
        ) : (
          <>None of them has been charged yet.</>
        )}
      </>,
      <>Nobody will pay twice: we read Tollgate's books before asking again, and each customer's page says so. Orders go through by themselves when it's back.</>,
    ]
  } else if (s.attention.count > 0) {
    tone = 'alert'
    title = `${s.attention.count} order${s.attention.count === 1 ? ' needs' : 's need'} a person.`
    lines = [<>{W('attention', 'See which and why')}. Everything else is handled.</>]
  } else if (s.counts.working > 0 && (recovered || h.state === 'shaky' || s.waiting.oldestMs > 20_000)) {
    tone = 'warn'
    title = recovered ? `Tollgate is back after ${dur((recovered.to as number) - recovered.from)} down. Catching up.` : h.state === 'shaky' ? 'Tollgate is unreliable right now. Orders are slower, but safe.' : 'Catching up.'
    lines = [
      <>
        {W('working', `${s.counts.working} order${s.counts.working === 1 ? '' : 's'}`)} still settling, the oldest for {dur(s.waiting.oldestMs)}.
        {s.doubt.count > 0 ? (
          <>
            {' '}
            {W('doubt', money(s.doubt.cents))} is in doubt until Tollgate's books are final.
          </>
        ) : null}
      </>,
    ]
  } else {
    title = recovered
      ? `All caught up. Tollgate was down for ${dur((recovered.to as number) - recovered.from)}; every order from then is settled.`
      : h.state === 'shaky'
        ? 'Tollgate is unreliable, but every order is getting through.'
        : s.counts.total === 0
          ? 'All quiet. No orders yet.'
          : h.lastCallAt === null
            ? 'All quiet.'
            : 'All quiet. Tollgate is answering normally.'
    if (h.state === 'shaky') tone = 'warn'
    lines = [
      <>
        {W('paid', `${s.counts.paid.toLocaleString()} paid`)} ({money(s.money.paidCents)}) · {W('failed', `${s.counts.failed} declined`)}
        {s.putRight.doubles > 0 ? <> · {W('double', `${s.putRight.doubles} charged twice by Tollgate, ${s.money.refundPending > 0 ? 'refunds under way' : 'all refunded'}`)}</> : null}
        {s.counts.working > 0 ? <> · {W('working', `${s.counts.working} in progress`)}</> : null}
        {s.doubt.count > 0 ? <> · {W('doubt', `${money(s.doubt.cents)} being checked`)}, as usual after an unclear answer</> : null}
      </>,
    ]
  }
  return (
    <section class={`headline tone-${tone}`} aria-live="polite">
      <div class="headline-dot" aria-hidden="true" />
      <div>
        <h1>{title}</h1>
        {lines.map((l) => (
          <p>{l}</p>
        ))}
      </div>
    </section>
  )
}

function Tile({ title, children, tone = '', onClick }: { title: string; children: preact.ComponentChildren; tone?: string; onClick?: () => void }) {
  return (
    <section class={`tile ${tone}`} onClick={onClick}>
      <h3>{title}</h3>
      {children}
    </section>
  )
}

function Num({ v, f, pick, cls = '' }: { v: string | number; f: string; pick: (f: string) => void; cls?: string }) {
  return (
    <button
      class={`num ${cls}`}
      onClick={(e) => {
        e.stopPropagation()
        pick(f)
      }}
    >
      {v}
    </button>
  )
}

function Tiles({ s, pick, now, openOrder }: { s: Summary; pick: (f: string) => void; now: number; openOrder: (id: string) => void }) {
  const h = s.health
  const l = h.last60
  const clear = l.ok + l.declined
  const word = h.state === 'down' ? 'Down' : h.state === 'shaky' ? 'Unreliable' : 'Answering'
  const maxAge = Math.max(60_000, ...s.waiting.ages)
  return (
    <div class="tiles">
      <Tile title="Tollgate right now" tone={`t-${h.state}`}>
        <div class="big-status">
          <span class={`dot s-${h.state}`} aria-hidden="true" />
          <span class="big">{word}</span>
        </div>
        <p class="sub">
          {h.state === 'down' ? (
            <>for {dur(now - (h.outageFrom ?? h.since))} · last good answer {h.lastGoodAt ? `${durShort(now - h.lastGoodAt)} ago` : 'never'}</>
          ) : l.calls === 0 ? (
            <>{h.lastGoodAt ? `Quiet: last answer ${dur(now - h.lastGoodAt)} ago, and it was fine.` : 'Nothing asked yet today.'}</>
          ) : (
            <>
              <Num v={`${clear} of ${l.calls}`} f="calls:ok" pick={pick} /> replies were clear in the last minute
              {l.p50 !== null ? <> · typically {l.p50 < 1 ? 'under 1 ms' : l.p50 < 1000 ? `${l.p50} ms` : `${(l.p50 / 1000).toFixed(1)} s`}</> : null}
            </>
          )}
        </p>
        {l.calls - clear > 0 && h.state !== 'down' && (
          <p class="sub">
            <Num v={`${l.calls - clear} unclear replies`} f="calls:bad" pick={pick} /> ({[l.busy && `${l.busy} busy`, l.error && `${l.error} errors`, l.silent && `${l.silent} no answer`, l.down && `${l.down} down`].filter(Boolean).join(', ')})
          </p>
        )}
      </Tile>
      <Tile title="Waiting" tone={s.waiting.count > 0 && s.waiting.oldestMs > 30_000 ? 't-warn' : ''}>
        <div class="big-row">
          <Num v={s.waiting.count.toLocaleString()} f="working" pick={pick} cls="big" />
          <span class="unit">order{s.waiting.count === 1 ? '' : 's'}</span>
        </div>
        <p class="sub">{s.waiting.count === 0 ? 'Every order is settled.' : <>oldest {dur(s.waiting.oldestMs)} · {money(s.waiting.cents)} in all</>}</p>
        <div class="ages" aria-label="How long each waiting order has waited">
          <div class="ages-track">
            {s.waiting.ages.slice(0, 400).map((a) => (
              <span class={`age ${a > 30_000 ? 'old' : ''}`} style={{ left: `${Math.min(100, (a / maxAge) * 100)}%` }} />
            ))}
          </div>
          <div class="ages-axis">
            <span>now</span>
            <span>{durShort(maxAge)} ago</span>
          </div>
        </div>
      </Tile>
      <Tile title="Money in doubt" tone={s.doubt.count > 0 && (s.doubt.oldestMs > 15_000 || h.state === 'down') ? 't-doubt' : ''}>
        <div class="big-row">
          <Num v={money(s.doubt.cents)} f="doubt" pick={pick} cls="big" />
        </div>
        <p class="sub">
          {s.doubt.count === 0 ? (
            'Tollgate has told us about every charge.'
          ) : (
            <>
              <Num v={`${s.doubt.count} order${s.doubt.count === 1 ? '' : 's'}`} f="doubt" pick={pick} /> where it may have taken money without saying. Nobody is asked again until its books are final.
            </>
          )}
        </p>
        {s.counts.waitingNoRisk > 0 && (
          <p class="sub">
            + <Num v={`${s.counts.waitingNoRisk} order${s.counts.waitingNoRisk === 1 ? '' : 's'}`} f="waiting" pick={pick} /> not charged yet
          </p>
        )}
      </Tile>
      <Tile title="Put right automatically">
        <div class="big-row">
          <Num v={s.putRight.total.toLocaleString()} f="fixed" pick={pick} cls="big" />
          <span class="unit">
            of {s.counts.paid + s.counts.failed} settled order{s.counts.paid + s.counts.failed === 1 ? '' : 's'}
          </span>
        </div>
        <ul class="fixes">
          <li>
            <Num v={s.putRight.doubles} f="double" pick={pick} /> charged twice · {money(s.putRight.doublesCents)} refunded
            {s.money.refundPending > 0 && (
              <>
                {' · '}
                <Num v={`${s.money.refundPending} on the way`} f="refund-pending" pick={pick} />
              </>
            )}
          </li>
          <li>
            <Num v={s.putRight.falseDeclines} f="false-decline" pick={pick} /> “declined” but paid
          </li>
          <li>
            <Num v={s.putRight.silent} f="silent" pick={pick} /> paid without Tollgate saying
          </li>
          <li class="routine">
            <Num v={s.putRight.retried} f="retried" pick={pick} /> asked again safely (routine)
            {s.putRight.restart > 0 && (
              <>
                {' '}
                · <Num v={s.putRight.restart} f="restart" pick={pick} /> after a restart
              </>
            )}
          </li>
        </ul>
      </Tile>
      <Tile title="Needs a person" tone={s.attention.count > 0 ? 't-alert' : 't-quiet'}>
        {s.attention.count === 0 ? (
          <>
            <div class="big-row">
              <span class="big quiet">Nothing</span>
            </div>
            <p class="sub">Every problem so far was handled without you.</p>
          </>
        ) : (
          <>
            <div class="big-row">
              <Num v={s.attention.count} f="attention" pick={pick} cls="big" />
              <span class="unit">order{s.attention.count === 1 ? '' : 's'}</span>
            </div>
            <ul class="fixes">
              {s.attention.items.slice(0, 3).map((a) => (
                <li>
                  <button class="num mono" onClick={(e) => (e.stopPropagation(), openOrder(a.id))}>
                    {a.id}
                  </button>{' '}
                  {a.why}
                </li>
              ))}
            </ul>
          </>
        )}
      </Tile>
    </div>
  )
}

const SERIES = [
  { key: 'clear', label: 'Clear answer', cls: 'c-clear', of: (b: Bucket) => b.ok + b.declined },
  { key: 'unclear', label: 'Error or busy', cls: 'c-unclear', of: (b: Bucket) => b.error + b.busy },
  { key: 'none', label: 'No answer or down', cls: 'c-none', of: (b: Bucket) => b.silent + b.down },
]

function AnswersChart({ s, pick, spans }: { s: Summary; pick: (f: string) => void; spans: { name: keyof typeof SPANS; set: (n: keyof typeof SPANS) => void } | null }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 1000
  const H = 150
  const pad = { l: 34, r: 8, t: 10, b: 22 }
  const bs = s.buckets
  const n = Math.max(1, bs.length)
  const max = Math.max(4, ...bs.map((b) => SERIES.reduce((t, x) => t + x.of(b), 0)))
  const nice = niceMax(max)
  const bw = (W - pad.l - pad.r) / n
  const t0 = bs[0]?.t ?? s.now - s.span
  const tEnd = t0 + n * s.bucketMs
  const x = (t: number) => pad.l + ((t - t0) / (tEnd - t0)) * (W - pad.l - pad.r)
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / nice)
  const ticks = [0, nice / 2, nice]
  const hb = hover !== null ? bs[hover] : null
  const per = s.bucketMs >= 1000 ? `${s.bucketMs / 1000} s` : `${s.bucketMs} ms`
  const labelEvery = s.span <= 120_000 ? 15_000 : s.span <= 900_000 ? 120_000 : 600_000
  const timeTicks: number[] = []
  for (let t = Math.ceil(t0 / labelEvery) * labelEvery; t <= tEnd; t += labelEvery) timeTicks.push(t)
  return (
    <section class="chart-card answers">
      <div class="chart-head">
        <h3>
          Tollgate's replies, every {per}
          {spans && (
            <span class="span-pick">
              {(Object.keys(SPANS) as (keyof typeof SPANS)[]).map((n) => (
                <button class={spans.name === n ? 'on' : ''} onClick={() => spans.set(n)}>
                  {n}
                </button>
              ))}
            </span>
          )}
        </h3>
        <div class="legend">
          {SERIES.map((x) => (
            <span>
              <i class={x.cls} />
              {x.label}
            </span>
          ))}
          <span>
            <i class="c-outage" />
            Down
          </span>
        </div>
      </div>
      <div class="chart-wrap" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" class="chart-svg" role="img" aria-label="Tollgate's answers over time">
          {s.health.outages
            .filter((o) => (o.to ?? s.now) > t0)
            .map((o) => {
              const a = Math.max(x(o.from), pad.l)
              const b = Math.min(x(o.to ?? s.now), W - pad.r)
              return (
                <g>
                  <rect x={a} y={pad.t} width={Math.max(1, b - a)} height={H - pad.t - pad.b} class="outage-band" />
                </g>
              )
            })}
          {ticks.map((v) => (
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} class={v === 0 ? 'axis' : 'grid'} />
          ))}
          {bs.map((b, i) => {
            let acc = 0
            const gap = bw > 4 ? 2 : bw > 2 ? 1 : 0
            return (
              <g>
                {SERIES.map((ser) => {
                  const v = ser.of(b)
                  if (!v) return null
                  const y1 = y(acc + v)
                  const y0 = y(acc)
                  acc += v
                  const hgt = Math.max(1, y0 - y1 - (acc > v ? 1 : 0))
                  return <rect x={pad.l + i * bw + gap / 2} y={y1} width={Math.max(1, bw - gap)} height={hgt} class={ser.cls} rx={bw > 6 ? 1.5 : 0} />
                })}
                <rect x={pad.l + i * bw} y={pad.t} width={bw} height={H - pad.t - pad.b} fill="transparent" style={{ cursor: 'pointer' }} onMouseEnter={() => setHover(i)} onClick={() => pick(`window:${b.t}:${b.t + s.bucketMs}`)} />
              </g>
            )
          })}
          {hover !== null && <rect x={pad.l + hover * bw} y={pad.t} width={bw} height={H - pad.t - pad.b} class="hover-col" />}
        </svg>
        <div class="y-ticks">
          {ticks.map((v) => (
            <span style={{ top: `${(y(v) / H) * 100}%` }}>{v}</span>
          ))}
        </div>
        <div class="x-ticks">
          {timeTicks.map((t) => (
            <span style={{ left: `${(x(t) / W) * 100}%` }}>{clock(t, s.span <= 120_000)}</span>
          ))}
        </div>
        {(() => {
          let lastAt = -1e9
          return s.health.outages
            .filter((o) => (o.to ?? s.now) > t0)
            .map((o) => {
              const a = Math.max(x(o.from), pad.l)
              if (a - lastAt < 70) return null
              lastAt = a
              return (
                <span class="outage-label" style={{ left: `${(Math.min(a, W - 110) / W) * 100}%` }}>
                  Down {dur((o.to ?? s.now) - o.from)}
                </span>
              )
            })
        })()}
        {hb && (
          <div class="tip" style={{ left: `${Math.min(80, Math.max(5, ((pad.l + (hover as number) * bw) / W) * 100))}%` }}>
            <b>{clock(hb.t)}</b>
            <span>
              Tollgate replies: {hb.ok} OK · {hb.declined} declined
            </span>
            <span>
              {hb.busy} busy · {hb.error} errors
            </span>
            <span>
              {hb.silent} no answer · {hb.down} down
            </span>
            <span class="dim">Click to see these orders</span>
          </div>
        )}
      </div>
      <p class="chart-foot">
        Tollgate's replies in the last minute (one order can take several): {s.health.last60.ok} OK, {s.health.last60.declined} declined, {s.health.last60.busy} busy, {s.health.last60.error} errors, {s.health.last60.silent} no reply, {s.health.last60.down} down.{' '}
        <button class="inline-num" onClick={() => pick('calls:bad')}>
          Orders behind the bad answers
        </button>
      </p>
    </section>
  )
}

function niceMax(v: number) {
  const steps = [4, 6, 8, 10, 12, 16, 20, 30, 40, 50, 60, 80, 100, 150, 200, 300, 400, 500, 800, 1000, 2000, 5000, 10000]
  return steps.find((s) => s >= v) ?? Math.ceil(v / 1000) * 1000
}

function DoubtChart({ s }: { s: Summary }) {
  const snaps = s.snaps
  const W = 480
  const H = 150
  const pad = { l: 46, r: 10, t: 10, b: 22 }
  const t0 = s.now - s.span
  // The newest point is the live one, so the chart always agrees with the tiles above it.
  const pts = [...snaps.filter((p) => p.t >= t0 - 2000 && p.t < s.now - 500), { t: s.now, doubt: s.doubt.cents, waiting: s.counts.waitingNoRisk, working: s.counts.working, placed: s.counts.total, paid: s.counts.paid, failed: s.counts.failed }]
  const maxD = niceMoney(Math.max(5000, ...pts.map((p) => p.doubt)))
  const maxW = niceMax(Math.max(4, ...pts.map((p) => p.working)))
  const x = (t: number) => pad.l + ((t - t0) / (s.now - t0)) * (W - pad.l - pad.r)
  const yD = (v: number) => pad.t + (H / 2 - pad.t - 14) * (1 - v / maxD)
  const yW = (v: number) => H / 2 + 16 + (H / 2 - 16 - pad.b) * (1 - v / maxW)
  const line = (f: (p: Snap) => number, y: (v: number) => number) => pts.map((p, i) => `${i ? 'L' : 'M'}${x(Math.max(t0, p.t)).toFixed(1)} ${y(f(p)).toFixed(1)}`).join(' ')
  const area = (f: (p: Snap) => number, y: (v: number) => number, base: number) => (pts.length ? `${line(f, y)} L${x(pts[pts.length - 1]!.t).toFixed(1)} ${base} L${x(Math.max(t0, pts[0]!.t)).toFixed(1)} ${base} Z` : '')
  const last = pts[pts.length - 1]
  return (
    <section class="chart-card doubt-chart">
      <div class="chart-head">
        <h3>Money in doubt, and orders waiting</h3>
      </div>
      <div class="chart-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" class="chart-svg" role="img" aria-label="Money in doubt and orders not settled over time">
          {s.health.outages
            .filter((o) => (o.to ?? s.now) > t0)
            .map((o) => {
              const a = Math.max(x(o.from), pad.l)
              const b = Math.min(x(o.to ?? s.now), W - pad.r)
              return <rect x={a} y={pad.t} width={Math.max(1, b - a)} height={H - pad.t - pad.b} class="outage-band" />
            })}
          <line x1={pad.l} x2={W - pad.r} y1={yD(0)} y2={yD(0)} class="axis" />
          <line x1={pad.l} x2={W - pad.r} y1={yD(maxD)} y2={yD(maxD)} class="grid" />
          <line x1={pad.l} x2={W - pad.r} y1={yW(0)} y2={yW(0)} class="axis" />
          <line x1={pad.l} x2={W - pad.r} y1={yW(maxW)} y2={yW(maxW)} class="grid" />
          <path d={area((p) => p.doubt, yD, yD(0))} class="doubt-area" />
          <path d={line((p) => p.doubt, yD)} class="doubt-line" />
          <path d={area((p) => p.working, yW, yW(0))} class="work-area" />
          <path d={line((p) => p.working, yW)} class="work-line" />
          {last && <circle cx={x(last.t)} cy={yD(last.doubt)} r="4" class="doubt-dot" />}
          {last && <circle cx={x(last.t)} cy={yW(last.working)} r="4" class="work-dot" />}
        </svg>
        <div class="y-ticks">
          <span style={{ top: `${(yD(maxD) / H) * 100}%` }}>{moneyShort(maxD)}</span>
          <span style={{ top: `${(yD(0) / H) * 100}%` }}>$0</span>
          <span style={{ top: `${(yW(maxW) / H) * 100}%` }}>{maxW}</span>
          <span style={{ top: `${(yW(0) / H) * 100}%` }}>0</span>
        </div>
        <span class="series-label" style={{ top: '2%' }}>
          In doubt <b>{money(last?.doubt ?? 0)}</b>
        </span>
        <span class="series-label" style={{ top: `${((H / 2 + 16) / H) * 100 - 6}%` }}>
          Waiting <b>{last?.working ?? 0}</b>
        </span>
      </div>
    </section>
  )
}
function niceMoney(c: number) {
  const steps = [5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000, 2000000, 5000000, 10000000]
  return steps.find((s) => s >= c) ?? c
}

const FIX_WORDS: Record<string, string> = { double: 'charged twice → refunded', 'false-decline': '“declined” but paid', silent: 'paid, no answer', 'error-paid': 'paid despite error', retried: 'asked again', restart: 'through a restart' }

function OrderTable({ rows, total, filter, q, open, setOpen, now }: { rows: Row[]; total: number; filter: string; q: string; open: string | null; setOpen: (id: string) => void; now: number }) {
  if (rows.length === 0)
    return (
      <div class="empty">
        {q ? `No orders match “${q}”. Try a name, an order number like PW-…, or the last 4 digits of a card.` : filter === 'working' ? 'Every order is settled. Nothing is waiting.' : filter === 'attention' ? 'Nothing needs a person.' : filter === 'doubt' ? 'No money is in doubt.' : 'No orders here.'}
      </div>
    )
  return (
    <div class="table-wrap">
      <table class="orders">
        <thead>
          <tr>
            <th>Ordered</th>
            <th>Order</th>
            <th>Customer</th>
            <th>Item</th>
            <th class="r">Amount</th>
            <th>Where it stands</th>
            <th class="r">Waited</th>
            <th>What happened</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} class={`${open === r.id ? 'sel' : ''} st-${r.status} k-${r.kind}`} onClick={() => setOpen(r.id)} data-id={r.id}>
              <td class="mono dim">{clock(r.created)}</td>
              <td class="mono">{r.id}</td>
              <td>{r.customer}</td>
              <td>{r.item}</td>
              <td class="r mono">{money(r.amount)}</td>
              <td>
                <span class={`pill ${r.status} k-${r.kind}`}>{r.label}</span>
              </td>
              <td class="r mono">{r.status === 'working' ? durShort(now - r.created) : durShort(r.waited)}</td>
              <td class="fix-cell">
                {r.attention && <span class="tag alert">needs a person</span>}
                {r.fixes.map((f) => (
                  <span class={`tag f-${f}`}>{FIX_WORDS[f] ?? f}</span>
                ))}
                {r.status === 'working' && r.tries > 1 && <span class="tag">try {r.tries}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {total > rows.length && <p class="more">Showing {rows.length} of {total.toLocaleString()}.</p>}
    </div>
  )
}

const KIND_ICON: Record<string, string> = { order: '●', ask: '↑', answer: '↓', books: '≡', decide: '◆', event: '✉', refund: '↺', restart: '⟳', attention: '!', wait: '…', look: '≡' }
const KIND_NAME: Record<string, string> = { order: 'Order', ask: 'Asked', answer: 'Answer', books: 'Books', decide: 'Decided', event: 'Message', refund: 'Refund', restart: 'Restart', attention: 'Person', wait: 'Waiting', look: 'Books' }

function Drawer({ base, id, close, ctl }: { base: string; id: string; close: () => void; ctl?: DeskCtl }) {
  const { data: d } = usePoll<Detail>(`${base}/api/desk/orders/${id}`, 1000)
  const bodyRef = useRef<HTMLDivElement>(null)
  if (ctl) ctl.scrollDrawer = (y) => bodyRef.current?.scrollTo({ top: y, behavior: 'smooth' })
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && close()
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [])
  const items = useMemo(() => {
    if (!d) return []
    // Fold runs of "nothing yet" into one line so the story reads.
    const out: { at: number; kind: string; text: string; times: number; until: number }[] = []
    for (const l of d.log) {
      const prev = out[out.length - 1]
      const quiet = l.kind === 'books' && l.text.startsWith("Read Tollgate's books: nothing yet")
      if (quiet && prev && prev.kind === 'books' && prev.text.startsWith("Read Tollgate's books: nothing yet")) {
        prev.times++
        prev.until = l.at
        continue
      }
      out.push({ at: l.at, kind: l.kind, text: l.text, times: 1, until: l.at })
    }
    return out
  }, [d])
  return (
    <aside class="drawer" role="dialog" aria-label={`Order ${id}`}>
      <div class="drawer-head">
        <div>
          <p class="eyebrow mono">{id}</p>
          {d && (
            <h2>
              {d.order.customer} · {d.order.item} · {money(d.order.amount)}
            </h2>
          )}
        </div>
        <button class="close" onClick={close} aria-label="Close">
          ✕
        </button>
      </div>
      {!d ? (
        <p class="dim">Loading…</p>
      ) : (
        <div class="drawer-body" ref={bodyRef}>
          <div class="drawer-status">
            <div class="drawer-kite" style={{ '--k1': kiteFor(d.order.item).colors[1] } as Record<string, string>}>
              <KiteArt kite={kiteFor(d.order.item)} size={44} />
            </div>
            <div>
              <span class={`pill big ${d.order.status} k-${d.order.kind}`}>{d.order.label}</span>
              <p class="dim small">
                card ending {d.order.card} · ordered {clock(d.order.created)} · {d.order.status === 'working' ? `waiting ${dur(Date.now() - d.order.created)}` : `settled in ${dur(d.order.waited)}`}
              </p>
            </div>
          </div>
          <div class="tell">
            <h4>What to tell the customer</h4>
            <p>{d.story}</p>
            <h4>What their page says</h4>
            <p class="quote">“{d.order.message}”</p>
          </div>
          {d.charges.length > 0 && (
            <div class="money-box">
              <h4>Money at Tollgate</h4>
              <ul>
                {d.charges.map((c) => (
                  <li>
                    <span class="mono">{c.id}</span> <span>{money(c.amount)}</span>{' '}
                    <span class={`pill ${c.status === 'refunded' ? 'refunded' : 'paid'}`}>{c.status === 'refunded' ? 'refunded' : c.kept || c.id === d.order.keptCharge ? 'kept' : 'paid, refunding'}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <h4 class="tl-title">Everything, in order</h4>
          <ol class="timeline">
            {items.map((l) => (
              <li class={`tl-${l.kind}`}>
                <span class="tl-icon" aria-hidden="true">
                  {KIND_ICON[l.kind] ?? '·'}
                </span>
                <div>
                  <div class="tl-meta">
                    <span class="mono">{clock(l.at)}</span>
                    <span class="dim">+{((l.at - d.order.created) / 1000).toFixed(1)} s</span>
                    <span class="tl-kind">{KIND_NAME[l.kind] ?? l.kind}</span>
                  </div>
                  <p>{l.times > 1 ? `Read Tollgate's books ${l.times} times until +${((l.until - d.order.created) / 1000).toFixed(1)} s: nothing yet, and not final, because a charge can still appear until 9 s after we asked.` : l.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </aside>
  )
}
