import React, { useRef, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, RotateCcw, Sparkles, Upload } from 'lucide-react';
import type { SampleFileItem } from '../types.ts';

interface DropZoneProps {
  bookCount: number;
  samples: SampleFileItem[];
  loading: boolean;
  filmDragging?: boolean;
  onFileSelected: (file: File) => void;
  onSampleSelected: (name: string) => void;
}

const NICE_SAMPLE_NAMES: Record<string, string> = {
  'Halfmoon Yoga - Sheet1.csv': 'Halfmoon Yoga (Google Sheets)',
  'Kundenliste Bootsverleih Ahlsee.csv': 'Bootsverleih Ahlsee (German)',
  'bramble nursery customers.csv': 'Bramble Nursery (Multi-line)',
  'copperleaf_report_FINAL(2).csv': 'Copperleaf Clock Repair (Report)',
  'fern-and-fable-books.csv': 'Fern & Fable Books',
  'members.csv': 'members.csv (No headings)',
  'old mill bakery.csv': 'Old Mill Bakery (Tabs & Totals)',
  'pocket_twine_customers_2026.csv': 'Pocket & Twine (1,951 rows)',
  'saltbox-accounts-export.csv': 'Saltbox Accounts (UK & Credits)',
  'the long table.csv': 'The Long Table (UTF-16 & Dups)',
};

export function DropZone({
  bookCount,
  samples,
  loading,
  filmDragging,
  onFileSelected,
  onSampleSelected,
}: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) onFileSelected(f);
  };

  const isDragActive = dragging || Boolean(filmDragging);

  return (
    <div className="drop-page">
      <div className="drop-hero">
        <h1 className="drop-heading">Bring your customers with you.</h1>
        <p className="drop-lead">
          Drop any customer list from an older till, spreadsheet, or accounting book. Foxglove reads accents,
          dates, and balances by itself — and nothing enters your book until you say so.
        </p>

        <div
          data-film="drop-target"
          className={`drop-target ${isDragActive ? 'dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          onClick={() => !loading && inputRef.current?.click()}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".csv,.tsv,.txt,text/csv,text/plain"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onFileSelected(f);
              e.target.value = '';
            }}
          />

          <div className="drop-icon-ring">
            <Upload size={28} strokeWidth={2} />
          </div>

          <h2 className="drop-target-title">
            {loading
              ? 'Reading your customer list…'
              : isDragActive
                ? 'Let go to see your customers'
                : 'Drop your customer file here'}
          </h2>
          <p className="drop-target-sub">
            {bookCount > 0
              ? `Your book currently holds ${bookCount.toLocaleString()} customers — matching people will be joined cleanly, never doubled.`
              : 'CSV, TSV, Excel exports, or old till reports — no format questions asked.'}
          </p>

          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={loading}
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
          >
            <FileSpreadsheet size={18} />
            {loading ? 'Reading file…' : 'Choose a file'}
          </button>
        </div>

        <div className="promises-row">
          <div className="promise-item">
            <div className="promise-icon">
              <Sparkles size={15} />
            </div>
            <div>
              <p className="promise-title">Read right the first time</p>
              <p className="promise-desc">Accents, dates, balances, and unusual headings worked out automatically.</p>
            </div>
          </div>
          <div className="promise-item">
            <div className="promise-icon">
              <CheckCircle2 size={15} />
            </div>
            <div>
              <p className="promise-title">Good rows never wait</p>
              <p className="promise-desc">Bring in ready customers right away and fix waiting rows on the spot — or all at once.</p>
            </div>
          </div>
          <div className="promise-item">
            <div className="promise-icon">
              <RotateCcw size={15} />
            </div>
            <div>
              <p className="promise-title">Undo you can trust</p>
              <p className="promise-desc">Take any import back whole, even next week. New customers go, changed ones revert.</p>
            </div>
          </div>
        </div>
      </div>

      {samples.length > 0 && (
        <div className="samples-shelf">
          <div className="samples-header">
            <span className="samples-title">Or try one of ten real shop files</span>
            <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
              Each one is broken in a different way
            </span>
          </div>
          <div className="samples-grid">
            {samples.map((s) => (
              <button
                key={s.name}
                type="button"
                className="sample-chip"
                disabled={loading}
                onClick={() => onSampleSelected(s.name)}
              >
                <FileSpreadsheet size={14} style={{ color: 'var(--plum)' }} />
                <span>{NICE_SAMPLE_NAMES[s.name] || s.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
