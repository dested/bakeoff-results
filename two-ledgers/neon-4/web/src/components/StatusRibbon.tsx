import React from 'react';
import { Keyboard, Undo2, Volume2, VolumeX, Check } from 'lucide-react';
import { formatMoney } from '../lib/format';
import type { BridgeModel } from '../types';

interface StatusRibbonProps {
  bridge: BridgeModel;
  resolvedTotal: number;
  totalLines: number;
  canUndo: boolean;
  onUndo: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenShortcuts: () => void;
  onClickProof: () => void;
  saveStatus: 'saved' | 'saving' | 'ephemeral';
}

export const StatusRibbon: React.FC<StatusRibbonProps> = ({
  bridge,
  resolvedTotal,
  totalLines,
  canUndo,
  onUndo,
  muted,
  onToggleMute,
  onOpenShortcuts,
  onClickProof,
  saveStatus,
}) => {
  const pct = totalLines > 0 ? Math.round((resolvedTotal / totalLines) * 1000) / 10 : 100;

  return (
    <header className="status-ribbon">
      <div className="ribbon-metrics">
        <div className="ribbon-stat">
          <span className="ribbon-stat-label">Bank Closing</span>
          <span className="ribbon-stat-val">{formatMoney(bridge.bankClosing)}</span>
        </div>

        <div className="ribbon-stat">
          <span className="ribbon-stat-label">Books Closing</span>
          <span className="ribbon-stat-val">{formatMoney(bridge.booksClosing)}</span>
        </div>

        <div className="ribbon-divider" />

        <button
          type="button"
          onClick={onClickProof}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            textAlign: 'left',
          }}
          title="Open Balance Proof"
        >
          <div className="ribbon-stat">
            <span className="ribbon-stat-label">
              {bridge.isBalanced ? 'Reconciled Balance' : 'Unresolved Net'}
            </span>
            <span className={`ribbon-stat-val ${bridge.isBalanced ? 'teal' : 'ochre'}`}>
              {bridge.isBalanced
                ? `${formatMoney(bridge.adjustedBank)} · $0.00 gap`
                : `${formatMoney(bridge.unresolvedGap, { signed: true })} (${bridge.openBankIds.length}B / ${bridge.openBookIds.length}E open)`}
            </span>
          </div>
        </button>

        <div className="ribbon-divider" />

        <div className="progress-pill">
          <div className="progress-track" aria-label={`Reconciled ${pct}%`}>
            <div className="progress-fill" style={{ width: `${Math.min(100, pct)}%` }} />
          </div>
          <span className="mono" style={{ fontSize: 12, fontWeight: 600, color: 'var(--teal)' }}>
            {pct.toFixed(1)}%
          </span>
        </div>
      </div>

      <div className="ribbon-actions">
        {saveStatus !== 'ephemeral' && (
          <span className="saved-dot" title="All decisions persist automatically">
            <Check size={12} strokeWidth={2.5} />
            {saveStatus === 'saving' ? 'Saving…' : 'Saved'}
          </span>
        )}
        <button
          type="button"
          className="icon-btn"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo last action (Ctrl+Z)"
        >
          <Undo2 size={14} />
          <span>Undo</span>
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={onToggleMute}
          title={muted ? 'Unmute subtle foley sounds' : 'Mute sounds'}
        >
          {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={onOpenShortcuts}
          title="Keyboard shortcuts (?)"
        >
          <Keyboard size={14} />
          <span>Keys</span>
        </button>
      </div>
    </header>
  );
};
