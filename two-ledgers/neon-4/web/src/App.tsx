import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  BankLine,
  BookEntry,
  DrawerInspection,
  LedgerDataset,
  MatchGroup,
  NavTab,
  ReviewOption,
  WorkspaceState,
} from './types';
import {
  buildInitialState,
  buildReviewQueue,
  computeBridge,
  getUsedSets,
} from './lib/reconcileState';
import { formatMoney } from './lib/format';
import { audio } from './lib/audio';
import { startFilmChoreography } from './lib/filmDirector';
import { Sidebar } from './components/Sidebar';
import { StatusRibbon } from './components/StatusRibbon';
import { NeedsThoughtView } from './components/NeedsThoughtView';
import { WorkbenchView } from './components/WorkbenchView';
import { AutoMatchedView } from './components/AutoMatchedView';
import { BalanceProofView } from './components/BalanceProofView';
import { HandoverView } from './components/HandoverView';
import { OwnerBriefingView } from './components/OwnerBriefingView';
import { LineDrawer } from './components/LineDrawer';
import { ShortcutsModal, UploadYearModal } from './components/Modals';

const STORAGE_KEY_PREFIX = 'tern-street-ledger-v1:';

export function App() {
  const isFilmMode = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('film') === '1';
  }, []);

  const [dataset, setDataset] = useState<LedgerDataset | null>(null);
  const [state, setState] = useState<WorkspaceState | null>(null);
  const [undoStack, setUndoStack] = useState<WorkspaceState[]>([]);
  const [activeTab, setActiveTab] = useState<NavTab>(isFilmMode ? 'matched' : 'review');
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);
  const [wbBankSel, setWbBankSel] = useState<string[]>([]);
  const [wbBookSel, setWbBookSel] = useState<string[]>([]);
  const [drawer, setDrawer] = useState<DrawerInspection | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [muted, setMuted] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'ephemeral'>(
    isFilmMode ? 'ephemeral' : 'saved'
  );
  const [toast, setToast] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const toastTimer = useRef<number | null>(null);
  const saveTimer = useRef<number | null>(null);
  const filmStarted = useRef(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Load dataset from local server on mount
  useEffect(() => {
    let cancelled = false;
    const url = isFilmMode ? '/api/dataset?film=1' : '/api/dataset';
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((payload: { dataset: LedgerDataset; saved_state: WorkspaceState | null }) => {
        if (cancelled) return;
        const ds = payload.dataset;
        setDataset(ds);

        if (isFilmMode) {
          // Film mode ALWAYS starts from identical clean initial state and keeps nothing
          setState(buildInitialState(ds));
          return;
        }

        // Prefer server-persisted state, then localStorage, then clean initial state
        let restored: WorkspaceState | null = null;
        if (payload.saved_state && payload.saved_state.dataset_hash === ds.dataset_hash) {
          restored = payload.saved_state;
        } else {
          try {
            const raw = localStorage.getItem(STORAGE_KEY_PREFIX + ds.dataset_hash);
            if (raw) {
              const parsed = JSON.parse(raw) as WorkspaceState;
              if (parsed.dataset_hash === ds.dataset_hash) restored = parsed;
            }
          } catch {
            // ignore storage errors
          }
        }
        setState(restored ?? buildInitialState(ds));
      })
      .catch((err) => {
        if (!cancelled) setLoadError(String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [isFilmMode]);

  // Persist edits automatically in normal mode (NEVER in film mode!)
  const persistState = useCallback(
    (next: WorkspaceState) => {
      if (isFilmMode) return;
      setSaveStatus('saving');
      try {
        localStorage.setItem(STORAGE_KEY_PREFIX + next.dataset_hash, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => {
        fetch('/api/state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(next),
        })
          .then(() => setSaveStatus('saved'))
          .catch(() => setSaveStatus('saved'));
      }, 250);
    },
    [isFilmMode]
  );

  const commitState = useCallback(
    (updater: (prev: WorkspaceState) => WorkspaceState, recordUndo = true) => {
      setState((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        if (recordUndo) {
          setUndoStack((stack) => [...stack.slice(-49), prev]);
        }
        persistState(next);
        return next;
      });
    },
    [persistState]
  );

  const bankById = useMemo(
    () => new Map<string, BankLine>((dataset?.bank_lines ?? []).map((b) => [b.id, b])),
    [dataset]
  );
  const bookById = useMemo(
    () => new Map<string, BookEntry>((dataset?.book_entries ?? []).map((e) => [e.id, e])),
    [dataset]
  );

  const reviewCards = useMemo(() => {
    if (!dataset || !state) return [];
    return buildReviewQueue(dataset, state);
  }, [dataset, state]);

  const bridge = useMemo(() => {
    if (!dataset || !state) return null;
    return computeBridge(dataset, state);
  }, [dataset, state]);

  // Actions
  const handleUndo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setState(previous);
      persistState(previous);
      audio.playUnmatch();
      showToast('Undid last change');
      return stack.slice(0, -1);
    });
  }, [persistState, showToast]);

  const handleApplyOption = useCallback(
    (opt: ReviewOption) => {
      if (opt.action === 'match') {
        commitState((prev) => {
          const nextId = `M${String(prev.matches.length + 1 + Date.now() % 1000).padStart(4, '0')}`;
          const newMatch: MatchGroup = {
            id: nextId,
            bank: [...opt.bankIds],
            books: [...opt.bookIds],
            difference_cents: opt.difference_cents,
            why: opt.why,
            category: opt.category,
            source: 'accepted',
            verified: true,
            typo_type: opt.typo_type,
          };
          const bankOnly = { ...prev.bankOnly };
          const booksOnly = { ...prev.booksOnly };
          for (const id of opt.bankIds) delete bankOnly[id];
          for (const id of opt.bookIds) delete booksOnly[id];
          return {
            ...prev,
            matches: [...prev.matches, newMatch].sort((a, b) =>
              (a.bank[0] || '').localeCompare(b.bank[0] || '')
            ),
            bankOnly,
            booksOnly,
          };
        });
        audio.playMatchLock(opt.difference_cents === 0);
        showToast(
          opt.difference_cents === 0
            ? `Matched ${opt.bankIds.join(', ')} ↔ ${opt.bookIds.join(', ')} ($0.00 diff)`
            : `Matched with ${formatMoney(opt.difference_cents, { signed: true })} adjustment`
        );
      } else if (opt.action === 'bank_only') {
        commitState((prev) => {
          const bankOnly = { ...prev.bankOnly };
          for (const id of opt.bankIds) {
            bankOnly[id] = {
              id,
              category: opt.category,
              why: opt.why,
              source: 'confirmed',
            };
          }
          return { ...prev, bankOnly };
        });
        audio.playMatchLock(false);
        showToast(`Confirmed ${opt.bankIds.length} bank-only line${opt.bankIds.length > 1 ? 's' : ''}`);
      } else if (opt.action === 'books_only') {
        commitState((prev) => {
          const booksOnly = { ...prev.booksOnly };
          for (const id of opt.bookIds) {
            booksOnly[id] = {
              id,
              category: opt.category,
              why: opt.why,
              source: 'confirmed',
            };
          }
          return { ...prev, booksOnly };
        });
        audio.playMatchLock(false);
        showToast(`Confirmed ${opt.bookIds.length} books-only entr${opt.bookIds.length > 1 ? 'ies' : 'y'}`);
      }
    },
    [commitState, showToast]
  );

  const handleManualMatch = useCallback(
    (bankIds: string[], bookIds: string[], why: string) => {
      const bSum = bankIds.reduce((s, id) => s + (bankById.get(id)?.amount_cents ?? 0), 0);
      const eSum = bookIds.reduce((s, id) => s + (bookById.get(id)?.amount_cents ?? 0), 0);
      const diff = bSum - eSum;
      commitState((prev) => {
        const newMatch: MatchGroup = {
          id: `MM${Date.now().toString(36)}`,
          bank: [...bankIds].sort(),
          books: [...bookIds].sort(),
          difference_cents: diff,
          why,
          category: bankIds.length > 1 ? 'installments' : bookIds.length > 1 ? 'multi_invoice' : 'manual',
          source: 'manual',
          verified: true,
        };
        const bankOnly = { ...prev.bankOnly };
        const booksOnly = { ...prev.booksOnly };
        for (const id of bankIds) delete bankOnly[id];
        for (const id of bookIds) delete booksOnly[id];
        return {
          ...prev,
          matches: [...prev.matches, newMatch].sort((a, b) =>
            (a.bank[0] || '').localeCompare(b.bank[0] || '')
          ),
          bankOnly,
          booksOnly,
        };
      });
      setWbBankSel([]);
      setWbBookSel([]);
      audio.playMatchLock(diff === 0);
      showToast(
        `Matched ${bankIds.length} bank ↔ ${bookIds.length} book (${diff === 0 ? '$0.00 diff' : formatMoney(diff, { signed: true })})`
      );
    },
    [bankById, bookById, commitState, showToast]
  );

  const handleManualBankOnly = useCallback(
    (bankIds: string[], why: string) => {
      commitState((prev) => {
        const bankOnly = { ...prev.bankOnly };
        for (const id of bankIds) {
          const amt = bankById.get(id)?.amount_cents ?? 0;
          bankOnly[id] = {
            id,
            category: amt > 0 ? 'unrecorded_customer_receipt' : 'unrecorded_outflow',
            why,
            source: 'manual',
          };
        }
        return { ...prev, bankOnly };
      });
      setWbBankSel([]);
      audio.playMatchLock(false);
      showToast(`Marked ${bankIds.length} bank line${bankIds.length > 1 ? 's' : ''} as bank-only`);
    },
    [bankById, commitState, showToast]
  );

  const handleManualBooksOnly = useCallback(
    (bookIds: string[], why: string) => {
      commitState((prev) => {
        const booksOnly = { ...prev.booksOnly };
        for (const id of bookIds) {
          booksOnly[id] = {
            id,
            category: 'unmatched_book',
            why,
            source: 'manual',
          };
        }
        return { ...prev, booksOnly };
      });
      setWbBookSel([]);
      audio.playMatchLock(false);
      showToast(`Marked ${bookIds.length} book entr${bookIds.length > 1 ? 'ies' : 'y'} as books-only`);
    },
    [commitState, showToast]
  );

  const handleUnmatch = useCallback(
    (matchId: string) => {
      commitState((prev) => ({
        ...prev,
        matches: prev.matches.filter((m) => m.id !== matchId),
      }));
      audio.playUnmatch();
      showToast('Match taken apart — lines returned to Open');
    },
    [commitState, showToast]
  );

  const handleReopenBankOnly = useCallback(
    (bankId: string) => {
      commitState((prev) => {
        const bankOnly = { ...prev.bankOnly };
        delete bankOnly[bankId];
        return { ...prev, bankOnly };
      });
      audio.playUnmatch();
      showToast(`${bankId} returned to Open`);
    },
    [commitState, showToast]
  );

  const handleReopenBookOnly = useCallback(
    (bookId: string) => {
      commitState((prev) => {
        const booksOnly = { ...prev.booksOnly };
        delete booksOnly[bookId];
        return { ...prev, booksOnly };
      });
      audio.playUnmatch();
      showToast(`${bookId} returned to Open`);
    },
    [commitState, showToast]
  );

  const handleToggleVerify = useCallback(
    (matchIds: string[], verified: boolean) => {
      const set = new Set(matchIds);
      commitState(
        (prev) => ({
          ...prev,
          matches: prev.matches.map((m) => (set.has(m.id) ? { ...m, verified } : m)),
        }),
        false
      );
    },
    [commitState]
  );

  const handleReset = useCallback(() => {
    if (!dataset) return;
    const fresh = buildInitialState(dataset);
    setUndoStack([]);
    setState(fresh);
    setWbBankSel([]);
    setWbBookSel([]);
    if (!isFilmMode) {
      try {
        localStorage.removeItem(STORAGE_KEY_PREFIX + dataset.dataset_hash);
      } catch {
        // ignore
      }
      fetch('/api/state', { method: 'DELETE' }).catch(() => {});
    }
    audio.playUnmatch();
    showToast('Reset to initial auto-reconciled state');
  }, [dataset, isFilmMode, showToast]);

  const handleUploadYear = useCallback(
    async (bankCsv: string, booksCsv: string) => {
      const res = await fetch('/api/reconcile-upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bank_csv: bankCsv, books_csv: booksCsv }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Failed to reconcile uploaded CSVs');
      }
      const nextDs = data.dataset as LedgerDataset;
      setDataset(nextDs);
      setUndoStack([]);
      setState(buildInitialState(nextDs));
      setWbBankSel([]);
      setWbBookSel([]);
      setActiveTab('review');
      showToast(`Loaded & reconciled ${nextDs.year} (${nextDs.summary.bank_count} bank / ${nextDs.summary.books_count} books)`);
    },
    [showToast]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === '?') {
        e.preventDefault();
        setShowShortcuts((v) => !v);
      } else if (e.key === 'Escape') {
        if (drawer) setDrawer(null);
        else if (showShortcuts) setShowShortcuts(false);
        else if (showUpload) setShowUpload(false);
      } else if (e.key === '1') setActiveTab('review');
      else if (e.key === '2') setActiveTab('workbench');
      else if (e.key === '3') setActiveTab('matched');
      else if (e.key === '4') setActiveTab('proof');
      else if (e.key === '5') setActiveTab('handover');
      else if (e.key === '6') {
        setActiveTab('owner');
        audio.playOwnerReveal();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, drawer, showShortcuts, showUpload]);

  // Launch deterministic 60-second film choreography once dataset+state are ready when ?film=1
  const filmReady = Boolean(dataset && state);
  useEffect(() => {
    if (!isFilmMode || !filmReady || filmStarted.current) return;
    filmStarted.current = true;
    const stop = startFilmChoreography({
      setTab: (t) => setActiveTab(t),
      selectReviewCard: (id) => setSelectedReviewId(id),
      setWorkbenchSelection: (b, e) => {
        setWbBankSel(b);
        setWbBookSel(e);
      },
      closeDrawer: () => setDrawer(null),
    });
    return () => {
      stop();
      filmStarted.current = false;
    };
  }, [isFilmMode, filmReady]);

  if (loadError) {
    return (
      <div style={{ padding: 40, fontFamily: 'var(--font-sans)' }}>
        <h2 className="serif">Unable to load ledger data</h2>
        <p style={{ color: 'var(--crimson)' }}>{loadError}</p>
      </div>
    );
  }

  if (!dataset || !state || !bridge) {
    return (
      <div
        style={{
          height: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--paper)',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div className="serif" style={{ fontSize: 24, marginBottom: 6 }}>
            Tern Street Bindery
          </div>
          <div style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
            Reconciling bank statement &amp; books…
          </div>
        </div>
      </div>
    );
  }

  const { resolvedBank, resolvedBooks } = getUsedSets(state);
  const totalLines = dataset.summary.bank_count + dataset.summary.books_count;
  const resolvedTotal = resolvedBank.size + resolvedBooks.size;
  const openLineCount = totalLines - resolvedTotal;

  return (
    <div className="app-shell">
      <Sidebar
        year={dataset.year}
        activeTab={activeTab}
        onSelectTab={(t) => {
          setActiveTab(t);
          if (t === 'owner') audio.playOwnerReveal();
          else audio.playTick();
        }}
        reviewCount={reviewCards.length}
        openLineCount={openLineCount}
        matchedCount={state.matches.length}
        ownerCount={dataset.tell_the_owner_rich.length}
        isBalanced={bridge.isBalanced}
        onOpenUpload={() => setShowUpload(true)}
        onResetState={handleReset}
        isFilmMode={isFilmMode}
      />

      <div className="main-column">
        <StatusRibbon
          bridge={bridge}
          resolvedTotal={resolvedTotal}
          totalLines={totalLines}
          canUndo={undoStack.length > 0}
          onUndo={handleUndo}
          muted={muted}
          onToggleMute={() => {
            const next = !muted;
            setMuted(next);
            audio.setMuted(next);
          }}
          onOpenShortcuts={() => setShowShortcuts(true)}
          onClickProof={() => setActiveTab('proof')}
          saveStatus={saveStatus}
        />

        {activeTab === 'review' && (
          <NeedsThoughtView
            cards={reviewCards}
            selectedId={selectedReviewId}
            onSelectId={setSelectedReviewId}
            bankById={bankById}
            bookById={bookById}
            onApplyOption={handleApplyOption}
            onSendToWorkbench={(bIds, eIds) => {
              setWbBankSel(bIds);
              setWbBookSel(eIds);
              setActiveTab('workbench');
            }}
            onGoToProof={() => setActiveTab('proof')}
          />
        )}

        {activeTab === 'workbench' && (
          <WorkbenchView
            dataset={dataset}
            state={state}
            selectedBankIds={wbBankSel}
            selectedBookIds={wbBookSel}
            onChangeBankSelection={setWbBankSel}
            onChangeBookSelection={setWbBookSel}
            onCreateMatch={handleManualMatch}
            onMarkBankOnly={handleManualBankOnly}
            onMarkBooksOnly={handleManualBooksOnly}
            onUnmatch={handleUnmatch}
            onReopenBankOnly={handleReopenBankOnly}
            onReopenBookOnly={handleReopenBookOnly}
          />
        )}

        {activeTab === 'matched' && (
          <AutoMatchedView
            matches={state.matches}
            bankById={bankById}
            bookById={bookById}
            onToggleVerify={handleToggleVerify}
            onUnmatch={handleUnmatch}
          />
        )}

        {activeTab === 'proof' && (
          <BalanceProofView
            dataset={dataset}
            bridge={bridge}
            onInspect={(insp) => setDrawer(insp)}
            onGoToReview={() => setActiveTab('review')}
          />
        )}

        {activeTab === 'handover' && (
          <HandoverView
            dataset={dataset}
            state={state}
            bridge={bridge}
            bankById={bankById}
            bookById={bookById}
            onInspect={(insp) => setDrawer(insp)}
            onGoToOwner={() => {
              setActiveTab('owner');
              audio.playOwnerReveal();
            }}
          />
        )}

        {activeTab === 'owner' && (
          <OwnerBriefingView
            dataset={dataset}
            bankById={bankById}
            bookById={bookById}
            onInspect={(insp) => setDrawer(insp)}
          />
        )}
      </div>

      <LineDrawer
        inspection={drawer}
        bankById={bankById}
        bookById={bookById}
        matches={state.matches}
        onClose={() => setDrawer(null)}
        onUnmatch={handleUnmatch}
        onOpenInWorkbench={(bIds, eIds) => {
          setWbBankSel(bIds);
          setWbBookSel(eIds);
          setActiveTab('workbench');
        }}
      />

      <ShortcutsModal open={showShortcuts} onClose={() => setShowShortcuts(false)} />
      <UploadYearModal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        onLoadFiles={handleUploadYear}
      />

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
}

export default App;
