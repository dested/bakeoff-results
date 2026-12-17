import { useState } from 'react'
import { formatMoney, KITE_CATALOG, type KiteProduct } from '../../shared/catalog'
import type { OpsOrderRow, PublicOrder } from '../../shared/types'
import { CustomerOrderCard } from './CustomerOrderCard'
import { KiteArt } from './KiteArt'

interface Props {
  orders: OpsOrderRow[]
  selectedKiteId: string
  onSelectKite: (id: string) => void
  customerName: string
  onCustomerNameChange: (v: string) => void
  cardNumber: string
  onCardNumberChange: (v: string) => void
  idempotencyKey: string
  activeOrderId: string | null
  activePublicOrder: PublicOrder | null
  replayCount: number
  submitting: boolean
  submitError: string | null
  onSubmitOrder: () => Promise<void>
  onPressAgain: () => Promise<void>
  onStartNewOrder: () => void
  onSelectRecentOrder: (orderId: string) => void
  onInspectInOps: (orderId: string) => void
  now: number
}

export function KiteShopView({
  orders,
  selectedKiteId,
  onSelectKite,
  customerName,
  onCustomerNameChange,
  cardNumber,
  onCardNumberChange,
  idempotencyKey,
  activeOrderId,
  activePublicOrder,
  replayCount,
  submitting,
  submitError,
  onSubmitOrder,
  onPressAgain,
  onStartNewOrder,
  onSelectRecentOrder,
  onInspectInOps,
  now,
}: Props) {
  const [recentExpanded, setRecentExpanded] = useState(false)
  const selectedKite: KiteProduct =
    KITE_CATALOG.find((k) => k.id === selectedKiteId) ?? KITE_CATALOG[0]!

  const activeOpsOrder = activeOrderId
    ? orders.find((o) => o.id === activeOrderId) ?? null
    : null

  const recentOrders = orders.slice(0, recentExpanded ? 12 : 4)

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await onSubmitOrder()
  }

  return (
    <div className="shop-layout">
      {/* Left: Kite Catalog */}
      <div className="shop-catalog">
        <div className="shop-hero">
          <div>
            <span className="shop-hero__eyebrow">Hand-sewn on the windy coast</span>
            <h1 className="shop-hero__title">Pick a kite for the Saturday breeze</h1>
          </div>
          <p className="shop-hero__note">
            Instant order confirmation, even when Tollgate stumbles. Pressing Buy twice is always safe.
          </p>
        </div>

        <div className="kite-grid">
          {KITE_CATALOG.map((kite) => {
            const isChosen = kite.id === selectedKite.id
            return (
              <button
                key={kite.id}
                type="button"
                className={`kite-card ${isChosen ? 'kite-card--selected' : ''}`}
                onClick={() => onSelectKite(kite.id)}
                data-testid={`kite-${kite.id}`}
              >
                <div className="kite-card__art">
                  <KiteArt shape={kite.shape} palette={kite.palette} />
                  <span className="kite-card__wind mono">{kite.windRange}</span>
                </div>
                <div className="kite-card__body">
                  <div className="kite-card__title-row">
                    <h3>{kite.name}</h3>
                    <span className="kite-card__price mono">{formatMoney(kite.amountCents)}</span>
                  </div>
                  <p className="kite-card__tagline">{kite.tagline}</p>
                  <div className="kite-card__specs mono">
                    <span>Span {kite.wingspan}</span>
                    {isChosen && <span className="selected-dot">Selected</span>}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
        <div className="shop-promises">
          <div className="promise-tile">
            <strong>Instant order number</strong>
            <span>Your kite is saved immediately, even if Tollgate is slow or offline.</span>
          </div>
          <div className="promise-tile">
            <strong>Pressing Buy again is safe</strong>
            <span>Every checkout carries an order key so accidental double-clicks never double-charge.</span>
          </div>
          <div className="promise-tile">
            <strong>Automatic duplicate refunds</strong>
            <span>Every payment is audited against Tollgate’s books and any stray double charge is refunded automatically.</span>
          </div>
        </div>
      </div>

      {/* Right: Checkout or Live Customer Order Card */}
      <aside className="shop-checkout">
        {activeOrderId ? (
          <CustomerOrderCard
            order={activeOpsOrder}
            publicOrder={activePublicOrder}
            replayCount={replayCount}
            onPressAgain={onPressAgain}
            replaying={submitting}
            onStartNewOrder={onStartNewOrder}
            onInspectInOps={onInspectInOps}
            now={now}
          />
        ) : (
          <form className="checkout-card" onSubmit={handleFormSubmit}>
            <div className="checkout-card__head">
              <span className="checkout-card__eyebrow">Checkout</span>
              <div className="checkout-card__selected">
                <strong>{selectedKite.name}</strong>
                <span className="mono">{formatMoney(selectedKite.amountCents)}</span>
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="customer-name">Your name</label>
              <input
                id="customer-name"
                type="text"
                value={customerName}
                onChange={(e) => onCustomerNameChange(e.target.value)}
                placeholder="Maya Chen"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="card-number">Card number</label>
              <input
                id="card-number"
                type="text"
                className="mono"
                value={cardNumber}
                onChange={(e) => onCardNumberChange(e.target.value)}
                placeholder="4242-4242-4242-4242"
                required
              />
              <div className="test-cards">
                <button
                  type="button"
                  className="mini-chip"
                  onClick={() => onCardNumberChange('4242-8812-1044-4242')}
                >
                  Working card (•••• 4242)
                </button>
                <button
                  type="button"
                  className="mini-chip"
                  onClick={() => onCardNumberChange('4242-0000-0000-0000')}
                >
                  Declined card (•••• 0000)
                </button>
              </div>
            </div>

            {submitError && <div className="form-error">{submitError}</div>}

            <button
              type="submit"
              className="btn-primary btn-full"
              disabled={submitting}
              data-testid="place-order-btn"
            >
              {submitting
                ? 'Saving your order…'
                : `Buy ${selectedKite.name} · ${formatMoney(selectedKite.amountCents)}`}
            </button>

            <div className="checkout-safety">
              <span>Safe to press twice — protected by order key</span>
              <code className="mono">{idempotencyKey}</code>
            </div>
          </form>
        )}

        {/* Recent orders quick list */}
        {recentOrders.length > 0 && (
          <div className="recent-orders-card">
            <div className="recent-orders-card__head">
              <span>Recent shop orders</span>
              {orders.length > 4 && (
                <button
                  type="button"
                  className="btn-link-muted"
                  onClick={() => setRecentExpanded((v) => !v)}
                >
                  {recentExpanded ? 'Show fewer' : `All (${orders.length})`}
                </button>
              )}
            </div>
            <div className="recent-orders-list">
              {recentOrders.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  className={`recent-order-item ${o.id === activeOrderId ? 'recent-order-item--active' : ''}`}
                  onClick={() => onSelectRecentOrder(o.id)}
                >
                  <div>
                    <span className="mono">{o.id}</span> · <strong>{o.customer}</strong>
                    <div className="tiny-muted">{o.item}</div>
                  </div>
                  <span className={`status-pill status-pill--${o.status}`}>{o.status}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  )
}
