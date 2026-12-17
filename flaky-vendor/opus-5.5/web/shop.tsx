import { useEffect, useMemo, useState } from 'preact/hooks'
import { KITES, KiteArt, Pinwheel, kiteFor, money, navigate, usePoll, clock, type Kite } from './ui'

export type Pilot = {
  choose?: (slug: string) => void
  set?: (field: 'name' | 'card' | 'qty', value: string) => void
  pay?: () => void
}

type Form = { slug: string; qty: number; name: string; card: string; key: string }
const newKey = () => `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
const store = {
  get<T>(k: string): T | null {
    try {
      const v = sessionStorage.getItem(k)
      return v ? (JSON.parse(v) as T) : null
    } catch {
      return null
    }
  },
  set(k: string, v: unknown) {
    try {
      sessionStorage.setItem(k, JSON.stringify(v))
    } catch {
      /* private window: fine */
    }
  },
}
function remember(id: string) {
  try {
    const list = JSON.parse(localStorage.getItem('pw-orders') ?? '[]') as string[]
    if (!list.includes(id)) localStorage.setItem('pw-orders', JSON.stringify([id, ...list].slice(0, 20)))
  } catch {
    /* fine */
  }
}
function remembered(): string[] {
  try {
    return JSON.parse(localStorage.getItem('pw-orders') ?? '[]') as string[]
  } catch {
    return []
  }
}

const formatCard = (s: string) =>
  s
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(.{4})/g, '$1 ')
    .trim()

export function Shop({ base = '', go = navigate, pilot, embedded = false, initial }: { base?: string; go?: (p: string) => void; pilot?: Pilot; embedded?: boolean; initial?: string }) {
  const skey = embedded ? 'pw-film-checkout' : 'pw-checkout'
  const params = !embedded && typeof location !== 'undefined' ? new URLSearchParams(location.search) : null
  const saved = params?.get('new') ? null : store.get<Form>(skey)
  const [form, setForm] = useState<Form | null>(() => {
    const slug = initial ?? params?.get('kite') ?? (embedded ? (saved?.slug ?? null) : null)
    const fresh = params?.get('fresh') === '1'
    if (slug && KITES.some((k) => k.slug === slug)) return saved?.slug === slug && !fresh ? saved : { slug, qty: 1, name: saved?.name ?? '', card: '', key: newKey() }
    return null
  })
  const [sending, setSending] = useState<null | 'sending' | 'retrying'>(null)
  const [error, setError] = useState<string | null>(null)
  const kite = form ? (KITES.find((k) => k.slug === form.slug) ?? KITES[0]!) : null

  useEffect(() => {
    store.set(skey, form)
  }, [form])

  const choose = (slug: string) => {
    setError(null)
    // Put the kite in the address, so Back from the order page returns to this checkout (same key).
    if (!embedded && new URLSearchParams(location.search).get('kite') !== slug) history.pushState(null, '', `/?kite=${slug}`)
    setForm((f) => (f && f.slug === slug ? f : { slug, qty: 1, name: f?.name ?? '', card: f?.card ?? '', key: newKey() }))
  }
  const pay = async () => {
    if (!form || !kite || sending) return
    const digits = form.card.replace(/\D/g, '')
    if (!form.name.trim()) return setError('Please tell us your name.')
    if (digits.length < 12) return setError('That card number looks too short.')
    setError(null)
    setSending('sending')
    const body = JSON.stringify({ key: form.key, customer: form.name.trim(), item: form.qty > 1 ? `${kite.name} ×${form.qty}` : kite.name, card: form.card, amountCents: kite.cents * form.qty })
    const until = Date.now() + 30_000
    for (let i = 0; ; i++) {
      try {
        const r = await fetch(`${base}/api/orders`, { method: 'POST', headers: { 'content-type': 'application/json' }, body })
        const j = (await r.json()) as { id?: string; error?: string }
        if (r.ok && j.id) {
          if (!embedded) remember(j.id)
          setSending(null)
          go(`/order/${j.id}${r.status === 200 ? '?again=1' : ''}`)
          return
        }
        setSending(null)
        setError(j.error ?? 'Something went wrong. Nothing was taken.')
        return
      } catch {
        // Our own server didn't answer. The same key makes sending again safe.
        if (Date.now() > until) {
          setSending(null)
          setError("We couldn't reach our shop just now. Nothing was taken. Pressing Pay again is safe.")
          return
        }
        setSending('retrying')
        await new Promise((r) => setTimeout(r, 800 + i * 300))
      }
    }
  }
  if (pilot) {
    pilot.choose = choose
    pilot.set = (field, value) => setForm((f) => (f ? { ...f, [field]: field === 'qty' ? Number(value) || 1 : field === 'card' ? formatCard(value) : value } : f))
    pilot.pay = () => void pay()
  }

  const mine = embedded ? [] : remembered()
  return (
    <div class={`shop ${embedded ? 'embedded' : ''}`}>
      <ShopHeader go={go} embedded={embedded} />
      {!form && (
        <>
          <section class="hero">
            <div class="hero-sky" aria-hidden="true">
              <div class="cloud c1" />
              <div class="cloud c2" />
              <div class="cloud c3" />
              <div class="hero-kite">
                <KiteArt kite={KITES[0]!} size={110} fly />
              </div>
            </div>
            <div class="hero-text">
              <p class="eyebrow">Pinwheel · kites since 1987</p>
              <h1>Made for the windy days.</h1>
              <p class="lede">Sewn by hand in a small workshop by the sea. Order one now and it leaves on Monday's van.</p>
            </div>
          </section>
          <section class="kites" aria-label="Kites">
            {KITES.map((k) => (
              <button class="kite-card" key={k.slug} onClick={() => choose(k.slug)} data-kite={k.slug}>
                <div class="kite-card-art" style={{ '--k1': k.colors[1] } as Record<string, string>}>
                  <KiteArt kite={k} size={92} />
                </div>
                <div class="kite-card-body">
                  <h3>{k.name}</h3>
                  <p>{k.blurb}</p>
                  <div class="kite-card-foot">
                    <span class="price">{money(k.cents)}</span>
                    <span class="wind">{k.wind} wind</span>
                  </div>
                </div>
              </button>
            ))}
          </section>
          {mine.length > 0 && <MyOrders base={base} ids={mine} go={go} />}
          <footer class="shop-foot">
            <span>Pinwheel Kites · Harbour Road</span>
            <a href="/status" onClick={(e) => (e.preventDefault(), go('/status'))}>
              Shop desk
            </a>
          </footer>
        </>
      )}
      {form && kite && (
        <section class="checkout">
          <button
            class="back"
            onClick={() => {
              setForm(null)
              if (!embedded) history.pushState(null, '', '/')
            }}
          >
            ← All kites
          </button>
          <div class="checkout-grid">
            <div class="checkout-kite" style={{ '--k1': kite.colors[1] } as Record<string, string>}>
              <div class="cloud c4" aria-hidden="true" />
              <div class="cloud c5" aria-hidden="true" />
              <KiteArt kite={kite} size={embedded ? 110 : 190} fly />
              {!embedded && (
                <dl class="kite-facts">
                  <div>
                    <dt>Wind</dt>
                    <dd>{kite.wind}</dd>
                  </div>
                  <div>
                    <dt>Price</dt>
                    <dd>{money(kite.cents)}</dd>
                  </div>
                  <div>
                    <dt>Ships</dt>
                    <dd>Monday</dd>
                  </div>
                </dl>
              )}
            </div>
            <form
              class="checkout-form"
              onSubmit={(e) => {
                e.preventDefault()
                void pay()
              }}
            >
              <h2>{kite.name}</h2>
              <p class="muted">{kite.blurb}</p>
              <label>
                <span>How many</span>
                <div class="qty">
                  {[1, 2, 3].map((n) => (
                    <button type="button" class={form.qty === n ? 'on' : ''} onClick={() => setForm({ ...form, qty: n })}>
                      {n}
                    </button>
                  ))}
                </div>
              </label>
              <label>
                <span>Your name</span>
                <input value={form.name} autocomplete="name" placeholder="Who is it for?" onInput={(e) => setForm({ ...form, name: (e.target as HTMLInputElement).value })} />
              </label>
              <label>
                <span>Card number</span>
                <input value={form.card} inputMode="numeric" autocomplete="cc-number" placeholder="4242 4242 4242 4242" onInput={(e) => setForm({ ...form, card: formatCard((e.target as HTMLInputElement).value) })} />
              </label>
              {error && <p class="form-error">{error}</p>}
              <button class="pay" type="submit" disabled={!!sending}>
                {sending ? (
                  <>
                    <Pinwheel size={20} spin speed={1} /> {sending === 'retrying' ? 'Still sending…' : 'Placing your order…'}
                  </>
                ) : (
                  <>Pay {money(kite.cents * form.qty)}</>
                )}
              </button>
              <p class="fine">
                Pressing Pay twice is safe: it's the same order, and you'll only ever be charged once.
                {sending === 'retrying' ? ' Our shop is slow to answer; we keep trying with the same order.' : ''}
              </p>
            </form>
          </div>
        </section>
      )}
    </div>
  )
}

function ShopHeader({ go, embedded }: { go: (p: string) => void; embedded: boolean }) {
  return (
    <header class="shop-head">
      <a
        class="brand"
        href="/"
        onClick={(e) => {
          e.preventDefault()
          go('/')
        }}
      >
        <Pinwheel size={embedded ? 24 : 30} spin speed={6} />
        <span>Pinwheel</span>
      </a>
      {!embedded && (
        <nav>
          <a href="/" onClick={(e) => (e.preventDefault(), go('/'))}>
            Kites
          </a>
          <a href="/status" onClick={(e) => (e.preventDefault(), go('/status'))}>
            Shop desk
          </a>
        </nav>
      )}
    </header>
  )
}

type ShopOrder = {
  id: string
  status: 'working' | 'paid' | 'failed'
  message: string
  label: string
  kind: string
  knowBy: number | null
  item: string
  amountCents: number
  customer: string
  card: string
  created: number
  final: number | null
  health: string
  now: number
  refunded: number
}

function MyOrders({ base, ids, go }: { base: string; ids: string[]; go: (p: string) => void }) {
  return (
    <section class="my-orders">
      <h2>Your orders</h2>
      <ul>
        {ids.slice(0, 5).map((id) => (
          <MyOrder base={base} id={id} go={go} />
        ))}
      </ul>
    </section>
  )
}
function MyOrder({ base, id, go }: { base: string; id: string; go: (p: string) => void }) {
  const { data } = usePoll<ShopOrder>(`${base}/api/shop/orders/${id}`, 3000)
  if (!data) return null
  return (
    <li>
      <a href={`/order/${id}`} onClick={(e) => (e.preventDefault(), go(`/order/${id}`))}>
        <span class="mono">{id}</span> <span>{data.item}</span> <span class={`pill ${data.status}`}>{data.status === 'working' ? 'In progress' : data.status === 'paid' ? 'Paid' : 'Declined'}</span>
      </a>
    </li>
  )
}

export function OrderPage({ base = '', id, go = navigate, embedded = false, again = false }: { base?: string; id: string; go?: (p: string) => void; embedded?: boolean; again?: boolean }) {
  const { data, error, missing } = usePoll<ShopOrder>(`${base}/api/shop/orders/${id}`, 1000)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(i)
  }, [])
  const kite: Kite = useMemo(() => kiteFor(data?.item ?? ''), [data?.item])
  if (!data)
    return (
      <div class={`shop ${embedded ? 'embedded' : ''}`}>
        <ShopHeader go={go} embedded={embedded} />
        <div class="order-loading">
          {missing ? (
            <>
              We can't find an order called <span class="mono">{id}</span>. Check the link, or{' '}
              <a href="/" onClick={(e) => (e.preventDefault(), go('/'))}>
                go back to the kites
              </a>
              .
            </>
          ) : error ? (
            'Finding your order… (our shop is slow to answer; if you placed it, it is safe)'
          ) : (
            'Finding your order…'
          )}
        </div>
      </div>
    )
  const skew = data.now - Date.now()
  const left = data.knowBy ? Math.max(0, Math.ceil((data.knowBy - (now + skew)) / 1000)) : null
  const headline =
    data.status === 'paid'
      ? 'Paid. Thank you!'
      : data.status === 'failed'
        ? 'Card declined. Nothing was taken.'
        : data.kind === 'doubt'
          ? data.label.startsWith('Declined')
            ? 'Making sure nothing was taken'
            : "We don't know yet, so we're checking"
          : data.kind === 'waiting'
            ? data.health === 'down'
              ? 'Waiting for our card company'
              : 'Trying again'
            : 'Taking payment'
  return (
    <div class={`shop ${embedded ? 'embedded' : ''}`}>
      <ShopHeader go={go} embedded={embedded} />
      <section class={`order-status ${data.status} kind-${data.kind}`}>
        {again && <p class="again-note">You pressed Pay again: this is the same order. Nothing extra was taken.</p>}
        {error && <p class="again-note">We can't reach our shop for a moment. Your order is safe; this page will catch up by itself.</p>}
        <div class="order-top">
          <div class="order-art" style={{ '--k1': kite.colors[1] } as Record<string, string>}>
            <KiteArt kite={kite} size={embedded ? 64 : 84} fly={data.status === 'paid'} />
          </div>
          <div>
            <p class="eyebrow">
              Order <span class="mono">{data.id}</span>
            </p>
            <h2>{data.item}</h2>
            <p class="muted">
              {money(data.amountCents)} · card ending {data.card || '····'} · ordered {clock(data.created, false)}
            </p>
          </div>
        </div>
        <ol class="track" aria-label="Where your order is">
          <li class="done">
            <i />
            <span>Order saved</span>
          </li>
          <li class={data.status === 'paid' ? 'done' : data.status === 'failed' ? 'stop' : 'now'}>
            <i />
            <span>{data.status === 'paid' ? 'Paid once' : data.status === 'failed' ? 'Declined' : data.kind === 'doubt' ? 'Checking payment' : data.health === 'down' ? 'Waiting for Tollgate' : 'Taking payment'}</span>
          </li>
          <li class={data.status === 'paid' ? 'done' : 'todo'}>
            <i />
            <span>{data.status === 'failed' ? 'Not shipping' : 'Packed, ships Monday'}</span>
          </li>
        </ol>
        <div class="order-state">
          <div class="state-icon" aria-hidden="true">
            {data.status === 'paid' ? (
              <svg viewBox="0 0 48 48" width="48" height="48">
                <circle cx="24" cy="24" r="22" fill="#0aac23" />
                <path d="M14 25l7 7 13-15" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            ) : data.status === 'failed' ? (
              <svg viewBox="0 0 48 48" width="48" height="48">
                <circle cx="24" cy="24" r="22" fill="#666" />
                <path d="M16 16l16 16M32 16L16 32" stroke="#fff" stroke-width="4" stroke-linecap="round" />
              </svg>
            ) : (
              <Pinwheel size={48} spin speed={data.kind === 'waiting' && data.health === 'down' ? 9 : 1.6} />
            )}
          </div>
          <div class="state-words">
            <h1 aria-live="polite">{headline}</h1>
            <p>{data.message}</p>
            {data.status === 'working' && left !== null && left > 0 && (
              <p class="countdown">
                <span class="bar" style={{ width: `${Math.min(100, (left / 9) * 100)}%` }} /> Certain in {left} s
              </p>
            )}
          </div>
        </div>
        {data.status === 'working' && (
          <ul class="promise">
            <li>Your order is saved. It won't be lost, even if this page or our shop restarts.</li>
            <li>You won't be charged twice. Don't order again; this page updates by itself.</li>
            <li>You can close this page and come back to it any time.</li>
          </ul>
        )}
        {data.status === 'paid' && (
          <div class="receipt">
            <div>
              <span>Paid</span>
              <strong>{money(data.amountCents)}</strong>
            </div>
            {data.refunded > 0 && (
              <div>
                <span>Extra charge sent back</span>
                <strong>{money(data.refunded)}</strong>
              </div>
            )}
            <div>
              <span>Ships</span>
              <strong>Monday</strong>
            </div>
          </div>
        )}
        {data.status === 'failed' && (
          <button class="pay" onClick={() => go(`/?kite=${kite.slug}&fresh=1`)}>
            Try another card
          </button>
        )}
        {data.status !== 'working' && (
          <button class="link" onClick={() => go('/?new=1')}>
            Back to the kites
          </button>
        )}
      </section>
    </div>
  )
}
