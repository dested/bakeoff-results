import { useMemo } from 'react'
import { formatDuration, formatElapsedClock, formatMoney } from '../../shared/catalog'
import type { OpsOrderRow, OrderFilter, TollgateState } from '../../shared/types'

interface Props {
  orders: OpsOrderRow[]
  activeFilter: OrderFilter
  onSelectFilter: (filter: OrderFilter) => void
  searchQuery: string
  onSearchChange: (q: string) => void
  selectedOrderId: string | null
  onSelectOrder: (id: string) => void
  tollgateState: TollgateState
  now: number
}

const FILTER_LABELS: Record<OrderFilter, string> = {
  all: 'All orders',
  waiting: 'Waiting now',
  queued: 'Queued for Tollgate',
  verifying: 'Verifying with Tollgate',
  in_doubt: 'Money in doubt',
  put_right: 'Put right automatically',
  duplicates: 'Duplicate charges refunded',
  false_declines: 'False declines caught',
  uncertain_recovered: 'Recovered from silence / 500',
  needs_attention: 'Needs a person',
  paid: 'Paid orders',
  failed: 'Declined ($0 taken)',
}

export function matchesFilter(o: OpsOrderRow, filter: OrderFilter): boolean {
  switch (filter) {
    case 'all':
      return true
    case 'waiting':
      return o.status === 'working'
    case 'queued':
      return o.phase === 'QUEUED'
    case 'verifying':
      return (
        o.phase === 'CHARGING' ||
        o.phase === 'VERIFYING_UNCERTAIN' ||
        o.phase === 'VERIFYING_DECLINE'
      )
    case 'in_doubt':
      return o.status === 'working' || o.phase === 'PAID_REFUNDING'
    case 'put_right':
      return o.hadDuplicateRefunded || o.hadFalseDecline || o.hadUncertainRecovery
    case 'duplicates':
      return o.hadDuplicateRefunded || o.hadDuplicateCharge
    case 'false_declines':
      return o.hadFalseDecline
    case 'uncertain_recovered':
      return o.hadUncertainRecovery
    case 'needs_attention':
      return o.needsAttention
    case 'paid':
      return o.status === 'paid'
    case 'failed':
      return o.status === 'failed'
  }
}

function renderPhaseBadge(o: OpsOrderRow, tollgateState: TollgateState, now: number) {
  if (o.phase === 'PAID_VERIFIED') {
    return <span className="status-pill status-pill--paid">Paid</span>
  }
  if (o.phase === 'PAID_AUDITING') {
    return <span className="status-pill status-pill--paid">Paid · auditing</span>
  }
  if (o.phase === 'PAID_REFUNDING') {
    return <span className="status-pill status-pill--refunding">Paid · refunding 2×</span>
  }
  if (o.phase === 'FAILED_CONFIRMED') {
    return <span className="status-pill status-pill--failed">Declined · $0</span>
  }
  if (o.phase === 'QUEUED') {
    return (
      <span className="status-pill status-pill--working">
        {tollgateState === 'outage' ? 'Queued · Tollgate down' : 'Queued'}
      </span>
    )
  }
  if (o.phase === 'CHARGING') {
    return <span className="status-pill status-pill--working">Charging…</span>
  }
  if (o.phase === 'VERIFYING_DECLINE') {
    const rem = o.safeAfter ? Math.max(0, Math.ceil((o.safeAfter - now) / 1000)) : 0
    return (
      <span className="status-pill status-pill--verifying">
        Checking 402{rem > 0 ? ` · ${rem}s` : '…'}
      </span>
    )
  }
  if (o.phase === 'VERIFYING_UNCERTAIN') {
    const rem = o.safeAfter ? Math.max(0, Math.ceil((o.safeAfter - now) / 1000)) : 0
    return (
      <span className="status-pill status-pill--verifying">
        Verifying ledger{rem > 0 ? ` · ${rem}s` : '…'}
      </span>
    )
  }
  return <span className="status-pill status-pill--working">Working</span>
}

