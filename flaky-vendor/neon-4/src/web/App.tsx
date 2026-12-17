import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { KITE_CATALOG } from '../shared/catalog'
import type {
  OpsOrderDetail,
  OpsOrderRow,
  OpsSummary,
  OrderFilter,
  PublicOrder,
} from '../shared/types'
import { type LiveCue, PinwheelClient, startFilmSession, stopFilmSession } from './api'
import { CoastalAudio } from './audio'
import { PinwheelLogo } from './components/KiteArt'
import { KiteShopView } from './components/KiteShopView'
import { OrderInspector } from './components/OrderInspector'
import { matchesFilter, OrderLedger } from './components/OrderLedger'
import { StatusKpiBar } from './components/StatusKpiBar'
import { TollgateHealthBar } from './components/TollgateHealthBar'

type ActiveTab = 'status' | 'shop'

function makeOrderKey(): string {
  const rand = Math.random().toString(36).slice(2, 8)
  return `web-${Date.now().toString(36)}-${rand}`
}

const EMPTY_SUMMARY: OpsSummary = {
  serverNow: Date.now(),
  tollgate: {
    state: 'healthy',
    outageStartedAt: null,
    outageDurationMs: 0,
    lastOutageDurationMs: null,
    lastOutageEndedAt: null,
    nextProbeAt: null,
    activeSymptoms: [],
    recent: {
      windowSec: 120,
      total: 0,
      clean: 0,
      slow: 0,
      busy429: 0,
      error500: 0,
      down503: 0,
      timeouts: 0,
      declined402: 0,
      falseDeclines: 0,
      doubleCharges: 0,
      avgLatencyMs: 0,
    },
    sparkline: Array.from({ length: 60 }, (_, i) => ({
      secOffset: i - 59,
      ok: 0,
      slow: 0,
      retryable: 0,
      error: 0,
      outage: 0,
    })),
    concurrencyLimit: 18,
    inFlightCount: 0,
  },
  counts: {
    total: 0,
    waiting: 0,
    queued: 0,
    inFlight: 0,
    verifyingUncertain: 0,
    verifyingDecline: 0,
    auditing: 0,
    refunding: 0,
    paid: 0,
    failed: 0,
    putRight: 0,
    needsAttention: 0,
  },
  money: {
    inDoubtCents: 0,
    uncertainCents: 0,
    queuedCents: 0,
    refundingCents: 0,
    paidNetCents: 0,
    protectedCents: 0,
    refundedDuplicatesCents: 0,
  },
  putRight: {
    ordersCount: 0,
    duplicatesRefundedCount: 0,
    falseDeclinesCaughtCount: 0,
    uncertainRecoveredCount: 0,
  },
  oldestWaitingMs: 0,
  inDoubtCount: 0,
}

