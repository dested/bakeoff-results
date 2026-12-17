import React, { useEffect, useMemo, useState } from 'react';
import { Check, Search, Unlink2, X } from 'lucide-react';
import type { BankLine, BookEntry, LedgerDataset, MatchGroup, WorkspaceState } from '../types';
import { daysBetween, getUsedSets } from '../lib/reconcileState';
import { formatMoney, formatShortDate } from '../lib/format';
import { audio } from '../lib/audio';

interface WorkbenchViewProps {
  dataset: LedgerDataset;
  state: WorkspaceState;
  selectedBankIds: string[];
  selectedBookIds: string[];
  onChangeBankSelection: (ids: string[]) => void;
  onChangeBookSelection: (ids: string[]) => void;
  onCreateMatch: (bankIds: string[], bookIds: string[], why: string) => void;
  onMarkBankOnly: (bankIds: string[], why: string) => void;
  onMarkBooksOnly: (bookIds: string[], why: string) => void;
  onUnmatch: (matchId: string) => void;
  onReopenBankOnly: (bankId: string) => void;
  onReopenBookOnly: (bookId: string) => void;
}

export const WorkbenchView: React.FC<WorkbenchViewProps> = ({
  dataset,
  state,
  selectedBankIds,
  selectedBookIds,
  onChangeBankSelection,
  onChangeBookSelection,
  onCreateMatch,
  onMarkBankOnly,
  onMarkBooksOnly,
  onUnmatch,
  onReopenBankOnly,
  onReopenBookOnly,
}) => {
  const [bankFilter, setBankFilter] = useState<'open' | 'all'>('open');
  const [bookFilter, setBookFilter] = useState<'open' | 'all'>('open');
  const [bankQuery, setBankQuery] = useState('');
  const [bookQuery, setBookQuery] = useState('');
  const [reasonInput, setReasonInput] = useState('');
  const [activePane, setActivePane] = useState<'bank' | 'books'>('bank');
  const [focusBankIdx, setFocusBankIdx] = useState(0);
  const [focusBookIdx, setFocusBookIdx] = useState(0);

  const { matchedBank, matchedBooks, resolvedBank, resolvedBooks } = useMemo(
    () => getUsedSets(state),
    [state]
  );

  const bankMatchMap = useMemo(() => {
    const map = new Map<string, MatchGroup>();
    for (const m of state.matches) {
      for (const bid of m.bank) map.set(bid, m);
    }
    return map;
  }, [state.matches]);

  const bookMatchMap = useMemo(() => {
    const map = new Map<string, MatchGroup>();
    for (const m of state.matches) {
      for (const eid of m.books) map.set(eid, m);
    }
    return map;
  }, [state.matches]);

  const bankById = useMemo(
    () => new Map<string, BankLine>(dataset.bank_lines.map((b) => [b.id, b])),
    [dataset.bank_lines]
  );
  const bookById = useMemo(
    () => new Map<string, BookEntry>(dataset.book_entries.map((e) => [e.id, e])),
    [dataset.book_entries]
  );

  const visibleBank = useMemo(() => {
    const q = bankQuery.trim().toLowerCase();
    return dataset.bank_lines.filter((b) => {
      if (bankFilter === 'open' && resolvedBank.has(b.id) && !selectedBankIds.includes(b.id)) {
        return false;
      }
      if (!q) return true;
      return (
        b.id.toLowerCase().includes(q) ||
        b.text.toLowerCase().includes(q) ||
        (b.mapped_who?.toLowerCase().includes(q) ?? false) ||
        b.date.includes(q) ||
        formatMoney(b.amount_cents).toLowerCase().includes(q)
      );
    });
  }, [dataset.bank_lines, bankFilter, resolvedBank, bankQuery, selectedBankIds]);

  const visibleBooks = useMemo(() => {
    const q = bookQuery.trim().toLowerCase();
    return dataset.book_entries.filter((e) => {
      if (bookFilter === 'open' && resolvedBooks.has(e.id) && !selectedBookIds.includes(e.id)) {
        return false;
      }
      if (!q) return true;
      return (
        e.id.toLowerCase().includes(q) ||
        e.who.toLowerCase().includes(q) ||
        e.reference.toLowerCase().includes(q) ||
        e.kind.toLowerCase().includes(q) ||
        e.entered_by.toLowerCase().includes(q) ||
        e.date.includes(q) ||
        formatMoney(e.amount_cents).toLowerCase().includes(q)
      );
    });
  }, [dataset.book_entries, bookFilter, resolvedBooks, bookQuery, selectedBookIds]);

  const selBankRows = selectedBankIds.map((id) => bankById.get(id)!).filter(Boolean);
  const selBookRows = selectedBookIds.map((id) => bookById.get(id)!).filter(Boolean);

  const bankSum = selBankRows.reduce((s, r) => s + r.amount_cents, 0);
  const bookSum = selBookRows.reduce((s, r) => s + r.amount_cents, 0);
  const diff = bankSum - bookSum;

  // Smart highlight: highlight likely counterpart rows on the opposite side
  const hintedBookIds = useMemo(() => {
    const set = new Set<string>();
    if (selBankRows.length === 0) return set;
    const whos = new Set(selBankRows.map((b) => b.mapped_who).filter(Boolean));
    for (const e of visibleBooks) {
      if (resolvedBooks.has(e.id)) continue;
      if (whos.has(e.who) || e.amount_cents === bankSum) {
        set.add(e.id);
      }
    }
    return set;
  }, [selBankRows, visibleBooks, resolvedBooks, bankSum]);

  const hintedBankIds = useMemo(() => {
    const set = new Set<string>();
    if (selBookRows.length === 0) return set;
    const whos = new Set(selBookRows.map((e) => e.who));
    for (const b of visibleBank) {
      if (resolvedBank.has(b.id)) continue;
      if ((b.mapped_who && whos.has(b.mapped_who)) || b.amount_cents === bookSum) {
        set.add(b.id);
      }
    }
    return set;
  }, [selBookRows, visibleBank, resolvedBank, bookSum]);

  const defaultReason = useMemo(() => {
    if (selBankRows.length > 0 && selBookRows.length > 0) {
      const who = selBookRows[0].who;
      if (diff === 0) {
        if (selBankRows.length > 1 && selBookRows.length === 1) {
          return `${who} ${selBookRows[0].reference || selBookRows[0].id} matched manually across ${selBankRows.length} installments (${selBankRows.map((b) => b.id).join(' + ')}, $0.00 diff).`;
        }
        if (selBankRows.length === 1 && selBookRows.length > 1) {
          return `${who} payment ${selBankRows[0].id} matched manually to ${selBookRows.length} entries (${selBookRows.map((e) => e.reference || e.id).join(', ')}, $0.00 diff).`;
        }
        const gap = Math.abs(daysBetween(selBankRows[0].date, selBookRows[0].date));
        return `${who} matched manually (${selBankRows[0].id} ↔ ${selBookRows[0].id}, ${gap}d apart, exact $0.00 diff).`;
      }
      return `${who} matched manually (${selBankRows.map((b) => b.id).join('+')} ↔ ${selBookRows.map((e) => e.id).join('+')}) with ${formatMoney(diff, { signed: true })} difference.`;
    }
    if (selBankRows.length > 0) {
      return `Bank-only (${selBankRows.map((b) => b.id).join(', ')}) — confirmed manually.`;
    }
    if (selBookRows.length > 0) {
      return `Books-only (${selBookRows.map((e) => e.id).join(', ')}) — confirmed manually.`;
    }
    return '';
  }, [selBankRows, selBookRows, diff]);

  const toggleBank = (id: string) => {
    if (resolvedBank.has(id)) return;
    const exists = selectedBankIds.includes(id);
    audio.playSelect(!exists);
    onChangeBankSelection(
      exists ? selectedBankIds.filter((x) => x !== id) : [...selectedBankIds, id]
    );
  };

  const toggleBook = (id: string) => {
    if (resolvedBooks.has(id)) return;
    const exists = selectedBookIds.includes(id);
    audio.playSelect(!exists);
    onChangeBookSelection(
      exists ? selectedBookIds.filter((x) => x !== id) : [...selectedBookIds, id]
    );
  };

  const handleConfirmMatch = () => {
    if (selectedBankIds.length === 0 || selectedBookIds.length === 0) return;
    onCreateMatch(selectedBankIds, selectedBookIds, reasonInput.trim() || defaultReason);
    setReasonInput('');
  };

  // Keyboard navigation in Workbench
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Tab') {
        e.preventDefault();
        setActivePane((p) => (p === 'bank' ? 'books' : 'bank'));
        audio.playTick();
        return;
      }
      if (e.key === 'Escape') {
        onChangeBankSelection([]);
        onChangeBookSelection([]);
        return;
      }
      if (e.key === 'Enter' && selectedBankIds.length > 0 && selectedBookIds.length > 0) {
        e.preventDefault();
        handleConfirmMatch();
        return;
      }
      if (activePane === 'bank' && visibleBank.length > 0) {
        if (e.key === 'j' || e.key === 'ArrowDown') {
          e.preventDefault();
          setFocusBankIdx((i) => Math.min(visibleBank.length - 1, i + 1));
          audio.playTick();
        } else if (e.key === 'k' || e.key === 'ArrowUp') {
          e.preventDefault();
          setFocusBankIdx((i) => Math.max(0, i - 1));
          audio.playTick();
        } else if (e.key === ' ') {
          e.preventDefault();
          const row = visibleBank[focusBankIdx];
          if (row) toggleBank(row.id);
        }
      } else if (activePane === 'books' && visibleBooks.length > 0) {
        if (e.key === 'j' || e.key === 'ArrowDown') {
          e.preventDefault();
          setFocusBookIdx((i) => Math.min(visibleBooks.length - 1, i + 1));
          audio.playTick();
        } else if (e.key === 'k' || e.key === 'ArrowUp') {
          e.preventDefault();
          setFocusBookIdx((i) => Math.max(0, i - 1));
          audio.playTick();
        } else if (e.key === ' ') {
          e.preventDefault();
          const row = visibleBooks[focusBookIdx];
          if (row) toggleBook(row.id);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="view-fixed">
      <div className="workbench-grid">
        {/* Left Pane: Bank Statement */}
        <section
          className="wb-pane"
          onClick={() => setActivePane('bank')}
          style={activePane === 'bank' ? { borderColor: 'var(--bank-ink)' } : undefined}
        >
          <div className="wb-pane-head bank-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <strong style={{ color: 'var(--bank-ink)', fontSize: 13.5 }}>
                Bank Statement ({visibleBank.length})
              </strong>
              <div className="pill-group">
                <button
                  type="button"
                  className={`filter-pill ${bankFilter === 'open' ? 'active' : ''}`}
                  onClick={() => setBankFilter('open')}
                >
                  Open
                </button>
                <button
                  type="button"
                  className={`filter-pill ${bankFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setBankFilter('all')}
                >
                  All ({dataset.bank_lines.length})
                </button>
              </div>
            </div>
            <div className="search-wrap">
              <Search size={13} />
              <input
                type="text"
                className="search-input"
                style={{ minWidth: 175, padding: '5px 10px 5px 28px', fontSize: 12.5 }}
                placeholder="Search bank lines…"
                value={bankQuery}
                onChange={(e) => setBankQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="wb-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th style={{ width: 32 }} />
                  <th style={{ width: 64 }}>Line</th>
                  <th style={{ width: 72 }}>Date</th>
                  <th>Bank Text</th>
                  <th className="num" style={{ width: 100 }}>Amount</th>
                  <th style={{ width: 96 }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleBank.map((b, idx) => {
                  const isSel = selectedBankIds.includes(b.id);
                  const isHint = !isSel && hintedBankIds.has(b.id);
                  const m = bankMatchMap.get(b.id);
                  const bo = state.bankOnly[b.id];
                  const isResolved = matchedBank.has(b.id) || Boolean(bo);
                  return (
                    <tr
                      key={b.id}
                      data-wb-bank={b.id}
                      className={`clickable ${isSel ? 'selected-row' : ''} ${isHint ? 'hint-row' : ''} ${
                        activePane === 'bank' && focusBankIdx === idx ? 'focused-row' : ''
                      }`}
                      onClick={() => {
                        setFocusBankIdx(idx);
                        if (!isResolved) toggleBank(b.id);
                      }}
                    >
                      <td>
                        <input
                          type="checkbox"
                          checked={isSel}
                          disabled={isResolved}
                          onChange={() => toggleBank(b.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </td>
                      <td className="mono" style={{ fontWeight: 600, color: 'var(--bank-ink)', fontSize: 12 }}>
                        {b.id}
                      </td>
                      <td className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                        {formatShortDate(b.date)}
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{b.text}</div>
                        {b.mapped_who && b.mapped_who !== b.entity && (
                          <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>→ {b.mapped_who}</div>
                        )}
                      </td>
                      <td className="num" style={{ fontWeight: 600 }}>
                        {formatMoney(b.amount_cents)}
                      </td>
                      <td>
                        {m ? (
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ padding: '2px 7px', fontSize: 11 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onUnmatch(m.id);
                            }}
                            title="Take match apart"
                          >
                            <Unlink2 size={11} />
                            <span>Unmatch</span>
                          </button>
                        ) : bo ? (
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ padding: '2px 7px', fontSize: 11 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onReopenBankOnly(b.id);
                            }}
                          >
                            Re-open
                          </button>
                        ) : (
                          <span className="badge badge-ochre">Open</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {visibleBank.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--ink-muted)' }}>
                      No matching bank lines in this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right Pane: Bindery Books */}
        <section
          className="wb-pane"
          onClick={() => setActivePane('books')}
          style={activePane === 'books' ? { borderColor: 'var(--book-ink)' } : undefined}
        >
          <div className="wb-pane-head book-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <strong style={{ color: 'var(--book-ink)', fontSize: 13.5 }}>
                Bindery Books ({visibleBooks.length})
              </strong>
              <div className="pill-group">
                <button
                  type="button"
                  className={`filter-pill ${bookFilter === 'open' ? 'active' : ''}`}
                  onClick={() => setBookFilter('open')}
                >
                  Open
                </button>
                <button
                  type="button"
                  className={`filter-pill ${bookFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setBookFilter('all')}
                >
                  All ({dataset.book_entries.length})
                </button>
              </div>
            </div>
            <div className="search-wrap">
              <Search size={13} />
              <input
                type="text"
                className="search-input"
                style={{ minWidth: 175, padding: '5px 10px 5px 28px', fontSize: 12.5 }}
                placeholder="Search book entries…"
                value={bookQuery}
                onChange={(e) => setBookQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="wb-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th style={{ width: 32 }} />
                  <th style={{ width: 64 }}>Entry</th>
                  <th style={{ width: 72 }}>Date</th>
                  <th>Who &amp; Reference</th>
                  <th className="num" style={{ width: 100 }}>Amount</th>
                  <th style={{ width: 96 }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {visibleBooks.map((e, idx) => {
                  const isSel = selectedBookIds.includes(e.id);
                  const isHint = !isSel && hintedBookIds.has(e.id);
                  const m = bookMatchMap.get(e.id);
                  const eo = state.booksOnly[e.id];
                  const isResolved = matchedBooks.has(e.id) || Boolean(eo);
                  return (
                    <tr
                      key={e.id}
                      data-wb-book={e.id}
                      className={`clickable ${isSel ? 'selected-row' : ''} ${isHint ? 'hint-row' : ''} ${
                        activePane === 'books' && focusBookIdx === idx ? 'focused-row' : ''
                      }`}
                      onClick={() => {
                        setFocusBookIdx(idx);
                        if (!isResolved) toggleBook(e.id);
                      }}
                    >
                      <td>
                        <input
                          type="checkbox"
                          checked={isSel}
                          disabled={isResolved}
                          onChange={() => toggleBook(e.id)}
                          onClick={(ev) => ev.stopPropagation()}
                        />
                      </td>
                      <td className="mono" style={{ fontWeight: 600, color: 'var(--book-ink)', fontSize: 12 }}>
                        {e.id}
                      </td>
                      <td className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                        {formatShortDate(e.date)}
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>
                          {e.who}
                          {e.reference && (
                            <span className="mono" style={{ marginLeft: 7, fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                              {e.reference}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--ink-muted)' }}>
                          {e.kind} · {e.entered_by}
                          {e.note ? ` · ${e.note}` : ''}
                        </div>
                      </td>
                      <td className="num" style={{ fontWeight: 600 }}>
                        {formatMoney(e.amount_cents)}
                      </td>
                      <td>
                        {m ? (
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ padding: '2px 7px', fontSize: 11 }}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              onUnmatch(m.id);
                            }}
                          >
                            <Unlink2 size={11} />
                            <span>Unmatch</span>
                          </button>
                        ) : eo ? (
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ padding: '2px 7px', fontSize: 11 }}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              onReopenBookOnly(e.id);
                            }}
                          >
                            Re-open
                          </button>
                        ) : (
                          <span className="badge badge-ochre">Open</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {visibleBooks.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--ink-muted)' }}>
                      No matching book entries in this filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Persistent Live-Math Match Bar */}
      <div className="match-bar" data-workbench-bar="true">
        <div className="match-bar-math">
          <div className="match-bar-pill">
            <span className="match-bar-label">Bank ({selBankRows.length})</span>
            <span className="match-bar-val">{formatMoney(bankSum)}</span>
          </div>
          <span style={{ color: '#78716c', fontSize: 18 }}>−</span>
          <div className="match-bar-pill">
            <span className="match-bar-label">Books ({selBookRows.length})</span>
            <span className="match-bar-val">{formatMoney(bookSum)}</span>
          </div>
          <span style={{ color: '#78716c', fontSize: 18 }}>=</span>
          <div
            data-workbench-diff={diff}
            className={`match-bar-diff ${diff === 0 && (selBankRows.length > 0 || selBookRows.length > 0) ? 'zero' : 'nonzero'}`}
          >
            {selBankRows.length === 0 && selBookRows.length === 0
              ? 'Select lines on either side'
              : `Diff ${formatMoney(diff, { signed: true })}`}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {(selBankRows.length > 0 || selBookRows.length > 0) && (
            <>
              <input
                type="text"
                className="match-bar-input"
                placeholder={defaultReason || 'Reason for match or adjustment…'}
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
              />
              {selBankRows.length > 0 && selBookRows.length > 0 && (
                <button
                  type="button"
                  data-action="wb-match"
                  className="btn btn-primary"
                  onClick={handleConfirmMatch}
                >
                  <Check size={15} />
                  <span>
                    Match {selBankRows.length} ↔ {selBookRows.length}
                  </span>
                </button>
              )}
              {selBankRows.length > 0 && selBookRows.length === 0 && (
                <button
                  type="button"
                  className="btn btn-ochre"
                  onClick={() => {
                    onMarkBankOnly(selectedBankIds, reasonInput.trim() || defaultReason);
                    setReasonInput('');
                  }}
                >
                  <span>Mark Bank-Only ({selBankRows.length})</span>
                </button>
              )}
              {selBookRows.length > 0 && selBankRows.length === 0 && (
                <button
                  type="button"
                  className="btn btn-ochre"
                  onClick={() => {
                    onMarkBooksOnly(selectedBookIds, reasonInput.trim() || defaultReason);
                    setReasonInput('');
                  }}
                >
                  <span>Mark Books-Only ({selBookRows.length})</span>
                </button>
              )}
              <button
                type="button"
                className="icon-btn"
                style={{ background: 'rgba(255,255,255,0.1)', color: '#faf8f4', borderColor: 'rgba(255,255,255,0.2)' }}
                onClick={() => {
                  onChangeBankSelection([]);
                  onChangeBookSelection([]);
                  setReasonInput('');
                }}
                title="Clear selection (Esc)"
              >
                <X size={14} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
