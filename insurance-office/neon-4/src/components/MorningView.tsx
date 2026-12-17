import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FilePlus2,
  Search,
  ShieldAlert,
  Stamp,
  UserX,
  Check,
} from 'lucide-react';
import { api, ApiError } from '../api';
import { ClaimsFilterState, PageRoute, User } from '../types';
import {
  formatMoney,
  formatMoneyWhole,
  productBadgeClass,
  statusBadgeClass,
  statusLabel,
} from '../utils/format';

interface Props {
  user: User;
  people: User[];
  refreshKey: number;
  onNavigate: (r: PageRoute) => void;
  onOpenClaim: (id: string) => void;
  onOpenClaimsWithFilter: (f: ClaimsFilterState) => void;
  onOpenNewClaim: (policy?: any) => void;
  onDataChanged: () => void;
}

export const MorningView: React.FC<Props> = ({
  user,
  people,
  refreshKey,
  onNavigate,
  onOpenClaim,
  onOpenClaimsWithFilter,
  onOpenNewClaim,
  onDataChanged,
}) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [intakeSearch, setIntakeSearch] = useState('');
  const [intakeResults, setIntakeResults] = useState<any[]>([]);
  const [reassignTarget, setReassignTarget] = useState('');
  const [bulkBusy, setBulkBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getMorning();
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [user.id, refreshKey]);

  useEffect(() => {
    if (user.role !== 'INTAKE') return;
    if (!intakeSearch.trim()) {
      setIntakeResults([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await api.searchCustomers(intakeSearch, 6);
        setIntakeResults(res.customers ?? []);
      } catch {
        // ignore
      }
    }, 150);
    return () => clearTimeout(t);
  }, [intakeSearch, user.role]);

  const handleQuickApprove = async (paymentId: string, claimId: string, amountCents: number) => {
    setApprovingId(paymentId);
    setActionMsg(null);
    try {
      await api.approvePayment(paymentId);
      setActionMsg({
        tone: 'ok',
        text: `Signed and released ${paymentId} (${formatMoney(amountCents)}) on claim ${claimId}.`,
      });
      await load();
      onDataChanged();
    } catch (err: any) {
      setActionMsg({ tone: 'err', text: err instanceof ApiError ? err.message : 'Approval failed.' });
    } finally {
      setApprovingId(null);
    }
  };

  const handleQuickAssign = async (claimId: string, version: number, adjusterId: string) => {
    if (!adjusterId) return;
    setActionMsg(null);
    try {
      await api.patchClaim(claimId, { version, adjusterId });
      const adj = people.find((p) => p.id === adjusterId);
      setActionMsg({ tone: 'ok', text: `Handed claim ${claimId} to ${adj?.name ?? adjusterId}.` });
      await load();
      onDataChanged();
    } catch (err: any) {
      setActionMsg({ tone: 'err', text: err instanceof ApiError ? err.message : 'Assignment failed.' });
    }
  };

  const handleReassignDeparted = async () => {
    if (!reassignTarget || !data?.departedClaims?.length) return;
    setBulkBusy(true);
    setActionMsg(null);
    try {
      const ids = data.departedClaims.map((c: any) => c.id);
      const res = await api.bulkClaims({ claimIds: ids, action: 'assign', adjusterId: reassignTarget });
      const adj = people.find((p) => p.id === reassignTarget);
      setActionMsg({
        tone: 'ok',
        text: `Reassigned ${res.succeeded.length} abandoned claims to ${adj?.name ?? reassignTarget}.`,
      });
      await load();
      onDataChanged();
    } catch (err: any) {
      setActionMsg({ tone: 'err', text: err instanceof ApiError ? err.message : 'Reassignment failed.' });
    } finally {
      setBulkBusy(false);
    }
  };

  if (loading && !data) {
    return <div className="p-8 text-sm text-[#66736D]">Loading morning desk...</div>;
  }
  if (!data) return null;

  const firstName = user.name.split(' ')[0];

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11.5px] font-mono-code uppercase tracking-wider text-[#66736D]">
            Wednesday, December 2, 2026 · Morning Briefing
          </div>
          <h1 className="font-serif-brand text-2xl font-medium text-[#112920] mt-0.5">
            Good morning, {firstName}.
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {user.role === 'ADJUSTER' && (
            <button
              type="button"
              onClick={() => onOpenClaimsWithFilter({ scope: 'mine', status: 'new,open,decided' })}
              className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#1B4332] hover:bg-[#143326] text-white flex items-center gap-1.5 cursor-pointer"
            >
              Open Full Queue ({data.summary.openClaims})
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {user.role === 'SUPERVISOR' && (
            <button
              type="button"
              onClick={() => onNavigate({ page: 'reports' })}
              className="px-3 py-1.5 text-xs font-semibold rounded-md border border-[#CCC7B9] bg-white hover:bg-[#F5F4EF] text-[#17211D] cursor-pointer"
            >
              Office Numbers &amp; Loss Ratios
            </button>
          )}
          {user.role === 'INTAKE' && (
            <button
              type="button"
              onClick={() => onOpenNewClaim()}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-md bg-[#1B4332] hover:bg-[#143326] text-white flex items-center gap-1.5 cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              Open New Claim
            </button>
          )}
        </div>
      </div>

      {actionMsg && (
        <div
          className={`px-3.5 py-2.5 rounded-md border text-xs font-medium flex items-center gap-2 ${
            actionMsg.tone === 'ok'
              ? 'bg-[#E8F5EE] border-[#B6DFC8] text-[#1B4332]'
              : 'bg-[#FEECEB] border-[#F5C2BE] text-[#B42318]'
          }`}
        >
          {actionMsg.tone === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          {actionMsg.text}
        </div>
      )}

      {/* ==================== ADJUSTER MORNING ==================== */}
      {user.role === 'ADJUSTER' && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard
              label="My Open Claims"
              value={String(data.summary.openClaims)}
              sub={`${data.statusBreakdown.new} new · ${data.statusBreakdown.open} open · ${data.statusBreakdown.decided} decided`}
              onClick={() => onOpenClaimsWithFilter({ scope: 'mine', status: 'new,open,decided' })}
            />
            <KpiCard
              label="Overdue (> 30 days)"
              value={String(data.summary.overdueClaims)}
              sub="No note or payment in 30+ days"
              tone={data.summary.overdueClaims > 0 ? 'red' : 'default'}
              onClick={() => onOpenClaimsWithFilter({ scope: 'mine', overdue: 'true', status: 'new,open,decided' })}
            />
            <KpiCard
              label="My Open Reserves"
              value={formatMoney(data.summary.openReserveCents)}
              sub={`Authority limit ${formatMoneyWhole(user.limitCents)} / payment`}
              onClick={() => onOpenClaimsWithFilter({ scope: 'mine', status: 'new,open,decided', sort: 'reserve', dir: 'desc' })}
            />
            <KpiCard
              label="Net Paid (All My Claims)"
              value={formatMoney(data.summary.paidCents)}
              sub="Issued payouts less recoveries"
              onClick={() => onOpenClaimsWithFilter({ scope: 'mine', status: 'all', sort: 'paid', dir: 'desc' })}
            />
          </div>

          {/* Can't Wait priority section */}
          <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
            <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#112920]">
                  Can&apos;t Wait — Top Priority This Morning
                </h2>
                <p className="text-xs text-[#66736D]">
                  Ranked from your {data.summary.openClaims} open claims by coverage alerts, days overdue, pending payouts, and reserve exposure.
                </p>
              </div>
              <span className="text-[11px] font-mono-code text-[#66736D]">
                Click any row to open whole claim
              </span>
            </div>

            <div className="divide-y divide-[#ECEAE2]">
              {data.cantWait.map((c: any, idx: number) => (
                <button
                  key={c.id}
                  type="button"
                  data-testid={`cant-wait-${c.id}`}
                  onClick={() => onOpenClaim(c.id)}
                  className="w-full px-4 py-3 text-left hover:bg-[#F6FAF8] transition-colors flex items-center justify-between gap-4 cursor-pointer group"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-[#F0EFEA] text-[#4C5853] font-mono-code text-[11px] font-semibold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center flex-wrap gap-2">
                        <span className="font-mono-code text-xs font-semibold text-[#1B4332] group-hover:underline">
                          {c.id}
                        </span>
                        <span className="font-semibold text-[13px] text-[#17211D]">{c.customerName}</span>
                        <span className={`text-[10.5px] font-semibold px-1.5 py-0.2 rounded border ${productBadgeClass(c.product)}`}>
                          {c.product}
                        </span>
                        <span className={`text-[10.5px] font-medium px-1.5 py-0.2 rounded border ${statusBadgeClass(c.status)}`}>
                          {statusLabel(c.status)}
                        </span>
                        <span className="font-mono-code text-[11px] text-[#66736D]">{c.lossCode}</span>
                      </div>
                      <p className="text-xs text-[#4C5853] truncate mt-0.5 max-w-2xl">
                        {c.whatHappened}
                      </p>
                      <div className="flex items-center flex-wrap gap-1.5 mt-1.5">
                        {c.urgencyReasons.map((r: string) => (
                          <span
                            key={r}
                            className={`text-[11px] font-medium px-2 py-0.5 rounded ${
                              r.startsWith('Not covered') || r.startsWith('Over policy')
                                ? 'bg-[#FEECEB] text-[#B42318]'
                                : r.startsWith('Overdue')
                                ? 'bg-[#FEF5E4] text-[#9A5B0B]'
                                : 'bg-[#EEF1F5] text-[#3B4856]'
                            }`}
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 flex items-center gap-4">
                    <div>
                      <div className="text-[11px] text-[#707C77]">Reserve</div>
                      <div className="num font-semibold text-sm text-[#17211D]">
                        {formatMoney(c.reserveCents)}
                      </div>
                      {c.estimateCents !== null && (
                        <div className="text-[11px] text-[#66736D] num">
                          Est. {formatMoney(c.estimateCents)}
                        </div>
                      )}
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#9AA5A0] group-hover:text-[#1B4332]" />
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Bottom two-column split: Ready to Pay + Uncovered / Waiting */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#4C5853]">
                  Decided — Ready to Pay &amp; Close
                </h3>
                <button
                  type="button"
                  onClick={() => onOpenClaimsWithFilter({ scope: 'mine', status: 'decided' })}
                  className="text-xs text-[#1B4332] hover:underline cursor-pointer"
                >
                  View all ({data.statusBreakdown.decided})
                </button>
              </div>
              <div className="divide-y divide-[#ECEAE2]">
                {data.readyToPay.length === 0 && (
                  <div className="p-4 text-xs text-[#707C77]">No decided claims waiting on payment.</div>
                )}
                {data.readyToPay.map((c: any) => (
                  <button
                    key={c.id}
                    type="button"
                    data-testid={`ready-pay-${c.id}`}
                    onClick={() => onOpenClaim(c.id)}
                    className="w-full px-4 py-2.5 text-left hover:bg-[#F6FAF8] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-code text-xs font-semibold text-[#1B4332]">{c.id}</span>
                        <span className="text-xs font-medium text-[#17211D] truncate">{c.customerName}</span>
                        {c.isOverdue && (
                          <span className="text-[10.5px] bg-[#FEF5E4] text-[#9A5B0B] px-1.5 rounded font-medium">
                            {c.daysInactive}d
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#66736D] truncate">
                        {c.product} · {c.lossLabel} · Paid {formatMoney(c.paidCents)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="num text-xs font-semibold text-[#17211D]">{formatMoney(c.reserveCents)}</div>
                      <div className="text-[10.5px] text-[#707C77]">reserve</div>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#4C5853]">
                  Coverage Alerts &amp; Waiting Signatures
                </h3>
              </div>
              <div className="divide-y divide-[#ECEAE2]">
                {data.uncoveredOpen.map((c: any) => (
                  <button
                    key={c.id}
                    type="button"
                    data-testid={`uncovered-${c.id}`}
                    onClick={() => onOpenClaim(c.id)}
                    className="w-full px-4 py-2.5 text-left hover:bg-[#FEF8F8] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-code text-xs font-semibold text-[#B42318]">{c.id}</span>
                        <span className="text-xs font-medium text-[#17211D]">{c.customerName}</span>
                        <span className="text-[10.5px] font-semibold bg-[#FEECEB] text-[#B42318] px-1.5 py-0.2 rounded">
                          Not Covered ({c.lossCode})
                        </span>
                      </div>
                      <div className="text-[11px] text-[#66736D] truncate mt-0.5">{c.whatHappened}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="num text-xs font-semibold text-[#B42318]">{formatMoney(c.reserveCents)}</div>
                      <div className="text-[10.5px] text-[#707C77]">stuck reserve</div>
                    </div>
                  </button>
                ))}
                {data.waitingPayments.map((w: any) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onOpenClaim(w.claimId)}
                    className="w-full px-4 py-2.5 text-left hover:bg-[#FEFBF4] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-code text-xs font-semibold text-[#9A5B0B]">{w.claimId}</span>
                        <span className="text-xs font-medium text-[#17211D]">{w.payee}</span>
                        <span className="text-[10.5px] font-semibold bg-[#FEF5E4] text-[#9A5B0B] px-1.5 rounded">
                          Waiting Signature
                        </span>
                      </div>
                      <div className="text-[11px] text-[#66736D]">
                        {w.id} · Entered {w.date} · {w.customerName}
                      </div>
                    </div>
                    <div className="num text-xs font-semibold text-[#9A5B0B] shrink-0">
                      {formatMoney(w.amountCents)}
                    </div>
                  </button>
                ))}
                {data.uncoveredOpen.length === 0 && data.waitingPayments.length === 0 && (
                  <div className="p-4 text-xs text-[#1D6B48] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    No uncovered open claims or stalled payments in your queue.
                  </div>
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {/* ==================== SUPERVISOR MORNING ==================== */}
      {user.role === 'SUPERVISOR' && (
        <>
          {/* Departed adjuster alert banner (North Shore / Walt Fenner) */}
          {data.departedClaims.length > 0 && (
            <div className="p-4 rounded-lg bg-[#FEECEB] border border-[#F5C2BE] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <UserX className="w-5 h-5 text-[#B42318] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-semibold text-[#7A1811]">
                    {data.departedClaims.length} open claims still assigned to former adjuster Walt Fenner (left 2026-08-14)
                  </div>
                  <div className="text-xs text-[#9E2219] mt-0.5">
                    Totaling{' '}
                    <span className="font-semibold num">
                      {formatMoney(data.departedClaims.reduce((s: number, c: any) => s + c.reserveCents, 0))}
                    </span>{' '}
                    in open reserves — all untouched for 100+ days. Reassign them to an active {user.team} adjuster now.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={reassignTarget}
                  onChange={(e) => setReassignTarget(e.target.value)}
                  className="text-xs px-2.5 py-1.5 rounded border border-[#E2A9A4] bg-white text-[#17211D]"
                >
                  <option value="">Choose {user.team} adjuster...</option>
                  {people
                    .filter((p) => p.active && p.role === 'ADJUSTER' && p.team === user.team)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!reassignTarget || bulkBusy}
                  onClick={handleReassignDeparted}
                  className="px-3 py-1.5 rounded text-xs font-semibold bg-[#B42318] hover:bg-[#931B12] text-white disabled:opacity-50 cursor-pointer"
                >
                  {bulkBusy ? 'Reassigning...' : `Reassign All ${data.departedClaims.length}`}
                </button>
              </div>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard
              label={`${user.team} Open Claims`}
              value={String(data.summary.openClaims)}
              sub={`${data.unassigned.length} unassigned · click to browse`}
              onClick={() => onOpenClaimsWithFilter({ scope: 'team', status: 'new,open,decided' })}
            />
            <KpiCard
              label="Waiting Second Signature"
              value={String(data.pendingApprovals.length)}
              sub={formatMoney(data.pendingApprovals.reduce((s: number, p: any) => s + p.amountCents, 0))}
              tone={data.pendingApprovals.length > 0 ? 'amber' : 'default'}
              onClick={() => onNavigate({ page: 'approvals' })}
            />
            <KpiCard
              label="Team Overdue (> 30d)"
              value={String(data.summary.overdueClaims)}
              sub="Click to review overdue queue"
              tone={data.summary.overdueClaims > 0 ? 'red' : 'default'}
              onClick={() => onOpenClaimsWithFilter({ scope: 'team', overdue: 'true', status: 'new,open,decided' })}
            />
            <KpiCard
              label="Team Open Reserves / Paid"
              value={formatMoneyWhole(data.summary.openReserveCents)}
              sub={`Net paid all time: ${formatMoneyWhole(data.summary.paidCents)}`}
              onClick={() => onNavigate({ page: 'reports' })}
            />
          </div>

          {/* Pending Approvals */}
          <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
            <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Stamp className="w-4 h-4 text-[#9A5B0B]" />
                <h2 className="text-sm font-semibold text-[#112920]">
                  Needs Your Second Signature ({data.pendingApprovals.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'approvals' })}
                className="text-xs text-[#1B4332] hover:underline cursor-pointer"
              >
                Open Approvals Queue
              </button>
            </div>
            {data.pendingApprovals.length === 0 ? (
              <div className="p-4 text-xs text-[#1D6B48] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                No payments waiting for a second signature.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#FAF9F6] border-b border-[#ECEAE2] text-[11px] text-[#66736D] uppercase tracking-wider text-left">
                      <th className="px-4 py-2 font-semibold">Payment / Claim</th>
                      <th className="px-3 py-2 font-semibold">Entered By</th>
                      <th className="px-3 py-2 font-semibold">Payee &amp; Customer</th>
                      <th className="px-3 py-2 font-semibold text-right">Amount</th>
                      <th className="px-3 py-2 font-semibold text-right">Limit Check</th>
                      <th className="px-4 py-2 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEAE2]">
                    {data.pendingApprovals.map((p: any) => (
                      <tr key={p.id} className="hover:bg-[#FAF9F6]">
                        <td className="px-4 py-2.5">
                          <button
                            type="button"
                            data-testid={`morning-approval-claim-${p.claimId}`}
                            onClick={() => onOpenClaim(p.claimId)}
                            className="font-mono-code font-semibold text-[#1B4332] hover:underline cursor-pointer"
                          >
                            {p.claimId}
                          </button>
                          <div className="font-mono-code text-[11px] text-[#707C77]">
                            {p.id} · {p.date}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-[#17211D]">{p.enteredByName}</div>
                          <div className="text-[11px] text-[#707C77]">
                            Limit {formatMoneyWhole(p.enteredByLimitCents)}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-[#17211D]">{p.payee}</div>
                          <div className="text-[11px] text-[#66736D]">
                            {p.customerName} · {p.product}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right num font-semibold text-sm text-[#112920]">
                          {formatMoney(p.amountCents)}
                        </td>
                        <td className="px-3 py-2.5 text-right num text-[11px] text-[#4C5853]">
                          <div>Policy {formatMoneyWhole(p.policyLimitCents)}</div>
                          <div className="text-[#1D6B48]">Covered ✓</div>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenClaim(p.claimId)}
                              className="px-2.5 py-1 rounded border border-[#CCC7B9] bg-white hover:bg-[#F0EFEA] text-[#3E4B45] font-medium cursor-pointer"
                            >
                              Review
                            </button>
                            {p.canApprove && (
                              <button
                                type="button"
                                data-testid={`morning-approve-${p.id}`}
                                disabled={approvingId === p.id}
                                onClick={() => handleQuickApprove(p.id, p.claimId, p.amountCents)}
                                className="px-2.5 py-1 rounded bg-[#1B4332] hover:bg-[#143326] text-white font-semibold flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Sign &amp; Pay
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Team Load & Unassigned side by side */}
          <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
            <section className="xl:col-span-3 bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#112920]">
                  {user.team} Team Load — Who Is Drowning
                </h2>
                <span className="text-[11px] text-[#66736D]">Click any adjuster to inspect or rebalance</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#FAF9F6] border-b border-[#ECEAE2] text-[11px] text-[#66736D] uppercase tracking-wider text-left">
                      <th className="px-4 py-2 font-semibold">Adjuster</th>
                      <th className="px-3 py-2 font-semibold text-right">Open</th>
                      <th className="px-3 py-2 font-semibold text-right">Overdue</th>
                      <th className="px-3 py-2 font-semibold">Workload</th>
                      <th className="px-4 py-2 font-semibold text-right">Open Reserves</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEAE2]">
                    {data.teamLoad.map((row: any) => {
                      const pct = Math.min(100, Math.round((row.openClaims / 65) * 100));
                      const heavy = row.openClaims >= 45;
                      return (
                        <tr
                          key={row.adjusterId}
                          onClick={() =>
                            onOpenClaimsWithFilter({
                              office: user.team!,
                              adjusterId: row.adjusterId,
                              status: 'new,open,decided',
                            })
                          }
                          className="hover:bg-[#F6FAF8] cursor-pointer"
                        >
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-[#17211D] flex items-center gap-1.5">
                              {row.adjusterName}
                              {row.leftDate && (
                                <span className="text-[10px] bg-[#FEECEB] text-[#B42318] px-1.5 py-0.2 rounded font-medium">
                                  Left {row.leftDate}
                                </span>
                              )}
                              {heavy && !row.leftDate && (
                                <span className="text-[10px] bg-[#FEF5E4] text-[#9A5B0B] px-1.5 py-0.2 rounded font-medium">
                                  Heavy
                                </span>
                              )}
                            </div>
                            {row.limitCents !== null && (
                              <div className="text-[11px] text-[#707C77]">
                                Limit {formatMoneyWhole(row.limitCents)} · {row.decidedClaims} decided
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right num font-semibold text-[#17211D]">
                            {row.openClaims}
                          </td>
                          <td className="px-3 py-2.5 text-right num">
                            <span
                              className={
                                row.overdueClaims > 0 ? 'font-semibold text-[#B42318]' : 'text-[#707C77]'
                              }
                            >
                              {row.overdueClaims}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 w-36">
                            <div className="h-2 bg-[#ECEAE2] rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  row.leftDate ? 'bg-[#B42318]' : heavy ? 'bg-[#C87A19]' : 'bg-[#1B4332]'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-right num font-medium text-[#17211D]">
                            {formatMoney(row.openReserveCents)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="xl:col-span-2 bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#112920]">
                  Unassigned in {user.team} ({data.unassigned.length})
                </h2>
              </div>
              <div className="divide-y divide-[#ECEAE2] max-h-[340px] overflow-y-auto">
                {data.unassigned.length === 0 && (
                  <div className="p-4 text-xs text-[#1D6B48]">All {user.team} claims are assigned.</div>
                )}
                {data.unassigned.map((c: any) => (
                  <div key={c.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenClaim(c.id)}
                        className="font-mono-code text-xs font-semibold text-[#1B4332] hover:underline cursor-pointer"
                      >
                        {c.id}
                      </button>
                      <span className="text-xs font-medium text-[#17211D] ml-2">{c.customerName}</span>
                      <div className="text-[11px] text-[#66736D] truncate">
                        {c.product} · {c.lossCode} · Rep. {c.reportedDate}
                        {c.isOverdue && <span className="text-[#B42318] font-medium ml-1">({c.daysInactive}d overdue)</span>}
                      </div>
                    </div>
                    <select
                      defaultValue=""
                      onChange={(e) => handleQuickAssign(c.id, c.version, e.target.value)}
                      className="text-[11.5px] px-2 py-1 rounded border border-[#CCC7B9] bg-white shrink-0"
                    >
                      <option value="">Assign...</option>
                      {people
                        .filter((p) => p.active && p.role === 'ADJUSTER' && p.team === user.team)
                        .sort((a, b) => (a.openClaims ?? 0) - (b.openClaims ?? 0))
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} ({a.openClaims})
                          </option>
                        ))}
                    </select>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}

      {/* ==================== INTAKE MORNING ==================== */}
      {user.role === 'INTAKE' && (
        <>
          <section className="bg-white border border-[#E3E0D6] rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[#112920]">
                  Caller &amp; Policy Quick Lookup
                </h2>
                <p className="text-xs text-[#66736D]">
                  Type half a customer name, a phone number, or the last 4 digits of a policy card to open a claim right away.
                </p>
              </div>
              <span className="text-[11px] text-[#66736D]">46 duplicate customer aliases linked automatically</span>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-[#707C77] absolute left-3 top-2.5" />
              <input
                type="text"
                value={intakeSearch}
                onChange={(e) => setIntakeSearch(e.target.value)}
                placeholder="Start typing caller name, phone, or last 4 digits of policy (e.g. 4876, Escobar, Palmquist)..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-[#CCC7B9] rounded-md bg-[#FAF9F6] focus:bg-white"
              />
            </div>

            {intakeResults.length > 0 && (
              <div className="divide-y divide-[#ECEAE2] border border-[#E3E0D6] rounded-md">
                {intakeResults.map((c) => (
                  <div key={c.id} className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-[#17211D]">{c.name}</span>
                        <span className="font-mono-code text-xs text-[#66736D]">{c.id}</span>
                        {c.hasDuplicateRecords && (
                          <span className="text-[10.5px] bg-[#FEF5E4] text-[#9A5B0B] px-1.5 py-0.5 rounded border border-[#F4D9A7]">
                            Linked duplicate ({c.aliases.map((a: any) => a.id).join(' + ')})
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-[#5F6C66]">
                        {c.phone} · {c.address}, {c.town}
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
                      {c.policies.map((p: any) => (
                        <div
                          key={p.id}
                          className="p-2.5 rounded border border-[#E3E0D6] bg-[#FAF9F6] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className={`text-[10px] font-semibold px-1.5 rounded border ${productBadgeClass(p.product)}`}>
                                {p.product}
                              </span>
                              <span className="font-mono-code text-xs font-semibold text-[#17211D]">{p.id}</span>
                              {!p.active && (
                                <span className="text-[10px] bg-[#FEECEB] text-[#B42318] px-1.5 rounded">
                                  Ended {p.endDate}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#5F6C66] truncate mt-0.5">{p.insured}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenNewClaim({ ...p, customerName: c.name })}
                            className="px-2.5 py-1 rounded bg-[#1B4332] hover:bg-[#143326] text-white text-[11.5px] font-semibold shrink-0 cursor-pointer"
                          >
                            Open Claim
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Unassigned Queue */}
          <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
            <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-[#112920]">
                  Unassigned New Claims Awaiting Handoff ({data.unassigned.length})
                </h2>
                <p className="text-xs text-[#66736D]">
                  Adjusters are ordered lightest-load first within each claim&apos;s office.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenClaimsWithFilter({ scope: 'unassigned', status: 'new' })}
                className="text-xs text-[#1B4332] hover:underline cursor-pointer"
              >
                Open in Claims List
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#FAF9F6] border-b border-[#ECEAE2] text-[11px] text-[#66736D] uppercase tracking-wider text-left">
                    <th className="px-4 py-2 font-semibold">Claim</th>
                    <th className="px-3 py-2 font-semibold">Office</th>
                    <th className="px-3 py-2 font-semibold">Customer &amp; Policy</th>
                    <th className="px-3 py-2 font-semibold">Loss</th>
                    <th className="px-3 py-2 font-semibold">Reported</th>
                    <th className="px-4 py-2 font-semibold text-right">Hand Off To</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE2]">
                  {data.unassigned.map((c: any) => {
                    const adjs = (data.adjusterLoads ?? []).filter((a: any) => a.team === c.office);
                    return (
                      <tr key={c.id} className="hover:bg-[#FAF9F6]">
                        <td className="px-4 py-2.5">
                          <button
                            type="button"
                            onClick={() => onOpenClaim(c.id)}
                            className="font-mono-code font-semibold text-[#1B4332] hover:underline cursor-pointer"
                          >
                            {c.id}
                          </button>
                        </td>
                        <td className="px-3 py-2.5 text-[#4C5853]">{c.office}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-[#17211D]">{c.customerName}</div>
                          <div className="font-mono-code text-[11px] text-[#66736D]">
                            {c.policyId} · {c.product}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-[#17211D]">
                            {c.lossCode}
                            {!c.covered && (
                              <span className="ml-1.5 text-[10px] bg-[#FEECEB] text-[#B42318] px-1.5 rounded">
                                Not Covered
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#66736D] max-w-xs truncate">{c.whatHappened}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono-code text-[#4C5853]">
                          {c.reportedDate}
                          {c.isOverdue && (
                            <div className="text-[10.5px] text-[#B42318] font-sans font-medium">
                              {c.daysInactive}d overdue
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <select
                            defaultValue=""
                            onChange={(e) => handleQuickAssign(c.id, c.version, e.target.value)}
                            className="text-xs px-2 py-1 rounded border border-[#CCC7B9] bg-white"
                          >
                            <option value="">Select adjuster...</option>
                            {adjs.map((a: any) => (
                              <option key={a.id} value={a.id}>
                                {a.name} ({a.openCount} open)
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* ==================== AUDITOR MORNING ==================== */}
      {user.role === 'AUDITOR' && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <KpiCard
              label="Total Open Claims"
              value={String(data.summary.openClaims)}
              sub="All 3 lake offices combined"
              onClick={() => onOpenClaimsWithFilter({ status: 'new,open,decided' })}
            />
            <KpiCard
              label="Total Open Reserves"
              value={formatMoney(data.summary.openReserveCents)}
              sub="Excludes 23 closed stale reserves"
              onClick={() => onOpenClaimsWithFilter({ status: 'new,open,decided', sort: 'reserve', dir: 'desc' })}
            />
            <KpiCard
              label="Total Net Paid"
              value={formatMoney(data.summary.paidCents)}
              sub="Less recoveries · +1 quarantined orphan"
              onClick={() => onNavigate({ page: 'reports' })}
            />
            <KpiCard
              label="Total Overdue (> 30d)"
              value={String(data.summary.overdueClaims)}
              sub="Across all offices as of 2026-12-01"
              tone="red"
              onClick={() => onOpenClaimsWithFilter({ overdue: 'true', status: 'new,open,decided' })}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Three Offices Rollup */}
            <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#112920]">All Offices Reconciliation</h2>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'reports' })}
                  className="text-xs text-[#1B4332] hover:underline cursor-pointer"
                >
                  Full Analytics
                </button>
              </div>
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#FAF9F6] border-b border-[#ECEAE2] text-[11px] text-[#66736D] uppercase tracking-wider text-left">
                    <th className="px-4 py-2 font-semibold">Office</th>
                    <th className="px-3 py-2 font-semibold text-right">Open</th>
                    <th className="px-3 py-2 font-semibold text-right">Overdue</th>
                    <th className="px-3 py-2 font-semibold text-right">Open Reserves</th>
                    <th className="px-4 py-2 font-semibold text-right">Net Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE2]">
                  {data.byOffice.map((o: any) => (
                    <tr
                      key={o.office}
                      onClick={() => onOpenClaimsWithFilter({ office: o.office, status: 'new,open,decided' })}
                      className="hover:bg-[#F6FAF8] cursor-pointer"
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[#17211D]">{o.office}</div>
                        <div className="text-[11px] text-[#707C77]">{o.supervisorName}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right num font-semibold">{o.openClaims}</td>
                      <td className="px-3 py-2.5 text-right num text-[#B42318] font-medium">{o.overdueClaims}</td>
                      <td className="px-3 py-2.5 text-right num">{formatMoney(o.openReserveCents)}</td>
                      <td className="px-4 py-2.5 text-right num">{formatMoney(o.paidCents)}</td>
                    </tr>
                  ))}
                  <tr className="bg-[#FAF9F6] font-semibold">
                    <td className="px-4 py-2.5 text-[#112920]">Company Total</td>
                    <td className="px-3 py-2.5 text-right num">{data.summary.openClaims}</td>
                    <td className="px-3 py-2.5 text-right num text-[#B42318]">{data.summary.overdueClaims}</td>
                    <td className="px-3 py-2.5 text-right num">{formatMoney(data.summary.openReserveCents)}</td>
                    <td className="px-4 py-2.5 text-right num">{formatMoney(data.summary.paidCents)}</td>
                  </tr>
                </tbody>
              </table>
            </section>

            {/* Data Hygiene Summary */}
            <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#B42318]" />
                  <h2 className="text-sm font-semibold text-[#112920]">Legacy Data Exceptions Ledger</h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'data-quality' })}
                  className="text-xs text-[#1B4332] hover:underline cursor-pointer"
                >
                  Inspect All
                </button>
              </div>
              <div className="divide-y divide-[#ECEAE2] text-xs">
                {[
                  ['Abandoned open claims on departed adjuster (wfenner)', data.dataQualityCounts.departedOpenClaims, 'red'],
                  ['Open claims failing coverage check', data.dataQualityCounts.uncoveredOpenClaims, 'red'],
                  ['Historical claims paid above policy limit', data.dataQualityCounts.overLimitClaims, 'red'],
                  ['Quarantined orphan payment (P30440 → 23-0062)', data.dataQualityCounts.orphanPayments, 'red'],
                  ['Closed claims with stale non-zero reserves', data.dataQualityCounts.staleClosedReserves, 'amber'],
                  ['Linked duplicate customer records', data.dataQualityCounts.duplicateCustomers, 'amber'],
                  ['Same-day same-policy July 18 storm pairs', data.dataQualityCounts.sameDayClaimPairs, 'amber'],
                ].map(([label, count, tone]) => (
                  <button
                    key={String(label)}
                    type="button"
                    onClick={() => onNavigate({ page: 'data-quality' })}
                    className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-[#FAF9F6] cursor-pointer text-left"
                  >
                    <span className="text-[#2D3833]">{label}</span>
                    <span
                      className={`num font-semibold px-2 py-0.5 rounded ${
                        tone === 'red' ? 'bg-[#FEECEB] text-[#B42318]' : 'bg-[#FEF5E4] text-[#9A5B0B]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
};

const KpiCard: React.FC<{
  label: string;
  value: string;
  sub: string;
  tone?: 'default' | 'red' | 'amber';
  onClick?: () => void;
}> = ({ label, value, sub, tone = 'default', onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="text-left p-4 rounded-lg bg-white border border-[#E3E0D6] hover:border-[#1B4332] transition-colors cursor-pointer group"
  >
    <div className="text-[11.5px] font-medium text-[#66736D] flex items-center justify-between">
      <span>{label}</span>
      <Clock className="w-3.5 h-3.5 text-[#B4AFA0] opacity-0 group-hover:opacity-100 transition-opacity" />
    </div>
    <div
      className={`num text-2xl font-semibold tracking-tight mt-1 ${
        tone === 'red' ? 'text-[#B42318]' : tone === 'amber' ? 'text-[#9A5B0B]' : 'text-[#112920]'
      }`}
    >
      {value}
    </div>
    <div className="text-[11.5px] text-[#66736D] mt-0.5 truncate">{sub}</div>
  </button>
);
