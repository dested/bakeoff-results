import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Lock,
  Send,
  Stamp,
  Ban,
  RefreshCw,
  DollarSign,
  RotateCcw,
  ShieldCheck,
  FileText,
  History,
  User as UserIcon,
  Phone,
  Mail,
  MapPin,
  ArrowRight,
  Info,
} from 'lucide-react';
import { api, ApiError } from '../api';
import { ClaimDetailData, ClaimStatus, User } from '../types';
import {
  centsToDollarInput,
  formatHistoryField,
  formatHistoryValue,
  formatMoney,
  formatMoneyWhole,
  parseDollarsToCents,
  productBadgeClass,
  roleLabel,
  statusBadgeClass,
  statusLabel,
} from '../utils/format';

interface Props {
  claimId: string;
  user: User;
  people: User[];
  refreshKey: number;
  onBack: () => void;
  onOpenClaim: (id: string) => void;
  onDataChanged: () => void;
}

function makeIdempotencyKey(claimId: string) {
  return `pay-${claimId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const ClaimDetailView: React.FC<Props> = ({
  claimId,
  user,
  people,
  refreshKey,
  onBack,
  onOpenClaim,
  onDataChanged,
}) => {
  const [detail, setDetail] = useState<ClaimDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ tone: 'ok' | 'err' | 'warn'; text: string } | null>(null);
  const [conflict, setConflict] = useState<{ message: string; currentVersion: number; latest: any } | null>(null);

  // Editable inline fields
  const [reserveInput, setReserveInput] = useState('');
  const [estimateInput, setEstimateInput] = useState('');
  const [editingReserve, setEditingReserve] = useState(false);
  const [editingEstimate, setEditingEstimate] = useState(false);
  const [savingPatch, setSavingPatch] = useState(false);

  // Payment / Recovery form
  const [payMode, setPayMode] = useState<'payment' | 'recovery'>('payment');
  const [payeeInput, setPayeeInput] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [payKey, setPayKey] = useState(() => makeIdempotencyKey(claimId));
  const [paying, setPaying] = useState(false);

  // Note composer
  const [noteInput, setNoteInput] = useState('');
  const [postingNote, setPostingNote] = useState(false);
  const notesScrollRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (notesScrollRef.current) {
      notesScrollRef.current.scrollTop = notesScrollRef.current.scrollHeight;
    }
  }, [detail?.notes.length, claimId]);

  const load = async () => {
    setLoading(true);
    try {
      const res = (await api.getClaimDetail(claimId)) as ClaimDetailData;
      setDetail(res);
      setReserveInput(centsToDollarInput(res.claim.reserveCents));
      setEstimateInput(centsToDollarInput(res.claim.estimateCents));
      setConflict(null);
    } catch (err: any) {
      setBanner({ tone: 'err', text: err instanceof ApiError ? err.message : 'Failed to load claim.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setBanner(null);
    setConflict(null);
    setEditingReserve(false);
    setEditingEstimate(false);
    setPayeeInput('');
    setAmountInput('');
    setNoteInput('');
    setPayKey(makeIdempotencyKey(claimId));
    load();
  }, [claimId, user.id, refreshKey]);

  // Esc goes back to list when not typing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === 'Escape' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        onBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);

  const applyPatch = async (fields: Record<string, any>, successMsg: string) => {
    if (!detail) return;
    setSavingPatch(true);
    setBanner(null);
    setConflict(null);
    try {
      await api.patchClaim(claimId, { version: detail.claim.version, ...fields });
      setBanner({ tone: 'ok', text: successMsg });
      setEditingReserve(false);
      setEditingEstimate(false);
      await load();
      onDataChanged();
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 409) {
        setConflict({
          message: err.message,
          currentVersion: err.data?.currentVersion,
          latest: err.data?.claim,
        });
      } else {
        setBanner({ tone: 'err', text: err instanceof ApiError ? err.message : 'Update failed.' });
      }
    } finally {
      setSavingPatch(false);
    }
  };

  const handleSaveReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = parseDollarsToCents(reserveInput);
    if (cents === null) {
      setBanner({ tone: 'err', text: 'Enter a valid dollar amount (e.g. 2500.00).' });
      return;
    }
    await applyPatch({ reserveCents: cents }, `Reserve updated to ${formatMoney(cents)}.`);
  };

  const handleSaveEstimate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = estimateInput.trim() === '' ? null : parseDollarsToCents(estimateInput);
    if (estimateInput.trim() !== '' && cents === null) {
      setBanner({ tone: 'err', text: 'Enter a valid dollar amount for estimate.' });
      return;
    }
    await applyPatch(
      { estimateCents: cents },
      cents === null ? 'Estimate cleared.' : `Estimate updated to ${formatMoney(cents)}.`
    );
  };

  const handleStatusChange = async (nextStatus: ClaimStatus) => {
    if (!detail || nextStatus === detail.claim.status) return;
    const fields: Record<string, any> = { status: nextStatus };
    // When closing cleanly in the UI, release open reserve to $0 automatically
    if (nextStatus === 'closed' && detail.claim.reserveCents > 0) {
      fields.reserveCents = 0;
    }
    await applyPatch(
      fields,
      nextStatus === 'closed'
        ? detail.claim.reserveCents > 0
          ? `Claim ${claimId} closed and ${formatMoney(detail.claim.reserveCents)} reserve released to $0.00.`
          : `Claim ${claimId} closed.`
        : `Status changed to ${statusLabel(nextStatus)}.`
    );
  };

  const handleIssuePaymentOrRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    const cents = parseDollarsToCents(amountInput);
    if (cents === null || cents <= 0) {
      setBanner({ tone: 'err', text: 'Enter a positive dollar amount (e.g. 382.64).' });
      return;
    }
    if (!payeeInput.trim()) {
      setBanner({
        tone: 'err',
        text: payMode === 'payment' ? 'Enter a payee name.' : 'Enter the recovery source.',
      });
      return;
    }

    setPaying(true);
    setBanner(null);
    try {
      if (payMode === 'payment') {
        const res = await api.createPayment(claimId, {
          amountCents: cents,
          payee: payeeInput.trim(),
          key: payKey,
        });
        setBanner({
          tone: res.status === 'paid' ? 'ok' : 'warn',
          text:
            res.status === 'paid'
              ? `Payment ${res.id} (${formatMoney(cents)} to ${payeeInput.trim()}) issued and paid.`
              : `Payment ${res.id} (${formatMoney(cents)} to ${payeeInput.trim()}) exceeds your ${formatMoneyWhole(user.limitCents)} authority — held waiting for a second signature.`,
        });
        setPayKey(makeIdempotencyKey(claimId));
        setAmountInput('');
        setPayeeInput('');
      } else {
        const res = await api.createRecovery(claimId, {
          amountCents: cents,
          source: payeeInput.trim(),
        });
        setBanner({
          tone: 'ok',
          text: `Recovery ${res.id} (${formatMoney(cents)} from ${payeeInput.trim()}) recorded.`,
        });
        setAmountInput('');
        setPayeeInput('');
      }
      await load();
      onDataChanged();
    } catch (err: any) {
      setBanner({ tone: 'err', text: err instanceof ApiError ? err.message : 'Payment failed.' });
    } finally {
      setPaying(false);
    }
  };

  const handleApprovePayment = async (paymentId: string, amountCents: number) => {
    setBanner(null);
    try {
      await api.approvePayment(paymentId);
      setBanner({
        tone: 'ok',
        text: `Second signature recorded. Payment ${paymentId} (${formatMoney(amountCents)}) is now PAID.`,
      });
      await load();
      onDataChanged();
    } catch (err: any) {
      setBanner({ tone: 'err', text: err instanceof ApiError ? err.message : 'Approval failed.' });
    }
  };

  const handleVoidPayment = async (paymentId: string) => {
    setBanner(null);
    try {
      await api.voidPayment(paymentId);
      setBanner({ tone: 'warn', text: `Payment ${paymentId} voided before release.` });
      await load();
      onDataChanged();
    } catch (err: any) {
      setBanner({ tone: 'err', text: err instanceof ApiError ? err.message : 'Void failed.' });
    }
  };

  const handleAddNote = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!noteInput.trim()) return;
    setPostingNote(true);
    setBanner(null);
    try {
      await api.addNote(claimId, noteInput.trim());
      setNoteInput('');
      await load();
      onDataChanged();
    } catch (err: any) {
      setBanner({ tone: 'err', text: err instanceof ApiError ? err.message : 'Could not add note.' });
    } finally {
      setPostingNote(false);
    }
  };

  if (loading && !detail) {
    return <div className="p-8 text-sm text-[#66736D]">Loading claim {claimId}...</div>;
  }
  if (!detail) {
    return (
      <div className="p-8 space-y-3">
        <div className="text-sm text-[#B42318]">{banner?.text ?? 'Claim not found.'}</div>
        <button type="button" onClick={onBack} className="text-xs text-[#1B4332] underline cursor-pointer">
          Back to claims
        </button>
      </div>
    );
  }

  const { claim, coverage, policy, customer, financials, payments, notes, history, anomalies, permissions } = detail;
  const parsedAmountCents = parseDollarsToCents(amountInput);
  const willHoldForSignature =
    payMode === 'payment' &&
    parsedAmountCents !== null &&
    user.limitCents !== null &&
    parsedAmountCents > user.limitCents;

  const personName = (id: string) => people.find((p) => p.id === id)?.name ?? id;

  return (
    <div className="min-h-full flex flex-col">
      {/* Sticky Top Claim Context Header */}
      <div className="sticky top-0 z-20 bg-white border-b border-[#DDD9CC] px-6 py-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center flex-wrap gap-2.5">
            <button
              type="button"
              data-testid="back-to-claims"
              onClick={onBack}
              className="p-1.5 rounded-md border border-[#DDD9CC] hover:bg-[#F4F3EE] text-[#4C5853] cursor-pointer"
              title="Back to Claims (Esc)"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <span className="font-mono-code text-lg font-semibold text-[#112920]">{claim.id}</span>
            <span className={`text-xs font-semibold px-2.5 py-0.5 rounded border ${statusBadgeClass(claim.status)}`}>
              {statusLabel(claim.status)}
            </span>
            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${productBadgeClass(policy.product)}`}>
              {policy.productLabel} · {claim.lossCode}
            </span>
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded inline-flex items-center gap-1 ${
                coverage.covered
                  ? 'bg-[#E8F5EE] text-[#1D6B48]'
                  : 'bg-[#FEECEB] text-[#B42318]'
              }`}
            >
              {coverage.covered ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
              {coverage.covered ? 'Covered' : 'Not Covered'}
            </span>
            {claim.isOverdue && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#FEF5E4] text-[#9A5B0B]">
                Overdue {claim.daysInactive}d
              </span>
            )}
            <span className="font-mono-code text-[11px] text-[#707C77] bg-[#F4F3EE] px-1.5 py-0.5 rounded">
              v{claim.version}
            </span>
          </div>

          {/* Right Header Controls: Adjuster + Status Switcher */}
          <div className="flex items-center flex-wrap gap-2">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-[#66736D]">{claim.office} ·</span>
              {permissions.canReassign ? (
                <select
                  data-testid="claim-adjuster-select"
                  value={claim.adjusterId ?? ''}
                  disabled={savingPatch}
                  onChange={(e) =>
                    applyPatch(
                      { adjusterId: e.target.value || null },
                      e.target.value
                        ? `Assigned to ${personName(e.target.value)}.`
                        : 'Returned claim to unassigned queue.'
                    )
                  }
                  className="text-xs px-2 py-1 rounded border border-[#CCC7B9] bg-white font-medium"
                >
                  <option value="">Unassigned</option>
                  {claim.adjusterLeftDate && claim.adjusterId && (
                    <option value={claim.adjusterId} disabled>
                      {claim.adjusterName} (Left {claim.adjusterLeftDate})
                    </option>
                  )}
                  {detail.officeAdjusters.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.openCount} open)
                    </option>
                  ))}
                </select>
              ) : (
                <span className="font-medium text-[#17211D]">
                  {claim.adjusterName ?? 'Unassigned'}
                </span>
              )}
            </div>

            {permissions.canEditClaim && (
              <div className="inline-flex rounded-md border border-[#D4D0C4] bg-[#F4F3EE] p-0.5">
                {(['new', 'open', 'decided', 'closed'] as ClaimStatus[]).map((st) => {
                  const active = claim.status === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      data-testid={`status-btn-${st}`}
                      disabled={savingPatch || active}
                      onClick={() => handleStatusChange(st)}
                      className={`px-2.5 py-1 text-[11.5px] font-semibold rounded transition-colors cursor-pointer disabled:cursor-default ${
                        active
                          ? st === 'closed'
                            ? 'bg-[#3A433F] text-white'
                            : 'bg-[#1B4332] text-white'
                          : 'text-[#4C5853] hover:text-[#112920] hover:bg-white/70'
                      }`}
                    >
                      {statusLabel(st)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* What happens next guidance strip */}
        <div className="px-3 py-1.5 rounded-md bg-[#F6FAF8] border border-[#D4E6DC] text-xs text-[#193B2C] flex items-center gap-2">
          <ArrowRight className="w-3.5 h-3.5 text-[#1B4332] shrink-0" />
          <span className="font-semibold shrink-0">Next:</span>
          <span>{detail.nextStep}</span>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-6 max-w-[1440px] w-full mx-auto space-y-4">
        {/* Optimistic Concurrency 409 Conflict Banner */}
        {conflict && (
          <div
            data-testid="conflict-banner"
            className="p-4 rounded-lg bg-[#FEF5E4] border border-[#E5B863] text-xs text-[#703F05] flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#9A5B0B] shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-sm">Concurrent Edit Conflict (HTTP 409)</div>
                <p className="mt-0.5">{conflict.message}</p>
                {conflict.latest && (
                  <p className="mt-1 font-mono-code text-[11px]">
                    Latest on server (v{conflict.currentVersion}): Status {String(conflict.latest.status).toUpperCase()} ·
                    Reserve {formatMoney(conflict.latest.reserveCents)} · Adjuster {conflict.latest.adjusterId ?? 'Unassigned'}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={load}
              className="px-3 py-1.5 rounded bg-[#9A5B0B] hover:bg-[#7D4908] text-white font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reload Latest Version
            </button>
          </div>
        )}

        {/* Action Feedback Banner */}
        {banner && (
          <div
            data-testid="claim-feedback-banner"
            className={`px-3.5 py-2.5 rounded-md border text-xs font-medium flex items-center gap-2 ${
              banner.tone === 'ok'
                ? 'bg-[#E8F5EE] border-[#B6DFC8] text-[#1B4332]'
                : banner.tone === 'warn'
                ? 'bg-[#FEF5E4] border-[#E8C57B] text-[#8D5008]'
                : 'bg-[#FEECEB] border-[#F5C2BE] text-[#B42318]'
            }`}
          >
            {banner.tone === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        {/* Anomaly Alert Strip */}
        {anomalies.length > 0 && (
          <div className="space-y-2">
            {anomalies.map((a, i) => (
              <div
                key={`${a.code}-${i}`}
                className={`px-3.5 py-2.5 rounded-md border text-xs flex items-start justify-between gap-3 ${
                  a.severity === 'critical'
                    ? 'bg-[#FEECEB] border-[#F5C2BE] text-[#8A1C14]'
                    : a.severity === 'warning'
                    ? 'bg-[#FEF5E4] border-[#EED091] text-[#7D4908]'
                    : 'bg-[#EEF5FA] border-[#C5DCF0] text-[#1A4772]'
                }`}
              >
                <div className="flex items-start gap-2">
                  {a.severity === 'info' ? (
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <span className="font-semibold">{a.title}:</span> {a.detail}
                  </div>
                </div>
                {a.relatedClaimId && (
                  <button
                    type="button"
                    onClick={() => onOpenClaim(a.relatedClaimId!)}
                    className="font-mono-code font-semibold underline shrink-0 cursor-pointer"
                  >
                    Open {a.relatedClaimId} →
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* TWO-COLUMN WHOLE-CLAIM LAYOUT */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN (7 cols): Incident, Coverage, Financials & Payments */}
          <div className="xl:col-span-7 space-y-4">
            {/* 1. Incident & Facts */}
            <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#4C5853] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#1B4332]" />
                  What Happened
                </h2>
                <span className="font-mono-code text-[11px] text-[#66736D]">
                  Loss {claim.lossDate} · Reported {claim.reportedDate}
                  {claim.closedDate ? ` · Closed ${claim.closedDate}` : ''}
                </span>
              </div>
              <div className="p-4 space-y-3">
                <p className="text-[14px] text-[#17211D] leading-relaxed">{claim.whatHappened}</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#F0EFEA] text-xs">
                  <div>
                    <div className="text-[11px] text-[#707C77]">Peril</div>
                    <div className="font-semibold text-[#17211D]">
                      {claim.lossCode} — {claim.lossLabel}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#707C77]">Location</div>
                    <div className="font-medium text-[#17211D]">{claim.place}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#707C77]">Last Activity</div>
                    <div className={`font-mono-code font-medium ${claim.isOverdue ? 'text-[#B42318]' : 'text-[#17211D]'}`}>
                      {claim.lastActivityDate} ({claim.status === 'closed' ? 'closed' : `${claim.daysInactive}d ago`})
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#707C77]">Repair Estimate</div>
                    {!editingEstimate ? (
                      <div className="flex items-center gap-1.5">
                        <span className="num font-semibold text-[#17211D]">
                          {claim.estimateCents !== null ? formatMoney(claim.estimateCents) : 'Not yet in'}
                        </span>
                        {permissions.canEditClaim && (
                          <button
                            type="button"
                            onClick={() => setEditingEstimate(true)}
                            className="text-[11px] text-[#1B4332] hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                        )}
                      </div>
                    ) : (
                      <form onSubmit={handleSaveEstimate} className="flex items-center gap-1 mt-0.5">
                        <input
                          type="text"
                          value={estimateInput}
                          onChange={(e) => setEstimateInput(e.target.value)}
                          className="w-24 px-1.5 py-0.5 text-xs font-mono-code border border-[#1B4332] rounded"
                          placeholder="0.00"
                        />
                        <button type="submit" className="px-1.5 py-0.5 text-[11px] bg-[#1B4332] text-white rounded cursor-pointer">
                          Save
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* 2. Server Coverage Verification */}
            <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#4C5853] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#1B4332]" />
                  Coverage Check (Server-Enforced)
                </h2>
                <span className="font-mono-code text-[11px] text-[#66736D]">{policy.id}</span>
              </div>
              <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div
                  className={`p-3 rounded-md border flex items-start gap-2.5 ${
                    coverage.policyActiveOnLossDate
                      ? 'bg-[#F5FAF7] border-[#CCE6D7]'
                      : 'bg-[#FEECEB] border-[#F5C2BE]'
                  }`}
                >
                  {coverage.policyActiveOnLossDate ? (
                    <CheckCircle2 className="w-4 h-4 text-[#1D6B48] shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[#B42318] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold text-[#17211D]">Policy Effective Dates</div>
                    <div className="text-[#4C5853] mt-0.5 font-mono-code text-[11.5px]">
                      {policy.startDate} → {policy.endDate ?? 'Active'}
                    </div>
                    <div className="text-[11px] text-[#66736D] mt-0.5">
                      Loss on {claim.lossDate}
                      {policy.endedBecause ? ` · Ended: ${policy.endedBecause}` : ''}
                    </div>
                  </div>
                </div>

                <div
                  className={`p-3 rounded-md border flex items-start gap-2.5 ${
                    coverage.perilCovered
                      ? 'bg-[#F5FAF7] border-[#CCE6D7]'
                      : 'bg-[#FEECEB] border-[#F5C2BE]'
                  }`}
                >
                  {coverage.perilCovered ? (
                    <CheckCircle2 className="w-4 h-4 text-[#1D6B48] shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[#B42318] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-semibold text-[#17211D]">Peril Coverage ({claim.lossCode})</div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {policy.covers.map((c) => (
                        <span
                          key={c.code}
                          title={c.label}
                          className={`font-mono-code text-[10.5px] px-1.5 py-0.2 rounded border ${
                            c.code === claim.lossCode
                              ? 'bg-[#1B4332] text-white border-[#1B4332] font-semibold'
                              : 'bg-white text-[#4C5853] border-[#D8D4C8]'
                          }`}
                        >
                          {c.code}
                        </span>
                      ))}
                      {!coverage.perilCovered && (
                        <span className="font-mono-code text-[10.5px] px-1.5 py-0.2 rounded bg-[#B42318] text-white font-semibold">
                          {claim.lossCode} ✗
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 3. Money, Reserves & Payments Ledger (strictly hidden for Intake!) */}
            {!permissions.canSeePayments ? (
              <section className="bg-[#FAF9F6] border border-[#E3E0D6] rounded-lg p-4 flex items-center gap-3 text-xs text-[#5F6C66]">
                <Lock className="w-4 h-4 text-[#707C77] shrink-0" />
                <div>
                  <span className="font-semibold text-[#3E4B45]">Payment ledger hidden for Intake desk.</span>{' '}
                  Policy deductible is {formatMoney(policy.deductibleCents)} and policy limit is{' '}
                  {formatMoney(policy.limitCents)}.
                </div>
              </section>
            ) : (
              financials && (
                <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[#4C5853] flex items-center gap-1.5">
                      <DollarSign className="w-3.5 h-3.5 text-[#1B4332]" />
                      Reserves, Deductible &amp; Payments
                    </h2>
                    {financials.userAuthorityLimitCents !== null && (
                      <span className="font-mono-code text-[11px] text-[#5F6C66]">
                        Your limit: {formatMoneyWhole(financials.userAuthorityLimitCents)} / payment
                      </span>
                    )}
                  </div>

                  {/* 5-tile Financial Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#ECEAE2] border-b border-[#ECEAE2]">
                    <div className="p-3">
                      <div className="text-[11px] text-[#707C77]">Deductible (1×)</div>
                      <div className="num text-sm font-semibold text-[#17211D] mt-0.5">
                        {formatMoney(financials.deductibleCents)}
                      </div>
                      <div className="text-[10.5px] text-[#66736D]">
                        {financials.deductibleApplied ? 'Applied on prior pay' : 'Comes off once'}
                      </div>
                    </div>

                    <div className="p-3">
                      <div className="text-[11px] text-[#707C77] flex items-center justify-between">
                        <span>Reserve</span>
                        {permissions.canEditClaim && !editingReserve && (
                          <button
                            type="button"
                            data-testid="edit-reserve-btn"
                            onClick={() => setEditingReserve(true)}
                            className="text-[11px] text-[#1B4332] hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                        )}
                      </div>
                      {!editingReserve ? (
                        <>
                          <div className="num text-sm font-semibold text-[#17211D] mt-0.5">
                            {formatMoney(financials.reserveCents)}
                          </div>
                          {permissions.canEditClaim && financials.reserveCents > 0 && (
                            <button
                              type="button"
                              data-testid="release-reserve-btn"
                              disabled={savingPatch}
                              onClick={() =>
                                applyPatch({ reserveCents: 0 }, 'Reserve released to $0.00.')
                              }
                              className="text-[10.5px] text-[#9A5B0B] hover:underline cursor-pointer"
                            >
                              Release to $0
                            </button>
                          )}
                        </>
                      ) : (
                        <form onSubmit={handleSaveReserve} className="mt-1 space-y-1">
                          <input
                            data-testid="reserve-input"
                            autoFocus
                            type="text"
                            value={reserveInput}
                            onChange={(e) => setReserveInput(e.target.value)}
                            className="w-full px-1.5 py-0.5 text-xs font-mono-code border border-[#1B4332] rounded"
                          />
                          <div className="flex gap-1">
                            <button
                              type="submit"
                              data-testid="save-reserve-btn"
                              className="px-2 py-0.5 text-[10.5px] bg-[#1B4332] text-white rounded font-semibold cursor-pointer"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingReserve(false)}
                              className="px-1.5 py-0.5 text-[10.5px] text-[#66736D] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      )}
                    </div>

                    <div className="p-3">
                      <div className="text-[11px] text-[#707C77]">Net Paid</div>
                      <div className="num text-sm font-semibold text-[#112920] mt-0.5">
                        {formatMoney(financials.paidCents)}
                      </div>
                      <div className="text-[10.5px] text-[#66736D] num">
                        {financials.recoveredCents > 0
                          ? `Rec. −${formatMoney(financials.recoveredCents)}`
                          : financials.waitingCents > 0
                          ? `+${formatMoney(financials.waitingCents)} waiting`
                          : 'Issued payouts'}
                      </div>
                    </div>

                    <div className="p-3">
                      <div className="text-[11px] text-[#707C77]">Remaining Payable</div>
                      <div className="num text-sm font-semibold text-[#1B4332] mt-0.5">
                        {financials.remainingEstimatePayableCents !== null
                          ? formatMoney(financials.remainingEstimatePayableCents)
                          : '—'}
                      </div>
                      <div className="text-[10.5px] text-[#66736D]">Est. − Ded. − Paid</div>
                    </div>

                    <div className="p-3">
                      <div className="text-[11px] text-[#707C77]">Policy Limit Left</div>
                      <div
                        className={`num text-sm font-semibold mt-0.5 ${
                          financials.paidCents > financials.policyLimitCents
                            ? 'text-[#B42318]'
                            : 'text-[#17211D]'
                        }`}
                      >
                        {formatMoney(financials.remainingLimitCents)}
                      </div>
                      <div className="mt-1 h-1.5 bg-[#ECEAE2] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            financials.paidCents > financials.policyLimitCents
                              ? 'bg-[#B42318]'
                              : 'bg-[#1B4332]'
                          }`}
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(
                                0,
                                Math.round(
                                  ((financials.paidCents + financials.waitingCents) /
                                    Math.max(1, financials.policyLimitCents)) *
                                    100
                                )
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Payments Ledger Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-[#FAF9F6] border-b border-[#ECEAE2] text-[11px] text-[#66736D] uppercase tracking-wider text-left">
                          <th className="px-4 py-2 font-semibold">ID / Date</th>
                          <th className="px-3 py-2 font-semibold">Payee / Source</th>
                          <th className="px-3 py-2 font-semibold text-right">Amount</th>
                          <th className="px-3 py-2 font-semibold">Status</th>
                          <th className="px-3 py-2 font-semibold">Entered / Signed</th>
                          <th className="px-4 py-2 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ECEAE2]">
                        {(!payments || payments.length === 0) && (
                          <tr>
                            <td colSpan={6} className="px-4 py-3 text-[#707C77]">
                              No payments or recoveries recorded on this claim yet.
                            </td>
                          </tr>
                        )}
                        {payments?.map((p) => (
                          <tr key={p.id} className={p.status === 'void' ? 'opacity-55 bg-[#FAF9F6]' : ''}>
                            <td className="px-4 py-2.5 whitespace-nowrap">
                              <div className="font-mono-code font-semibold text-[#17211D]">{p.id}</div>
                              <div className="font-mono-code text-[10.5px] text-[#707C77]">{p.date}</div>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-medium text-[#17211D]">{p.payee}</div>
                              {p.isRecovery && (
                                <span className="text-[10px] font-semibold bg-[#E8F5EE] text-[#1D6B48] px-1.5 rounded">
                                  Recovery
                                </span>
                              )}
                            </td>
                            <td
                              className={`px-3 py-2.5 text-right num font-semibold whitespace-nowrap ${
                                p.isRecovery
                                  ? 'text-[#1D6B48]'
                                  : p.status === 'void'
                                  ? 'line-through text-[#707C77]'
                                  : 'text-[#112920]'
                              }`}
                            >
                              {formatMoney(p.amountCents)}
                            </td>
                            <td className="px-3 py-2.5 whitespace-nowrap">
                              {p.status === 'paid' && (
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#E8F5EE] text-[#1D6B48]">
                                  {p.isRecovery ? 'Received' : 'Paid'}
                                </span>
                              )}
                              {p.status === 'waiting' && (
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#FEF5E4] text-[#9A5B0B] inline-flex items-center gap-1">
                                  <Stamp className="w-3 h-3" />
                                  Waiting Signature
                                </span>
                              )}
                              {p.status === 'void' && (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#EEEDE8] text-[#66736D]">
                                  Void
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-[11.5px] text-[#4C5853]">
                              <div>By {p.enteredByName}</div>
                              {p.signedByName && (
                                <div className="text-[#1D6B48] font-medium">Signed by {p.signedByName}</div>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-right whitespace-nowrap">
                              {p.status === 'waiting' && (
                                <div className="inline-flex items-center gap-1.5">
                                  {p.canApprove && (
                                    <button
                                      type="button"
                                      data-testid={`approve-payment-${p.id}`}
                                      onClick={() => handleApprovePayment(p.id, p.amountCents)}
                                      className="px-2.5 py-1 rounded bg-[#1B4332] hover:bg-[#143326] text-white text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Stamp className="w-3 h-3" />
                                      Sign &amp; Pay
                                    </button>
                                  )}
                                  {permissions.canPay && (
                                    <button
                                      type="button"
                                      onClick={() => handleVoidPayment(p.id)}
                                      className="px-2 py-1 rounded border border-[#D4D0C4] hover:bg-[#FEECEB] hover:text-[#B42318] text-[#5F6C66] text-[11px] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Ban className="w-3 h-3" />
                                      Void
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Inline Issue Payment / Record Recovery Form */}
                  {permissions.canPay && claim.status !== 'closed' && (
                    <div className="p-4 bg-[#FAF9F6] border-t border-[#E3E0D6] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex rounded-md border border-[#D4D0C4] bg-white p-0.5 text-xs">
                          <button
                            type="button"
                            onClick={() => setPayMode('payment')}
                            className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                              payMode === 'payment' ? 'bg-[#1B4332] text-white' : 'text-[#4C5853]'
                            }`}
                          >
                            Issue Payment
                          </button>
                          <button
                            type="button"
                            onClick={() => setPayMode('recovery')}
                            className={`px-2.5 py-1 rounded font-semibold cursor-pointer flex items-center gap-1 ${
                              payMode === 'recovery' ? 'bg-[#1B4332] text-white' : 'text-[#4C5853]'
                            }`}
                          >
                            <RotateCcw className="w-3 h-3" />
                            Record Recovery
                          </button>
                        </div>

                        {payMode === 'payment' &&
                          coverage.covered &&
                          financials.remainingEstimatePayableCents !== null &&
                          financials.remainingEstimatePayableCents > 0 && (
                            <button
                              type="button"
                              data-testid="fill-suggested-payment"
                              onClick={() => {
                                setAmountInput(
                                  centsToDollarInput(financials.remainingEstimatePayableCents)
                                );
                                if (!payeeInput && detail.suggestedPayees.length > 0) {
                                  // Prefer vendor over customer if vendor was extracted from notes
                                  const preferred =
                                    detail.suggestedPayees.length > 1
                                      ? detail.suggestedPayees[1]
                                      : detail.suggestedPayees[0];
                                  setPayeeInput(preferred);
                                }
                              }}
                              className="text-xs font-medium text-[#1B4332] hover:underline cursor-pointer"
                            >
                              Fill remaining payable ({formatMoney(financials.remainingEstimatePayableCents)})
                            </button>
                          )}
                      </div>

                      {payMode === 'payment' && !coverage.covered ? (
                        <div
                          data-testid="payment-blocked-uncovered"
                          className="p-3 rounded-md bg-[#FEECEB] border border-[#F5C2BE] text-xs text-[#9E2219] flex items-center gap-2"
                        >
                          <Lock className="w-4 h-4 shrink-0" />
                          <span>
                            <strong>Payments blocked by coverage rule:</strong> {coverage.reasons.join(' ')}
                          </span>
                        </div>
                      ) : (
                        <form onSubmit={handleIssuePaymentOrRecovery} className="space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                            <div className="sm:col-span-6">
                              <label className="block text-[11px] font-semibold text-[#4C5853] mb-1">
                                {payMode === 'payment' ? 'Payee' : 'Recovery Source (Insurer / Court / Salvage)'}
                              </label>
                              <input
                                data-testid="payment-payee-input"
                                type="text"
                                value={payeeInput}
                                onChange={(e) => setPayeeInput(e.target.value)}
                                placeholder={
                                  payMode === 'payment' ? 'Vendor or customer name' : 'e.g. Stonebridge Auto & Home'
                                }
                                className="w-full px-2.5 py-1.5 text-xs border border-[#CCC7B9] rounded bg-white"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <label className="block text-[11px] font-semibold text-[#4C5853] mb-1">
                                {payMode === 'payment' ? 'Amount (Deductible Off)' : 'Amount Recovered ($)'}
                              </label>
                              <input
                                data-testid="payment-amount-input"
                                type="text"
                                value={amountInput}
                                onChange={(e) => setAmountInput(e.target.value)}
                                placeholder="0.00"
                                className="w-full px-2.5 py-1.5 text-xs font-mono-code border border-[#CCC7B9] rounded bg-white"
                              />
                            </div>
                            <div className="sm:col-span-3 flex items-end">
                              <button
                                type="submit"
                                data-testid="submit-payment-btn"
                                disabled={paying}
                                className={`w-full px-3 py-1.5 rounded text-xs font-semibold text-white cursor-pointer disabled:opacity-50 ${
                                  willHoldForSignature
                                    ? 'bg-[#9A5B0B] hover:bg-[#7D4908]'
                                    : 'bg-[#1B4332] hover:bg-[#143326]'
                                }`}
                              >
                                {paying
                                  ? 'Saving...'
                                  : payMode === 'recovery'
                                  ? 'Record Recovery'
                                  : willHoldForSignature
                                  ? 'Submit for Signature'
                                  : 'Issue Payment'}
                              </button>
                            </div>
                          </div>

                          {/* Quick payee chips from notes + customer */}
                          {payMode === 'payment' && detail.suggestedPayees.length > 0 && (
                            <div className="flex items-center flex-wrap gap-1.5 text-[11px]">
                              <span className="text-[#707C77]">Quick pick:</span>
                              {detail.suggestedPayees.map((sp) => (
                                <button
                                  key={sp}
                                  type="button"
                                  onClick={() => setPayeeInput(sp)}
                                  className="px-2 py-0.5 rounded bg-white border border-[#D8D4C8] hover:border-[#1B4332] text-[#313D38] cursor-pointer"
                                >
                                  {sp}
                                </button>
                              ))}
                            </div>
                          )}

                          {willHoldForSignature && (
                            <div className="text-[11.5px] text-[#8D5008] bg-[#FEF5E4] border border-[#EED091] px-2.5 py-1.5 rounded flex items-center gap-1.5">
                              <Stamp className="w-3.5 h-3.5 shrink-0" />
                              Amount exceeds your {formatMoneyWhole(user.limitCents)} limit — this payment will enter{' '}
                              <strong>Waiting for Second Signature</strong> for {claim.office}&apos;s supervisor.
                            </div>
                          )}
                        </form>
                      )}
                    </div>
                  )}
                </section>
              )
            )}
          </div>

          {/* RIGHT COLUMN (5 cols): Customer & Policy, Notes, Immutable Audit History */}
          <div className="xl:col-span-5 space-y-4">
            {/* 4. Customer & Policy Whole Summary */}
            <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#4C5853] flex items-center gap-1.5">
                  <UserIcon className="w-3.5 h-3.5 text-[#1B4332]" />
                  Customer &amp; Policy
                </h2>
                <span className="font-mono-code text-[11px] text-[#66736D]">
                  {customer.id} · Since {customer.sinceDate}
                </span>
              </div>

              <div className="p-4 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-[#112920]">{customer.name}</div>
                    <div className="text-[11.5px] text-[#5F6C66]">Born {customer.born}</div>
                  </div>
                  <div className="text-right space-y-0.5 text-[11.5px] text-[#4C5853]">
                    <div className="flex items-center justify-end gap-1">
                      <Phone className="w-3 h-3 text-[#707C77]" />
                      <span className="font-mono-code">{customer.phone}</span>
                    </div>
                    {customer.email && (
                      <div className="flex items-center justify-end gap-1">
                        <Mail className="w-3 h-3 text-[#707C77]" />
                        <span>{customer.email}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-end gap-1">
                      <MapPin className="w-3 h-3 text-[#707C77]" />
                      <span>
                        {customer.address}, {customer.town}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Current Policy box */}
                <div className="p-3 rounded-md bg-[#FAF9F6] border border-[#E3E0D6] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10.5px] font-semibold px-1.5 py-0.2 rounded border ${productBadgeClass(policy.product)}`}>
                        {policy.product}
                      </span>
                      <span className="font-mono-code font-semibold text-[#112920]">{policy.id}</span>
                    </div>
                    <span className="font-mono-code text-[11px] text-[#5F6C66]">
                      Premium {formatMoneyWhole(policy.premiumCents)}/yr
                    </span>
                  </div>
                  <div className="text-[#2D3833] font-medium">{policy.insured}</div>
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[11.5px] text-[#5F6C66] num">
                    <span>Limit: <strong className="text-[#17211D]">{formatMoneyWhole(policy.limitCents)}</strong></span>
                    <span>Deductible: <strong className="text-[#17211D]">{formatMoneyWhole(policy.deductibleCents)}</strong></span>
                    <span>Term: {policy.startDate} – {policy.endDate ?? 'Active'}</span>
                  </div>
                </div>

                {/* Other household claims */}
                {customer.otherClaims.length > 0 && (
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#707C77] mb-1.5">
                      Other Claims on Household ({customer.otherClaims.length})
                    </div>
                    <div className="space-y-1">
                      {customer.otherClaims.slice(0, 5).map((oc) => (
                        <button
                          key={oc.id}
                          type="button"
                          onClick={() => onOpenClaim(oc.id)}
                          className={`w-full text-left px-2.5 py-1.5 rounded border text-[11.5px] flex items-center justify-between gap-2 cursor-pointer ${
                            oc.isSameDaySister
                              ? 'bg-[#FEF5E4] border-[#EED091] hover:bg-[#FDEBC8]'
                              : 'bg-white border-[#ECEAE2] hover:bg-[#FAF9F6]'
                          }`}
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-mono-code font-semibold text-[#1B4332]">{oc.id}</span>
                            <span className="mx-1.5 text-[#707C77]">{oc.lossDate}</span>
                            <span className="font-mono-code">{oc.lossCode}</span>
                            <span className="ml-1.5 text-[#5F6C66]">{oc.whatHappened}</span>
                          </div>
                          <span className={`text-[10px] font-medium px-1.5 rounded border shrink-0 ${statusBadgeClass(oc.status)}`}>
                            {statusLabel(oc.status)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 5. Notes Timeline */}
            <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#4C5853]">
                  Claim Notes ({notes.length})
                </h2>
                <span className="text-[11px] text-[#707C77]">Chronological, oldest first</span>
              </div>

              <div ref={notesScrollRef} className="p-3.5 max-h-[320px] overflow-y-auto space-y-2.5">
                {notes.length === 0 && (
                  <div className="text-xs text-[#707C77]">No notes recorded yet.</div>
                )}
                {notes.map((n) => (
                  <div key={n.id} className="text-xs border-l-2 border-[#D8D4C8] pl-3 py-0.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#17211D]">
                        {n.authorName}{' '}
                        <span className="font-normal text-[#707C77]">({roleLabel(n.authorRole)})</span>
                      </span>
                      <span className="font-mono-code text-[#707C77]">{n.writtenAt}</span>
                    </div>
                    <p className="text-[#2D3833] mt-0.5 whitespace-pre-wrap leading-snug">{n.body}</p>
                  </div>
                ))}
              </div>

              {permissions.canAddNote && (
                <form onSubmit={handleAddNote} className="p-3 bg-[#FAF9F6] border-t border-[#E3E0D6] space-y-2">
                  <textarea
                    data-testid="note-textarea"
                    rows={2}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        e.preventDefault();
                        handleAddNote();
                      }
                    }}
                    placeholder="Add a note (Ctrl+Enter to save)..."
                    className="w-full px-2.5 py-1.5 text-xs border border-[#CCC7B9] rounded bg-white resize-none"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-[10.5px] text-[#707C77]">Updates last activity date</span>
                    <button
                      type="submit"
                      data-testid="post-note-btn"
                      disabled={!noteInput.trim() || postingNote}
                      className="px-3 py-1 rounded bg-[#1B4332] hover:bg-[#143326] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      {postingNote ? 'Posting...' : 'Add Note'}
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* 6. Immutable Audit History */}
            <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#4C5853] flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-[#1B4332]" />
                  Immutable Audit History ({history.length})
                </h2>
                <span className="inline-flex items-center gap-1 text-[10.5px] text-[#5F6C66]">
                  <Lock className="w-3 h-3" />
                  Read-only
                </span>
              </div>
              <div className="p-3.5 max-h-[240px] overflow-y-auto space-y-2 text-xs">
                {history.length === 0 ? (
                  <div className="text-[11.5px] text-[#707C77]">
                    Imported from legacy 2004 export on 2026-12-01. Every change made in the portal is logged permanently here.
                  </div>
                ) : (
                  history.map((h, i) => (
                    <div
                      key={`${h.at}-${i}`}
                      data-testid="audit-history-row"
                      className="p-2 rounded bg-[#FAF9F6] border border-[#ECEAE2] space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-[#17211D]">
                          {personName(h.userId)}{' '}
                          <span className="font-normal text-[#66736D]">changed {formatHistoryField(h.field)}</span>
                        </span>
                        <span className="font-mono-code text-[10.5px] text-[#707C77]">
                          {h.at.replace('T', ' ').slice(0, 19)}
                        </span>
                      </div>
                      <div className="font-mono-code text-[11px] text-[#3E4B45] flex items-center flex-wrap gap-1.5">
                        <span className="bg-white border border-[#E3E0D6] px-1.5 py-0.2 rounded text-[#707C77]">
                          {formatHistoryValue(h.field, h.from)}
                        </span>
                        <span>→</span>
                        <span className="bg-[#E8F5EE] border border-[#C0DFCD] px-1.5 py-0.2 rounded text-[#143326] font-medium">
                          {formatHistoryValue(h.field, h.to)}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
