import React from 'react';
import { X, Unlink2, SlidersHorizontal } from 'lucide-react';
import type { BankLine, BookEntry, DrawerInspection, MatchGroup } from '../types';
import { formatMoney, formatShortDate } from '../lib/format';

interface LineDrawerProps {
  inspection: DrawerInspection | null;
  bankById: Map<string, BankLine>;
  bookById: Map<string, BookEntry>;
  matches: MatchGroup[];
  onClose: () => void;
  onUnmatch: (matchId: string) => void;
  onOpenInWorkbench: (bankIds: string[], bookIds: string[]) => void;
}

export const LineDrawer: React.FC<LineDrawerProps> = ({
  inspection,
  bankById,
  bookById,
  matches,
  onClose,
  onUnmatch,
  onOpenInWorkbench,
}) => {
  if (!inspection) return null;

  const bankRows = inspection.bankIds
    .map((id) => bankById.get(id))
    .filter((x): x is BankLine => Boolean(x));
  const bookRows = inspection.bookIds
    .map((id) => bookById.get(id))
    .filter((x): x is BookEntry => Boolean(x));

  const bankTotal = bankRows.reduce((s, r) => s + r.amount_cents, 0);
  const bookTotal = bookRows.reduce((s, r) => s + r.amount_cents, 0);

  // Find matches covering any of these lines
  const involvedMatches = matches.filter(
    (m) =>
      m.bank.some((id) => inspection.bankIds.includes(id)) ||
      m.books.some((id) => inspection.bookIds.includes(id))
  );

  return (
    <div className="drawer-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: 22 }}>
              {inspection.title}
            </h2>
            <div style={{ color: 'var(--ink-secondary)', fontSize: 13, marginTop: 3 }}>
              {inspection.subtitle}
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close drawer">
            <X size={16} />
          </button>
        </div>

        <div className="drawer-body">
          {inspection.highlightNote && (
            <div className="unsure-callout" style={{ margin: 0 }}>
              <span>{inspection.highlightNote}</span>
            </div>
          )}

          {bankRows.length > 0 && (
            <div className="ledger-box bank-box">
              <div className="ledger-box-head">
                <span>Bank Statement ({bankRows.length})</span>
                <span className="num">{formatMoney(bankTotal)}</span>
              </div>
              <div className="drawer-box-scroll">
                {bankRows.map((b) => (
                  <div key={b.id} className="ledger-line-item">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                      <div>
                        <span className="mono" style={{ fontWeight: 600, color: 'var(--bank-ink)', marginRight: 8 }}>
                          {b.id}
                        </span>
                        <span className="mono" style={{ color: 'var(--ink-muted)', marginRight: 8, fontSize: 12 }}>
                          {formatShortDate(b.date)}
                        </span>
                        <span style={{ fontWeight: 500 }}>{b.text}</span>
                      </div>
                      <span className="num" style={{ fontWeight: 600 }}>
                        {formatMoney(b.amount_cents)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {bookRows.length > 0 && (
            <div className="ledger-box book-box">
              <div className="ledger-box-head">
                <span>Bindery Books ({bookRows.length})</span>
                <span className="num">{formatMoney(bookTotal)}</span>
              </div>
              <div className="drawer-box-scroll">
                {bookRows.map((e) => (
                  <div key={e.id} className="ledger-line-item">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                      <div>
                        <span className="mono" style={{ fontWeight: 600, color: 'var(--book-ink)', marginRight: 8 }}>
                          {e.id}
                        </span>
                        <span className="mono" style={{ color: 'var(--ink-muted)', marginRight: 8, fontSize: 12 }}>
                          {formatShortDate(e.date)}
                        </span>
                        <span style={{ fontWeight: 500 }}>{e.who}</span>
                        {e.reference && (
                          <span className="mono" style={{ marginLeft: 8, fontSize: 12, color: 'var(--ink-secondary)' }}>
                            {e.reference}
                          </span>
                        )}
                      </div>
                      <span className="num" style={{ fontWeight: 600 }}>
                        {formatMoney(e.amount_cents)}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                      {e.kind} · entered by <strong>{e.entered_by}</strong>
                      {e.note ? ` · "${e.note}"` : ''}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {involvedMatches.length > 0 && involvedMatches.length <= 8 && (
            <div style={{ borderTop: '1px solid var(--rule)', paddingTop: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ink-muted)', marginBottom: 8 }}>
                Linked Match Groups
              </div>
              {involvedMatches.map((m) => (
                <div
                  key={m.id}
                  style={{
                    padding: '10px 12px',
                    border: '1px solid var(--rule)',
                    borderRadius: 8,
                    marginBottom: 8,
                    background: 'var(--paper)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div style={{ fontSize: 12.5 }}>
                    <div className="mono" style={{ fontWeight: 600, marginBottom: 2 }}>
                      {m.bank.join(', ')} ↔ {m.books.join(', ')}
                      {m.difference_cents !== 0 && (
                        <span style={{ color: 'var(--ochre)', marginLeft: 8 }}>
                          diff {formatMoney(m.difference_cents, { signed: true })}
                        </span>
                      )}
                    </div>
                    <div style={{ color: 'var(--ink-secondary)' }}>{m.why}</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      onUnmatch(m.id);
                      onClose();
                    }}
                  >
                    <Unlink2 size={13} />
                    <span>Take Apart</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {involvedMatches.length === 0 && (bankRows.length > 0 || bookRows.length > 0) && (
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  onOpenInWorkbench(inspection.bankIds.slice(0, 6), inspection.bookIds.slice(0, 6));
                  onClose();
                }}
              >
                <SlidersHorizontal size={14} />
                <span>Inspect in Manual Workbench</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