export function OrderLedger({
  orders,
  activeFilter,
  onSelectFilter,
  searchQuery,
  onSearchChange,
  selectedOrderId,
  onSelectOrder,
  tollgateState,
  now,
}: Props) {
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = orders.filter((o) => {
      if (!matchesFilter(o, activeFilter)) return false
      if (!q) return true
      return (
        o.id.toLowerCase().includes(q) ||
        o.customer.toLowerCase().includes(q) ||
        o.item.toLowerCase().includes(q) ||
        o.cardLast4.includes(q) ||
        o.key.toLowerCase().includes(q) ||
        (o.primaryChargeId?.toLowerCase().includes(q) ?? false)
      )
    })

    // Sort: needsAttention -> active working/refunding (oldest first!) -> settled (newest first!)
    return [...list].sort((a, b) => {
      if (a.needsAttention !== b.needsAttention) return a.needsAttention ? -1 : 1
      const aActive = a.status === 'working' || a.phase === 'PAID_REFUNDING'
      const bActive = b.status === 'working' || b.phase === 'PAID_REFUNDING'
      if (aActive !== bActive) return aActive ? -1 : 1
      if (aActive && bActive) return a.createdAt - b.createdAt
      return b.createdAt - a.createdAt
    })
  }, [orders, activeFilter, searchQuery])

  return (
    <div className="panel ledger-panel">
      <div className="panel__header">
        <div className="ledger-header__left">
          <h2 className="panel__title">{FILTER_LABELS[activeFilter]}</h2>
          <span className="count-badge mono">{filtered.length}</span>
          {activeFilter !== 'all' && (
            <button
              type="button"
              className="link-reset"
              onClick={() => onSelectFilter('all')}
            >
              Show all
            </button>
          )}
        </div>
        <div className="ledger-search">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search order ID, customer, kite, card, ch_…"
            aria-label="Search orders"
          />
        </div>
      </div>

      <div className="ledger-list" role="list">
        {filtered.length === 0 ? (
          <div className="empty-state">
            {orders.length === 0 ? (
              <>
                <div className="empty-state__title">Calm morning at the counter</div>
                <p className="empty-state__body">
                  No orders yet. Place a kite order in the <strong>Kite Shop</strong> tab, send{' '}
                  <code>POST /api/orders</code>, or open <code>/?film=1</code> to watch a windy Saturday unfold.
                </p>
              </>
            ) : activeFilter === 'needs_attention' ? (
              <>
                <div className="empty-state__title">Nothing needs a person</div>
                <p className="empty-state__body">
                  Every order is either cleanly settled or recovering automatically.
                </p>
              </>
            ) : (
              <>
                <div className="empty-state__title">No matching orders</div>
                <p className="empty-state__body">
                  Try clearing your search or switching back to all orders.
                </p>
              </>
            )}
          </div>
        ) : (
          filtered.map((o) => {
            const isSelected = o.id === selectedOrderId
            const isActive = o.status === 'working' || o.phase === 'PAID_REFUNDING'
            const waitMs = Math.max(0, (o.settledAt ?? now) - o.createdAt)

            return (
              <button
                key={o.id}
                type="button"
                role="listitem"
                className={`order-row ${isSelected ? 'order-row--selected' : ''} ${
                  o.needsAttention ? 'order-row--attention' : ''
                } ${isActive ? 'order-row--active' : ''}`}
                onClick={() => onSelectOrder(o.id)}
              >
                <div className="order-row__main">
                  <div className="order-row__top">
                    <span className="order-row__id mono">{o.id}</span>
                    <span className="order-row__customer">{o.customer}</span>
                    <span className="order-row__item">{o.item}</span>
                    <span className="order-row__card mono">•••• {o.cardLast4}</span>
                  </div>
                  <div className="order-row__meta">
                    {renderPhaseBadge(o, tollgateState, now)}
                    {o.hadDuplicateRefunded && (
                      <span className="fix-tag fix-tag--teal">2× auto-refunded</span>
                    )}
                    {o.hadFalseDecline && (
                      <span className="fix-tag fix-tag--teal">False 402 caught</span>
                    )}
                    {o.hadUncertainRecovery && (
                      <span className="fix-tag fix-tag--indigo">Recovered safely</span>
                    )}
                    {o.needsAttention && o.attentionReason && (
                      <span className="fix-tag fix-tag--crimson">{o.attentionReason}</span>
                    )}
                  </div>
                </div>

                <div className="order-row__right">
                  <div className="order-row__amount mono">{formatMoney(o.amountCents)}</div>
                  <div className={`order-row__time mono ${isActive ? 'order-row__time--live' : ''}`}>
                    {isActive ? `waiting ${formatElapsedClock(waitMs)}` : `in ${formatDuration(waitMs)}`}
                  </div>
                </div>
              </button>
            )
          })
        )}
      </div>
    </div>
  )
}
