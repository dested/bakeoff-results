import { formatElapsedClock, formatMoney } from '../../shared/catalog'
import type { OpsOrderRow, PublicOrder } from '../../shared/types'

interface Props {
  order: OpsOrderRow | null
  publicOrder: PublicOrder | null
  replayCount: number
  onPressAgain: (() => Promise<void>) | null
  replaying: boolean
  onStartNewOrder: () => void
  onInspectInOps?: (orderId: string) => void
  now: number
}

export function CustomerOrderCard({
  order,
  publicOrder,
  replayCount,
  onPressAgain,
  replaying,
  onStartNewOrder,
  onInspectInOps,
  now,
}: Props) {
  const status = order?.status ?? publicOrder?.status ?? 'working'
  const id = order?.id ?? publicOrder?.id ?? ''
  const message = order?.message ?? publicOrder?.message ?? 'Confirming your order…'
  const waitMs = order ? Math.max(0, (order.settledAt ?? now) - order.createdAt) : 0

  const isPaid = status === 'paid'
  const isFailed = status === 'failed'
  const isWorking = status === 'working'

  return (
    <div className={`customer-card customer-card--${status}`}>
      <div className="customer-card__top">
        <div>
          <span className="customer-card__eyebrow">
            {isPaid
              ? 'Order confirmed · Paid'
              : isFailed
                ? 'Card declined · $0.00 taken'
                : 'Order saved · Checking payment'}
          </span>
          <h3 className="customer-card__title">
            {order ? `${order.item}` : `Order ${id}`}
          </h3>
        </div>
        <span className="order-id-pill mono">{id}</span>
      </div>

      {/* Honest 3-step progress bar */}
      <div className="stepper" aria-label="Order progress">
        <div className="step step--done">
          <span className="step__dot">✓</span>
          <span className="step__label">Order saved</span>
        </div>
        <div className={`step__line ${isPaid || isFailed ? 'step__line--done' : ''}`} />
        <div
          className={`step ${
            isPaid ? 'step--done' : isFailed ? 'step--failed' : 'step--active'
          }`}
        >
          <span className="step__dot">{isPaid ? '✓' : isFailed ? '✕' : '…'}</span>
          <span className="step__label">
            {isPaid ? 'Payment verified' : isFailed ? 'Card refused ($0)' : 'Verifying payment'}
          </span>
        </div>
        <div className={`step__line ${isPaid ? 'step__line--done' : ''}`} />
        <div className={`step ${isPaid ? 'step--done' : ''}`}>
          <span className="step__dot">{isPaid ? '✓' : '3'}</span>
          <span className="step__label">Ready to fly</span>
        </div>
      </div>

      {/* Truthful single-sentence message */}
      <div className={`truth-banner truth-banner--${status}`}>
        <p className="truth-banner__text">{message}</p>
        {isWorking && order && (
          <div className="truth-banner__meta mono">
            Waiting {formatElapsedClock(waitMs)} · You will never be charged twice
          </div>
        )}
      </div>

      {order && (
        <dl className="receipt-grid">
          <div>
            <dt>Customer</dt>
            <dd>{order.customer}</dd>
          </div>
          <div>
            <dt>Amount</dt>
            <dd className="mono">{formatMoney(order.amountCents)}</dd>
          </div>
          <div>
            <dt>Card</dt>
            <dd className="mono">•••• {order.cardLast4}</dd>
          </div>
          <div>
            <dt>Charge state</dt>
            <dd>
              {isPaid
                ? order.hadDuplicateRefunded
                  ? 'Paid once (extra refunded)'
                  : order.phase === 'PAID_REFUNDING'
                    ? 'Paid (refunding duplicate)'
                    : 'Paid once'
                : isFailed
                  ? 'Not charged ($0.00)'
                  : 'Checking Tollgate'}
            </dd>
          </div>
        </dl>
      )}

      {replayCount > 0 && (
        <div className="replay-notice">
          ✓ Pressed submit {replayCount} extra {replayCount === 1 ? 'time' : 'times'} — safely kept
          the exact same order <span className="mono">{id}</span> with zero duplicate charges.
        </div>
      )}

      <div className="customer-card__actions">
        {onPressAgain && (
          <button
            type="button"
            className="btn-secondary"
            onClick={onPressAgain}
            disabled={replaying}
            data-testid="press-again-btn"
          >
            {replaying ? 'Checking…' : 'Press Order Again (Safe)'}
          </button>
        )}

        <button
          type="button"
          className={isFailed ? 'btn-primary' : 'btn-ghost'}
          onClick={onStartNewOrder}
        >
          {isFailed ? 'Try a different card' : 'Order another kite'}
        </button>

        {onInspectInOps && id && (
          <button
            type="button"
            className="btn-link-muted"
            onClick={() => onInspectInOps(id)}
          >
            Inspect in Saturday Status →
          </button>
        )}
      </div>
    </div>
  )
}