export function App() {
  const isFilmMode = useMemo(() => {
    const params = new URLSearchParams(window.location.search)
    return params.get('film') === '1'
  }, [])

  const initialRoute = useMemo(() => {
    const path = window.location.pathname
    if (isFilmMode) return { tab: 'shop' as ActiveTab, orderId: null as string | null }
    const m = /^\/order\/([^/]+)$/.exec(path)
    if (m) return { tab: 'shop' as ActiveTab, orderId: decodeURIComponent(m[1]!) }
    if (path === '/shop') return { tab: 'shop' as ActiveTab, orderId: null }
    return { tab: 'status' as ActiveTab, orderId: null }
  }, [isFilmMode])

  const [tab, setTab] = useState<ActiveTab>(initialRoute.tab)
  const [filmSessionId, setFilmSessionId] = useState<string | null>(null)
  const [connected, setConnected] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  // Live Ops State
  const [summary, setSummary] = useState<OpsSummary>(EMPTY_SUMMARY)
  const [orders, setOrders] = useState<OpsOrderRow[]>([])
  const [activeFilter, setActiveFilter] = useState<OrderFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null)
  const [selectedDetail, setSelectedDetail] = useState<OpsOrderDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  // Kite Shop State
  const [selectedKiteId, setSelectedKiteId] = useState<string>(KITE_CATALOG[0]!.id)
  const [customerName, setCustomerName] = useState(isFilmMode ? '' : 'Maya Chen')
  const [cardNumber, setCardNumber] = useState('4242-8812-1044-4242')
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    isFilmMode ? 'sat-01-maya' : makeOrderKey(),
  )
  const [shopOrderId, setShopOrderId] = useState<string | null>(initialRoute.orderId)
  const [shopPublicOrder, setShopPublicOrder] = useState<PublicOrder | null>(null)
  const [replayCount, setReplayCount] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  // Audio
  const audioRef = useRef<CoastalAudio | null>(null)
  const [soundOn, setSoundOn] = useState(isFilmMode)

  const client = useMemo(
    () => (isFilmMode && !filmSessionId ? null : new PinwheelClient(filmSessionId)),
    [isFilmMode, filmSessionId],
  )

  const ordersRef = useRef<OpsOrderRow[]>(orders)
  ordersRef.current = orders
  const selectedOrderIdRef = useRef<string | null>(selectedOrderId)
  selectedOrderIdRef.current = selectedOrderId
  const activeFilterRef = useRef<OrderFilter>(activeFilter)
  activeFilterRef.current = activeFilter

  // 250ms UI clock for silky live wait timers & outage stopwatch
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [])

  // Audio initialization
  useEffect(() => {
    const audio = new CoastalAudio()
    audioRef.current = audio
    if (isFilmMode) {
      audio.enable()
    }
    return () => {
      audio.disable()
    }
  }, [isFilmMode])

  const toggleSound = () => {
    const audio = audioRef.current
    if (!audio) return
    if (soundOn) {
      audio.disable()
      setSoundOn(false)
    } else {
      audio.enable()
      setSoundOn(true)
    }
  }

  // Boot ephemeral isolated film session when ?film=1
  useEffect(() => {
    if (!isFilmMode) return
    let disposed = false
    let sid: string | null = null

    void startFilmSession().then((res) => {
      if (disposed) {
        void stopFilmSession(res.sessionId)
        return
      }
      sid = res.sessionId
      setFilmSessionId(res.sessionId)
    })

    const onBeforeUnload = () => {
      if (sid && navigator.sendBeacon) {
        navigator.sendBeacon(`/api/film/${encodeURIComponent(sid)}/stop`)
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)

    return () => {
      disposed = true
      window.removeEventListener('beforeunload', onBeforeUnload)
      if (sid) void stopFilmSession(sid)
    }
  }, [isFilmMode])

  // Refresh selected order detail cleanly
  const fetchDetail = useCallback(
    async (id: string, showSpinner = false) => {
      if (!client) return
      if (showSpinner) setDetailLoading(true)
      try {
        const d = await client.getOpsOrderDetail(id)
        if (selectedOrderIdRef.current === id) {
          setSelectedDetail(d)
        }
      } catch {
        // ignore transient errors
      } finally {
        if (showSpinner) setDetailLoading(false)
      }
    },
    [client],
  )

  useEffect(() => {
    if (!selectedOrderId || !client) {
      setSelectedDetail(null)
      return
    }
    void fetchDetail(selectedOrderId, true)
  }, [selectedOrderId, client, fetchDetail])

  // Live SSE Stream
  useEffect(() => {
    if (!client) return
    const disconnect = client.connectStream({
      onSnapshot: ({ summary: nextSummary, orders: nextOrders }) => {
        setSummary(nextSummary)
        setOrders(nextOrders)
        audioRef.current?.setOutageMood(nextSummary.tollgate.state === 'outage')

        // Keep selected order inspector live as events arrive!
        const curSel = selectedOrderIdRef.current
        if (curSel) {
          const updatedRow = nextOrders.find((o) => o.id === curSel)
          if (updatedRow) {
            void fetchDetail(curSel, false)
          }
        } else if (nextOrders.length > 0 && !isFilmMode) {
          // Auto-select first order on initial load so the inspector feels alive immediately
          setSelectedOrderId(nextOrders[0]!.id)
        }
      },
      onCue: (cue: LiveCue) => {
        audioRef.current?.playCue(cue)
        // In film mode, surface exciting "put right" moments live in the right inspector when viewing All
        if (
          isFilmMode &&
          activeFilterRef.current === 'all' &&
          cue.orderId &&
          (cue.type === 'put_right.duplicate_refund' ||
            cue.type === 'put_right.false_decline' ||
            cue.type === 'put_right.uncertain_recovery')
        ) {
          setSelectedOrderId(cue.orderId)
        }
      },
      onConnectionChange: setConnected,
    })

    return disconnect
  }, [client, fetchDetail, isFilmMode])

  // Keep shopPublicOrder synced if directly viewing /order/:id
  useEffect(() => {
    if (!shopOrderId || !client) return
    const match = orders.find((o) => o.id === shopOrderId)
    if (match) {
      setShopPublicOrder({
        id: match.id,
        key: match.key,
        status: match.status,
        message: match.message,
      })
    } else {
      void client
        .getPublicOrder(shopOrderId)
        .then(setShopPublicOrder)
        .catch(() => undefined)
    }
  }, [shopOrderId, orders, client])

  // Submit / replay Kite Shop order
  const submitShopOrder = useCallback(
    async (overrides?: {
      key?: string
      customer?: string
      item?: string
      card?: string
      amountCents?: number
    }) => {
      if (!client) return
      const kite = KITE_CATALOG.find((k) => k.id === selectedKiteId) ?? KITE_CATALOG[0]!
      const req = {
        key: overrides?.key ?? idempotencyKey,
        customer: (overrides?.customer ?? customerName).trim() || 'Coastal Guest',
        item: overrides?.item ?? kite.name,
        card: (overrides?.card ?? cardNumber).trim(),
        amountCents: overrides?.amountCents ?? kite.amountCents,
      }
      setSubmitting(true)
      setSubmitError(null)
      try {
        const { data, status } = await client.createOrder(req)
        setShopOrderId(data.id)
        setShopPublicOrder({
          id: data.id,
          key: req.key,
          status: data.status,
          message:
            data.status === 'paid'
              ? `Payment confirmed! Your ${req.item} is paid and ready to fly.`
              : 'We have your order and are confirming your payment now — please hold on, do not reorder.',
        })
        if (status === 200) {
          setReplayCount((c) => c + 1)
        }
        if (!isFilmMode) {
          window.history.replaceState(null, '', `/order/${encodeURIComponent(data.id)}`)
        }
      } catch (err) {
        setSubmitError(err instanceof Error ? err.message : 'Could not submit order')
      } finally {
        setSubmitting(false)
      }
    },
    [client, selectedKiteId, idempotencyKey, customerName, cardNumber, isFilmMode],
  )

  const handleStartNewOrder = () => {
    setShopOrderId(null)
    setShopPublicOrder(null)
    setReplayCount(0)
    setSubmitError(null)
    setIdempotencyKey(makeOrderKey())
    if (!isFilmMode) {
      window.history.replaceState(null, '', '/shop')
    }
  }

  const submitShopOrderRef = useRef(submitShopOrder)
  submitShopOrderRef.current = submitShopOrder

  // Autonomous 60-second Film Choreographer (drives the REAL UI & REAL backend!)
  useEffect(() => {
    if (!isFilmMode || !filmSessionId) return

    const timers: ReturnType<typeof setTimeout>[] = []
    const at = (ms: number, fn: () => void) => {
      timers.push(setTimeout(fn, ms))
    }

    // 0.6s: Type customer name naturally in Kite Shop
    at(600, () => setCustomerName('Maya Chen'))
    at(1_100, () => setCardNumber('4242-3109-4421-4242'))

    // 1.5s: Place real Order #1 (Spinnaker Delta, $68) from the Kite Shop!
    at(1_500, () => {
      void submitShopOrderRef.current({
        key: 'sat-01-maya',
        customer: 'Maya Chen',
        item: 'Spinnaker Delta',
        card: '4242-3109-4421-4242',
        amountCents: 6800,
      })
    })

    // 3.4s: Press Order Again to show idempotent safety live on the customer card!
    at(3_400, () => {
      void submitShopOrderRef.current({
        key: 'sat-01-maya',
        customer: 'Maya Chen',
        item: 'Spinnaker Delta',
        card: '4242-3109-4421-4242',
        amountCents: 6800,
      })
    })

    // 6.2s: Switch to the Saturday Status desk as the Saturday wind picks up!
    at(6_200, () => {
      setTab('status')
      const maya = ordersRef.current.find((o) => o.key === 'sat-01-maya')
      if (maya) setSelectedOrderId(maya.id)
    })

    // 15.5s: Select an order with interesting activity (duplicate refund or false 402)
    at(15_500, () => {
      const interesting =
        ordersRef.current.find((o) => o.hadDuplicateRefunded) ??
        ordersRef.current.find((o) => o.hadFalseDecline || o.hadUncertainRecovery) ??
        ordersRef.current[0]
      if (interesting) setSelectedOrderId(interesting.id)
    })

    // 26.8s: Mid-outage! Click "Money in doubt" to show every number opens the orders behind it
    at(26_800, () => {
      setActiveFilter('in_doubt')
      const waiting =
        ordersRef.current.find((o) => o.phase === 'VERIFYING_UNCERTAIN') ??
        ordersRef.current.find((o) => o.status === 'working')
      if (waiting) setSelectedOrderId(waiting.id)
    })

    // 31.8s: Click into a queued outage order to show its saved state & live timeline
    at(31_800, () => {
      const queued = ordersRef.current.find((o) => o.phase === 'QUEUED')
      if (queued) setSelectedOrderId(queued.id)
    })

    // 35.2s: Right as Tollgate recovers, switch back to All so viewer watches the full backlog drain!
    at(35_200, () => {
      setActiveFilter('all')
    })

    // 45.0s: Showcase "Put right automatically" — click card & inspect Owen's 2× auto-refunded order
    at(45_000, () => {
      setActiveFilter('put_right')
      const fixed =
        ordersRef.current.find((o) => o.hadDuplicateRefunded) ??
        ordersRef.current.find((o) => o.hadFalseDecline) ??
        ordersRef.current.find((o) => o.hadUncertainRecovery)
      if (fixed) setSelectedOrderId(fixed.id)
    })

    // 47.5s: Smoothly scroll the timeline down so the emerald PUT RIGHT refund & final audit come into view
    at(47_500, () => {
      const el = document.querySelector('.timeline-section')
      if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    })

    // 52.0s: Return to calm full view — everything settled, $0.00 in doubt, 0 needs a person!
    at(52_000, () => {
      setActiveFilter('all')
      const showcase =
        ordersRef.current.find((o) => o.hadDuplicateRefunded) ??
        ordersRef.current.find((o) => o.hadFalseDecline) ??
        ordersRef.current[0]
      if (showcase) setSelectedOrderId(showcase.id)
      const el = document.querySelector('.timeline-section')
      if (el) el.scrollTo({ top: 0, behavior: 'smooth' })
      audioRef.current?.playSettleChord()
    })

    return () => {
      for (const t of timers) clearTimeout(t)
    }
  }, [isFilmMode, filmSessionId])

  const handleSelectFilter = (next: OrderFilter) => {
    setActiveFilter(next)
    // If current selected order isn't in the newly filtered set, auto-select the first matching order
    const visible = orders.filter((o) => matchesFilter(o, next))
    if (visible.length > 0 && (!selectedOrderId || !visible.some((o) => o.id === selectedOrderId))) {
      setSelectedOrderId(visible[0]!.id)
    }
  }

  const handleCheckNow = async (orderId: string) => {
    if (!client) return
    const updated = await client.checkOrderNow(orderId)
    setSelectedDetail(updated)
  }

  const handleSetFlag = async (orderId: string, flagged: boolean, note: string | null) => {
    if (!client) return
    const updated = await client.setManualFlag(orderId, flagged, note)
    setSelectedDetail(updated)
  }

  const handleOpenCustomerView = (orderId: string) => {
    setShopOrderId(orderId)
    setReplayCount(0)
    setTab('shop')
    if (!isFilmMode) {
      window.history.replaceState(null, '', `/order/${encodeURIComponent(orderId)}`)
    }
  }

  const handleInspectInOps = (orderId: string) => {
    setSelectedOrderId(orderId)
    setActiveFilter('all')
    setTab('status')
    if (!isFilmMode) {
      window.history.replaceState(null, '', '/')
    }
  }

  const switchTab = (next: ActiveTab) => {
    setTab(next)
    if (!isFilmMode) {
      window.history.replaceState(null, '', next === 'shop' ? '/shop' : '/')
    }
  }

  const isWindBrisk =
    summary.counts.waiting > 0 ||
    summary.tollgate.state === 'outage' ||
    summary.tollgate.state === 'recovering'

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar__brand">
          <PinwheelLogo brisk={isWindBrisk} size={30} />
          <div>
            <div className="topbar__name">Pinwheel Kites</div>
            <div className="topbar__tagline">Coastal Kite Shop &amp; Saturday Order Desk</div>
          </div>
        </div>

        <nav className="topbar__nav" aria-label="Main views">
          <button
            type="button"
            className={`nav-tab ${tab === 'status' ? 'nav-tab--active' : ''}`}
            onClick={() => switchTab('status')}
            data-testid="tab-status"
          >
            Saturday Status
            {summary.counts.waiting > 0 && (
              <span className="nav-badge nav-badge--amber mono">{summary.counts.waiting}</span>
            )}
            {summary.counts.needsAttention > 0 && (
              <span className="nav-badge nav-badge--crimson mono">
                {summary.counts.needsAttention}
              </span>
            )}
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === 'shop' ? 'nav-tab--active' : ''}`}
            onClick={() => switchTab('shop')}
            data-testid="tab-shop"
          >
            Kite Shop
          </button>
        </nav>

        <div className="topbar__right">
          <span
            className={`live-pill live-pill--${
              !connected ? 'offline' : summary.tollgate.state
            }`}
          >
            <i className="live-dot" />
            {!connected
              ? 'Connecting…'
              : summary.tollgate.state === 'outage'
                ? 'Tollgate DOWN'
                : summary.tollgate.state === 'degraded'
                  ? 'Tollgate shaky'
                  : summary.tollgate.state === 'recovering'
                    ? 'Recovering'
                    : 'Live'}
          </span>

          <button
            type="button"
            className={`icon-btn ${soundOn ? 'icon-btn--on' : ''}`}
            onClick={toggleSound}
            title={soundOn ? 'Mute ambient soundscape' : 'Enable coastal soundscape'}
            aria-label={soundOn ? 'Mute sound' : 'Enable sound'}
          >
            {soundOn ? 'Sound On' : 'Sound Off'}
          </button>

          {!isFilmMode && (
            <a className="btn-ghost btn-sm" href="/?film=1" title="Run an isolated 60s Saturday simulation">
              Saturday Film
            </a>
          )}
        </div>
      </header>

      <main className="main-content">
        {tab === 'status' ? (
          <div className="status-page">
            <TollgateHealthBar health={summary.tollgate} now={now} />
            <StatusKpiBar
              summary={summary}
              activeFilter={activeFilter}
              onSelectFilter={handleSelectFilter}
              now={now}
            />
            <div className="workspace-split">
              <OrderLedger
                orders={orders}
                activeFilter={activeFilter}
                onSelectFilter={handleSelectFilter}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                selectedOrderId={selectedOrderId}
                onSelectOrder={setSelectedOrderId}
                tollgateState={summary.tollgate.state}
                now={now}
              />
              <OrderInspector
                detail={selectedDetail}
                loading={detailLoading}
                onCheckNow={handleCheckNow}
                onSetFlag={handleSetFlag}
                onOpenCustomerView={handleOpenCustomerView}
              />
            </div>
          </div>
        ) : (
          <KiteShopView
            orders={orders}
            selectedKiteId={selectedKiteId}
            onSelectKite={setSelectedKiteId}
            customerName={customerName}
            onCustomerNameChange={setCustomerName}
            cardNumber={cardNumber}
            onCardNumberChange={setCardNumber}
            idempotencyKey={idempotencyKey}
            activeOrderId={shopOrderId}
            activePublicOrder={shopPublicOrder}
            replayCount={replayCount}
            submitting={submitting}
            submitError={submitError}
            onSubmitOrder={() => submitShopOrder()}
            onPressAgain={() => submitShopOrder()}
            onStartNewOrder={handleStartNewOrder}
            onSelectRecentOrder={(id) => {
              setShopOrderId(id)
              setReplayCount(0)
            }}
            onInspectInOps={handleInspectInOps}
            now={now}
          />
        )}
      </main>
    </div>
  )
}
