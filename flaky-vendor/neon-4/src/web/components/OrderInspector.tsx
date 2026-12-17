import { useState } from 'react'
import { formatDuration, formatMoney } from '../../shared/catalog'
import type { EventDirection, OpsOrderDetail } from '../../shared/types'

interface Props {
  detail: OpsOrderDetail | null
  loading: boolean
  onCheckNow: (orderId: string) => Promise<void>
  onSetFlag: (orderId: string, flagged: boolean, note: string | null) => Promise<void>
  onOpenCustomerView: (orderId: string) => void
}

const DIRECTION_META: Record<EventDirection, { label: string; cls: string }> = {
  customer: { label: 'Customer', cls: 'ev-tag--customer' },
  sent: { label: 'Sent', cls: 'ev-tag--sent' },
  received: { label: 'Answered', cls: 'ev-tag--received' },
  no_answer: { label: 'No answer', cls: 'ev-tag--no-answer' },
  webhook: { label: 'Webhook', cls: 'ev-tag--webhook' },
  decision: { label: 'Decision', cls: 'ev-tag--decision' },
  put_right: { label: 'Put right', cls: 'ev-tag--put-right' },
  system: { label: 'Recovery', cls: 'ev-tag--system' },
  operator: { label: 'Operator', cls: 'ev-tag--operator' },
}

function formatClockTime(ts: number): string {
  const d = new Date(ts)
  const h = String(d.getHours()).padStart(2, '0')
  const m = String(d.getMinutes()).padStart(2, '0')
  const s = String(d.getSeconds()).padStart(2, '0')
  const ms = String(d.getMilliseconds()).padStart(3, '0')
  return `${h}:${m}:${s}.${ms}`
}

