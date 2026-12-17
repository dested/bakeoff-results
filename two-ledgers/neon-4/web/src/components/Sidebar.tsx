import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FileSpreadsheet,
  Inbox,
  Scale,
  ShieldAlert,
  SlidersHorizontal,
  Upload,
  RotateCcw,
} from 'lucide-react';
import type { NavTab } from '../types';

interface SidebarProps {
  year: number;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  reviewCount: number;
  openLineCount: number;
  matchedCount: number;
  ownerCount: number;
  isBalanced: boolean;
  onOpenUpload: () => void;
  onResetState: () => void;
  isFilmMode: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  year,
  activeTab,
  onSelectTab,
  reviewCount,
  openLineCount,
  matchedCount,
  ownerCount,
  isBalanced,
  onOpenUpload,
  onResetState,
  isFilmMode,
}) => {
  return (
    <aside className="sidebar" aria-label="Primary ledger navigation">
      <div className="brand-block">
        <div className="brand-eyebrow">
          <BookOpen size={12} strokeWidth={2.3} />
          <span>Tern Street Bindery</span>
        </div>
        <h1 className="brand-title">{year} Reconciliation</h1>
        <div className="brand-sub">Bank Statement &amp; Bindery Books</div>
      </div>

      <div className="nav-section-label">Reconcile</div>

      <button
        type="button"
        data-nav="review"
        className={`nav-item ${activeTab === 'review' ? 'active' : ''}`}
        onClick={() => onSelectTab('review')}
      >
        <span className="nav-item-left">
          <Inbox size={16} />
          <span>Needs Thought</span>
        </span>
        <span className={`nav-count ${reviewCount > 0 ? 'warm' : 'teal'}`}>
          {reviewCount}
        </span>
      </button>

      <button
        type="button"
        data-nav="workbench"
        className={`nav-item ${activeTab === 'workbench' ? 'active' : ''}`}
        onClick={() => onSelectTab('workbench')}
      >
        <span className="nav-item-left">
          <SlidersHorizontal size={16} />
          <span>Manual Workbench</span>
        </span>
        <span className="nav-count">{openLineCount}</span>
      </button>

      <button
        type="button"
        data-nav="matched"
        className={`nav-item ${activeTab === 'matched' ? 'active' : ''}`}
        onClick={() => onSelectTab('matched')}
      >
        <span className="nav-item-left">
          <CheckCircle2 size={16} />
          <span>Auto-Matched</span>
        </span>
        <span className="nav-count teal">{matchedCount}</span>
      </button>

      <div className="nav-section-label">Proof &amp; Delivery</div>

      <button
        type="button"
        data-nav="proof"
        className={`nav-item ${activeTab === 'proof' ? 'active' : ''}`}
        onClick={() => onSelectTab('proof')}
      >
        <span className="nav-item-left">
          <Scale size={16} />
          <span>Balance Proof</span>
        </span>
        <span className={`nav-count ${isBalanced ? 'teal' : 'warm'}`}>
          {isBalanced ? '$0.00' : 'Open'}
        </span>
      </button>

      <button
        type="button"
        data-nav="handover"
        className={`nav-item ${activeTab === 'handover' ? 'active' : ''}`}
        onClick={() => onSelectTab('handover')}
      >
        <span className="nav-item-left">
          <FileSpreadsheet size={16} />
          <span>Handover</span>
        </span>
      </button>

      <div className="nav-section-label">Audit &amp; Integrity</div>

      <button
        type="button"
        data-nav="owner"
        className={`nav-item ${ownerCount > 0 ? 'owner-nav' : ''} ${activeTab === 'owner' ? 'active' : ''}`}
        onClick={() => onSelectTab('owner')}
      >
        <span className="nav-item-left">
          {ownerCount > 0 ? <ShieldAlert size={16} /> : <AlertTriangle size={16} />}
          <span>For the Owner</span>
        </span>
        <span className={`nav-count ${ownerCount > 0 ? 'crimson' : 'teal'}`}>
          {ownerCount}
        </span>
      </button>

      <div className="sidebar-footer">
        <button
          type="button"
          className="sidebar-util-btn"
          onClick={onOpenUpload}
          title="Load another year's bank.csv and books.csv"
        >
          <Upload size={14} />
          <span>Load Another Year…</span>
        </button>
        {!isFilmMode && (
          <button
            type="button"
            className="sidebar-util-btn"
            onClick={onResetState}
            title="Reset manual edits back to initial auto-reconciled state"
          >
            <RotateCcw size={14} />
            <span>Reset to Auto-Match</span>
          </button>
        )}
      </div>
    </aside>
  );
};
