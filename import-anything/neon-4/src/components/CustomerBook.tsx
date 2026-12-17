import React, { useMemo, useState } from 'react';
import { BookOpen, Search, Upload } from 'lucide-react';
import type { Customer } from '../types.ts';
import { formatCents, formatFriendlyDate } from '../api.ts';

interface CustomerBookProps {
  customers: Customer[];
  onGoImport: () => void;
}

const PAGE_SIZE = 50;

export function CustomerBook({ customers, onGoImport }: CustomerBookProps) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);

  const stats = useMemo(() => {
    let totalOwed = 0;
    let totalCredit = 0;
    let mayEmailCount = 0;
    for (const c of customers) {
      if (c.owesCents !== null) {
        if (c.owesCents > 0) totalOwed += c.owesCents;
        else if (c.owesCents < 0) totalCredit += Math.abs(c.owesCents);
      }
      if (c.mayEmail) mayEmailCount++;
    }
    return { totalOwed, totalCredit, mayEmailCount };
  }, [customers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        (c.city && c.city.toLowerCase().includes(q)) ||
        (c.street && c.street.toLowerCase().includes(q)) ||
        Object.values(c.extra).some((v) => v.toLowerCase().includes(q)),
    );
  }, [customers, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const slice = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Customer book</h1>
          <p className="page-sub">
            Every customer currently in Foxglove — clean names, normalized dates, exact balances, and every extra detail kept.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onGoImport}>
          <Upload size={16} />
          Import a file
        </button>
      </div>

      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-label">Customers in book</div>
          <div className="metric-value" data-film="book-total-count">
            {customers.length.toLocaleString()}
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Total owed to shop</div>
          <div className="metric-value">
            ${(stats.totalOwed / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">Customer credits</div>
          <div className="metric-value sage">
            ${(stats.totalCredit / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div className="metric-card">
          <div className="metric-label">May email</div>
          <div className="metric-value">
            {stats.mayEmailCount.toLocaleString()}
          </div>
        </div>
      </div>

      {customers.length === 0 ? (
        <div className="empty-state">
          <BookOpen size={36} strokeWidth={1.6} />
          <h3>Your customer book is empty</h3>
          <p>Drop a customer list to see your customers and bring them into Foxglove.</p>
          <button type="button" className="btn btn-primary" style={{ marginTop: 14 }} onClick={onGoImport}>
            <Upload size={16} />
            Bring in your first file
          </button>
        </div>
      ) : (
        <div className="panel-card">
          <div className="table-toolbar">
            <span style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
              Showing <span className="num">{filtered.length.toLocaleString()}</span> of{' '}
              <span className="num">{customers.length.toLocaleString()}</span> customers
            </span>
            <div className="search-wrap">
              <Search size={15} />
              <input
                type="text"
                className="search-input"
                placeholder="Search name, email, town, notes…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
            </div>
          </div>

          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Contact</th>
                  <th>Address</th>
                  <th>Since</th>
                  <th>Balance</th>
                  <th>May email</th>
                  <th>Extra details</th>
                </tr>
              </thead>
              <tbody>
                {slice.map((c) => {
                  const bal = formatCents(c.owesCents);
                  const extras = Object.entries(c.extra);
                  return (
                    <tr key={c.id}>
                      <td>
                        <div className="cell-primary">{c.name}</div>
                      </td>
                      <td>
                        {c.email && <div className="mono" style={{ fontSize: 12.5 }}>{c.email}</div>}
                        {c.phone && <div className="cell-secondary mono">{c.phone}</div>}
                      </td>
                      <td>
                        {c.street && <div>{c.street}</div>}
                        {(c.city || c.postcode) && (
                          <div className="cell-secondary">
                            {[c.city, c.postcode].filter(Boolean).join(' ')}
                          </div>
                        )}
                        {!c.street && !c.city && !c.postcode && <span className="money-zero">—</span>}
                      </td>
                      <td className="nowrap">
                        <div>{formatFriendlyDate(c.since)}</div>
                        {c.since && <div className="cell-secondary mono" style={{ fontSize: 11 }}>{c.since}</div>}
                      </td>
                      <td className="mono nowrap">
                        {bal.kind === 'credit' ? (
                          <span className="money-credit">{bal.text}</span>
                        ) : bal.kind === 'owes' ? (
                          <span className="money-owes">{bal.text}</span>
                        ) : (
                          <span className="money-zero">{bal.text}</span>
                        )}
                      </td>
                      <td>
                        {c.mayEmail ? <span className="may-yes">Yes</span> : <span className="may-no">No</span>}
                      </td>
                      <td>
                        {extras.length > 0 ? (
                          <div className="extra-tags">
                            {extras.map(([k, v]) => (
                              <span key={k} className="extra-tag">
                                <b>{k}:</b> {v}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="money-zero">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="pagination-bar">
              <span>
                Page {safePage + 1} of {totalPages}
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
