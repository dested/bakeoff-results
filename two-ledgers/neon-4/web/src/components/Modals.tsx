import React, { useState } from 'react';
import { X, Upload } from 'lucide-react';

export const ShortcutsModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  if (!open) return null;
  const rows = [
    ['J / K or ↓ / ↑', 'Move down / up through the active list'],
    ['Enter', 'Accept primary suggestion (Needs Thought) or Match selected lines (Workbench)'],
    ['1 – 6', 'Jump to Needs Thought, Workbench, Auto-Matched, Proof, Handover, For the Owner'],
    ['M', 'Send selected review item to Manual Workbench'],
    ['Space', 'Toggle line selection in Workbench (or Verify row in Auto-Matched)'],
    ['Tab', 'Switch focus between Bank and Books panes in Workbench'],
    ['U', 'Take apart (unmatch) the focused match group'],
    ['Ctrl+Z / ⌘Z', 'Undo the last reconciliation action'],
    ['Esc', 'Close drawer, modal, or clear selection'],
    ['?', 'Toggle this keyboard reference'],
  ];

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: 21 }}>
              Keyboard Shortcuts
            </h2>
            <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
              Built so Orla can reconcile without reaching for the mouse
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div style={{ padding: '14px 20px 20px' }}>
          {rows.map(([keys, desc]) => (
            <div
              key={keys}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16,
                padding: '8px 0',
                borderBottom: '1px solid #efe9dd',
                fontSize: 13,
              }}
            >
              <span className="kbd">{keys}</span>
              <span style={{ color: 'var(--ink-secondary)', textAlign: 'right' }}>{desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

interface UploadModalProps {
  open: boolean;
  onClose: () => void;
  onLoadFiles: (bankCsv: string, booksCsv: string) => Promise<void>;
}

export const UploadYearModal: React.FC<UploadModalProps> = ({ open, onClose, onLoadFiles }) => {
  const [bankText, setBankText] = useState('');
  const [booksText, setBooksText] = useState('');
  const [bankName, setBankName] = useState('');
  const [booksName, setBooksName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  if (!open) return null;

  const readFile = (file: File, setter: (t: string) => void, nameSetter: (n: string) => void) => {
    nameSetter(file.name);
    const reader = new FileReader();
    reader.onload = () => setter(String(reader.result || ''));
    reader.readAsText(file);
  };

  const handleSubmit = async () => {
    setErr('');
    setBusy(true);
    try {
      await onLoadFiles(bankText, booksText);
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to reconcile files');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <h2 className="serif" style={{ margin: 0, fontSize: 21 }}>
              Reconcile Another Year
            </h2>
            <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
              Runs the local offline matcher on any bank.csv and books.csv
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div style={{ padding: '18px 22px 22px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontWeight: 600, fontSize: 12.5, marginBottom: 6 }}>
              Bank statement (bank.csv)
            </label>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) readFile(f, setBankText, setBankName);
              }}
            />
            {bankName && (
              <div style={{ fontSize: 12, color: 'var(--teal)', marginTop: 4 }}>Loaded {bankName}</div>
            )}
          </div>
          <div>
            <label style={{ display: 'block', fontWeight: 600, fontSize: 12.5, marginBottom: 6 }}>
              Bindery books (books.csv)
            </label>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) readFile(f, setBooksText, setBooksName);
              }}
            />
            {booksName && (
              <div style={{ fontSize: 12, color: 'var(--teal)', marginTop: 4 }}>Loaded {booksName}</div>
            )}
          </div>
          {err && (
            <div style={{ color: 'var(--crimson)', fontSize: 12.5, background: 'var(--crimson-soft)', padding: '8px 10px', borderRadius: 6 }}>
              {err}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!bankText || !booksText || busy}
              onClick={handleSubmit}
            >
              <Upload size={14} />
              <span>{busy ? 'Reconciling…' : 'Run Matcher'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
