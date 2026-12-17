import { formatElapsedClock, formatMoney } from '../../shared/catalog'
import type { OpsSummary, OrderFilter } from '../../shared/types'

interface Props {
  summary: OpsSummary
  activeFilter: OrderFilter
  onSelectFilter: (filter: OrderFilter) => void
  now: number
}

export function StatusKpiBar({ summary, activeFilter, onSelectFilter, now }: Props) {
  const { counts, money, putRight } = summary
  const waitingTotal = counts.waiting
  const verifyingTotal = counts.inFlight + counts.verifyingUncertain + counts.verifyingDecline
  const oldestMs =
    summary.oldestWaitingMs > 0
      ? summary.oldestWaitingMs + Math.max(0, now - summary.serverNow)
      : 0

  const toggle = (f: OrderFilter) => {
    onSelectFilter(activeFilter === f ? 'all' : f)
  }

  return (
    <section className="kpi-grid" aria-label="Order and money overview">
      {/* 1. Waiting Now */}
      <div
        role="button"
        tabIndex={0}
        className={`kpi-card ${waitingTotal > 0 ? 'kpi-card--amber' : 'kpi-card--calm'} ${
          activeFilter === 'waiting' || activeFilter === 'queued' || activeFilter === 'verifying'
            ? 'kpi-card--active'
            : ''
        }`}
        onClick={() => toggle('waiting')}
        onKeyDown={(e) => e.key === 'Enter' && toggle('waiting')}
      >
        <div className="kpi-card__top">
          <span className="kpi-card__label">Waiting now</span>
          {waitingTotal > 0 ? (
            <span className="kpi-pill kpi-pill--amber mono">
              oldest {formatElapsedClock(oldestMs)}
            </span>
          ) : (
            <span className="kpi-pill kpi-pill--calm">all clear</span>
          )}
        </div>
        <div className="kpi-card__value mono">{waitingTotal}</div>
        <div className="kpi-card__sub">
          {waitingTotal === 0 ? (
            <span>No orders waiting on Tollgate</span>
          ) : (
            <div className="kpi-chips">
              <button
                type="button"
                className={`mini-chip ${activeFilter === 'queued' ? 'mini-chip--active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation()
                  toggle('queued')
                }}
              >
                {counts.queued} queued
              </button>
              <button
                type="button"
                className={`mini-chip ${activeFilter === 'verifying' ? 'mini-chip--active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation()
                  toggle('verifying')
                }}
              >
                {verifyingTotal} verifying
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. Money in Doubt */}
      <div
        role="button"
        tabIndex={0}
        className={`kpi-card ${money.inDoubtCents > 0 ? 'kpi-card--amber' : 'kpi-card--calm'} ${
          activeFilter === 'in_doubt' ? 'kpi-card--active' : ''
        }`}
        onClick={() => toggle('in_doubt')}
        onKeyDown={(e) => e.key === 'Enter' && toggle('in_doubt')}
      >
        <div className="kpi-card__top">
          <span className="kpi-card__label">Money in doubt</span>
          <span className="kpi-pill kpi-pill--muted mono">
            {summary.inDoubtCount} {summary.inDoubtCount === 1 ? 'order' : 'orders'}
          </span>
        </div>
        <div className="kpi-card__value mono">{formatMoney(money.inDoubtCents)}</div>
        <div className="kpi-card__sub">
          {money.inDoubtCents === 0 ? (
            <span>Every dollar settled &amp; verified</span>
          ) : (
            <span className="mono-inline">
              {money.uncertainCents > 0 && `${formatMoney(money.uncertainCents)} uncertain`}
              {money.uncertainCents > 0 && money.queuedCents > 0 && ' · '}
              {money.queuedCents > 0 && `${formatMoney(money.queuedCents)} queued`}
              {money.refundingCents > 0 &&
                `${money.uncertainCents > 0 || money.queuedCents > 0 ? ' · ' : ''}${formatMoney(money.refundingCents)} refunding`}
            </span>
          )}
        </div>
      </div>

      {/* 3. Put Right Automatically */}
      <div
        role="button"
        tabIndex={0}
        className={`kpi-card ${putRight.ordersCount > 0 ? 'kpi-card--teal' : 'kpi-card--calm'} ${
          activeFilter === 'put_right' ||
          activeFilter === 'duplicates' ||
          activeFilter === 'false_declines' ||
          activeFilter === 'uncertain_recovered'
            ? 'kpi-card--active'
            : ''
        }`}
        onClick={() => toggle('put_right')}
        onKeyDown={(e) => e.key === 'Enter' && toggle('put_right')}
      >
        <div className="kpi-card__top">
          <span className="kpi-card__label">Put right automatically</span>
          {money.protectedCents > 0 && (
            <span className="kpi-pill kpi-pill--teal mono">
              {formatMoney(money.protectedCents)} saved
            </span>
          )}
        </div>
        <div className="kpi-card__value mono">{putRight.ordersCount}</div>
        <div className="kpi-card__sub">
          {putRight.ordersCount === 0 ? (
            <span>No Tollgate glitches needed fixing yet</span>
          ) : (
            <div className="kpi-chips">
              {putRight.duplicatesRefundedCount > 0 && (
                <button
                  type="button"
                  className={`mini-chip mini-chip--teal ${activeFilter === 'duplicates' ? 'mini-chip--active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    toggle('duplicates')
                  }}
                >
                  {putRight.duplicatesRefundedCount} 2× refunded
                </button>
              )}
              {putRight.falseDeclinesCaughtCount > 0 && (
                <button
                  type="button"
                  className={`mini-chip mini-chip--teal ${activeFilter === 'false_declines' ? 'mini-chip--active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    toggle('false_declines')
                  }}
                >
                  {putRight.falseDeclinesCaughtCount} false 402
                </button>
              )}
              {putRight.uncertainRecoveredCount > 0 && (
                <button
                  type="button"
                  className={`mini-chip mini-chip--teal ${activeFilter === 'uncertain_recovered' ? 'mini-chip--active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    toggle('uncertain_recovered')
                  }}
                >
                  {putRight.uncertainRecoveredCount} recovered
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 4. Needs a Person */}
      <div
        role="button"
        tabIndex={0}
        className={`kpi-card ${counts.needsAttention > 0 ? 'kpi-card--crimson' : 'kpi-card--calm'} ${
          activeFilter === 'needs_attention' ? 'kpi-card--active' : ''
        }`}
        onClick={() => toggle('needs_attention')}
        onKeyDown={(e) => e.key === 'Enter' && toggle('needs_attention')}
      >
        <div className="kpi-card__top">
          <span className="kpi-card__label">Needs a person</span>
          {counts.needsAttention === 0 ? (
            <span className="kpi-pill kpi-pill--teal">handled</span>
          ) : (
            <span className="kpi-pill kpi-pill--crimson">check now</span>
          )}
        </div>
        <div className="kpi-card__value mono">{counts.needsAttention}</div>
        <div className="kpi-card__sub">
          {counts.needsAttention === 0 ? (
            <span>Nothing needs manual intervention</span>
          ) : (
            <span>Click to inspect stuck or flagged orders</span>
          )}
        </div>
      </div>

      {/* 5. Settled Today */}
      <div
        role="button"
        tabIndex={0}
        className={`kpi-card kpi-card--calm ${
          activeFilter === 'paid' || activeFilter === 'failed' ? 'kpi-card--active' : ''
        }`}
        onClick={() => toggle('paid')}
        onKeyDown={(e) => e.key === 'Enter' && toggle('paid')}
      >
        <div className="kpi-card__top">
          <span className="kpi-card__label">Settled today</span>
          <span className="kpi-pill kpi-pill--muted mono">{counts.total} total</span>
        </div>
        <div className="kpi-card__value mono">{formatMoney(money.paidNetCents)}</div>
        <div className="kpi-card__sub">
          <div className="kpi-chips">
            <button
              type="button"
              className={`mini-chip ${activeFilter === 'paid' ? 'mini-chip--active' : ''}`}
              onClick={(e) => {
                e.stopPropagation()
                toggle('paid')
              }}
            >
              {counts.paid} paid
            </button>
            <button
              type="button"
              className={`mini-chip ${activeFilter === 'failed' ? 'mini-chip--active' : ''}`}
              onClick={(e) => {
                e.stopPropagation()
                toggle('failed')
              }}
            >
              {counts.failed} declined ($0)
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
