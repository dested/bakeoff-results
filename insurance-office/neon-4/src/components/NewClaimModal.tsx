import React, { useEffect, useState } from 'react';
import { X, Search, AlertTriangle, CheckCircle2, FilePlus2 } from 'lucide-react';
import { api, ApiError } from '../api';
import { User } from '../types';
import { formatMoneyWhole, productBadgeClass } from '../utils/format';

interface Props {
  user: User;
  people: User[];
  codes: Record<string, Record<string, string>>;
  portalDate: string;
  preselectedPolicy?: {
    id: string;
    customerName: string;
    office: string;
    product: string;
    insured: string;
    covers: string[];
    startDate: string;
    endDate: string | null;
    endedBecause: string | null;
    limitCents: number;
    deductibleCents: number;
  } | null;
  onClose: () => void;
  onCreated: (claimId: string) => void;
}

export const NewClaimModal: React.FC<Props> = ({
  user,
  people,
  codes,
  portalDate,
  preselectedPolicy,
  onClose,
  onCreated,
}) => {
  const [searchQ, setSearchQ] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [selectedPolicy, setSelectedPolicy] = useState<any>(preselectedPolicy ?? null);
  const [lossCode, setLossCode] = useState('STM');
  const [lossDate, setLossDate] = useState(portalDate);
  const [place, setPlace] = useState('');
  const [whatHappened, setWhatHappened] = useState('');
  const [adjusterId, setAdjusterId] = useState('');
  const [intakeNote, setIntakeNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedPolicy) return;
    const t = setTimeout(async () => {
      try {
        const res = await api.searchCustomers(searchQ, 12);
        setResults(res.customers ?? []);
      } catch {
        // ignore
      }
    }, 150);
    return () => clearTimeout(t);
  }, [searchQ, selectedPolicy]);

  // Real-time coverage preview
  const coverageIssues: string[] = [];
  if (selectedPolicy) {
    if (lossDate && lossDate < selectedPolicy.startDate) {
      coverageIssues.push(`Loss date ${lossDate} is before policy start (${selectedPolicy.startDate}).`);
    }
    if (lossDate && selectedPolicy.endDate && lossDate > selectedPolicy.endDate) {
      coverageIssues.push(
        `Policy ended on ${selectedPolicy.endDate}${selectedPolicy.endedBecause ? ` (${selectedPolicy.endedBecause})` : ''}.`
      );
    }
    const coversArr: string[] = Array.isArray(selectedPolicy.covers)
      ? selectedPolicy.covers
      : String(selectedPolicy.covers ?? '').split(/\s+/);
    if (lossCode && !coversArr.includes(lossCode)) {
      coverageIssues.push(
        `${codes.losses?.[lossCode] ?? lossCode} (${lossCode}) is not covered by policy ${selectedPolicy.id}.`
      );
    }
  }

  const officeAdjusters = selectedPolicy
    ? people
        .filter((p) => p.active && p.role === 'ADJUSTER' && p.team === selectedPolicy.office)
        .sort((a, b) => (a.openClaims ?? 0) - (b.openClaims ?? 0))
    : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPolicy) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await api.createClaim({
        policyId: selectedPolicy.id,
        lossCode,
        lossDate,
        place,
        whatHappened,
        adjusterId: adjusterId || null,
        intakeNote,
      });
      onCreated(created.id);
    } catch (err: any) {
      setError(err instanceof ApiError ? err.message : 'Failed to create claim.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white border border-[#D4D0C4] rounded-lg shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-[#112920]">
            <FilePlus2 className="w-4 h-4 text-[#1B4332]" />
            Open New Claim
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-[#EEEDE8] cursor-pointer">
            <X className="w-4 h-4 text-[#5F6C66]" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {!selectedPolicy ? (
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-[#3E4B45]">
                1. Find customer or policy (half a name, phone number, or last 4 digits of policy)
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-[#707C77] absolute left-3 top-2.5" />
                <input
                  autoFocus
                  type="text"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="e.g. Escobar, 4876, 555-418-5326, Birchmere..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-[#CCC7B9] rounded-md bg-white"
                />
              </div>

              <div className="divide-y divide-[#ECEAE2] border border-[#E3E0D6] rounded-md max-h-[380px] overflow-y-auto">
                {results.length === 0 && (
                  <div className="p-4 text-xs text-[#707C77] text-center">No matching customers found.</div>
                )}
                {results.map((c) => (
                  <div key={c.id} className="p-3 bg-white">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-[#17211D]">{c.name}</span>
                        <span className="font-mono-code text-[11px] text-[#66736D]">{c.id}</span>
                        {c.hasDuplicateRecords && (
                          <span className="text-[10.5px] px-1.5 py-0.5 rounded bg-[#FEF5E4] text-[#9A5B0B] border border-[#F4D9A7]">
                            {c.aliases.length} linked IDs
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-[#5F6C66]">
                        {c.phone} · {c.town}
                      </span>
                    </div>
                    <div className="mt-2 space-y-1.5">
                      {c.policies
                        .filter((p: any) => user.role !== 'SUPERVISOR' || p.office === user.team)
                        .map((p: any) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setSelectedPolicy({ ...p, customerName: c.name });
                              setPlace(`${c.address}, ${c.town}`);
                              if (p.covers.length > 0) setLossCode(p.covers[0]);
                            }}
                            className="w-full text-left px-3 py-2 rounded border border-[#E3E0D6] hover:border-[#1B4332] hover:bg-[#F5F9F7] flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded border ${productBadgeClass(p.product)}`}>
                                  {p.product}
                                </span>
                                <span className="font-mono-code text-xs font-medium text-[#17211D]">{p.id}</span>
                                <span className="text-xs text-[#4C5853] truncate">{p.insured}</span>
                              </div>
                              <div className="text-[11px] text-[#66736D] mt-0.5">
                                {p.office} · Limit {formatMoneyWhole(p.limitCents)} · Deductible {formatMoneyWhole(p.deductibleCents)} · Covers {p.covers.join(' ')}
                              </div>
                            </div>
                            <span
                              className={`text-[11px] font-medium px-2 py-0.5 rounded shrink-0 ${
                                p.active
                                  ? 'bg-[#E8F5EE] text-[#1D6B48]'
                                  : 'bg-[#FEECEB] text-[#B42318]'
                              }`}
                            >
                              {p.active ? 'Active' : `Ended ${p.endDate}`}
                            </span>
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Selected policy banner */}
              <div className="p-3 rounded-md bg-[#FAF9F6] border border-[#E3E0D6] flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-[#17211D]">{selectedPolicy.customerName}</span>
                    <span className="font-mono-code text-xs text-[#1B4332] font-medium">{selectedPolicy.id}</span>
                    <span className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded border ${productBadgeClass(selectedPolicy.product)}`}>
                      {selectedPolicy.product}
                    </span>
                  </div>
                  <div className="text-xs text-[#5F6C66] mt-0.5">
                    {selectedPolicy.insured} · {selectedPolicy.office} · Deductible {formatMoneyWhole(selectedPolicy.deductibleCents)} · Limit {formatMoneyWhole(selectedPolicy.limitCents)}
                  </div>
                </div>
                {!preselectedPolicy && (
                  <button
                    type="button"
                    onClick={() => setSelectedPolicy(null)}
                    className="text-xs text-[#1B4332] hover:underline shrink-0 cursor-pointer"
                  >
                    Change policy
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3E4B45] mb-1">Loss Type</label>
                  <select
                    value={lossCode}
                    onChange={(e) => setLossCode(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm border border-[#CCC7B9] rounded-md bg-white"
                  >
                    {Object.entries(codes.losses ?? {}).map(([code, label]) => (
                      <option key={code} value={code}>
                        {code} — {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3E4B45] mb-1">Loss Date</label>
                  <input
                    type="date"
                    value={lossDate}
                    max={portalDate}
                    onChange={(e) => setLossDate(e.target.value)}
                    required
                    className="w-full px-2.5 py-1.5 text-sm border border-[#CCC7B9] rounded-md bg-white font-mono-code"
                  />
                </div>
              </div>

              {/* Instant coverage check */}
              {coverageIssues.length > 0 ? (
                <div className="p-3 rounded-md bg-[#FEECEB] border border-[#F5C2BE] text-xs text-[#9E2219] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Coverage Warning (claim can still be recorded for review)</div>
                    {coverageIssues.map((msg) => (
                      <div key={msg}>{msg}</div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="px-3 py-2 rounded-md bg-[#E8F5EE] border border-[#BDE2CE] text-xs text-[#1D6B48] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Policy was active on {lossDate} and covers {codes.losses?.[lossCode] ?? lossCode} ({lossCode}).
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#3E4B45] mb-1">Place of Loss</label>
                <input
                  type="text"
                  value={place}
                  onChange={(e) => setPlace(e.target.value)}
                  required
                  placeholder="Address, dock, or road"
                  className="w-full px-3 py-1.5 text-sm border border-[#CCC7B9] rounded-md bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3E4B45] mb-1">What Happened</label>
                <textarea
                  value={whatHappened}
                  onChange={(e) => setWhatHappened(e.target.value)}
                  required
                  rows={3}
                  placeholder="Take down the facts in the customer's words..."
                  className="w-full px-3 py-1.5 text-sm border border-[#CCC7B9] rounded-md bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3E4B45] mb-1">
                    Hand Off to Adjuster ({selectedPolicy.office})
                  </label>
                  <select
                    value={adjusterId}
                    onChange={(e) => setAdjusterId(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-sm border border-[#CCC7B9] rounded-md bg-white"
                  >
                    <option value="">Leave unassigned in {selectedPolicy.office} queue</option>
                    {officeAdjusters.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.openClaims ?? 0} open · limit {formatMoneyWhole(a.limitCents)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3E4B45] mb-1">
                    Intake Note (optional)
                  </label>
                  <input
                    type="text"
                    value={intakeNote}
                    onChange={(e) => setIntakeNote(e.target.value)}
                    placeholder="Best callback time, photos coming, etc."
                    className="w-full px-3 py-1.5 text-sm border border-[#CCC7B9] rounded-md bg-white"
                  />
                </div>
              </div>

              {error && (
                <div className="p-2.5 rounded-md bg-[#FEECEB] border border-[#F5C2BE] text-xs text-[#B42318]">
                  {error}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#E3E0D6]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 text-xs font-medium rounded-md border border-[#CCC7B9] text-[#3E4B45] hover:bg-[#F0EFEA] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 text-xs font-semibold rounded-md bg-[#1B4332] hover:bg-[#143326] text-white disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Opening Claim...' : 'Open Claim'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
