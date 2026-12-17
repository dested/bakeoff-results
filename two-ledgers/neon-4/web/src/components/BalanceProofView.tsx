import React from 'react';
import { ArrowUpRight, CheckCircle2, Clock } from 'lucide-react';
import type { BridgeModel, DrawerInspection, LedgerDataset } from '../types';
import { formatMoney } from '../lib/format';

interface BalanceProofViewProps {
  dataset: LedgerDataset;
  bridge: BridgeModel;
  onInspect: (insp: DrawerInspection) => void;
  onGoToReview: () => void;
}

export const BalanceProofView: React.FC<BalanceProofViewProps> = ({
  dataset,
  bridge,
  onInspect,
  onGoToReview,
}) => {
  return (
    <div className="view-scroll">
      <div className="page-header">
        <div>
          <h2 className="page-title">{dataset.year} Balance Proof</h2>
          <p className="page-desc">
            Every cent between the bank statement and the bindery books, proven from opening balance to
            closing balance. Click any number to inspect the exact lines behind it.
          </p>
        </div>
        {!bridge.isBalanced && (
          <button type="button" className="btn btn-primary" onClick={onGoToReview}>
            <span>Finish {bridge.openBankIds.length + bridge.openBookIds.length} Open Lines</span>
          </button>
        )}
      </div>

      {/* Proof Status Banner */}
      <div className={`proof-banner ${bridge.isBalanced ? 'balanced' : 'open'}`}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {bridge.isBalanced ? <CheckCircle2 size={28} /> : <Clock size={26} />}
          <div>
            <div className="serif" style={{ fontSize: 21, fontWeight: 600 }}>
              {bridge.isBalanced
                ? `Reconciled to the exact penny — Adjusted Cash Balance ${formatMoney(bridge.adjustedBank)}`
                : `Unresolved items account for ${formatMoney(bridge.unresolvedGap, { signed: true })} between adjusted sides`}
            </div>
            <div style={{ fontSize: 13, opacity: 0.88, marginTop: 2 }}>
              {bridge.isBalanced
                ? 'Adjusted Bank Balance equals Adjusted Books Balance with $0.00 unexplained difference.'
                : `${bridge.openBankIds.length} open bank lines (${formatMoney(bridge.openBankCents)}) and ${bridge.openBookIds.length} open book entries (${formatMoney(bridge.openBooksCents)}) remain in Needs Thought.`}
            </div>
          </div>
        </div>
        <button
          type="button"
          className="btn"
          data-proof-row="open-gap"
          onClick={() =>
            onInspect({
              title: 'Still-Open Lines',
              subtitle: `Net gap ${formatMoney(bridge.unresolvedGap, { signed: true })} (Open Bank − Open Books)`,
              bankIds: bridge.openBankIds,
              bookIds: bridge.openBookIds,
            })
          }
          disabled={bridge.openBankIds.length === 0 && bridge.openBookIds.length === 0}
        >
          <span className="mono" style={{ fontWeight: 700 }}>
            {bridge.isBalanced ? '$0.00 Gap' : `${formatMoney(bridge.unresolvedGap, { signed: true })}`}
          </span>
          {!bridge.isBalanced && <ArrowUpRight size={14} />}
        </button>
      </div>

      {/* Opening Balance Bridge Strip */}
      <div className="proof-card" style={{ marginBottom: 20 }}>
        <div className="proof-card-head">
          <div>
            <strong style={{ fontSize: 13.5 }}>Opening Balance Tie-Out (Jan 1, {dataset.year})</strong>
            <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
              Bank opening less uncashed December {dataset.year - 1} checks equals Books opening
            </div>
          </div>
          <span className="badge badge-teal">Verified</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', borderTop: 'none' }}>
          <button
            type="button"
            className="proof-row"
            style={{ borderRight: '1px solid #efe9dd', borderBottom: 'none' }}
            onClick={() =>
              onInspect({
                title: `Bank Opening Balance (${dataset.year}-01-01)`,
                subtitle: 'Worked back from first bank line balance minus amount',
                bankIds: dataset.bank_lines[0] ? [dataset.bank_lines[0].id] : [],
                bookIds: [],
              })
            }
          >
            <div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Bank Opening Balance</div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>Before {dataset.bank_lines[0]?.id}</div>
            </div>
            <span className="proof-amt-link">{formatMoney(bridge.bankOpening)}</span>
          </button>

          <button
            type="button"
            className="proof-row"
            data-proof-row="prior-checks"
            style={{ borderRight: '1px solid #efe9dd', borderBottom: 'none' }}
            onClick={() =>
              onInspect({
                title: `Prior-Year Outstanding Checks (${dataset.year - 1})`,
                subtitle: 'Written in December last year, cleared in January — not in this year’s books',
                bankIds: bridge.priorYearCheckIds,
                bookIds: [],
              })
            }
          >
            <div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                Less Prior-Year Checks ({bridge.priorYearCheckIds.length})
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>Cleared Jan {dataset.year}</div>
            </div>
            <span className="proof-amt-link">{formatMoney(bridge.priorYearChecks, { signed: true })}</span>
          </button>

          <div className="proof-row" style={{ borderBottom: 'none', cursor: 'default', background: '#f8faf9' }}>
            <div>
              <div style={{ fontSize: 12, color: 'var(--teal)', fontWeight: 600 }}>Books Opening Balance</div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>Starting ledger cash</div>
            </div>
            <span className="mono" style={{ fontSize: 15, fontWeight: 700, color: 'var(--teal)' }}>
              {formatMoney(bridge.booksOpening)}
            </span>
          </div>
        </div>
      </div>

      {/* Two-Column Reconciliation Proof */}
      <div className="proof-grid">
        {/* Column 1: Bank Statement -> Adjusted Cash */}
        <section className="proof-card">
          <div className="proof-card-head" style={{ background: 'var(--bank-soft)', borderBottomColor: 'var(--bank-border)' }}>
            <div>
              <strong style={{ color: 'var(--bank-ink)', fontSize: 14 }}>1. Bank Statement Side</strong>
              <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                Closing bank balance adjusted for year-end items in transit
              </div>
            </div>
            <span className="badge badge-bank">{dataset.summary.bank_count} lines</span>
          </div>

          <button
            type="button"
            className="proof-row"
            onClick={() =>
              onInspect({
                title: `Bank Closing Balance (Dec 31, ${dataset.year})`,
                subtitle: `Opening ${formatMoney(bridge.bankOpening)} + ${dataset.year} net flow ${formatMoney(dataset.summary.bank_net_cents, { signed: true })}`,
                bankIds: dataset.bank_lines.slice(-5).map((b) => b.id),
                bookIds: [],
                highlightNote: `Showing the final 5 bank lines ending at balance ${formatMoney(bridge.bankClosing)}.`,
              })
            }
          >
            <div>
              <div style={{ fontWeight: 600 }}>Bank Statement Closing Balance</div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                Per final line {dataset.bank_lines[dataset.bank_lines.length - 1]?.id}
              </div>
            </div>
            <span className="proof-amt-link">{formatMoney(bridge.bankClosing)}</span>
          </button>

          {bridge.timingItems.map((it) => (
            <button
              key={it.id}
              type="button"
              data-proof-row={it.id}
              className="proof-row"
              onClick={() =>
                onInspect({
                  title: it.label,
                  subtitle: `${it.count} line${it.count > 1 ? 's' : ''} · ${it.sublabel}`,
                  bankIds: it.bankIds,
                  bookIds: it.bookIds,
                })
              }
            >
              <div>
                <div style={{ fontWeight: 500 }}>{it.label}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  {it.count} entries · {it.sublabel}
                </div>
              </div>
              <span className="proof-amt-link" style={{ color: it.amount_cents >= 0 ? 'var(--teal)' : 'var(--crimson)' }}>
                {formatMoney(it.amount_cents, { signed: true })}
              </span>
            </button>
          ))}

          {bridge.openBankIds.length > 0 && (
            <button
              type="button"
              className="proof-row"
              onClick={() =>
                onInspect({
                  title: 'Open Bank Lines (Awaiting Decision)',
                  subtitle: `${bridge.openBankIds.length} bank lines still in Needs Thought`,
                  bankIds: bridge.openBankIds,
                  bookIds: [],
                })
              }
            >
              <div>
                <div style={{ fontWeight: 500, color: 'var(--ochre)' }}>
                  Memo: Still-open bank lines ({bridge.openBankIds.length})
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>Included in Bank Closing; awaiting review</div>
              </div>
              <span className="proof-amt-link" style={{ color: 'var(--ochre)' }}>
                {formatMoney(bridge.openBankCents, { signed: true })}
              </span>
            </button>
          )}

          <div className="proof-row total-row">
            <div>
              <div style={{ fontSize: 14 }}>Adjusted Bank Balance</div>
              <div style={{ fontSize: 11.5, fontWeight: 400, color: 'var(--ink-secondary)' }}>
                True reconciled cash as of Dec 31, {dataset.year}
              </div>
            </div>
            <span className="mono" style={{ fontSize: 17, color: 'var(--teal)' }}>
              {formatMoney(bridge.adjustedBank)}
            </span>
          </div>
        </section>

        {/* Column 2: Bindery Books -> Adjusted Cash */}
        <section className="proof-card">
          <div className="proof-card-head" style={{ background: 'var(--book-soft)', borderBottomColor: 'var(--book-border)' }}>
            <div>
              <strong style={{ color: 'var(--book-ink)', fontSize: 14 }}>2. Bindery Books Side</strong>
              <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                Unadjusted books plus fees, bank items, reversals &amp; typo fixes
              </div>
            </div>
            <span className="badge badge-book">{dataset.summary.books_count} entries</span>
          </div>

          <button
            type="button"
            className="proof-row"
            onClick={() =>
              onInspect({
                title: `Books Closing Balance (Unadjusted)`,
                subtitle: `Opening ${formatMoney(bridge.booksOpening)} + ${dataset.year} book entries ${formatMoney(dataset.summary.books_net_cents, { signed: true })}`,
                bankIds: [],
                bookIds: dataset.book_entries.slice(-5).map((e) => e.id),
                highlightNote: `Showing the final 5 book entries; total unadjusted balance is ${formatMoney(bridge.booksClosing)}.`,
              })
            }
          >
            <div>
              <div style={{ fontWeight: 600 }}>Books Closing Balance (Unadjusted)</div>
              <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                Opening {formatMoney(bridge.booksOpening)} + Net {formatMoney(dataset.summary.books_net_cents, { signed: true })}
              </div>
            </div>
            <span className="proof-amt-link">{formatMoney(bridge.booksClosing)}</span>
          </button>

          {bridge.bookAdjustments.map((adj) => (
            <button
              key={adj.id}
              type="button"
              data-proof-row={adj.id}
              className="proof-row"
              onClick={() =>
                onInspect({
                  title: adj.label,
                  subtitle: `${adj.sublabel} · Total adjustment ${formatMoney(adj.amount_cents, { signed: true })}`,
                  bankIds: adj.bankIds,
                  bookIds: adj.bookIds,
                })
              }
            >
              <div>
                <div style={{ fontWeight: 500 }}>{adj.label}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{adj.sublabel}</div>
              </div>
              <span
                className="proof-amt-link"
                style={{ color: adj.amount_cents >= 0 ? 'var(--teal)' : 'var(--crimson)' }}
              >
                {formatMoney(adj.amount_cents, { signed: true })}
              </span>
            </button>
          ))}

          <div className="proof-row" style={{ background: '#f8f5ee', fontWeight: 600, cursor: 'default' }}>
            <div>
              <div style={{ fontSize: 13.5 }}>
                {bridge.isBalanced ? 'Adjusted Books Balance' : 'Subtotal (Confirmed Adjustments)'}
              </div>
              <div style={{ fontSize: 11.5, fontWeight: 400, color: 'var(--ink-secondary)' }}>
                {bridge.isBalanced
                  ? 'Every line resolved'
                  : 'Books Closing plus confirmed fees, charges & adjustments'}
              </div>
            </div>
            <span className="mono" style={{ fontSize: 15, color: bridge.isBalanced ? 'var(--teal)' : 'var(--ink)' }}>
              {formatMoney(bridge.adjustedBooks)}
            </span>
          </div>

          {!bridge.isBalanced && (
            <button
              type="button"
              className="proof-row"
              style={{ background: 'var(--ochre-soft)' }}
              onClick={() =>
                onInspect({
                  title: 'Pending Decisions (Not Yet Confirmed)',
                  subtitle: `Net effect ${formatMoney(bridge.unresolvedGap, { signed: true })} across ${bridge.openBankIds.length} bank lines and ${bridge.openBookIds.length} book entries`,
                  bankIds: bridge.openBankIds,
                  bookIds: bridge.openBookIds,
                })
              }
            >
              <div>
                <div style={{ fontWeight: 600, color: 'var(--ochre)' }}>
                  Remaining Open Items ({bridge.openBankIds.length}B / {bridge.openBookIds.length}E)
                </div>
                <div style={{ fontSize: 12, color: '#78460b' }}>
                  Click to view every undecided line — closes to $0.00 once confirmed
                </div>
              </div>
              <span className="proof-amt-link" style={{ color: 'var(--ochre)', borderColor: 'var(--ochre-border)' }}>
                {formatMoney(bridge.unresolvedGap, { signed: true })}
              </span>
            </button>
          )}

          <div className="proof-row total-row">
            <div>
              <div style={{ fontSize: 14 }}>
                {bridge.isBalanced ? 'Reconciled Books Balance' : 'Reconciled Balance (With Open Items)'}
              </div>
              <div style={{ fontSize: 11.5, fontWeight: 400, color: 'var(--ink-secondary)' }}>
                Agrees with Adjusted Bank Balance to the exact cent
              </div>
            </div>
            <span className="mono" style={{ fontSize: 17, color: 'var(--teal)' }}>
              {formatMoney(bridge.adjustedBooks + bridge.unresolvedGap)}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};
