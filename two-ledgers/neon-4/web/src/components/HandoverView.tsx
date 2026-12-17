import React, { useMemo, useState } from 'react';
import { Copy, Download, Printer, ShieldAlert, Check } from 'lucide-react';
import type {
  BankLine,
  BookEntry,
  BridgeModel,
  DrawerInspection,
  LedgerDataset,
  WorkspaceState,
} from '../types';
import { buildLiveStrictExport, getUsedSets } from '../lib/reconcileState';
import { formatCategoryLabel, formatMoney, formatMoneyPlain } from '../lib/format';

interface HandoverViewProps {
  dataset: LedgerDataset;
  state: WorkspaceState;
  bridge: BridgeModel;
  bankById: Map<string, BankLine>;
  bookById: Map<string, BookEntry>;
  onInspect: (insp: DrawerInspection) => void;
  onGoToOwner: () => void;
}

export const HandoverView: React.FC<HandoverViewProps> = ({
  dataset,
  state,
  bridge,
  bankById,
  bookById,
  onInspect,
  onGoToOwner,
}) => {
  const [includeOwnerNote, setIncludeOwnerNote] = useState(true);
  const [showAllMatches, setShowAllMatches] = useState(false);
  const [copied, setCopied] = useState(false);

  const { matchedBank, matchedBooks } = useMemo(() => getUsedSets(state), [state]);

  const unmatchedBankRows = useMemo(
    () => dataset.bank_lines.filter((b) => !matchedBank.has(b.id)),
    [dataset.bank_lines, matchedBank]
  );

  const unmatchedBookRows = useMemo(
    () => dataset.book_entries.filter((e) => !matchedBooks.has(e.id)),
    [dataset.book_entries, matchedBooks]
  );

  const nonZeroMatches = useMemo(
    () => state.matches.filter((m) => m.difference_cents !== 0),
    [state.matches]
  );

  const downloadJson = () => {
    const data = buildLiveStrictExport(dataset, state);
    const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tern-street-bindery-${dataset.year}-matches.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadCsv = () => {
    const lines = ['Section,Bank IDs,Book IDs,Date,Description,Difference,Reason'];
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    for (const m of state.matches) {
      const b0 = bankById.get(m.bank[0]);
      lines.push(
        [
          'MATCHED',
          m.bank.join(';'),
          m.books.join(';'),
          b0?.date ?? '',
          formatCategoryLabel(m.category),
          formatMoneyPlain(m.difference_cents),
          m.why,
        ]
          .map(esc)
          .join(',')
      );
    }
    for (const b of unmatchedBankRows) {
      const d = state.bankOnly[b.id];
      lines.push(
        [
          'ONLY_IN_BANK',
          b.id,
          '',
          b.date,
          b.text,
          formatMoneyPlain(b.amount_cents),
          d?.why ?? 'Still open in reconciliation queue',
        ]
          .map(esc)
          .join(',')
      );
    }
    for (const e of unmatchedBookRows) {
      const d = state.booksOnly[e.id];
      lines.push(
        [
          'ONLY_IN_BOOKS',
          '',
          e.id,
          e.date,
          `${e.who} ${e.reference}`,
          formatMoneyPlain(-e.amount_cents),
          d?.why ?? 'Still open in reconciliation queue',
        ]
          .map(esc)
          .join(',')
      );
    }
    const blob = new Blob([lines.join('\n') + '\n'], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tern-street-bindery-${dataset.year}-handover.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copySummary = () => {
    const text = [
      `TERN STREET BINDERY — ${dataset.year} BANK RECONCILIATION HANDOVER`,
      `Bank Closing: ${formatMoney(bridge.bankClosing)} | Books Closing: ${formatMoney(bridge.booksClosing)}`,
      `Adjusted Bank Balance: ${formatMoney(bridge.adjustedBank)} | Adjusted Books Balance: ${formatMoney(bridge.adjustedBooks)}`,
      `Matched Groups: ${state.matches.length} | Only in Bank: ${unmatchedBankRows.length} | Only in Books: ${unmatchedBookRows.length}`,
      '',
      'BOOK ADJUSTMENTS:',
      ...bridge.bookAdjustments.map(
        (a) => `  - ${a.label}: ${formatMoney(a.amount_cents, { signed: true })} (${a.sublabel})`
      ),
      ...(includeOwnerNote && dataset.tell_the_owner_rich.length > 0
        ? [
            '',
            'CONFIDENTIAL OWNER NOTE:',
            ...dataset.tell_the_owner_rich.map((t) => `  ! ${t.title} — ${t.why}`),
          ]
        : []),
    ].join('\n');
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="view-scroll">
      <div className="page-header no-print">
        <div>
          <h2 className="page-title">Accountant Handover</h2>
          <p className="page-desc">
            Self-contained reconciliation pack for {dataset.year} — everything matched, every adjusting
            entry required in the books, every timing item, and why.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="btn" onClick={copySummary}>
            {copied ? <Check size={14} color="var(--teal)" /> : <Copy size={14} />}
            <span>{copied ? 'Copied' : 'Copy Brief'}</span>
          </button>
          <button type="button" className="btn" onClick={downloadCsv}>
            <Download size={14} />
            <span>Export CSV</span>
          </button>
          <button type="button" className="btn" onClick={downloadJson}>
            <Download size={14} />
            <span>matches.json</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={() => window.print()}>
            <Printer size={14} />
            <span>Print Pack</span>
          </button>
        </div>
      </div>

      <article className="handover-sheet">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 20 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--teal)' }}>
              Tern Street Bindery · Annual Bank Reconciliation Pack
            </div>
            <h1 className="serif" style={{ margin: '6px 0 4px', fontSize: 30 }}>
              Year Ended December 31, {dataset.year}
            </h1>
            <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
              Prepared by Orla · {dataset.summary.bank_count} bank statement lines &amp; {dataset.summary.books_count} bindery book entries
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Adjusted Cash Balance
            </div>
            <div className="mono" style={{ fontSize: 24, fontWeight: 700, color: 'var(--teal)' }}>
              {formatMoney(bridge.adjustedBank)}
            </div>
            <div style={{ fontSize: 12, color: bridge.isBalanced ? 'var(--teal)' : 'var(--ochre)' }}>
              {bridge.isBalanced
                ? 'Balanced · $0.00 unexplained'
                : `${bridge.openBankIds.length + bridge.openBookIds.length} lines still open (${formatMoney(bridge.unresolvedGap, { signed: true })})`}
            </div>
          </div>
        </div>

        {/* 1. Executive Summary Table */}
        <div className="handover-section">
          <h2 className="handover-h2">1. Reconciliation Summary &amp; Adjusting Entries Required</h2>
          <p style={{ fontSize: 13, color: 'var(--ink-secondary)', margin: '0 0 14px' }}>
            Opening bank balance ({formatMoney(bridge.bankOpening)}) less {bridge.priorYearCheckIds.length}{' '}
            prior-year outstanding checks ({formatMoney(bridge.priorYearChecks)}) agrees to opening books
            balance ({formatMoney(bridge.booksOpening)}). The following entries adjust the unadjusted books
            closing balance ({formatMoney(bridge.booksClosing)}) to reconciled cash:
          </p>

          <table className="ledger-table">
            <thead>
              <tr>
                <th>Adjustment / Reconciling Category</th>
                <th>Explanation &amp; Action for Accountant</th>
                <th className="num" style={{ width: 70 }}>Lines</th>
                <th className="num" style={{ width: 120 }}>Book Impact</th>
              </tr>
            </thead>
            <tbody>
              {bridge.bookAdjustments.map((adj) => (
                <tr
                  key={adj.id}
                  className="clickable"
                  onClick={() =>
                    onInspect({
                      title: adj.label,
                      subtitle: adj.sublabel,
                      bankIds: adj.bankIds,
                      bookIds: adj.bookIds,
                    })
                  }
                >
                  <td style={{ fontWeight: 600 }}>{adj.label}</td>
                  <td style={{ color: 'var(--ink-secondary)' }}>{adj.sublabel}</td>
                  <td className="num">{adj.count}</td>
                  <td
                    className="num"
                    style={{ fontWeight: 600, color: adj.amount_cents >= 0 ? 'var(--teal)' : 'var(--crimson)' }}
                  >
                    {formatMoney(adj.amount_cents, { signed: true })}
                  </td>
                </tr>
              ))}
              {bridge.timingItems.map((t) => (
                <tr
                  key={t.id}
                  className="clickable"
                  onClick={() =>
                    onInspect({
                      title: t.label,
                      subtitle: t.sublabel,
                      bankIds: t.bankIds,
                      bookIds: t.bookIds,
                    })
                  }
                >
                  <td style={{ fontWeight: 600 }}>{t.label} (Bank Timing)</td>
                  <td style={{ color: 'var(--ink-secondary)' }}>{t.sublabel} — no book journal needed</td>
                  <td className="num">{t.count}</td>
                  <td className="num" style={{ color: 'var(--ink-muted)' }}>
                    {formatMoney(t.amount_cents, { signed: true })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 2. Unmatched / Bank-Only & Books-Only Register */}
        <div className="handover-section">
          <h2 className="handover-h2">
            2. Items on Only One Side ({unmatchedBankRows.length} Bank-Only · {unmatchedBookRows.length} Books-Only)
          </h2>
          <table className="ledger-table">
            <thead>
              <tr>
                <th style={{ width: 88 }}>Side / ID</th>
                <th style={{ width: 92 }}>Date</th>
                <th style={{ width: 220 }}>Party / Text</th>
                <th className="num" style={{ width: 105 }}>Amount</th>
                <th>Disposition &amp; Why</th>
              </tr>
            </thead>
            <tbody>
              {unmatchedBankRows.map((b) => {
                const d = state.bankOnly[b.id];
                return (
                  <tr key={b.id}>
                    <td>
                      <span className="badge badge-bank mono">{b.id}</span>
                    </td>
                    <td className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{b.date}</td>
                    <td style={{ fontWeight: 500 }}>{b.text}</td>
                    <td className="num" style={{ fontWeight: 600 }}>{formatMoney(b.amount_cents)}</td>
                    <td style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                      {d ? d.why : <span style={{ color: 'var(--ochre)' }}>Pending Orla’s review</span>}
                    </td>
                  </tr>
                );
              })}
              {unmatchedBookRows.map((e) => {
                const d = state.booksOnly[e.id];
                return (
                  <tr key={e.id}>
                    <td>
                      <span className="badge badge-book mono">{e.id}</span>
                    </td>
                    <td className="mono" style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{e.date}</td>
                    <td style={{ fontWeight: 500 }}>
                      {e.who} {e.reference && <span className="mono" style={{ fontSize: 11.5 }}>{e.reference}</span>}
                    </td>
                    <td className="num" style={{ fontWeight: 600 }}>{formatMoney(e.amount_cents)}</td>
                    <td style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                      {d ? d.why : <span style={{ color: 'var(--ochre)' }}>Pending Orla’s review</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 3. Matched Groups With Differences + Full Register Toggle */}
        <div className="handover-section">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <h2 className="handover-h2" style={{ margin: 0 }}>
              3. Matched Register ({state.matches.length} Groups · {nonZeroMatches.length} With Fee/Typo Differences)
            </h2>
            <button
              type="button"
              className="btn btn-sm no-print"
              onClick={() => setShowAllMatches((v) => !v)}
            >
              {showAllMatches ? 'Show Differences Only' : `Expand All ${state.matches.length} Matches`}
            </button>
          </div>
          <table className="ledger-table">
            <thead>
              <tr>
                <th style={{ width: 130 }}>Bank</th>
                <th style={{ width: 145 }}>Books</th>
                <th className="num" style={{ width: 95 }}>Diff</th>
                <th>Explanation</th>
              </tr>
            </thead>
            <tbody>
              {(showAllMatches ? state.matches : nonZeroMatches).map((m) => (
                <tr
                  key={m.id}
                  className="clickable"
                  onClick={() =>
                    onInspect({
                      title: `${formatCategoryLabel(m.category)} (${m.bank[0]})`,
                      subtitle: m.why,
                      bankIds: m.bank,
                      bookIds: m.books,
                    })
                  }
                >
                  <td className="mono" style={{ fontSize: 12, color: 'var(--bank-ink)' }}>
                    {m.bank.join(', ')}
                  </td>
                  <td className="mono" style={{ fontSize: 12, color: 'var(--book-ink)' }}>
                    {m.books.length > 3 ? `${m.books[0]}… (${m.books.length})` : m.books.join(', ')}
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
                  <td style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>{m.why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 4. Confidential Owner Note */}
        {dataset.tell_the_owner_rich.length > 0 && (
          <div className="handover-section">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <h2 className="handover-h2" style={{ margin: 0, color: 'var(--crimson)' }}>
                4. Confidential Appendix — For the Owner
              </h2>
              <label className="no-print" style={{ fontSize: 12.5, display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={includeOwnerNote}
                  onChange={(e) => setIncludeOwnerNote(e.target.checked)}
                />
                Include in printed handover
              </label>
            </div>
            {includeOwnerNote &&
              dataset.tell_the_owner_rich.map((f, idx) => (
                <div
                  key={idx}
                  style={{
                    background: 'var(--crimson-soft)',
                    border: '1px solid var(--crimson-border)',
                    borderLeft: '4px solid var(--crimson)',
                    borderRadius: 8,
                    padding: '14px 18px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <strong style={{ color: 'var(--crimson-deep)', fontSize: 15, display: 'flex', alignItems: 'center', gap: 7 }}>
                      <ShieldAlert size={16} />
                      {f.title}
                    </strong>
                    <button type="button" className="btn btn-sm no-print" onClick={onGoToOwner}>
                      Open Full Evidence
                    </button>
                  </div>
                  <p style={{ margin: '8px 0 8px', fontSize: 13, color: 'var(--ink)' }}>{f.why}</p>
                  <div className="mono" style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                    Bank: {f.bank.join(', ')} · Books: {f.books.join(', ')}
                  </div>
                </div>
              ))}
          </div>
        )}
      </article>
    </div>
  );
};
