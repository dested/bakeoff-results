import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  HelpCircle,
  SlidersHorizontal,
} from 'lucide-react';
import type { BankLine, BookEntry, ReviewCard, ReviewOption } from '../types';
import { computeAmountDiffParts, formatMoney, formatShortDate } from '../lib/format';
import { audio } from '../lib/audio';

interface NeedsThoughtViewProps {
  cards: ReviewCard[];
  selectedId: string | null;
  onSelectId: (id: string) => void;
  bankById: Map<string, BankLine>;
  bookById: Map<string, BookEntry>;
  onApplyOption: (opt: ReviewOption) => void;
  onSendToWorkbench: (bankIds: string[], bookIds: string[]) => void;
  onGoToProof: () => void;
}

export const NeedsThoughtView: React.FC<NeedsThoughtViewProps> = ({
  cards,
  selectedId,
  onSelectId,
  bankById,
  bookById,
  onApplyOption,
  onSendToWorkbench,
  onGoToProof,
}) => {
  const [filter, setFilter] = useState<'all' | 'matches' | 'unmatched'>('all');

  const filtered = useMemo(() => {
    if (filter === 'matches') {
      return cards.filter((c) => c.bankIds.length > 0 && c.bookIds.length > 0);
    }
    if (filter === 'unmatched') {
      return cards.filter((c) => c.bankIds.length === 0 || c.bookIds.length === 0);
    }
    return cards;
  }, [cards, filter]);

  const activeCard = useMemo(() => {
    if (!filtered.length) return null;
    return filtered.find((c) => c.id === selectedId) ?? filtered[0];
  }, [filtered, selectedId]);

  useEffect(() => {
    if (activeCard && activeCard.id !== selectedId) {
      onSelectId(activeCard.id);
    }
  }, [activeCard, selectedId, onSelectId]);

  // Keyboard navigation within Needs Thought
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!filtered.length || !activeCard) return;
      const idx = filtered.findIndex((c) => c.id === activeCard.id);

      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        const next = filtered[Math.min(filtered.length - 1, idx + 1)];
        if (next && next.id !== activeCard.id) {
          audio.playTick();
          onSelectId(next.id);
        }
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = filtered[Math.max(0, idx - 1)];
        if (prev && prev.id !== activeCard.id) {
          audio.playTick();
          onSelectId(prev.id);
        }
      } else if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
        if (activeCard.options[0]) {
          e.preventDefault();
          onApplyOption(activeCard.options[0]);
        }
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        onSendToWorkbench(activeCard.bankIds, activeCard.bookIds);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filtered, activeCard, onSelectId, onApplyOption, onSendToWorkbench]);

  const badgeClass = (tone: ReviewCard['badgeTone']) => {
    switch (tone) {
      case 'match':
        return 'badge badge-teal';
      case 'typo':
      case 'date':
      case 'recurring':
        return 'badge badge-ochre';
      case 'duplicate':
      case 'missing':
        return 'badge badge-crimson';
      default:
        return 'badge badge-muted';
    }
  };

  if (cards.length === 0) {
    return (
      <div className="view-scroll" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div
          style={{
            maxWidth: 520,
            textAlign: 'center',
            background: 'var(--paper-elevated)',
            border: '1px solid var(--teal-border)',
            borderRadius: 12,
            padding: '36px 32px',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <CheckCircle2 size={44} color="var(--teal)" style={{ marginBottom: 12 }} />
          <h2 className="serif" style={{ margin: '0 0 8px', fontSize: 26 }}>
            Every item is decided
          </h2>
          <p style={{ color: 'var(--ink-secondary)', margin: '0 0 20px' }}>
            Every line on the bank statement and every entry in the bindery books is now accounted for.
            Review the Balance Proof or generate the Accountant Handover.
          </p>
          <button type="button" className="btn btn-primary" onClick={onGoToProof}>
            <span>Open Balance Proof</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    );
  }

  const bankLines = activeCard ? activeCard.bankIds.map((id) => bankById.get(id)!).filter(Boolean) : [];
  const bookEntries = activeCard ? activeCard.bookIds.map((id) => bookById.get(id)!).filter(Boolean) : [];
  const relBank = activeCard ? activeCard.relatedBankIds.map((id) => bankById.get(id)!).filter(Boolean) : [];
  const relBooks = activeCard ? activeCard.relatedBookIds.map((id) => bookById.get(id)!).filter(Boolean) : [];

  const isSingleTypo =
    activeCard?.badgeTone === 'typo' && bankLines.length === 1 && bookEntries.length === 1;
  const digitDiff = isSingleTypo
    ? computeAmountDiffParts(bankLines[0].amount_cents, bookEntries[0].amount_cents)
    : null;

  const matchCount = cards.filter((c) => c.bankIds.length > 0 && c.bookIds.length > 0).length;
  const unmatchedCount = cards.length - matchCount;

  return (
    <div className="view-fixed">
      <div className="review-layout">
        {/* Left: Short prioritized queue */}
        <section className="review-list-pane" aria-label="Items needing judgment">
          <div className="review-list-header">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span className="serif" style={{ fontSize: 18, fontWeight: 600 }}>
                Short List ({cards.length})
              </span>
              <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>Largest money first</span>
            </div>
            <div className="pill-group">
              <button
                type="button"
                className={`filter-pill ${filter === 'all' ? 'active' : ''}`}
                onClick={() => setFilter('all')}
              >
                All ({cards.length})
              </button>
              <button
                type="button"
                className={`filter-pill ${filter === 'matches' ? 'active' : ''}`}
                onClick={() => setFilter('matches')}
              >
                Likely Matches ({matchCount})
              </button>
              <button
                type="button"
                className={`filter-pill ${filter === 'unmatched' ? 'active' : ''}`}
                onClick={() => setFilter('unmatched')}
              >
                No Match ({unmatchedCount})
              </button>
            </div>
          </div>

          <div className="review-list-scroll">
            {filtered.map((card) => {
              const isSel = activeCard?.id === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  data-card-id={card.id}
                  className={`review-row ${isSel ? 'selected' : ''}`}
                  onClick={() => {
                    audio.playTick();
                    onSelectId(card.id);
                  }}
                >
                  <div className="review-row-top">
                    <span className="review-row-who">{card.headline.split(' — ')[0]}</span>
                    <span className="num" style={{ fontWeight: 600, fontSize: 13.5 }}>
                      {formatMoney(card.sortMoneyCents)}
                    </span>
                  </div>
                  <div className="review-row-sub">
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {card.subhead}
                    </span>
                    <span className={badgeClass(card.badgeTone)}>{card.badge}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Right: Focused decision workbench card */}
        {activeCard && (
          <section className="review-detail-pane" aria-label="Selected decision detail">
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span className={badgeClass(activeCard.badgeTone)}>{activeCard.badge}</span>
                  {activeCard.difference_cents === 0 && bankLines.length > 0 && bookEntries.length > 0 ? (
                    <span className="badge badge-teal">Exact $0.00 difference</span>
                  ) : bankLines.length > 0 && bookEntries.length > 0 ? (
                    <span className="badge badge-ochre">
                      Difference {formatMoney(activeCard.difference_cents, { signed: true })}
                    </span>
                  ) : (
                    <span className="badge badge-muted">One-sided item</span>
                  )}
                </div>
                <h2 className="serif" style={{ margin: 0, fontSize: 24 }}>
                  {activeCard.headline}
                </h2>
                <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 3 }}>
                  {activeCard.subhead}
                </div>
              </div>
              <button
                type="button"
                data-action="send-to-workbench"
                className="btn"
                onClick={() => onSendToWorkbench(activeCard.bankIds, activeCard.bookIds)}
              >
                <SlidersHorizontal size={14} />
                <span>Match by Hand</span>
                <span className="kbd">M</span>
              </button>
            </div>

            {/* Honest uncertainty / why-held-open callout */}
            <div className="unsure-callout">
              <HelpCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <div>
                <strong style={{ display: 'block', marginBottom: 2 }}>Why this waited for you</strong>
                <span>{activeCard.unsureNote}</span>
              </div>
            </div>

            {/* Side-by-side Bank vs Books evidence */}
            <div className="side-compare-grid">
              <div className="ledger-box bank-box">
                <div className="ledger-box-head">
                  <span>Bank Statement ({bankLines.length})</span>
                  <span className="num">
                    {bankLines.length
                      ? formatMoney(bankLines.reduce((s, b) => s + b.amount_cents, 0))
                      : 'No bank line'}
                  </span>
                </div>
                {bankLines.length === 0 ? (
                  <div className="ledger-line-item" style={{ color: 'var(--ink-muted)', fontStyle: 'italic' }}>
                    Nothing on the bank statement matches this entry.
                  </div>
                ) : (
                  bankLines.map((b) => (
                    <div key={b.id} className="ledger-line-item">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                        <div>
                          <span className="mono" style={{ fontWeight: 600, color: 'var(--bank-ink)', marginRight: 7 }}>
                            {b.id}
                          </span>
                          <span className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)', marginRight: 7 }}>
                            {formatShortDate(b.date)}
                          </span>
                          <span style={{ fontWeight: 500 }}>{b.text}</span>
                        </div>
                        <span className="num" style={{ fontWeight: 600 }}>
                          {digitDiff ? (
                            <span>
                              {b.amount_cents < 0 ? '−' : ''}
                              {digitDiff.aParts.map((p, idx) => (
                                <span key={idx} className={p.changed ? 'diff-digit-hl' : undefined}>
                                  {p.text}
                                </span>
                              ))}
                            </span>
                          ) : (
                            formatMoney(b.amount_cents)
                          )}
                        </span>
                      </div>
                      {b.mapped_who && b.mapped_who !== b.entity && (
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                          Mapped counterparty: <strong>{b.mapped_who}</strong>
                          {b.transfer_acct ? ` · Account ..${b.transfer_acct}` : ''}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="ledger-box book-box">
                <div className="ledger-box-head">
                  <span>Bindery Books ({bookEntries.length})</span>
                  <span className="num">
                    {bookEntries.length
                      ? formatMoney(bookEntries.reduce((s, e) => s + e.amount_cents, 0))
                      : 'No book entry'}
                  </span>
                </div>
                {bookEntries.length === 0 ? (
                  <div className="ledger-line-item" style={{ color: 'var(--ink-muted)', fontStyle: 'italic' }}>
                    Nothing in the bindery books matches this bank line.
                  </div>
                ) : (
                  bookEntries.map((e) => (
                    <div key={e.id} className="ledger-line-item">
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                        <div>
                          <span className="mono" style={{ fontWeight: 600, color: 'var(--book-ink)', marginRight: 7 }}>
                            {e.id}
                          </span>
                          <span className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)', marginRight: 7 }}>
                            {formatShortDate(e.date)}
                          </span>
                          <span style={{ fontWeight: 500 }}>{e.who}</span>
                          {e.reference && (
                            <span className="mono" style={{ marginLeft: 7, fontSize: 12, color: 'var(--ink-secondary)' }}>
                              {e.reference}
                            </span>
                          )}
                        </div>
                        <span className="num" style={{ fontWeight: 600 }}>
                          {digitDiff ? (
                            <span>
                              {e.amount_cents < 0 ? '−' : ''}
                              {digitDiff.bParts.map((p, idx) => (
                                <span key={idx} className={p.changed ? 'diff-digit-hl' : undefined}>
                                  {p.text}
                                </span>
                              ))}
                            </span>
                          ) : (
                            formatMoney(e.amount_cents)
                          )}
                        </span>
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                        {e.kind} · entered by <strong>{e.entered_by}</strong>
                        {e.note ? ` · note: "${e.note}"` : ''}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Related original match when showing duplicates */}
            {(relBank.length > 0 || relBooks.length > 0) && (
              <div
                style={{
                  border: '1px solid var(--rule)',
                  borderRadius: 9,
                  padding: '12px 14px',
                  background: 'var(--linen)',
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-muted)', marginBottom: 6 }}>
                  Original Already-Matched Transaction (For Comparison)
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12.5 }}>
                  {relBank.map((rb) => (
                    <div key={rb.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>
                        <strong className="mono" style={{ color: 'var(--bank-ink)' }}>{rb.id}</strong>{' '}
                        <span className="mono" style={{ color: 'var(--ink-muted)' }}>{rb.date}</span>{' '}
                        {rb.text}
                      </span>
                      <span className="num" style={{ fontWeight: 600 }}>{formatMoney(rb.amount_cents)}</span>
                    </div>
                  ))}
                  {relBooks.map((re) => (
                    <div key={re.id} style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>
                        <strong className="mono" style={{ color: 'var(--book-ink)' }}>{re.id}</strong>{' '}
                        <span className="mono" style={{ color: 'var(--ink-muted)' }}>{re.date}</span>{' '}
                        {re.who} {re.reference} (by {re.entered_by})
                      </span>
                      <span className="num" style={{ fontWeight: 600 }}>{formatMoney(re.amount_cents)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Most Likely Answers */}
            <div>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: 'var(--ink-muted)',
                  marginBottom: 9,
                }}
              >
                Most Likely Answer{activeCard.options.length > 1 ? 's' : ''}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {activeCard.options.map((opt, idx) => (
                  <div
                    key={opt.id}
                    className={`option-card ${idx === 0 ? 'primary-option' : ''}`}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: 14 }}>{opt.label}</strong>
                        <span
                          className={`badge ${
                            opt.confidenceTone === 'likely'
                              ? 'badge-teal'
                              : opt.confidenceTone === 'check'
                                ? 'badge-ochre'
                                : 'badge-muted'
                          }`}
                        >
                          {opt.confidenceTone === 'unsure' && <AlertCircle size={11} />}
                          {opt.confidenceLabel}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>{opt.why}</div>
                    </div>
                    <button
                      type="button"
                      data-action={idx === 0 ? 'accept-primary' : `accept-opt-${idx}`}
                      className={idx === 0 ? 'btn btn-primary' : 'btn'}
                      onClick={() => onApplyOption(opt)}
                    >
                      <Check size={15} />
                      <span>{idx === 0 ? 'Confirm' : 'Choose'}</span>
                      {idx === 0 && (
                        <span
                          className="kbd"
                          style={{
                            background: 'rgba(255,255,255,0.2)',
                            borderColor: 'rgba(255,255,255,0.35)',
                            color: '#ffffff',
                          }}
                        >
                          ↵
                        </span>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
