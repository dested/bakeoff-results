import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Columns3,
  FileSpreadsheet,
  GitMerge,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wand2,
} from 'lucide-react';
import type {
  ColumnField,
  ColumnInfo,
  CustomerEditableField,
  ImportDetail,
  ProblemGroup,
  RowOutcome,
} from '../types.ts';
import { formatCents, formatFriendlyDate } from '../api.ts';

export type WorkspaceTab = 'customers' | 'columns' | 'waiting' | 'duplicates' | 'skipped';

interface ImportWorkspaceProps {
  detail: ImportDetail;
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  lastReceipt: { kind: 'commit'; added: number; changed: number; waiting: number; bookCount: number } | { kind: 'undo'; removed: number; restored: number; bookCount: number } | null;
  busy: boolean;
  committing: boolean;
  onUpdateColumn: (index: number, patch: { field?: ColumnField; heading?: string; inverted?: boolean }) => Promise<void>;
  onPatchRow: (line: number, fields: Record<string, string | null>) => Promise<boolean>;
  onBatchFix: (payload: {
    lines: number[];
    field: CustomerEditableField;
    kind: 'replace_substring' | 'append_suffix' | 'set_value' | 'clear_field';
    find?: string;
    replace?: string;
    value?: string;
  }) => Promise<void>;
  onCommit: () => Promise<void>;
  onUndo: () => Promise<void>;
  onOpenNewFile: () => void;
  onGoBook: () => void;
}

const COLUMN_FIELD_OPTIONS: Array<{ value: ColumnField; label: string }> = [
  { value: 'name', label: 'Full name' },
  { value: 'firstName', label: 'First name' },
  { value: 'lastName', label: 'Last name' },
  { value: 'email', label: 'Email address' },
  { value: 'phone', label: 'Phone number' },
  { value: 'street', label: 'Street address' },
  { value: 'city', label: 'City / Town' },
  { value: 'postcode', label: 'Postcode / ZIP' },
  { value: 'address', label: 'Full address (auto-split)' },
  { value: 'since', label: 'Customer since' },
  { value: 'owesCents', label: 'Balance owed' },
  { value: 'mayEmail', label: 'May email' },
  { value: 'extra', label: 'Keep as extra detail' },
];

const PAGE_SIZE = 50;

