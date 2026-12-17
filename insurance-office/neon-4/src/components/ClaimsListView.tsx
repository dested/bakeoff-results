import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  Download,
  Bookmark,
  Plus,
  Trash2,
  X,
  ArrowUpDown,
  AlertTriangle,
  Stamp,
  CheckSquare,
  Square,
  Users,
  CheckCircle2,
} from 'lucide-react';
import { api, ApiError, buildClaimsQueryString } from '../api';
import { ClaimListItem, ClaimsFilterState, SavedFilter, User } from '../types';
import {
  formatMoney,
  productBadgeClass,
  statusBadgeClass,
  statusLabel,
} from '../utils/format';

interface Props {
  user: User;
  people: User[];
  codes: Record<string, Record<string, string>>;
  filters: ClaimsFilterState;
  refreshKey: number;
  onChangeFilters: (next: ClaimsFilterState) => void;
  onOpenClaim: (id: string) => void;
  onDataChanged: () => void;
}

export const ClaimsListView: React.FC<Props> = ({
  user,
  people,
  codes,
  filters,
  refreshKey,
  onChangeFilters,
  onOpenClaim,
  onDataChanged,
}) => {
  const isIntake = user.role === 'INTAKE';
  const isAuditor = user.role === 'AUDITOR';

  const [rows, setRows] = useState<ClaimListItem[]>([]);
  const [meta, setMeta] = useState({
    totalCount: 0,
    openCount: 0,
    openReserveCents: 0,
    paidCents: null as number | null,
    overdueCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [limit, setLimit] = useState(150);
  const [offset, setOffset] = useState(0);
  const [searchInput, setSearchInput] = useState(filters.q ?? '');

  // Saved filters
  const [savedFilters, setSavedFilters] = useState<SavedFilter[]>([]);
  const [savingFilter, setSavingFilter] = useState(false);
  const [newFilterName, setNewFilterName] = useState('');

  // Keyboard cursor & bulk selection
  const [focusIdx, setFocusIdx] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkAdjuster, setBulkAdjuster] = useState('');
  const [bulkStatus, setBulkStatus] = useState('');
  const [bulkNote, setBulkNote] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const rowRefs = useRef<Map<number, HTMLTableRowElement>>(new Map());

  useEffect(() => {
    setSearchInput(filters.q ?? '');
    setOffset(0);
  }, [filters.q]);

  // Debounce typing in search input
  useEffect(() => {
    const t = setTimeout(() => {
      if ((filters.q ?? '') !== searchInput) {
        onChangeFilters({ ...filters, q: searchInput || undefined });
      }
    }, 160);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadClaims = async () => {
    setLoading(true);
    try {
      const res = await api.getClaims(filters, limit, offset);
      setRows(res.rows);
      setMeta({
        totalCount: res.totalCount,
        openCount: res.openCount,
        openReserveCents: res.openReserveCents,
        paidCents: res.paidCents,
        overdueCount: res.overdueCount,
      });
      setFocusIdx(0);
    } finally {
      setLoading(false);
    }
  };

  const loadSavedFilters = async () => {
    try {
      const res = await api.getSavedFilters();
      setSavedFilters(res.filters ?? []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadClaims();
  }, [JSON.stringify(filters), limit, offset, user.id, refreshKey]);

  useEffect(() => {
    loadSavedFilters();
  }, [user.id]);

  // Full keyboard navigation (J/K, Enter, X, /, E)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === '/' && !inInput) {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (inInput) return;

      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusIdx((i) => {
          const next = Math.min(rows.length - 1, i + 1);
          rowRefs.current.get(next)?.scrollIntoView({ block: 'nearest' });
          return next;
        });
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusIdx((i) => {
          const next = Math.max(0, i - 1);
          rowRefs.current.get(next)?.scrollIntoView({ block: 'nearest' });
          return next;
        });
      } else if (e.key === 'Enter' && rows[focusIdx]) {
        e.preventDefault();
        onOpenClaim(rows[focusIdx].id);
      } else if ((e.key === 'x' || e.key === 'X') && rows[focusIdx] && !isAuditor) {
        e.preventDefault();
        const id = rows[focusIdx].id;
        setSelectedIds((prev) => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
      } else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        triggerExport();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [rows, focusIdx, filters, isAuditor]);

  const triggerExport = () => {
    const url = `/api/claims/export${buildClaimsQueryString(filters)}`;
    window.location.href = url;
  };

  const toggleSort = (col: string) => {
    const nextDir = filters.sort === col && filters.dir === 'desc' ? 'asc' : 'desc';
    onChangeFilters({ ...filters, sort: col, dir: nextDir });
  };

  const handleSaveFilter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFilterName.trim()) return;
    await api.saveFilter(newFilterName.trim(), filters);
    setNewFilterName('');
    setSavingFilter(false);
    await loadSavedFilters();
  };

  const handleDeleteFilter = async (id: number) => {
    await api.deleteSavedFilter(id);
    await loadSavedFilters();
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === rows.length && rows.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(rows.map((r) => r.id)));
    }
  };

  const runBulk = async (action: 'assign' | 'status' | 'note') => {
    if (selectedIds.size === 0) return;
    setBulkBusy(true);
    setBulkFeedback(null);
    try {
      const payload: any = { claimIds: [...selectedIds], action };
      if (action === 'assign') payload.adjusterId = bulkAdjuster;
      if (action === 'status') {
        payload.status = bulkStatus;
        if (bulkStatus === 'closed') payload.releaseReserve = true;
      }
      if (action === 'note') payload.note = bulkNote;
      const res = await api.bulkClaims(payload);
      const msg =
        res.failed.length === 0
          ? `Updated ${res.succeeded.length} claim${res.succeeded.length === 1 ? '' : 's'}.`
          : `Updated ${res.succeeded.length}; ${res.failed.length} skipped (${res.failed[0].id}: ${res.failed[0].error}).`;
      setBulkFeedback(msg);
      setSelectedIds(new Set());
      setBulkAdjuster('');
      setBulkStatus('');
      setBulkNote('');
      await loadClaims();
      onDataChanged();
    } catch (err: any) {
      setBulkFeedback(err instanceof ApiError ? err.message : 'Bulk update failed.');
    } finally {
      setBulkBusy(false);
    }
  };

  const assignableAdjusters = people.filter(
    (p) =>
      p.active &&
      p.role === 'ADJUSTER' &&
      (user.role !== 'SUPERVISOR' || p.team === user.team)
  );

  const scopeTabs =
    user.role === 'ADJUSTER'
      ? [
          { id: 'mine', label: 'My Claims' },
          { id: 'team', label: user.team ?? 'My Office' },
          { id: 'all', label: 'All Claims' },
        ]
      : user.role === 'SUPERVISOR'
      ? [
          { id: 'team', label: user.team ?? 'My Team' },
          { id: 'unassigned', label: 'Unassigned' },
          { id: 'all', label: 'All Offices' },
        ]
      : user.role === 'INTAKE'
      ? [
          { id: 'unassigned', label: 'Unassigned Queue' },
          { id: 'all', label: 'All Claims' },
        ]
      : [{ id: 'all', label: 'All Offices' }];

  const clearNonScopeFilters = () => {
    setSearchInput('');
    onChangeFilters({
      scope: filters.scope,
      status: 'new,open,decided',
      sort: 'priority',
      dir: 'desc',
    });
  };

  return (
    <div className="h-full flex flex-col">
      {/* Top Toolbar */}
      <div className="px-5 pt-4 pb-3 bg-white border-b border-[#E3E0D6] space-y-2.5 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="font-serif-brand text-xl font-medium text-[#112920]">Claims Workbench</h1>
            {/* Scope switcher */}
            <div className="inline-flex rounded-md border border-[#D8D4C8] bg-[#F4F3EE] p-0.5">
              {scopeTabs.map((t) => {
                const active = (filters.scope ?? 'all') === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-testid={`scope-${t.id}`}
                    onClick={() => onChangeFilters({ ...filters, scope: t.id, office: undefined, adjusterId: undefined })}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                      active ? 'bg-white text-[#112920] shadow-2xs' : 'text-[#5B6762] hover:text-[#17211D]'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="save-filter-btn"
              onClick={() => setSavingFilter((v) => !v)}
              className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#CCC7B9] bg-white hover:bg-[#F5F4EF] text-[#3E4B45] flex items-center gap-1.5 cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5" />
              Save View
            </button>
            <button
              type="button"
              data-testid="export-csv-btn"
              onClick={triggerExport}
              className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#1B4332] hover:bg-[#143326] text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV ({meta.totalCount})
              <span className="font-mono-code text-[10px] bg-black/20 px-1 rounded text-[#CFE4D9]">E</span>
            </button>
          </div>
        </div>

        {/* Search + Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[260px]">
            <Search className="w-3.5 h-3.5 text-[#707C77] absolute left-2.5 top-2.5" />
            <input
              ref={searchRef}
              data-testid="claims-search-input"
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search half a name, last 4 of policy, claim ID, phone, town, or story... ( / )"
              className="w-full pl-8 pr-7 py-1.5 text-xs border border-[#CCC7B9] rounded-md bg-[#FAF9F6] focus:bg-white"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="absolute right-2 top-2 text-[#707C77] hover:text-[#17211D] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={filters.status ?? 'new,open,decided'}
            onChange={(e) => onChangeFilters({ ...filters, status: e.target.value })}
            className="text-xs px-2.5 py-1.5 rounded-md border border-[#CCC7B9] bg-white"
          >
            <option value="new,open,decided">Active (New / Open / Decided)</option>
            <option value="all">All Statuses</option>
            <option value="new">New only</option>
            <option value="open">Open only</option>
            <option value="decided">Decided only</option>
            <option value="closed">Closed only</option>
          </select>

          <select
            value={filters.office ?? ''}
            onChange={(e) => onChangeFilters({ ...filters, office: e.target.value || undefined })}
            className="text-xs px-2.5 py-1.5 rounded-md border border-[#CCC7B9] bg-white"
          >
            <option value="">All Offices</option>
            <option value="North Shore">North Shore</option>
            <option value="South Shore">South Shore</option>
            <option value="Harbor">Harbor</option>
          </select>

          <select
            value={filters.product ?? ''}
            onChange={(e) => onChangeFilters({ ...filters, product: e.target.value || undefined })}
            className="text-xs px-2.5 py-1.5 rounded-md border border-[#CCC7B9] bg-white"
          >
            <option value="">All Products</option>
            <option value="HOME">Home</option>
            <option value="CAR">Car</option>
            <option value="BOAT">Boat</option>
          </select>

          <select
            value={filters.loss ?? ''}
            onChange={(e) => onChangeFilters({ ...filters, loss: e.target.value || undefined })}
            className="text-xs px-2.5 py-1.5 rounded-md border border-[#CCC7B9] bg-white max-w-[140px]"
          >
            <option value="">All Perils</option>
            {Object.entries(codes.losses ?? {}).map(([k, v]) => (
              <option key={k} value={k}>
                {k} — {v}
              </option>
            ))}
          </select>

          {/* Quick toggle chips */}
          <button
            type="button"
            onClick={() =>
              onChangeFilters({ ...filters, overdue: filters.overdue === 'true' ? undefined : 'true' })
            }
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
              filters.overdue === 'true'
                ? 'bg-[#FEF5E4] border-[#E4B865] text-[#8D5008]'
                : 'bg-white border-[#CCC7B9] text-[#4C5853] hover:bg-[#FAF9F6]'
            }`}
          >
            Overdue &gt;30d
          </button>

          <button
            type="button"
            onClick={() =>
              onChangeFilters({ ...filters, covered: filters.covered === 'false' ? undefined : 'false' })
            }
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
              filters.covered === 'false'
                ? 'bg-[#FEECEB] border-[#EEACA6] text-[#B42318]'
                : 'bg-white border-[#CCC7B9] text-[#4C5853] hover:bg-[#FAF9F6]'
            }`}
          >
            Not Covered
          </button>

          {!isIntake && (
            <button
              type="button"
              onClick={() =>
                onChangeFilters({
                  ...filters,
                  hasWaitingPayment: filters.hasWaitingPayment === 'true' ? undefined : 'true',
                })
              }
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
                filters.hasWaitingPayment === 'true'
                  ? 'bg-[#FEF5E4] border-[#E4B865] text-[#8D5008]'
                  : 'bg-white border-[#CCC7B9] text-[#4C5853] hover:bg-[#FAF9F6]'
              }`}
            >
              Waiting Signature
            </button>
          )}

          {(filters.ageBucket || filters.anomaly || filters.adjusterId || filters.overdue || filters.covered || filters.product || filters.loss || filters.hasWaitingPayment || filters.q) && (
            <button
              type="button"
              onClick={clearNonScopeFilters}
              className="text-xs text-[#66736D] hover:text-[#17211D] px-1.5 py-1 underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        {/* Saved Filters strip */}
        <div className="flex items-center flex-wrap gap-1.5 pt-0.5">
          <span className="text-[11px] font-medium text-[#707C77] mr-1">Saved Views:</span>
          {savedFilters.map((sf) => (
            <span
              key={sf.id}
              className="inline-flex items-center gap-1 text-[11.5px] bg-[#F4F3EE] hover:bg-[#EAE7DD] border border-[#DDD9CC] rounded px-2 py-0.5 text-[#313D38]"
            >
              <button
                type="button"
                onClick={() => {
                  setSearchInput(sf.filters.q ?? '');
                  onChangeFilters({ ...sf.filters });
                }}
                className="cursor-pointer font-medium"
              >
                {sf.name}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteFilter(sf.id)}
                className="text-[#8F9994] hover:text-[#B42318] cursor-pointer"
                title="Remove saved filter"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </span>
          ))}
          {filters.ageBucket && (
            <span className="text-[11px] bg-[#E8F2EC] text-[#1B4332] border border-[#C1DEC9] px-2 py-0.5 rounded font-medium">
              Age bucket: {filters.ageBucket}d
            </span>
          )}
          {filters.anomaly && (
            <span className="text-[11px] bg-[#FEECEB] text-[#B42318] border border-[#F5C2BE] px-2 py-0.5 rounded font-medium">
              Exception: {filters.anomaly.replace('_', ' ')}
            </span>
          )}
          {filters.adjusterId && (
            <span className="text-[11px] bg-[#EBF3FB] text-[#18497E] border border-[#C5DCF4] px-2 py-0.5 rounded font-medium">
              Adjuster: {filters.adjusterId === '__unassigned__' ? 'Unassigned' : people.find((p) => p.id === filters.adjusterId)?.name ?? filters.adjusterId}
            </span>
          )}
        </div>

        {/* Save Filter inline form */}
        {savingFilter && (
          <form onSubmit={handleSaveFilter} className="flex items-center gap-2 pt-1">
            <input
              autoFocus
              type="text"
              value={newFilterName}
              onChange={(e) => setNewFilterName(e.target.value)}
              placeholder="Name this view (e.g. My Storm Claims Over $5k)..."
              className="text-xs px-2.5 py-1 border border-[#1B4332] rounded bg-white w-72"
            />
            <button
              type="submit"
              className="px-2.5 py-1 text-xs font-semibold rounded bg-[#1B4332] text-white cursor-pointer flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Save
            </button>
            <button
              type="button"
              onClick={() => setSavingFilter(false)}
              className="text-xs text-[#66736D] hover:text-[#17211D] cursor-pointer"
            >
              Cancel
            </button>
          </form>
        )}

        {/* Bulk Action Bar */}
        {selectedIds.size > 0 && !isAuditor && (
          <div className="p-2.5 rounded-md bg-[#122920] text-white flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 font-semibold">
              <Users className="w-4 h-4 text-[#9CD4B9]" />
              <span>{selectedIds.size} selected</span>
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="text-[11px] text-[#9BB7A9] hover:text-white underline ml-1 cursor-pointer"
              >
                Clear
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(user.role === 'SUPERVISOR' || user.role === 'INTAKE') && (
                <div className="flex items-center gap-1">
                  <select
                    value={bulkAdjuster}
                    onChange={(e) => setBulkAdjuster(e.target.value)}
                    className="text-xs px-2 py-1 rounded bg-white text-[#17211D]"
                  >
                    <option value="">Assign to...</option>
                    {assignableAdjusters.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.team})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!bulkAdjuster || bulkBusy}
                    onClick={() => runBulk('assign')}
                    className="px-2.5 py-1 rounded bg-[#2A624A] hover:bg-[#34785B] font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Reassign
                  </button>
                </div>
              )}

              {(user.role === 'SUPERVISOR' || user.role === 'ADJUSTER') && (
                <div className="flex items-center gap-1">
                  <select
                    value={bulkStatus}
                    onChange={(e) => setBulkStatus(e.target.value)}
                    className="text-xs px-2 py-1 rounded bg-white text-[#17211D]"
                  >
                    <option value="">Set status...</option>
                    <option value="open">Open</option>
                    <option value="decided">Decided</option>
                    <option value="closed">Close (release reserve)</option>
                  </select>
                  <button
                    type="button"
                    disabled={!bulkStatus || bulkBusy}
                    onClick={() => runBulk('status')}
                    className="px-2.5 py-1 rounded bg-[#2A624A] hover:bg-[#34785B] font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              )}

              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={bulkNote}
                  onChange={(e) => setBulkNote(e.target.value)}
                  placeholder="Add note to selected..."
                  className="text-xs px-2 py-1 rounded bg-white text-[#17211D] w-44"
                />
                <button
                  type="button"
                  disabled={!bulkNote.trim() || bulkBusy}
                  onClick={() => runBulk('note')}
                  className="px-2.5 py-1 rounded bg-[#2A624A] hover:bg-[#34785B] font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Post Note
                </button>
              </div>
            </div>
          </div>
        )}

        {bulkFeedback && (
          <div className="px-3 py-1.5 rounded bg-[#E8F5EE] border border-[#BDE2CE] text-xs text-[#1B4332] flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {bulkFeedback}
            </span>
            <button type="button" onClick={() => setBulkFeedback(null)} className="cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Main High-Density Data Table */}
      <div className="flex-1 overflow-auto bg-white">
        <table className="w-full text-xs border-collapse">
          <thead className="sticky top-0 z-10 bg-[#F4F3EE] border-b border-[#DDD9CC] text-[11px] text-[#5B6762] uppercase tracking-wider">
            <tr>
              {!isAuditor && (
                <th className="w-8 px-3 py-2 text-left">
                  <button type="button" onClick={toggleSelectAll} className="cursor-pointer text-[#66736D]">
                    {selectedIds.size === rows.length && rows.length > 0 ? (
                      <CheckSquare className="w-3.5 h-3.5 text-[#1B4332]" />
                    ) : (
                      <Square className="w-3.5 h-3.5" />
                    )}
                  </button>
                </th>
              )}
              <SortTh label="Claim" col="id" active={filters.sort} onSort={toggleSort} />
              <SortTh label="Status" col="status" active={filters.sort} onSort={toggleSort} />
              <SortTh label="Customer & Policy" col="customer" active={filters.sort} onSort={toggleSort} />
              <th className="px-3 py-2 text-left font-semibold">Loss &amp; Story</th>
              <SortTh label="Adjuster" col="adjuster" active={filters.sort} onSort={toggleSort} />
              <SortTh label="Inactive" col="age" active={filters.sort} onSort={toggleSort} align="right" />
              <SortTh label="Reserve" col="reserve" active={filters.sort} onSort={toggleSort} align="right" />
              {!isIntake && (
                <SortTh label="Net Paid" col="paid" active={filters.sort} onSort={toggleSort} align="right" />
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEAE2]">
            {loading && rows.length === 0 && (
              <tr>
                <td colSpan={9} className="p-8 text-center text-[#707C77]">
                  Loading claims...
                </td>
              </tr>
            )}
            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={9} className="p-8 text-center text-[#707C77]">
                  No claims match the current filters.
                </td>
              </tr>
            )}
            {rows.map((r, idx) => {
              const isFocused = idx === focusIdx;
              const isSelected = selectedIds.has(r.id);
              return (
                <tr
                  key={r.id}
                  ref={(el) => {
                    if (el) rowRefs.current.set(idx, el);
                    else rowRefs.current.delete(idx);
                  }}
                  data-testid={`claim-row-${r.id}`}
                  onClick={() => {
                    setFocusIdx(idx);
                    onOpenClaim(r.id);
                  }}
                  className={`cursor-pointer transition-colors ${
                    isFocused
                      ? 'bg-[#EEF6F1] shadow-[inset_3px_0_0_#1B4332]'
                      : isSelected
                      ? 'bg-[#F5FAF7]'
                      : 'hover:bg-[#FAF9F6]'
                  }`}
                >
                  {!isAuditor && (
                    <td
                      className="px-3 py-2 align-middle"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedIds((prev) => {
                          const next = new Set(prev);
                          if (next.has(r.id)) next.delete(r.id);
                          else next.add(r.id);
                          return next;
                        });
                      }}
                    >
                      {isSelected ? (
                        <CheckSquare className="w-3.5 h-3.5 text-[#1B4332]" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-[#B4AFA0]" />
                      )}
                    </td>
                  )}
                  <td className="px-3 py-2 align-middle whitespace-nowrap">
                    <div className="font-mono-code font-semibold text-[#1B4332]">{r.id}</div>
                    <div className="font-mono-code text-[10.5px] text-[#707C77]">{r.lossDate}</div>
                  </td>
                  <td className="px-3 py-2 align-middle whitespace-nowrap">
                    <span className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded border ${statusBadgeClass(r.status)}`}>
                      {statusLabel(r.status)}
                    </span>
                    <div className="flex items-center gap-1 mt-1">
                      {!r.covered && (
                        <span
                          title="Policy coverage check failed"
                          className="inline-flex items-center gap-0.5 text-[10px] font-semibold bg-[#FEECEB] text-[#B42318] px-1.5 rounded"
                        >
                          <AlertTriangle className="w-2.5 h-2.5" />
                          Uncovered
                        </span>
                      )}
                      {r.waitingCount > 0 && !isIntake && (
                        <span
                          title="Payment waiting for second signature"
                          className="inline-flex items-center gap-0.5 text-[10px] font-semibold bg-[#FEF5E4] text-[#9A5B0B] px-1.5 rounded"
                        >
                          <Stamp className="w-2.5 h-2.5" />
                          Waiting
                        </span>
                      )}
                      {r.flags.includes('over_limit') && (
                        <span className="text-[10px] font-semibold bg-[#FEECEB] text-[#B42318] px-1.5 rounded">
                          Over Limit
                        </span>
                      )}
                      {r.flags.includes('sister_claim') && (
                        <span className="text-[10px] font-medium bg-[#FEF5E4] text-[#9A5B0B] px-1.5 rounded">
                          Sister
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2 align-middle">
                    <div className="font-medium text-[#17211D] leading-snug">
                      {r.customerName}
                      {r.isDuplicateCustomer && (
                        <span className="ml-1.5 text-[10px] text-[#9A5B0B] bg-[#FEF5E4] px-1 rounded">
                          alias
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className={`text-[10px] font-semibold px-1 rounded border ${productBadgeClass(r.product)}`}>
                        {r.product}
                      </span>
                      <span className="font-mono-code text-[11px] text-[#5F6C66]">{r.policyId}</span>
                      <span className="text-[11px] text-[#7D8984]">{r.customerTown}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2 align-middle max-w-[340px]">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-code text-[11px] font-semibold text-[#313D38]">{r.lossCode}</span>
                      <span className="text-[11px] text-[#66736D] truncate">{r.lossLabel}</span>
                    </div>
                    <div className="text-[11.5px] text-[#4C5853] truncate mt-0.5">{r.whatHappened}</div>
                  </td>
                  <td className="px-3 py-2 align-middle whitespace-nowrap">
                    <div
                      className={`font-medium ${
                        r.adjusterLeftDate
                          ? 'text-[#B42318]'
                          : !r.adjusterName
                          ? 'text-[#9A5B0B] italic'
                          : 'text-[#17211D]'
                      }`}
                    >
                      {r.adjusterName ?? 'Unassigned'}
                      {r.adjusterLeftDate && ' (Left)'}
                    </div>
                    <div className="text-[11px] text-[#707C77]">{r.office}</div>
                  </td>
                  <td className="px-3 py-2 align-middle text-right whitespace-nowrap num">
                    {r.status === 'closed' ? (
                      <span className="text-[#8A948F]">Closed</span>
                    ) : (
                      <span
                        className={`font-medium px-1.5 py-0.5 rounded ${
                          r.daysInactive > 60
                            ? 'bg-[#FEECEB] text-[#B42318]'
                            : r.daysInactive > 30
                            ? 'bg-[#FEF5E4] text-[#9A5B0B]'
                            : 'text-[#4C5853]'
                        }`}
                      >
                        {r.daysInactive}d
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 align-middle text-right whitespace-nowrap num font-medium text-[#17211D]">
                    {formatMoney(r.reserveCents)}
                    {r.status === 'closed' && r.reserveCents > 0 && (
                      <div className="text-[10px] text-[#9A5B0B]">stale</div>
                    )}
                  </td>
                  {!isIntake && (
                    <td className="px-3 py-2 align-middle text-right whitespace-nowrap num font-medium text-[#17211D]">
                      {formatMoney(r.paidCents)}
                      {(r.waitingCents ?? 0) > 0 && (
                        <div className="text-[10.5px] text-[#9A5B0B]">+{formatMoney(r.waitingCents)} held</div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Sticky Footer Totals & Pagination */}
      <div className="px-5 py-2.5 bg-[#FAF9F6] border-t border-[#DDD9CC] flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
        <div className="flex items-center flex-wrap gap-4 text-[#3E4B45]">
          <span className="num font-semibold text-[#112920]">
            {meta.totalCount.toLocaleString()} claims
          </span>
          <span className="num">
            Open: <strong>{meta.openCount}</strong> ({meta.overdueCount} overdue)
          </span>
          <span className="num">
            Open Reserves: <strong>{formatMoney(meta.openReserveCents)}</strong>
          </span>
          {!isIntake && (
            <span className="num">
              Net Paid: <strong>{formatMoney(meta.paidCents)}</strong>
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-[#5F6C66]">
          <span className="hidden xl:inline text-[11px]">
            <span className="kbd">J</span>/<span className="kbd">K</span> move ·{' '}
            <span className="kbd">Enter</span> open · <span className="kbd">X</span> select ·{' '}
            <span className="kbd">E</span> export
          </span>
          {meta.totalCount > limit && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - limit))}
                className="px-2 py-0.5 rounded border border-[#CCC7B9] bg-white disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              <span className="num text-[11px]">
                {offset + 1}–{Math.min(offset + limit, meta.totalCount)} of {meta.totalCount}
              </span>
              <button
                type="button"
                disabled={offset + limit >= meta.totalCount}
                onClick={() => setOffset(offset + limit)}
                className="px-2 py-0.5 rounded border border-[#CCC7B9] bg-white disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
              {meta.totalCount <= 1500 && (
                <button
                  type="button"
                  onClick={() => {
                    setOffset(0);
                    setLimit(1500);
                  }}
                  className="text-[11px] text-[#1B4332] hover:underline ml-1 cursor-pointer"
                >
                  Show all
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const SortTh: React.FC<{
  label: string;
  col: string;
  active?: string;
  onSort: (c: string) => void;
  align?: 'left' | 'right';
}> = ({ label, col, active, onSort, align = 'left' }) => (
  <th className={`px-3 py-2 font-semibold ${align === 'right' ? 'text-right' : 'text-left'}`}>
    <button
      type="button"
      onClick={() => onSort(col)}
      className={`inline-flex items-center gap-1 hover:text-[#112920] cursor-pointer ${
        active === col ? 'text-[#1B4332]' : ''
      }`}
    >
      {label}
      <ArrowUpDown className="w-3 h-3 opacity-60" />
    </button>
  </th>
);
