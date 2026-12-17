import React, { useState } from 'react';
import { CheckCircle2, Clock, FileSpreadsheet, History, RotateCcw, Upload } from 'lucide-react';
import type { HistoryImportItem } from '../types.ts';

interface ImportHistoryProps {
  imports: HistoryImportItem[];
  bookCount: number;
  busyId: string | null;
  onOpenImport: (id: string) => void;
  onUndoImport: (id: string) => Promise<void>;
  onGoImport: () => void;
}

export function ImportHistory({
  imports,
  bookCount,
  busyId,
  onOpenImport,
  onUndoImport,
  onGoImport,
}: ImportHistoryProps) {
  const [confirmUndoId, setConfirmUndoId] = useState<string | null>(null);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Import history &amp; undo</h1>
          <p className="page-sub">
            Every import is tracked cleanly. Take any import back whole — even if other imports happened after it.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onGoImport}>
          <Upload size={16} />
          Import another file
        </button>
      </div>

      {imports.length === 0 ? (
        <div className="empty-state">
          <History size={36} strokeWidth={1.6} />
          <h3>No imports yet</h3>
          <p>When you bring in customer files, every import appears here with full numbers and one-click undo.</p>
        </div>
      ) : (
        <div className="history-list">
          {imports.map((imp) => {
            const isConfirming = confirmUndoId === imp.id;
            const canUndo = imp.committedRows > 0 && imp.status !== 'undone';
            const statusLabel =
              imp.status === 'committed'
                ? 'Imported'
                : imp.status === 'partial'
                  ? `Partially imported (${imp.waitingRows} waiting)`
                  : imp.status === 'undone'
                    ? 'Taken back (undone)'
                    : 'Not imported yet';

            return (
              <div
                key={imp.id}
                data-film={`history-item-${imp.id}`}
                className={`history-card ${imp.status === 'undone' ? 'is-undone' : ''}`}
              >
                <div className="history-top">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <FileSpreadsheet size={18} style={{ color: 'var(--plum)' }} />
                      <strong style={{ fontSize: 16 }}>{imp.filename}</strong>
                      <span className={`status-pill ${imp.status}`}>{statusLabel}</span>
                    </div>
                    <div className="history-stats">
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <Clock size={13} />
                        {new Date(imp.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <span className="num">
                        <strong>{imp.totalRows.toLocaleString()}</strong> customer rows
                      </span>
                      {imp.committedRows > 0 && (
                        <>
                          <span className="num">
                            <strong style={{ color: 'var(--sage)' }}>{imp.addedTotal.toLocaleString()}</strong> added
                          </span>
                          <span className="num">
                            <strong style={{ color: 'var(--teal)' }}>{imp.changedTotal.toLocaleString()}</strong> changed
                          </span>
                          {imp.joinedTotal > 0 && (
                            <span className="num">
                              <strong style={{ color: 'var(--indigo)' }}>{imp.joinedTotal.toLocaleString()}</strong> duplicates joined
                            </span>
                          )}
                          {imp.batches.length > 1 && (
                            <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                              ({imp.batches.length} commits)
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {imp.status !== 'undone' && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => onOpenImport(imp.id)}
                      >
                        {imp.waitingRows > 0 ? `Fix ${imp.waitingRows} waiting` : 'View import'}
                      </button>
                    )}
                    {canUndo && !isConfirming && (
                      <button
                        type="button"
                        data-film="history-undo-btn"
                        className="btn btn-danger-outline btn-sm"
                        disabled={busyId === imp.id}
                        onClick={() => setConfirmUndoId(imp.id)}
                      >
                        <RotateCcw size={14} />
                        Take this import back
                      </button>
                    )}
                    {imp.status === 'undone' && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13, color: 'var(--ink-muted)' }}>
                        <CheckCircle2 size={15} />
                        Safely taken back
                      </span>
                    )}
                  </div>
                </div>

                {isConfirming && imp.undoPreview && (
                  <div className="undo-confirm-box">
                    <div>
                      <h4>Take back “{imp.filename}”?</h4>
                      <p>
                        <strong>{imp.undoPreview.customersRemoved.toLocaleString()}</strong> new{' '}
                        {imp.undoPreview.customersRemoved === 1 ? 'customer' : 'customers'} will be removed
                        {imp.undoPreview.customersRestored > 0 && (
                          <>
                            {' '}and <strong>{imp.undoPreview.customersRestored.toLocaleString()}</strong> changed{' '}
                            {imp.undoPreview.customersRestored === 1 ? 'customer' : 'customers'} will go back to how they were
                          </>
                        )}
                        . Your book will go from <strong>{imp.undoPreview.bookBefore.toLocaleString()}</strong> to{' '}
                        <strong>{imp.undoPreview.bookAfter.toLocaleString()}</strong> customers.
                      </p>
                      {imp.undoPreview.sampleRestored.length > 0 && (
                        <p style={{ marginTop: 4, fontSize: 12.5 }}>
                          Restored: {imp.undoPreview.sampleRestored.join(', ')}
                          {imp.undoPreview.customersRestored > imp.undoPreview.sampleRestored.length ? '…' : ''}
                        </p>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setConfirmUndoId(null)}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        data-film="confirm-undo-btn"
                        className="btn btn-danger btn-sm"
                        disabled={busyId === imp.id}
                        onClick={async () => {
                          await onUndoImport(imp.id);
                          setConfirmUndoId(null);
                        }}
                      >
                        <RotateCcw size={14} />
                        {busyId === imp.id ? 'Taking back…' : 'Yes, undo import'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {imports.length > 0 && (
        <p style={{ marginTop: 18, fontSize: 13, color: 'var(--ink-muted)' }}>
          Current customer book size: <strong className="num">{bookCount.toLocaleString()}</strong> customers.
        </p>
      )}
    </div>
  );
}