export function ImportWorkspace({
  detail,
  activeTab,
  onTabChange,
  lastReceipt,
  busy,
  committing,
  onUpdateColumn,
  onPatchRow,
  onBatchFix,
  onCommit,
  onUndo,
  onOpenNewFile,
  onGoBook,
}: ImportWorkspaceProps) {
  const [filter, setFilter] = useState<'all' | 'ready' | 'waiting' | 'joined' | 'committed'>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [confirmUndo, setConfirmUndo] = useState(false);

  // Reset pagination when file or filter changes
  useEffect(() => {
    setPage(0);
  }, [detail.id, filter, query]);

  const rec = detail.reconciliation;
  const total = Math.max(1, rec.totalRows);
  const canCommit = detail.status !== 'undone' && rec.readyRowsCount > 0;
  const canUndo = detail.status !== 'undone' && detail.undoPreview !== null;

  const filteredPreview = useMemo(() => {
    const q = query.trim().toLowerCase();
    return detail.previewRows.filter((row) => {
      if (filter === 'waiting' && row.outcome !== 'waiting') return false;
      if (filter === 'committed' && row.outcome !== 'committed') return false;
      if (filter === 'joined' && row.outcome !== 'will_join_in_file') return false;
      if (
        filter === 'ready' &&
        row.outcome !== 'will_add' &&
        row.outcome !== 'will_update' &&
        row.outcome !== 'will_join_in_file' &&
        row.outcome !== 'will_unchanged'
      ) {
        return false;
      }
      if (!q) return true;
      const d = row.data;
      return (
        (d.name && d.name.toLowerCase().includes(q)) ||
        (d.email && d.email.toLowerCase().includes(q)) ||
        (d.phone && d.phone.toLowerCase().includes(q)) ||
        (d.city && d.city.toLowerCase().includes(q)) ||
        (d.street && d.street.toLowerCase().includes(q)) ||
        String(row.line).includes(q) ||
        Object.values(d.extra).some((v) => v.toLowerCase().includes(q))
      );
    });
  }, [detail.previewRows, filter, query]);

  const totalPages = Math.max(1, Math.ceil(filteredPreview.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = filteredPreview.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  // Build equation segments so user sees every row adds up cleanly!
  const equationParts: Array<{ key: string; count: number; label: string; color: string; onClick: () => void }> = [];
  if (rec.alreadyCommitted > 0) {
    equationParts.push({
      key: 'committed',
      count: rec.alreadyCommitted,
      label: 'in book',
      color: '#1e7a53',
      onClick: () => { onTabChange('customers'); setFilter('committed'); },
    });
  }
  if (rec.readyToAdd > 0) {
    equationParts.push({
      key: 'ready',
      count: rec.readyToAdd,
      label: rec.alreadyCommitted > 0 ? 'fixed & ready' : 'ready to add',
      color: '#3b9b6d',
      onClick: () => { onTabChange('customers'); setFilter('ready'); },
    });
  }
  if (rec.readyToUpdate > 0) {
    equationParts.push({
      key: 'update',
      count: rec.readyToUpdate,
      label: 'updating existing',
      color: 'var(--teal)',
      onClick: () => { onTabChange('customers'); setFilter('ready'); },
    });
  }
  if (rec.joinedInFile > 0) {
    equationParts.push({
      key: 'joined',
      count: rec.joinedInFile,
      label: 'duplicates joined',
      color: 'var(--indigo)',
      onClick: () => onTabChange('duplicates'),
    });
  }
  if (rec.alreadyUpToDate > 0) {
    equationParts.push({
      key: 'unchanged',
      count: rec.alreadyUpToDate,
      label: 'already in book',
      color: '#9b9387',
      onClick: () => { onTabChange('customers'); setFilter('ready'); },
    });
  }
  if (rec.waitingCount > 0) {
    equationParts.push({
      key: 'waiting',
      count: rec.waitingCount,
      label: 'waiting',
      color: '#d97706',
      onClick: () => onTabChange('waiting'),
    });
  }

  // Plain-English "what will happen" sentence
  const previewSentence = (() => {
    if (detail.status === 'undone') {
      return <>This import was taken back. Nothing from this file is in your book.</>;
    }
    if (canCommit) {
      const actionNoun = rec.alreadyCommitted > 0 ? 'newly fixed' : 'ready';
      return (
        <>
          Your book will go from <strong className="num">{rec.bookBefore.toLocaleString()}</strong> to{' '}
          <strong className="num">{rec.bookAfter.toLocaleString()}</strong> customers
          {rec.readyToUpdate > 0 && (
            <> (<strong className="num">{rec.readyToUpdate.toLocaleString()}</strong> existing updated)</>
          )}
          {rec.joinedInFile > 0 && (
            <> · <strong className="num">{rec.joinedInFile.toLocaleString()}</strong> duplicates combined</>
          )}
          {rec.waitingCount > 0 ? (
            <>
              . <strong className="num">{rec.waitingCount.toLocaleString()}</strong> waiting{' '}
              {rec.waitingCount === 1 ? 'row stays' : 'rows stay'} here until you fix{' '}
              {rec.waitingCount === 1 ? 'it' : 'them'}.
            </>
          ) : (
            <> — every {actionNoun} row is clean and accounted for.</>
          )}
        </>
      );
    }
    if (rec.waitingCount > 0) {
      return (
        <>
          <strong className="num">{rec.alreadyCommitted.toLocaleString()}</strong> rows are safely in your book. Fix{' '}
          <strong className="num">{rec.waitingCount.toLocaleString()}</strong> waiting{' '}
          {rec.waitingCount === 1 ? 'row' : 'rows'} in the Waiting tab whenever you’re ready.
        </>
      );
    }
    return (
      <>
        All <strong className="num">{rec.totalRows.toLocaleString()}</strong> customer rows from this file are safely in your book.
      </>
    );
  })();

  const commitButtonLabel = (() => {
    if (rec.alreadyCommitted > 0 && rec.readyToAdd > 0) {
      return `Bring in ${rec.readyToAdd.toLocaleString()} fixed ${rec.readyToAdd === 1 ? 'customer' : 'customers'}`;
    }
    if (rec.readyToAdd > 0) {
      return `Bring in ${rec.readyToAdd.toLocaleString()} ready ${rec.readyToAdd === 1 ? 'customer' : 'customers'}`;
    }
    if (rec.readyToUpdate > 0) {
      return `Update ${rec.readyToUpdate.toLocaleString()} existing ${rec.readyToUpdate === 1 ? 'customer' : 'customers'}`;
    }
    return `Confirm ${rec.readyRowsCount.toLocaleString()} matched rows`;
  })();

  return (
    <div className="workspace">
      {/* ==================== TOP SUMMARY & RECONCILIATION CARD ==================== */}
      <div className="summary-card">
        <div className="summary-top">
          <div className="file-identity">
            <div className="file-title-row">
              <FileSpreadsheet size={22} style={{ color: 'var(--plum)' }} />
              <h1 className="file-title">{detail.filename}</h1>
              <span className={`status-pill ${detail.status}`}>
                {detail.status === 'pending'
                  ? 'Preview — nothing in book yet'
                  : detail.status === 'partial'
                    ? 'Partially imported'
                    : detail.status === 'committed'
                      ? 'All imported'
                      : 'Taken back (undone)'}
              </span>
            </div>

            {detail.autoNotes.length > 0 && (
              <div className="auto-notes-row">
                {detail.autoNotes.map((n) => (
                  <span key={n.id} className="auto-note-chip" title={n.detail}>
                    <Sparkles size={12} />
                    {n.label}
                  </span>
                ))}
              </div>
            )}
          </div>

          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenNewFile}>
            <Upload size={14} />
            Different file
          </button>
        </div>

        {/* Reconciliation Bar */}
        <div className="reconcile-box">
          <div className="reconcile-bar" aria-label="Row breakdown">
            {rec.alreadyCommitted > 0 && (
              <div className="reconcile-seg committed" style={{ width: `${(rec.alreadyCommitted / total) * 100}%` }} />
            )}
            {rec.readyToAdd > 0 && (
              <div className="reconcile-seg ready" style={{ width: `${(rec.readyToAdd / total) * 100}%` }} />
            )}
            {rec.readyToUpdate > 0 && (
              <div className="reconcile-seg update" style={{ width: `${(rec.readyToUpdate / total) * 100}%` }} />
            )}
            {rec.joinedInFile > 0 && (
              <div className="reconcile-seg joined" style={{ width: `${(rec.joinedInFile / total) * 100}%` }} />
            )}
            {rec.alreadyUpToDate > 0 && (
              <div className="reconcile-seg unchanged" style={{ width: `${(rec.alreadyUpToDate / total) * 100}%` }} />
            )}
            {rec.waitingCount > 0 && (
              <div className="reconcile-seg waiting" style={{ width: `${(rec.waitingCount / total) * 100}%` }} />
            )}
          </div>

          <div className="reconcile-equation">
            <div className="reconcile-parts">
              {equationParts.map((part, idx) => (
                <React.Fragment key={part.key}>
                  {idx > 0 && <span className="eq-op">+</span>}
                  <button type="button" className="eq-chip" onClick={part.onClick}>
                    <span className="eq-dot" style={{ background: part.color }} />
                    <span className="mono">{part.count.toLocaleString()}</span>
                    <span>{part.label}</span>
                  </button>
                </React.Fragment>
              ))}
            </div>
            <div className="eq-total">
              <span className="eq-op">=</span>
              <span className="mono">{rec.totalRows.toLocaleString()}</span>
              <span>customer rows in file</span>
            </div>
          </div>
        </div>

        {/* Action Strip */}
        <div className="action-strip">
          <p className="action-preview-text">{previewSentence}</p>
          <div className="action-buttons">
            {canUndo && !confirmUndo && (
              <button
                type="button"
                data-film="workspace-undo-btn"
                className="btn btn-danger-outline"
                disabled={busy}
                onClick={() => setConfirmUndo(true)}
              >
                <RotateCcw size={15} />
                Take this import back
              </button>
            )}
            {canCommit && (
              <button
                type="button"
                data-film="commit-btn"
                className="btn btn-primary btn-lg"
                disabled={busy || committing}
                onClick={onCommit}
              >
                <Check size={18} strokeWidth={2.5} />
                {committing ? 'Importing…' : commitButtonLabel}
              </button>
            )}
            {!canCommit && rec.waitingCount > 0 && activeTab !== 'waiting' && detail.status !== 'undone' && (
              <button
                type="button"
                className="btn btn-amber btn-lg"
                onClick={() => onTabChange('waiting')}
              >
                <AlertTriangle size={17} />
                Fix {rec.waitingCount.toLocaleString()} waiting {rec.waitingCount === 1 ? 'row' : 'rows'}
              </button>
            )}
            {!canCommit && rec.waitingCount === 0 && detail.status === 'committed' && (
              <button type="button" className="btn btn-sage" onClick={onGoBook}>
                View Customer Book
                <ArrowRight size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Receipt Banner */}
        {lastReceipt && lastReceipt.kind === 'commit' && (
          <div className="receipt-banner" data-film="commit-receipt">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CheckCircle2 size={20} style={{ color: 'var(--sage)', flexShrink: 0 }} />
              <span>
                <strong>Done!</strong>{' '}
                <strong className="num">{lastReceipt.added.toLocaleString()}</strong> added,{' '}
                <strong className="num">{lastReceipt.changed.toLocaleString()}</strong> changed,{' '}
                <strong className="num">{lastReceipt.waiting.toLocaleString()}</strong> waiting. Your customer book now has{' '}
                <strong className="num">{lastReceipt.bookCount.toLocaleString()}</strong> customers.
              </span>
            </div>
            {lastReceipt.waiting > 0 && activeTab !== 'waiting' && (
              <button
                type="button"
                className="btn btn-sage btn-sm"
                onClick={() => onTabChange('waiting')}
              >
                Fix {lastReceipt.waiting} waiting →
              </button>
            )}
          </div>
        )}

        {lastReceipt && lastReceipt.kind === 'undo' && (
          <div className="receipt-banner undone">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <RotateCcw size={18} />
              <span>
                <strong>Import taken back.</strong> Removed{' '}
                <strong className="num">{lastReceipt.removed.toLocaleString()}</strong> new{' '}
                {lastReceipt.removed === 1 ? 'customer' : 'customers'}
                {lastReceipt.restored > 0 && (
                  <>
                    {' '}and restored <strong className="num">{lastReceipt.restored.toLocaleString()}</strong> changed{' '}
                    {lastReceipt.restored === 1 ? 'customer' : 'customers'}
                  </>
                )}
                . Your customer book is back to{' '}
                <strong className="num">{lastReceipt.bookCount.toLocaleString()}</strong> customers.
              </span>
            </div>
          </div>
        )}

        {/* Inline Undo Confirmation */}
        {confirmUndo && detail.undoPreview && (
          <div className="undo-confirm-box">
            <div>
              <h4>Take back “{detail.filename}”?</h4>
              <p>
                <strong>{detail.undoPreview.customersRemoved.toLocaleString()}</strong> new{' '}
                {detail.undoPreview.customersRemoved === 1 ? 'customer' : 'customers'} will be removed
                {detail.undoPreview.customersRestored > 0 && (
                  <>
                    {' '}and <strong>{detail.undoPreview.customersRestored.toLocaleString()}</strong> changed{' '}
                    {detail.undoPreview.customersRestored === 1 ? 'customer' : 'customers'} will revert
                  </>
                )}
                . Your book will go from <strong>{detail.undoPreview.bookBefore.toLocaleString()}</strong> back to{' '}
                <strong>{detail.undoPreview.bookAfter.toLocaleString()}</strong> customers.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmUndo(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={busy}
                onClick={async () => {
                  await onUndo();
                  setConfirmUndo(false);
                }}
              >
                <RotateCcw size={14} />
                Yes, undo import
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ==================== TABS ==================== */}
      <div className="tabs-bar">
        <div className="tabs-list">
          <button
            type="button"
            data-film="tab-customers"
            className={`tab-btn ${activeTab === 'customers' ? 'active' : ''}`}
            onClick={() => onTabChange('customers')}
          >
            <Users size={16} />
            <span>Your customers</span>
            <span className="tab-badge">{detail.rows.toLocaleString()}</span>
          </button>

          <button
            type="button"
            data-film="tab-columns"
            className={`tab-btn ${activeTab === 'columns' ? 'active' : ''}`}
            onClick={() => onTabChange('columns')}
          >
            <Columns3 size={16} />
            <span>Columns</span>
            <span className="tab-badge">{detail.columns.length}</span>
          </button>

          <button
            type="button"
            data-film="tab-waiting"
            className={`tab-btn ${activeTab === 'waiting' ? 'active' : ''}`}
            onClick={() => onTabChange('waiting')}
          >
            {rec.waitingCount > 0 ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
            <span>Waiting</span>
            <span className={`tab-badge ${rec.waitingCount > 0 ? 'amber' : 'sage'}`}>
              {rec.waitingCount > 0 ? rec.waitingCount.toLocaleString() : '0 ✓'}
            </span>
          </button>

          {detail.mergePairs.length > 0 && (
            <button
              type="button"
              data-film="tab-duplicates"
              className={`tab-btn ${activeTab === 'duplicates' ? 'active' : ''}`}
              onClick={() => onTabChange('duplicates')}
            >
              <GitMerge size={16} />
              <span>Duplicates joined</span>
              <span className="tab-badge">{detail.mergePairs.length}</span>
            </button>
          )}

          {detail.skipped.length > 0 && (
            <button
              type="button"
              className={`tab-btn ${activeTab === 'skipped' ? 'active' : ''}`}
              onClick={() => onTabChange('skipped')}
            >
              <span>Skipped report lines</span>
              <span className="tab-badge">{detail.skipped.length}</span>
            </button>
          )}
        </div>
      </div>

      {/* ==================== TAB 1: CUSTOMERS PREVIEW ==================== */}
      {activeTab === 'customers' && (
        <div className="panel-card">
          <div className="table-toolbar">
            <div className="filter-pills">
              <button
                type="button"
                className={`filter-pill ${filter === 'all' ? 'active' : ''}`}
                onClick={() => setFilter('all')}
              >
                All ({detail.rows.toLocaleString()})
              </button>
              {rec.readyRowsCount > 0 && (
                <button
                  type="button"
                  className={`filter-pill ${filter === 'ready' ? 'active' : ''}`}
                  onClick={() => setFilter('ready')}
                >
                  Ready ({rec.readyRowsCount.toLocaleString()})
                </button>
              )}
              {rec.alreadyCommitted > 0 && (
                <button
                  type="button"
                  className={`filter-pill ${filter === 'committed' ? 'active' : ''}`}
                  onClick={() => setFilter('committed')}
                >
                  In book ({rec.alreadyCommitted.toLocaleString()})
                </button>
              )}
              {rec.waitingCount > 0 && (
                <button
                  type="button"
                  className={`filter-pill ${filter === 'waiting' ? 'active' : ''}`}
                  onClick={() => setFilter('waiting')}
                >
                  Waiting ({rec.waitingCount.toLocaleString()})
                </button>
              )}
              {rec.joinedInFile > 0 && (
                <button
                  type="button"
                  className={`filter-pill ${filter === 'joined' ? 'active' : ''}`}
                  onClick={() => setFilter('joined')}
                >
                  Duplicates joined ({rec.joinedInFile.toLocaleString()})
                </button>
              )}
            </div>

            <div className="search-wrap">
              <Search size={15} />
              <input
                type="text"
                className="search-input"
                placeholder="Search customer, email, town, line…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th style={{ width: 70 }}>Line</th>
                  <th style={{ width: 120 }}>Status</th>
                  <th>Customer</th>
                  <th>Contact</th>
                  <th>Address</th>
                  <th>Since</th>
                  <th>Balance</th>
                  <th>Email OK</th>
                  <th>Extra details</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => {
                  const d = row.data;
                  const bal = formatCents(d.owesCents);
                  const extras = Object.entries(d.extra);
                  return (
                    <tr key={row.line} className={row.outcome === 'waiting' ? 'row-waiting' : ''}>
                      <td className="mono" style={{ color: 'var(--ink-muted)', fontSize: 12 }}>
                        #{row.line}
                      </td>
                      <td>
                        <OutcomeBadge
                          outcome={row.outcome}
                          mergedIntoLine={row.mergedIntoLine}
                          onClickWaiting={() => onTabChange('waiting')}
                        />
                      </td>
                      <td>
                        <div className="cell-primary">
                          {d.name || <span style={{ color: 'var(--amber)' }}>(missing name)</span>}
                        </div>
                        {row.repairedComma && (
                          <div className="cell-secondary" style={{ color: 'var(--sage)' }}>
                            Address comma fixed
                          </div>
                        )}
                        {row.issues.length > 0 && (
                          <div className="cell-secondary" style={{ color: 'var(--amber)', fontWeight: 500 }}>
                            {row.issues[0].reason}
                          </div>
                        )}
                      </td>
                      <td>
                        {d.email ? (
                          <div className="mono" style={{ fontSize: 12.5 }}>{d.email}</div>
                        ) : row.rawByField.email ? (
                          <div className="mono" style={{ fontSize: 12.5, color: 'var(--amber)' }}>
                            {row.rawByField.email}
                          </div>
                        ) : null}
                        {d.phone ? (
                          <div className="cell-secondary mono">{d.phone}</div>
                        ) : row.rawByField.phone ? (
                          <div className="cell-secondary mono" style={{ color: 'var(--amber)' }}>
                            {row.rawByField.phone}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        {d.street ? (
                          <div>{d.street}</div>
                        ) : row.rawByField.street ? (
                          <div style={{ color: 'var(--amber)' }}>{row.rawByField.street}</div>
                        ) : null}
                        {(d.city || d.postcode) && (
                          <div className="cell-secondary">
                            {[d.city, d.postcode].filter(Boolean).join(' ')}
                          </div>
                        )}
                        {!d.street && !d.city && !d.postcode && !row.rawByField.street && (
                          <span className="money-zero">—</span>
                        )}
                      </td>
                      <td className="nowrap">
                        {d.since ? (
                          <>
                            <div>{formatFriendlyDate(d.since)}</div>
                            <div className="cell-secondary mono" style={{ fontSize: 11 }}>{d.since}</div>
                          </>
                        ) : row.rawByField.since ? (
                          <span style={{ color: 'var(--amber)' }}>{row.rawByField.since}</span>
                        ) : (
                          <span className="money-zero">—</span>
                        )}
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
                        {d.mayEmail === true ? (
                          <span className="may-yes">Yes</span>
                        ) : (
                          <span className="may-no">No</span>
                        )}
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
                Showing {(safePage * PAGE_SIZE + 1).toLocaleString()}–
                {Math.min((safePage + 1) * PAGE_SIZE, filteredPreview.length).toLocaleString()} of{' '}
                {filteredPreview.length.toLocaleString()} rows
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

      {/* ==================== TAB 2: COLUMNS MAPPER ==================== */}
      {activeTab === 'columns' && (
        <div className="panel-card">
          <div className="columns-intro">
            <div>
              <strong style={{ fontSize: 15 }}>Check how Foxglove reads each column</strong>
              <p style={{ margin: '2px 0 0', fontSize: 13.5, color: 'var(--ink-muted)' }}>
                Change any column in one move. Columns the book has no place for are kept safely as extra details — never thrown away.
              </p>
            </div>
            {!detail.hasHeader && (
              <span className="status-pill pending">
                No heading row detected — line 1 kept as customer #1
              </span>
            )}
          </div>

          <div className="columns-grid">
            {detail.columns.map((col) => (
              <ColumnCard
                key={col.index}
                col={col}
                hasHeader={detail.hasHeader}
                disabled={busy || detail.status === 'undone'}
                onChange={(patch) => onUpdateColumn(col.index, patch)}
              />
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: WAITING / PROBLEM GROUPS ==================== */}
      {activeTab === 'waiting' && (
        <div className="waiting-stack">
          {detail.problemGroups.length === 0 ? (
            <div className="all-clear-card" data-film="waiting-all-clear">
              <CheckCircle2 size={40} style={{ color: 'var(--sage)' }} />
              <h3>Every waiting row is clear!</h3>
              <p>
                {canCommit
                  ? `${rec.readyToAdd.toLocaleString()} fixed ${rec.readyToAdd === 1 ? 'customer is' : 'customers are'} ready to come into your book right now.`
                  : 'Every customer row in this file is valid and safely accounted for.'}
              </p>
              {canCommit && (
                <button
                  type="button"
                  data-film="all-clear-commit-btn"
                  className="btn btn-sage btn-lg"
                  disabled={busy}
                  onClick={onCommit}
                >
                  <Check size={18} strokeWidth={2.5} />
                  {commitButtonLabel}
                </button>
              )}
            </div>
          ) : (
            detail.problemGroups.map((group) => (
              <ProblemGroupCard
                key={group.groupKey}
                group={group}
                busy={busy}
                onPatchRow={onPatchRow}
                onBatchFix={onBatchFix}
              />
            ))
          )}
        </div>
      )}

      {/* ==================== TAB 4: DUPLICATES JOINED ==================== */}
      {activeTab === 'duplicates' && (
        <div className="panel-card">
          <div className="columns-intro">
            <div>
              <strong style={{ fontSize: 15 }}>
                {detail.mergePairs.length.toLocaleString()} duplicate{' '}
                {detail.mergePairs.length === 1 ? 'row' : 'rows'} joined into one customer
              </strong>
              <p style={{ margin: '2px 0 0', fontSize: 13.5, color: 'var(--ink-muted)' }}>
                Same name and email (ignoring capitals and spaces). Where both rows say something, the row further down wins; empty cells never erase earlier details.
              </p>
            </div>
          </div>
          <div className="merge-list">
            {detail.mergePairs.slice(0, 40).map((mp, i) => (
              <div key={`${mp.identityKey}-${i}`} className="merge-card">
                <div className="merge-card-head">
                  <div>
                    <strong style={{ fontSize: 15 }}>{mp.customerName}</strong>
                    <span className="mono" style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginLeft: 10 }}>
                      {mp.mergedResult.email || mp.mergedResult.phone}
                    </span>
                  </div>
                  <span className="row-badge joined mono">
                    Lines #{mp.lines.join(' + #')}
                  </span>
                </div>
                {mp.overrides.length > 0 ? (
                  <div className="merge-diffs">
                    {mp.overrides.map((ov) => (
                      <span key={ov.field} className="merge-diff-chip">
                        <strong>{formatDiffFieldLabel(ov.field)}:</strong> {formatDiffValue(ov.field, ov.from)} →{' '}
                        <strong>{formatDiffValue(ov.field, ov.to)}</strong>
                      </span>
                    ))}
                  </div>
                ) : (
                  <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                    Duplicate had no conflicting values — kept all fields from earlier row.
                  </span>
                )}
              </div>
            ))}
            {detail.mergePairs.length > 40 && (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)' }}>
                Showing first 40 of {detail.mergePairs.length.toLocaleString()} joined duplicate rows.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 5: SKIPPED REPORT LINES ==================== */}
      {activeTab === 'skipped' && (
        <div className="panel-card">
          <div className="columns-intro">
            <div>
              <strong style={{ fontSize: 15 }}>
                {detail.skipped.length} non-customer lines safely skipped
              </strong>
              <p style={{ margin: '2px 0 0', fontSize: 13.5, color: 'var(--ink-muted)' }}>
                Titles, page breaks, repeated headings, blank lines, and totals aren’t customers — Foxglove left them out automatically.
              </p>
            </div>
          </div>
          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th style={{ width: 80 }}>Line</th>
                  <th style={{ width: 220 }}>Why skipped</th>
                  <th>What was on that line</th>
                </tr>
              </thead>
              <tbody>
                {detail.skipped.map((sk) => (
                  <tr key={sk.line}>
                    <td className="mono">#{sk.line}</td>
                    <td>
                      <span className="row-badge unchanged">{sk.reason}</span>
                    </td>
                    <td className="mono" style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                      {sk.preview}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function formatDiffFieldLabel(field: string): string {
  const labels: Record<string, string> = {
    name: 'Name',
    email: 'Email',
    phone: 'Phone',
    street: 'Street',
    city: 'City',
    postcode: 'Postcode',
    since: 'Since',
    owesCents: 'Balance',
    mayEmail: 'May email',
  };
  return labels[field] ?? field;
}

function formatDiffValue(field: string, raw: string): string {
  if (!raw || raw === '(empty)') return '(empty)';
  if (field === 'owesCents') {
    const n = Number(raw);
    if (!Number.isNaN(n)) return formatCents(n).text;
  }
  if (field === 'mayEmail') {
    if (raw === 'true') return 'Yes';
    if (raw === 'false') return 'No';
  }
  if (field === 'since') {
    return formatFriendlyDate(raw);
  }
  return raw;
}

function OutcomeBadge({
  outcome,
  mergedIntoLine,
  onClickWaiting,
}: {
  outcome: RowOutcome;
  mergedIntoLine?: number;
  onClickWaiting: () => void;
}) {
  switch (outcome) {
    case 'committed':
      return <span className="row-badge committed">✓ In book</span>;
    case 'will_add':
      return <span className="row-badge ready">Ready</span>;
    case 'will_update':
      return <span className="row-badge update">Updates book</span>;
    case 'will_join_in_file':
      return (
        <span className="row-badge joined" title={mergedIntoLine ? `Joined with line #${mergedIntoLine}` : undefined}>
          Joined #{mergedIntoLine}
        </span>
      );
    case 'will_unchanged':
      return <span className="row-badge unchanged">Already in book</span>;
    case 'waiting':
      return (
        <button type="button" className="row-badge waiting" onClick={onClickWaiting}>
          Waiting →
        </button>
      );
  }
}

function ColumnCard({
  col,
  hasHeader,
  disabled,
  onChange,
}: {
  col: ColumnInfo;
  hasHeader: boolean;
  disabled: boolean;
  onChange: (patch: { field?: ColumnField; heading?: string; inverted?: boolean }) => Promise<void>;
}) {
  const [labelDraft, setLabelDraft] = useState(col.heading);
  useEffect(() => {
    setLabelDraft(col.heading);
  }, [col.heading]);

  return (
    <div className={`col-card ${col.field === 'extra' ? 'is-extra' : ''}`}>
      <div className="col-card-head">
        <div className="col-orig-name">
          <span className="col-index-tag">#{col.index + 1}</span>
          <span>{hasHeader ? col.originalHeading : `${col.heading} (no heading)`}</span>
        </div>
      </div>

      <select
        className={`col-select ${col.field === 'extra' ? 'extra-sel' : ''}`}
        value={col.field}
        disabled={disabled}
        onChange={(e) => onChange({ field: e.target.value as ColumnField })}
      >
        {COLUMN_FIELD_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      <div className="col-meta-chips">
        {col.field === 'extra' && (
          <span className="col-meta-chip sage">Kept on customer card</span>
        )}
        {col.lastFirst && <span className="col-meta-chip">Flipped Last, First → First Last</span>}
        {col.padPostcode5 && <span className="col-meta-chip">Restored leading 0</span>}
        {col.dateFormat === 'excel_serial' && <span className="col-meta-chip">Excel serial → date</span>}
        {col.dateFormat === 'dmy_dot' && <span className="col-meta-chip">DD.MM.YYYY</span>}
        {col.dateFormat === 'dmy_slash' && <span className="col-meta-chip">DD/MM/YYYY</span>}
        {col.dateFormat === 'mdy_slash' && <span className="col-meta-chip">MM/DD/YYYY</span>}
        {col.moneyLocale === 'comma_decimal' && <span className="col-meta-chip">Comma decimals</span>}
        {col.field === 'mayEmail' && (
          <>
            {col.inverted && <span className="col-meta-chip">Inverted (opt-out)</span>}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ padding: '2px 7px', fontSize: 11.5 }}
              disabled={disabled}
              onClick={() => onChange({ inverted: !col.inverted })}
            >
              {col.inverted ? 'Switch to opt-in' : 'Flip to opt-out'}
            </button>
          </>
        )}
      </div>

      {col.field === 'extra' && !hasHeader && (
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            type="text"
            className="search-input"
            style={{ width: '100%', padding: '5px 9px', fontSize: 12.5 }}
            value={labelDraft}
            placeholder="Name this extra column…"
            onChange={(e) => setLabelDraft(e.target.value)}
            onBlur={() => {
              if (labelDraft.trim() && labelDraft.trim() !== col.heading) {
                onChange({ heading: labelDraft.trim() });
              }
            }}
          />
        </div>
      )}

      <div className="col-samples">
        {col.samples.length === 0 ? (
          <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>(all blank)</span>
        ) : (
          col.samples.map((s, idx) => (
            <div key={idx} className="col-sample-row">
              <span className="col-sample-raw mono" title={s.raw}>
                {s.raw}
              </span>
              {s.parsed !== s.raw && (
                <span className="col-sample-arrow" title={`Read as: ${s.parsed}`}>
                  → {s.parsed}
                </span>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function ProblemGroupCard({
  group,
  busy,
  onPatchRow,
  onBatchFix,
}: {
  group: ProblemGroup;
  busy: boolean;
  onPatchRow: (line: number, fields: Record<string, string | null>) => Promise<boolean>;
  onBatchFix: ImportWorkspaceProps['onBatchFix'];
}) {
  const [expanded, setExpanded] = useState(group.rows.length <= 12);
  const [batchValue, setBatchValue] = useState('');
  const [findStr, setFindStr] = useState('');
  const [replaceStr, setReplaceStr] = useState('');
  const [showFindReplace, setShowFindReplace] = useState(false);

  const visibleRows = expanded ? group.rows : group.rows.slice(0, 8);
  const showBatchValueBar =
    group.count >= 2 &&
    (group.groupKey.startsWith('date_invalid:') ||
      group.groupKey.startsWith('email_trailing_dot:') ||
      group.groupKey === 'email_missing_at' ||
      group.groupKey.startsWith('money_invalid:'));

  return (
    <div className="problem-card" data-film={`problem-group-${group.groupKey}`}>
      <div className="problem-card-head">
        <div className="problem-title-wrap">
          <span className="problem-count-badge">
            {group.count} {group.count === 1 ? 'row' : 'rows'}
          </span>
          <div>
            <h3 className="problem-title">{group.title}</h3>
            <p className="problem-desc">{group.description}</p>
          </div>
        </div>
      </div>

      {/* Batch Fix Strip: only for multi-row groups ("40 rows with the same problem = 1 job") */}
      {group.count >= 2 && (group.batchActions.length > 0 || showBatchValueBar) && (
        <div className="batch-bar">
          <div className="batch-actions-left">
            {group.batchActions.map((act) => (
              <button
                key={act.id}
                type="button"
                data-film={`batch-btn-${group.groupKey}-${act.id}`}
                className="btn btn-sage btn-sm"
                disabled={busy}
                title={act.description}
                onClick={() =>
                  onBatchFix({
                    lines: group.lines,
                    field: group.field,
                    kind: act.kind,
                    find: act.find,
                    replace: act.replace,
                    value: act.value,
                  })
                }
              >
                <Wand2 size={14} />
                {act.label}
              </button>
            ))}

            {group.count >= 2 && !showBatchValueBar && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowFindReplace((s) => !s)}
              >
                Find &amp; replace all {group.count}
              </button>
            )}
          </div>

          {showBatchValueBar && (
            <form
              className="batch-custom-form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!batchValue.trim()) return;
                const isAppend =
                  group.groupKey.startsWith('email_trailing_dot:') || group.groupKey === 'email_missing_at';
                await onBatchFix({
                  lines: group.lines,
                  field: group.field,
                  kind: isAppend ? 'append_suffix' : 'set_value',
                  value: batchValue.trim(),
                });
                setBatchValue('');
              }}
            >
              <input
                type="text"
                className="search-input mono"
                style={{ width: 220, padding: '6px 10px' }}
                placeholder={
                  group.groupKey.startsWith('email_trailing_dot:')
                    ? 'Ending for all (e.g. com)'
                    : group.groupKey === 'email_missing_at'
                      ? 'Add @domain to all…'
                      : 'Set all to (e.g. 2019-02-28)'
                }
                value={batchValue}
                onChange={(e) => setBatchValue(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !batchValue.trim()}>
                Apply to all {group.count}
              </button>
            </form>
          )}
        </div>
      )}

      {showFindReplace && group.count >= 2 && (
        <div className="batch-bar" style={{ background: 'var(--paper)' }}>
          <form
            className="batch-custom-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!findStr) return;
              await onBatchFix({
                lines: group.lines,
                field: group.field,
                kind: 'replace_substring',
                find: findStr,
                replace: replaceStr,
              });
              setFindStr('');
              setReplaceStr('');
              setShowFindReplace(false);
            }}
          >
            <input
              type="text"
              className="search-input mono"
              style={{ width: 160, padding: '6px 10px' }}
              placeholder="Find text…"
              value={findStr}
              onChange={(e) => setFindStr(e.target.value)}
            />
            <span style={{ color: 'var(--ink-muted)' }}>→</span>
            <input
              type="text"
              className="search-input mono"
              style={{ width: 160, padding: '6px 10px' }}
              placeholder="Replace with…"
              value={replaceStr}
              onChange={(e) => setReplaceStr(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !findStr}>
              Replace on all {group.count}
            </button>
          </form>
        </div>
      )}

      <div className="problem-rows-list">
        {visibleRows.map((item) => (
          <WaitingRowEditor
            key={`${item.line}-${item.field}`}
            item={item}
            groupKey={group.groupKey}
            suggestedDomains={group.suggestedDomains}
            busy={busy}
            onPatchRow={onPatchRow}
          />
        ))}
      </div>

      {group.rows.length > 8 && (
        <div className="pagination-bar" style={{ borderTop: '1px solid var(--rule)' }}>
          <span>
            Showing {visibleRows.length} of {group.rows.length} rows in this group
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setExpanded((e) => !e)}
          >
            {expanded ? 'Show fewer' : `Show all ${group.rows.length} rows`}
          </button>
        </div>
      )}
    </div>
  );
}

function WaitingRowEditor({
  item,
  groupKey,
  suggestedDomains,
  busy,
  onPatchRow,
}: {
  item: ProblemGroup['rows'][number];
  groupKey: string;
  suggestedDomains?: string[];
  busy: boolean;
  onPatchRow: (line: number, fields: Record<string, string | null>) => Promise<boolean>;
}) {
  const [val, setVal] = useState(item.rawValue);
  const [phoneVal, setPhoneVal] = useState('');
  const [justFixed, setJustFixed] = useState(false);

  useEffect(() => {
    setVal(item.rawValue);
  }, [item.rawValue]);

  const submit = async (overrideVal?: string) => {
    const v = overrideVal !== undefined ? overrideVal : val;
    if (groupKey === 'missing_contact') {
      const payload: Record<string, string> = {};
      if (v.trim()) payload.email = v.trim();
      if (phoneVal.trim()) payload.phone = phoneVal.trim();
      if (Object.keys(payload).length === 0) return;
      const fixed = await onPatchRow(item.line, payload);
      if (fixed) setJustFixed(true);
      return;
    }
    const fixed = await onPatchRow(item.line, { [item.field]: v });
    if (fixed) setJustFixed(true);
  };

  const placeholderForField: Record<CustomerEditableField, string> = {
    name: 'Type customer full name…',
    email: 'name@example.com',
    phone: 'Type real phone number…',
    street: 'Type street address…',
    city: 'Type city or town…',
    postcode: 'Type postcode…',
    since: 'YYYY-MM-DD (e.g. 2019-02-28)',
    owesCents: 'e.g. 24.50 or -10.00',
    mayEmail: 'yes or no',
  };

  return (
    <div className={`problem-row ${justFixed ? 'just-fixed' : ''}`} data-film={`waiting-row-${item.line}`}>
      <span className="line-pill">Line {item.line}</span>

      <div>
        <div className="cell-primary">{item.customerName}</div>
        <div className="cell-secondary">{item.otherContact}</div>
      </div>

      <div className="fix-controls">
        <div className="fix-input-row">
          {groupKey === 'missing_contact' ? (
            <>
              <input
                type="text"
                data-film={`fix-input-${item.line}`}
                className="fix-input"
                style={{ minWidth: 200 }}
                placeholder="Type an email address…"
                value={val}
                onChange={(e) => setVal(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submit()}
              />
              <span style={{ color: 'var(--ink-muted)', fontSize: 12.5, fontWeight: 600 }}>or</span>
              <input
                type="text"
                className="fix-input"
                style={{ minWidth: 165 }}
                placeholder="Type a phone number…"
                value={phoneVal}
                onChange={(e) => setPhoneVal(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submit()}
              />
            </>
          ) : (
            <input
              type="text"
              data-film={`fix-input-${item.line}`}
              className="fix-input"
              placeholder={placeholderForField[item.field]}
              value={val}
              onChange={(e) => setVal(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
            />
          )}
        </div>

        <div className="fix-reason">{item.reason}</div>

        {/* One-click smart suggestions (never applied automatically!) */}
        {(item.suggestion || (groupKey === 'email_missing_at' && suggestedDomains && suggestedDomains.length > 0)) && (
          <div className="quick-chips">
            {item.suggestion && (
              <button
                type="button"
                data-film={`quick-fix-${item.line}`}
                className="quick-chip"
                disabled={busy}
                onClick={() => {
                  setVal(item.suggestion!.value);
                  submit(item.suggestion!.value);
                }}
              >
                <Wand2 size={11} style={{ marginRight: 4, verticalAlign: -1 }} />
                {item.suggestion.label}
              </button>
            )}
            {groupKey === 'email_missing_at' &&
              suggestedDomains &&
              suggestedDomains.slice(0, 3).map((dom) => {
                const candidate = `${val.replace(/@.*$/, '')}@${dom}`;
                return (
                  <button
                    key={dom}
                    type="button"
                    className="quick-chip"
                    disabled={busy}
                    onClick={() => {
                      setVal(candidate);
                      submit(candidate);
                    }}
                  >
                    + @{dom}
                  </button>
                );
              })}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {item.canClear && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={busy}
            title="Leave this optional field blank"
            onClick={() => submit('')}
          >
            <Trash2 size={13} />
            Clear
          </button>
        )}
        <button
          type="button"
          data-film={`save-fix-${item.line}`}
          className="btn btn-primary btn-sm"
          disabled={busy}
          onClick={() => submit()}
        >
          <Check size={14} />
          Save
        </button>
      </div>
    </div>
  );
}