export function OrderInspector({
  detail,
  loading,
  onCheckNow,
  onSetFlag,
  onOpenCustomerView,
}: Props) {
  const [checking, setChecking] = useState(false)
  const [flagging, setFlagging] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)
  const [noteText, setNoteText] = useState('')
  const [expandedEventIds, setExpandedEventIds] = useState<Set<number>>(new Set())

  if (!detail) {
    return (
      <div className="panel inspector-panel inspector-panel--empty">
        <div className="empty-state">
          <div className="empty-state__title">One order, all of it</div>
          <p className="empty-state__body">
            Click any order on the left to inspect everything sent to Tollgate, answered, unanswered, and decided — in chronological order for anyone on the phone with a customer.
          </p>
        </div>
      </div>
    )
  }

  const togglePayload = (id: number) => {
    setExpandedEventIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleCheck = async () => {
    setChecking(true)
    try {
      await onCheckNow(detail.id)
    } finally {
      setChecking(false)
    }
  }

  const handleFlagSubmit = async (flagged: boolean) => {
    setFlagging(true)
    try {
      await onSetFlag(detail.id, flagged, flagged ? noteText.trim() || null : null)
      setNoteOpen(false)
      setNoteText('')
    } finally {
      setFlagging(false)
    }
  }

  return (
    <div className="panel inspector-panel">
      {/* Header */}
      <div className="inspector-head">
        <div className="inspector-head__top">
          <div>
            <div className="inspector-id-row">
              <span className="inspector-id mono">{detail.id}</span>
              <span className={`status-pill status-pill--${detail.status}`}>
                {detail.status.toUpperCase()}
              </span>
              {loading && <span className="tiny-muted">syncing…</span>}
            </div>
            <div className="inspector-sub">
              <strong>{detail.customer}</strong> · {detail.item} ·{' '}
              <span className="mono">{formatMoney(detail.amountCents)}</span> · card{' '}
              <span className="mono">•••• {detail.cardLast4}</span>
            </div>
          </div>

          <div className="inspector-actions">
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={handleCheck}
              disabled={checking}
              title="Query GET /charges?reference= on Tollgate right now"
            >
              {checking ? 'Checking…' : 'Check Tollgate'}
            </button>
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => onOpenCustomerView(detail.id)}
              title="See what the customer sees"
            >
              Customer view ↗
            </button>
          </div>
        </div>

        {/* Phone Script Summary Card */}
        <div className={`phone-card phone-card--${detail.status}`}>
          <div className="phone-card__label">For the phone</div>
          <div className="phone-card__headline">{detail.phoneSummary.headline}</div>
          <p className="phone-card__body">{detail.phoneSummary.explanation}</p>
          <div className="phone-card__customer-msg">
            <span className="phone-card__quote-label">Customer screen says:</span> “{detail.message}”
          </div>
          <div className="phone-card__footer">
            <span>Next: {detail.phoneSummary.nextStep}</span>
            <div className="phone-card__flag-wrap">
              {detail.manualFlag ? (
                <button
                  type="button"
                  className="btn-link-crimson"
                  onClick={() => handleFlagSubmit(false)}
                  disabled={flagging}
                >
                  Clear follow-up flag
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-link-muted"
                  onClick={() => {
                    setNoteText(detail.manualNote ?? '')
                    setNoteOpen((v) => !v)
                  }}
                >
                  {noteOpen ? 'Cancel' : 'Flag for follow-up'}
                </button>
              )}
            </div>
          </div>
          {noteOpen && (
            <div className="flag-form">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Optional note (e.g. Promised callback once Tollgate recovers)"
              />
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => handleFlagSubmit(true)}
                disabled={flagging}
              >
                Flag
              </button>
            </div>
          )}
        </div>

        {/* Tollgate Books (Charges) Strip */}
        <div className="charges-strip">
          <div className="charges-strip__head">
            <span>Tollgate ledger (reference {detail.id})</span>
            <span className="mono">
              Net taken: <strong>{formatMoney(detail.phoneSummary.netTakenCents)}</strong>
              {detail.phoneSummary.refundedCents > 0 &&
                ` · Refunded: ${formatMoney(detail.phoneSummary.refundedCents)}`}
            </span>
          </div>
          {detail.charges.length === 0 ? (
            <div className="charges-strip__empty">No charges recorded on Tollgate for this order.</div>
          ) : (
            <div className="charges-list">
              {detail.charges.map((c) => (
                <div key={c.chargeId} className="charge-chip">
                  <span className="mono charge-chip__id">{c.chargeId}</span>
                  <span className="mono">{formatMoney(c.amountCents)}</span>
                  <span
                    className={`charge-chip__status ${
                      c.status === 'refunded'
                        ? 'charge-chip__status--refunded'
                        : c.isPrimary
                          ? 'charge-chip__status--kept'
                          : 'charge-chip__status--dup'
                    }`}
                  >
                    {c.status === 'refunded'
                      ? 'refunded'
                      : c.isPrimary
                        ? 'paid · kept'
                        : 'duplicate · refunding'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Complete Chronological Timeline */}
      <div className="timeline-section">
        <div className="timeline-section__head">
          <span>Complete history ({detail.events.length} events, in order)</span>
          <span className="mono tiny-muted">key: {detail.key}</span>
        </div>

        <ol className="timeline">
          {detail.events.map((ev) => {
            const meta = DIRECTION_META[ev.direction]
            const relMs = Math.max(0, ev.at - detail.createdAt)
            const isExpanded = expandedEventIds.has(ev.id)
            return (
              <li key={ev.id} className={`timeline-item timeline-item--${ev.direction}`}>
                <div className="timeline-spine">
                  <span className="timeline-seq mono">{ev.seq}</span>
                </div>
                <div className="timeline-content">
                  <div className="timeline-row-top">
                    <span className={`ev-tag ${meta.cls}`}>{meta.label}</span>
                    {ev.httpMethod && ev.httpPath && (
                      <span className="http-chip mono">
                        {ev.httpMethod} {ev.httpPath}
                        {ev.httpStatus != null && ` → ${ev.httpStatus}`}
                        {ev.latencyMs != null && ` (${ev.latencyMs}ms)`}
                      </span>
                    )}
                    <span className="timeline-time mono" title={formatClockTime(ev.at)}>
                      +{formatDuration(relMs)}
                    </span>
                    {ev.payload && (
                      <button
                        type="button"
                        className="payload-toggle mono"
                        onClick={() => togglePayload(ev.id)}
                        title="Toggle raw JSON payload"
                      >
                        {isExpanded ? 'hide' : '{…}'}
                      </button>
                    )}
                  </div>
                  <div className="timeline-summary">{ev.summary}</div>
                  {ev.payload && isExpanded && (
                    <pre className="payload-pre mono">
                      {JSON.stringify(ev.payload, null, 2)}
                    </pre>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}
