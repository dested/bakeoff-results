import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Search,
  Unlink2,
} from 'lucide-react';
import type { BankLine, BookEntry, MatchGroup } from '../types';
import { formatCategoryLabel, formatMoney, formatShortDate } from '../lib/format';
import { audio } from '../lib/audio';

interface AutoMatchedViewProps {
  matches: MatchGroup[];
  bankById: Map<string, BankLine>;
  bookById: Map<string, BookEntry>;
  onToggleVerify: (matchIds: string[], verified: boolean) => void;
  onUnmatch: (matchId: string) => void;
}

const PAGE_SIZE = 25;

export const AutoMatchedView: React.FC<AutoMatchedViewProps> = ({
  matches,
  bankById,
  bookById,
  onToggleVerify,
  onUnmatch,
}) => {
  const [catFilter, setCatFilter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c = {
      all: matches.length,
      cardpoint: 0,
      check_deposit: 0,
      multi: 0,
      installments: 0,
      intl_wire: 0,
      check: 0,
      alias: 0,
      manual: 0,
      verified: 0,
    };
    for (const m of matches) {
      if (m.category === 'cardpoint') c.cardpoint++;
      if (m.category === 'check_deposit') c.check_deposit++;
      if (m.category === 'multi_invoice' || m.category === 'multi_bill') c.multi++;
      if (m.category === 'installments') c.installments++;
      if (m.category === 'intl_wire') c.intl_wire++;
      if (m.category === 'check') c.check++;
      if (m.why.includes('parent/alias')) c.alias++;
      if (m.source !== 'auto') c.manual++;
      if (m.verified) c.verified++;
    }
    return c;
  }, [matches]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return matches.filter((m) => {
      if (catFilter === 'cardpoint' && m.category !== 'cardpoint') return false;
      if (catFilter === 'check_deposit' && m.category !== 'check_deposit') return false;
      if (catFilter === 'multi' && m.category !== 'multi_invoice' && m.category !== 'multi_bill') return false;
      if (catFilter === 'installments' && m.category !== 'installments') return false;
      if (catFilter === 'intl_wire' && m.category !== 'intl_wire') return false;
      if (catFilter === 'check' && m.category !== 'check') return false;
      if (catFilter === 'alias' && !m.why.includes('parent/alias')) return false;
      if (catFilter === 'manual' && m.source === 'auto') return false;
      if (!q) return true;
      const bankText = m.bank.map((id) => bankById.get(id)?.text ?? id).join(' ').toLowerCase();
      const bookText = m.books
        .map((id) => {
          const e = bookById.get(id);
          return e ? `${e.id} ${e.who} ${e.reference}` : id;
        })
        .join(' ')
        .toLowerCase();
      return (
        bankText.includes(q) ||
        bookText.includes(q) ||
        m.why.toLowerCase().includes(q) ||
        m.bank.some((id) => id.toLowerCase().includes(q)) ||
        m.books.some((id) => id.toLowerCase().includes(q))
      );
    });
  }, [matches, catFilter, query, bankById, bookById]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageItems = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const pageAllVerified = pageItems.length > 0 && pageItems.every((m) => m.verified);

  return (
    <div className="view-scroll">
      <div className="page-header">
        <div>
          <h2 className="page-title">Auto-Matched Ledger</h2>
          <p className="page-desc">
            {matches.length} matched groups done before you even sat down — each explains why it matched.
            Expand any batch, verify a page in one click, or take any match apart immediately.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="badge badge-teal" style={{ padding: '5px 11px', fontSize: 12 }}>
            {counts.verified} / {matches.length} checked
          </span>
          <button
            type="button"
            className="btn btn-primary"
            data-action="verify-page"
            onClick={() => {
              audio.playMatchLock(true);
              onToggleVerify(
                pageItems.map((m) => m.id),
                !pageAllVerified
              );
            }}
          >
            <CheckCheck size={15} />
            <span>{pageAllVerified ? 'Uncheck Page' : `Verify Page (${pageItems.length})`}</span>
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <div className="pill-group">
          {[
            ['all', `All (${counts.all})`],
            ['cardpoint', `Cardpoint (${counts.cardpoint})`],
            ['check_deposit', `Deposits (${counts.check_deposit})`],
            ['multi', `Batches (${counts.multi})`],
            ['installments', `Installments (${counts.installments})`],
            ['alias', `Aliases (${counts.alias})`],
            ['intl_wire', `Intl Wires (${counts.intl_wire})`],
            ['check', `Checks (${counts.check})`],
            ['manual', `Your Edits (${counts.manual})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              data-match-filter={key}
              className={`filter-pill ${catFilter === key ? 'active' : ''}`}
              onClick={() => {
                setCatFilter(key);
                setPage(0);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="search-wrap">
          <Search size={14} />
          <input
            type="text"
            className="search-input"
            placeholder="Filter by vendor, invoice, B0024…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </div>
      </div>

      <div
        style={{
          background: 'var(--paper-elevated)',
          border: '1px solid var(--rule)',
          borderRadius: 10,
          overflow: 'hidden',
          boxShadow: 'var(--shadow-sm)',
        }}
      >
        <table className="ledger-table">
          <thead>
            <tr>
              <th style={{ width: 34 }} />
              <th style={{ width: 92 }}>Date</th>
              <th style={{ width: 245 }}>Bank Side</th>
              <th style={{ width: 245 }}>Books Side</th>
              <th className="num" style={{ width: 108 }}>Bank Amt</th>
              <th className="num" style={{ width: 88 }}>Diff</th>
              <th>Why Matched</th>
              <th style={{ width: 126 }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((m) => {
              const bs = m.bank.map((id) => bankById.get(id)!).filter(Boolean);
              const es = m.books.map((id) => bookById.get(id)!).filter(Boolean);
              const bSum = bs.reduce((s, b) => s + b.amount_cents, 0);
              const isOpen = expandedId === m.id;
              return (
                <React.Fragment key={m.id}>
                  <tr
                    data-match-row={m.bank[0]}
                    className="clickable"
                    style={m.verified ? { background: '#f6fbf9' } : undefined}
                    onClick={() => setExpandedId(isOpen ? null : m.id)}
                  >
                    <td>
                      {isOpen ? (
                        <ChevronDown size={15} color="var(--ink-muted)" />
                      ) : (
                        <ChevronRight size={15} color="var(--ink-muted)" />
                      )}
                    </td>
                    <td className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                      {bs[0] ? formatShortDate(bs[0].date) : '—'}
                    </td>
                    <td>
                      <div style={{ fontWeight: 500, fontSize: 13 }}>
                        <span className="mono" style={{ color: 'var(--bank-ink)', fontWeight: 600, marginRight: 6, fontSize: 11.5 }}>
                          {m.bank.length === 1 ? m.bank[0] : `${m.bank.length} lines`}
                        </span>
                        {bs[0]?.text}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500, fontSize: 13 }}>
                        <span className="mono" style={{ color: 'var(--book-ink)', fontWeight: 600, marginRight: 6, fontSize: 11.5 }}>
                          {m.books.length === 1 ? m.books[0] : `${m.books.length} entries`}
                        </span>
                        {es[0]?.who}
                        {m.books.length === 1 && es[0]?.reference ? (
                          <span className="mono" style={{ marginLeft: 5, fontSize: 11.5, color: 'var(--ink-muted)' }}>
                            {es[0].reference}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="num" style={{ fontWeight: 600 }}>
                      {formatMoney(bSum)}
                    </td>
                    <td
                      className="num"
                      style={{
                        fontWeight: 600,
                        color: m.difference_cents === 0 ? 'var(--teal)' : 'var(--ochre)',
                      }}
                    >
                      {m.difference_cents === 0 ? '$0.00' : formatMoney(m.difference_cents, { signed: true })}
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span className={`badge ${m.source === 'auto' ? 'badge-muted' : 'badge-teal'}`}>
                          {formatCategoryLabel(m.category)}
                        </span>
                        <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                          {m.why.length > 92 ? `${m.why.slice(0, 92)}…` : m.why}
                        </span>
                      </div>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <button
                          type="button"
                          className={`btn btn-sm ${m.verified ? 'btn-primary' : ''}`}
                          style={{ padding: '4px 7px' }}
                          onClick={() => {
                            audio.playSelect(!m.verified);
                            onToggleVerify([m.id], !m.verified);
                          }}
                          title="Mark checked"
                        >
                          <Check size={12} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ padding: '4px 8px' }}
                          onClick={() => onUnmatch(m.id)}
                          title="Take apart this match"
                        >
                          <Unlink2 size={12} />
                          <span>Split</span>
                        </button>
                      </div>
                    </td>
                  </tr>

                  {isOpen && (
                    <tr style={{ background: 'var(--paper)' }}>
                      <td colSpan={8} style={{ padding: '14px 18px' }}>
                        <div style={{ fontSize: 13, color: 'var(--ink)', marginBottom: 10 }}>
                          <strong>Why:</strong> {m.why}
                        </div>
                        <div className="side-compare-grid">
                          <div className="ledger-box bank-box">
                            <div className="ledger-box-head">
                              <span>Bank ({bs.length})</span>
                              <span className="num">{formatMoney(bSum)}</span>
                            </div>
                            {bs.map((b) => (
                              <div key={b.id} className="ledger-line-item" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                                <span>
                                  <strong className="mono" style={{ color: 'var(--bank-ink)', marginRight: 7 }}>{b.id}</strong>
                                  <span className="mono" style={{ color: 'var(--ink-muted)', marginRight: 7 }}>{b.date}</span>
                                  {b.text}
                                </span>
                                <span className="num" style={{ fontWeight: 600 }}>{formatMoney(b.amount_cents)}</span>
                              </div>
                            ))}
                          </div>
                          <div className="ledger-box book-box">
                            <div className="ledger-box-head">
                              <span>Books ({es.length})</span>
                              <span className="num">
                                {formatMoney(es.reduce((s, e) => s + e.amount_cents, 0))}
                              </span>
                            </div>
                            {es.map((e) => (
                              <div key={e.id} className="ledger-line-item" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                                <span>
                                  <strong className="mono" style={{ color: 'var(--book-ink)', marginRight: 7 }}>{e.id}</strong>
                                  <span className="mono" style={{ color: 'var(--ink-muted)', marginRight: 7 }}>{e.date}</span>
                                  {e.who} {e.reference} ({e.kind}, by {e.entered_by})
                                </span>
                                <span className="num" style={{ fontWeight: 600 }}>{formatMoney(e.amount_cents)}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 }}>
        <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
          Showing {filtered.length === 0 ? 0 : safePage * PAGE_SIZE + 1}–
          {Math.min(filtered.length, (safePage + 1) * PAGE_SIZE)} of {filtered.length} matched groups
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn btn-sm"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            Previous
          </button>
          <span className="mono" style={{ fontSize: 12 }}>
            Page {safePage + 1} / {pageCount}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            disabled={safePage >= pageCount - 1}
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
};
