import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, History, Upload, Volume2, VolumeX } from 'lucide-react';
import {
  batchFixImportRows,
  commitImport,
  fetchCustomers,
  fetchHistory,
  fetchImportDetail,
  fetchSampleBytes,
  fetchSamples,
  IS_FILM_MODE,
  patchImportRow,
  undoImport,
  updateImportColumns,
  uploadImportBytes,
} from './api.ts';
import type {
  ColumnField,
  Customer,
  CustomerEditableField,
  HistoryImportItem,
  ImportDetail,
  SampleFileItem,
} from './types.ts';
import { DropZone } from './components/DropZone.tsx';
import { ImportWorkspace, type WorkspaceTab } from './components/ImportWorkspace.tsx';
import { CustomerBook } from './components/CustomerBook.tsx';
import { ImportHistory } from './components/ImportHistory.tsx';
import { FilmDirector } from './film/FilmDirector.tsx';
import { sound } from './sound.ts';

type MainView = 'import' | 'book' | 'history';

export function App() {
  const [view, setView] = useState<MainView>('import');
  const [activeImport, setActiveImport] = useState<ImportDetail | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('customers');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [history, setHistory] = useState<HistoryImportItem[]>([]);
  const [bookCount, setBookCount] = useState(0);
  const [countBump, setCountBump] = useState(false);
  const [samples, setSamples] = useState<SampleFileItem[]>([]);
  const [loadingFile, setLoadingFile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [busyHistoryId, setBusyHistoryId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [soundOn, setSoundOn] = useState(IS_FILM_MODE);
  const [filmDragging, setFilmDragging] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<
    | { kind: 'commit'; added: number; changed: number; waiting: number; bookCount: number }
    | { kind: 'undo'; removed: number; restored: number; bookCount: number }
    | null
  >(null);

  const refreshBookAndHistory = useCallback(async () => {
    const [hist, custs] = await Promise.all([fetchHistory(), fetchCustomers()]);
    setHistory(hist.imports);
    setCustomers(custs);
    setBookCount((prev) => {
      if (prev !== hist.bookCount) {
        setCountBump(true);
        window.setTimeout(() => setCountBump(false), 420);
      }
      return hist.bookCount;
    });
    return hist.bookCount;
  }, []);

  useEffect(() => {
    if (IS_FILM_MODE) {
      sound.setEnabled(true);
    }
    refreshBookAndHistory().catch(() => {});
    fetchSamples().then(setSamples).catch(() => {});
  }, [refreshBookAndHistory]);

  const openFileBytes = useCallback(async (filename: string, bytes: ArrayBuffer | File) => {
    setLoadingFile(true);
    setErrorMsg(null);
    setLastReceipt(null);
    try {
      const { id } = await uploadImportBytes(filename, bytes);
      const detail = await fetchImportDetail(id);
      setActiveImport(detail);
      setWorkspaceTab('customers');
      setView('import');
      await refreshBookAndHistory();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not read that file');
    } finally {
      setLoadingFile(false);
    }
  }, [refreshBookAndHistory]);

  const handleFileSelected = useCallback(
    async (file: File) => {
      sound.playDrop();
      await openFileBytes(file.name, file);
    },
    [openFileBytes],
  );

  const handleSampleSelected = useCallback(
    async (name: string) => {
      setLoadingFile(true);
      setErrorMsg(null);
      try {
        const buf = await fetchSampleBytes(name);
        if (!IS_FILM_MODE) sound.playDrop();
        await openFileBytes(name, buf);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not load sample file');
        setLoadingFile(false);
      }
    },
    [openFileBytes],
  );

  const handleOpenImportById = useCallback(async (id: string) => {
    setBusy(true);
    setErrorMsg(null);
    setLastReceipt(null);
    try {
      const detail = await fetchImportDetail(id);
      setActiveImport(detail);
      setWorkspaceTab(detail.reconciliation.waitingCount > 0 ? 'waiting' : 'customers');
      setView('import');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load import');
    } finally {
      setBusy(false);
    }
  }, []);

  const handleUpdateColumn = useCallback(
    async (index: number, patch: { field?: ColumnField; heading?: string; inverted?: boolean }) => {
      if (!activeImport) return;
      setBusy(true);
      try {
        const updated = await updateImportColumns(activeImport.id, [{ index, ...patch }]);
        setActiveImport(updated);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not update column');
      } finally {
        setBusy(false);
      }
    },
    [activeImport],
  );

  const handlePatchRow = useCallback(
    async (line: number, fields: Record<string, string | null>): Promise<boolean> => {
      if (!activeImport) return false;
      setBusy(true);
      setLastReceipt(null);
      try {
        const res = await patchImportRow(activeImport.id, line, fields);
        if (res.fixed) sound.playFix();
        const detail = await fetchImportDetail(activeImport.id);
        setActiveImport(detail);
        return res.fixed;
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not update row');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [activeImport],
  );

  const handleBatchFix = useCallback(
    async (payload: {
      lines: number[];
      field: CustomerEditableField;
      kind: 'replace_substring' | 'append_suffix' | 'set_value' | 'clear_field';
      find?: string;
      replace?: string;
      value?: string;
    }) => {
      if (!activeImport) return;
      setBusy(true);
      setLastReceipt(null);
      try {
        const res = await batchFixImportRows(activeImport.id, payload);
        sound.playBatchFix(res.fixedCount || payload.lines.length);
        setActiveImport(res.detail);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not apply batch fix');
      } finally {
        setBusy(false);
      }
    },
    [activeImport],
  );

  const handleCommit = useCallback(async () => {
    if (!activeImport) return;
    setCommitting(true);
    setErrorMsg(null);
    try {
      const res = await commitImport(activeImport.id);
      sound.playCommit();
      const [detail, newBookCount] = await Promise.all([
        fetchImportDetail(activeImport.id),
        refreshBookAndHistory(),
      ]);
      setActiveImport(detail);
      setLastReceipt({ kind: 'commit', ...res, bookCount: newBookCount });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not commit import');
    } finally {
      setCommitting(false);
    }
  }, [activeImport, refreshBookAndHistory]);

  const handleUndoById = useCallback(
    async (id: string) => {
      setBusy(true);
      setBusyHistoryId(id);
      setErrorMsg(null);
      try {
        const res = await undoImport(id);
        sound.playUndo();
        await refreshBookAndHistory();
        if (activeImport && activeImport.id === id) {
          const detail = await fetchImportDetail(id);
          setActiveImport(detail);
          setLastReceipt({
            kind: 'undo',
            removed: res.removed,
            restored: res.restored,
            bookCount: res.bookCount,
          });
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not undo import');
      } finally {
        setBusy(false);
        setBusyHistoryId(null);
      }
    },
    [activeImport, refreshBookAndHistory],
  );

  const activeImportsCount = history.filter((h) => h.committedRows > 0 && h.status !== 'undone').length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="brand"
            onClick={() => {
              setView('import');
              if (activeImport?.status === 'undone') setActiveImport(null);
            }}
          >
            <div className="brand-mark" aria-hidden="true">
              {/* Botanical Foxglove bell sprig emblem */}
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 21V5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  d="M12 6C15.5 6 18 8.2 18 10.8C18 12.2 17 13 15.6 13C14 13 13 11.8 12 10.5"
                  fill="currentColor"
                  fillOpacity="0.32"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
                <path
                  d="M12 10C8.5 10 6 12.2 6 14.8C6 16.2 7 17 8.4 17C10 17 11 15.8 12 14.5"
                  fill="currentColor"
                  fillOpacity="0.32"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                />
                <circle cx="12" cy="4.2" r="1.6" fill="currentColor" />
              </svg>
            </div>
            <div>
              <div className="brand-wordmark">Foxglove</div>
              <div className="brand-sub">Customer Book</div>
            </div>
          </button>

          <nav className="nav-pills" aria-label="Main navigation">
            <button
              type="button"
              data-film="nav-import"
              className={`nav-pill ${view === 'import' ? 'active' : ''}`}
              onClick={() => setView('import')}
            >
              <Upload size={15} />
              <span>Import</span>
            </button>

            <button
              type="button"
              data-film="nav-book"
              className={`nav-pill ${view === 'book' ? 'active' : ''}`}
              onClick={() => {
                setView('book');
                refreshBookAndHistory();
              }}
            >
              <BookOpen size={15} />
              <span>Customer book</span>
              <span className={`pill-count ${bookCount > 0 ? 'has-items' : ''} ${countBump ? 'bump' : ''}`}>
                {bookCount.toLocaleString()}
              </span>
            </button>

            <button
              type="button"
              data-film="nav-history"
              className={`nav-pill ${view === 'history' ? 'active' : ''}`}
              onClick={() => {
                setView('history');
                refreshBookAndHistory();
              }}
            >
              <History size={15} />
              <span>Import history</span>
              {activeImportsCount > 0 && (
                <span className="pill-count has-items">{activeImportsCount}</span>
              )}
            </button>
          </nav>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              title={soundOn ? 'Mute sounds' : 'Turn on gentle sounds'}
              onClick={() => {
                const next = !soundOn;
                setSoundOn(next);
                sound.setEnabled(next);
                if (next) sound.playClick();
              }}
            >
              {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        {errorMsg && (
          <div
            style={{
              marginBottom: 16,
              padding: '12px 16px',
              borderRadius: 11,
              background: 'var(--terra-soft)',
              border: '1px solid var(--terra-border)',
              color: 'var(--terra)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>{errorMsg}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setErrorMsg(null)}>
              Dismiss
            </button>
          </div>
        )}

        {view === 'import' && !activeImport && (
          <DropZone
            bookCount={bookCount}
            samples={samples}
            loading={loadingFile}
            filmDragging={filmDragging}
            onFileSelected={handleFileSelected}
            onSampleSelected={handleSampleSelected}
          />
        )}

        {view === 'import' && activeImport && (
          <ImportWorkspace
            detail={activeImport}
            activeTab={workspaceTab}
            onTabChange={setWorkspaceTab}
            lastReceipt={lastReceipt}
            busy={busy}
            committing={committing}
            onUpdateColumn={handleUpdateColumn}
            onPatchRow={handlePatchRow}
            onBatchFix={handleBatchFix}
            onCommit={handleCommit}
            onUndo={() => handleUndoById(activeImport.id)}
            onOpenNewFile={() => {
              setActiveImport(null);
              setLastReceipt(null);
            }}
            onGoBook={() => {
              setView('book');
              refreshBookAndHistory();
            }}
          />
        )}

        {view === 'book' && (
          <CustomerBook
            customers={customers}
            onGoImport={() => {
              setView('import');
              if (activeImport?.status === 'committed' || activeImport?.status === 'undone') {
                setActiveImport(null);
              }
            }}
          />
        )}

        {view === 'history' && (
          <ImportHistory
            imports={history}
            bookCount={bookCount}
            busyId={busyHistoryId}
            onOpenImport={handleOpenImportById}
            onUndoImport={handleUndoById}
            onGoImport={() => {
              setActiveImport(null);
              setLastReceipt(null);
              setView('import');
            }}
          />
        )}
      </main>

      {IS_FILM_MODE && (
        <FilmDirector
          onDropSampleFile={handleSampleSelected}
          onSetDragging={setFilmDragging}
        />
      )}
    </div>
  );
}
