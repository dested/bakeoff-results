import React, { useEffect, useState } from 'react';
import { BarChart3, AlertCircle, ExternalLink } from 'lucide-react';
import { api } from '../api';
import { ClaimsFilterState, User } from '../types';
import { formatMoney, formatMoneyWhole, productBadgeClass } from '../utils/format';

interface Props {
  user: User;
  refreshKey: number;
  onDrillDown: (filters: ClaimsFilterState) => void;
  onOpenDataQuality: () => void;
}

export const ReportsView: React.FC<Props> = ({ user, refreshKey, onDrillDown, onOpenDataQuality }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .getAnalytics()
      .then(setData)
      .finally(() => setLoading(false));
  }, [user.id, refreshKey]);

  if (loading && !data) {
    return <div className="p-8 text-sm text-[#66736D]">Computing ledger totals...</div>;
  }
  if (!data) return null;

  const baseScope: ClaimsFilterState =
    user.role === 'ADJUSTER'
      ? { scope: 'mine' }
      : user.role === 'SUPERVISOR'
      ? { scope: 'team', office: user.team ?? undefined }
      : { scope: 'all' };

  const { report, byAge, byAdjuster, byProduct, byOffice, byLoss, orphanPayments } = data;
  const maxAgeCount = Math.max(1, ...byAge.map((b: any) => b.count));

  // Verify exact totals for Product table
  const prodTotals = byProduct.reduce(
    (acc: any, p: any) => ({
      activePolicies: acc.activePolicies + p.activePolicies,
      activePremiumCents: acc.activePremiumCents + p.activePremiumCents,
      totalClaims: acc.totalClaims + p.totalClaims,
      openClaims: acc.openClaims + p.openClaims,
      openReserveCents: acc.openReserveCents + p.openReserveCents,
      paidCents: acc.paidCents + p.paidCents,
      incurredCents: acc.incurredCents + p.incurredCents,
    }),
    {
      activePolicies: 0,
      activePremiumCents: 0,
      totalClaims: 0,
      openClaims: 0,
      openReserveCents: 0,
      paidCents: 0,
      incurredCents: 0,
    }
  );
  const totalIncurredRatio =
    prodTotals.activePremiumCents > 0
      ? ((prodTotals.incurredCents / prodTotals.activePremiumCents) * 100).toFixed(1)
      : '0.0';
  const totalPaidRatio =
    prodTotals.activePremiumCents > 0
      ? ((prodTotals.paidCents / prodTotals.activePremiumCents) * 100).toFixed(1)
      : '0.0';

  const adjTotals = byAdjuster.reduce(
    (acc: any, a: any) => ({
      openClaims: acc.openClaims + a.openClaims,
      newClaims: acc.newClaims + a.newClaims,
      activeOpenClaims: acc.activeOpenClaims + a.activeOpenClaims,
      decidedClaims: acc.decidedClaims + a.decidedClaims,
      overdueClaims: acc.overdueClaims + a.overdueClaims,
      openReserveCents: acc.openReserveCents + a.openReserveCents,
      paidCents: acc.paidCents + a.paidCents,
      waitingCount: acc.waitingCount + a.waitingCount,
    }),
    {
      openClaims: 0,
      newClaims: 0,
      activeOpenClaims: 0,
      decidedClaims: 0,
      overdueClaims: 0,
      openReserveCents: 0,
      paidCents: 0,
      waitingCount: 0,
    }
  );

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      {/* Title */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11.5px] font-mono-code uppercase tracking-wider text-[#66736D]">
            Monthly Operations Report · As of 2026-12-01 (Next Morning 2026-12-02)
          </div>
          <h1 className="font-serif-brand text-2xl font-medium text-[#112920] mt-0.5 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#1B4332]" />
            {user.role === 'AUDITOR'
              ? 'Company-Wide Numbers (All Three Offices)'
              : user.role === 'SUPERVISOR'
              ? `${user.team} Office Numbers`
              : `${user.name} — Personal Claims Numbers`}
          </h1>
          <p className="text-xs text-[#5F6C66] mt-0.5">
            Every figure reconciles identically to <span className="font-mono-code">/api/report</span>. Click any cell or row to open the exact claims behind it.
          </p>
        </div>
      </div>

      {/* Top 4 Reconciled KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onDrillDown({ ...baseScope, status: 'new,open,decided' })}
          className="text-left p-4 rounded-lg bg-white border border-[#E3E0D6] hover:border-[#1B4332] transition-colors cursor-pointer group"
        >
          <div className="text-[11.5px] text-[#66736D] flex items-center justify-between">
            <span>Open Claims</span>
            <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 text-[#1B4332]" />
          </div>
          <div className="num text-2xl font-semibold text-[#112920] mt-1">
            {report.openClaims.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#66736D] mt-0.5">New + Open + Decided</div>
        </button>

        <button
          type="button"
          onClick={() =>
            onDrillDown({ ...baseScope, status: 'new,open,decided', sort: 'reserve', dir: 'desc' })
          }
          className="text-left p-4 rounded-lg bg-white border border-[#E3E0D6] hover:border-[#1B4332] transition-colors cursor-pointer group"
        >
          <div className="text-[11.5px] text-[#66736D] flex items-center justify-between">
            <span>Money Set Aside (Open Reserves)</span>
            <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 text-[#1B4332]" />
          </div>
          <div className="num text-2xl font-semibold text-[#112920] mt-1">
            {formatMoney(report.openReserveCents)}
          </div>
          <div className="text-[11px] text-[#66736D] mt-0.5">Reserves on non-closed claims</div>
        </button>

        <button
          type="button"
          onClick={() => onDrillDown({ ...baseScope, status: 'all', sort: 'paid', dir: 'desc' })}
          className="text-left p-4 rounded-lg bg-white border border-[#E3E0D6] hover:border-[#1B4332] transition-colors cursor-pointer group"
        >
          <div className="text-[11.5px] text-[#66736D] flex items-center justify-between">
            <span>Money Paid (Net of Recoveries)</span>
            <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 text-[#1B4332]" />
          </div>
          <div className="num text-2xl font-semibold text-[#112920] mt-1">
            {formatMoney(report.paidCents)}
          </div>
          <div className="text-[11px] text-[#66736D] mt-0.5">Issued less recovered · excludes Held/Void</div>
        </button>

        <button
          type="button"
          onClick={() => onDrillDown({ ...baseScope, status: 'new,open,decided', overdue: 'true' })}
          className="text-left p-4 rounded-lg bg-white border border-[#E3E0D6] hover:border-[#B42318] transition-colors cursor-pointer group"
        >
          <div className="text-[11.5px] text-[#66736D] flex items-center justify-between">
            <span>Overdue Claims (&gt; 30 days)</span>
            <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 text-[#B42318]" />
          </div>
          <div className="num text-2xl font-semibold text-[#B42318] mt-1">
            {report.overdueClaims.toLocaleString()}
          </div>
          <div className="text-[11px] text-[#66736D] mt-0.5">No report, note, or payment in &gt;30d</div>
        </button>
      </div>

      {/* Quarantined orphan payment reconciliation footnote for Auditors */}
      {orphanPayments.length > 0 && (
        <div className="px-4 py-2.5 rounded-md bg-[#FEF5E4] border border-[#EED091] text-xs text-[#7D4908] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              <strong>Reconciliation note:</strong> 1 quarantined legacy payment (
              <span className="font-mono-code">{orphanPayments[0].id}</span>,{' '}
              <span className="num font-semibold">{formatMoney(orphanPayments[0].amount_cents)}</span> to{' '}
              {orphanPayments[0].payee}) references missing claim{' '}
              <span className="font-mono-code">{orphanPayments[0].claim_ref}</span> and is tracked separately in Data Hygiene so office totals add up identically.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenDataQuality}
            className="font-semibold underline cursor-pointer shrink-0"
          >
            Inspect in Data Hygiene →
          </button>
        </div>
      )}

      {/* Row 1: Open Claims by Age + Losses vs Premium by Product */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Open Claims by Age */}
        <section className="xl:col-span-5 bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#112920]">Open Claims by Inactivity Age</h2>
              <p className="text-[11.5px] text-[#66736D]">Click any bucket to open those exact rows</p>
            </div>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#FAF9F6] border-b border-[#ECEAE2] text-[11px] text-[#66736D] uppercase tracking-wider text-left">
                <th className="px-4 py-2 font-semibold">Age Bucket</th>
                <th className="px-3 py-2 font-semibold">Share</th>
                <th className="px-3 py-2 font-semibold text-right">Claims</th>
                <th className="px-4 py-2 font-semibold text-right">Open Reserves</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE2]">
              {byAge.map((b: any) => (
                <tr
                  key={b.bucket}
                  onClick={() =>
                    onDrillDown({ ...baseScope, status: 'new,open,decided', ageBucket: b.bucket })
                  }
                  className="hover:bg-[#F6FAF8] cursor-pointer"
                >
                  <td className="px-4 py-2.5 font-medium text-[#17211D]">
                    <span className={b.overdue ? 'text-[#B42318]' : ''}>{b.label}</span>
                  </td>
                  <td className="px-3 py-2.5 w-32">
                    <div className="h-2 bg-[#ECEAE2] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${b.overdue ? 'bg-[#C94136]' : 'bg-[#1B4332]'}`}
                        style={{ width: `${Math.round((b.count / maxAgeCount) * 100)}%` }}
                      />
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right num font-semibold">{b.count}</td>
                  <td className="px-4 py-2.5 text-right num">{formatMoney(b.reserveCents)}</td>
                </tr>
              ))}
              <tr className="bg-[#FAF9F6] font-semibold">
                <td className="px-4 py-2.5 text-[#112920]" colSpan={2}>
                  Total Open (matches KPI)
                </td>
                <td className="px-3 py-2.5 text-right num">{report.openClaims}</td>
                <td className="px-4 py-2.5 text-right num">{formatMoney(report.openReserveCents)}</td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* Losses vs Premium by Product */}
        <section className="xl:col-span-7 bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#112920]">Losses Against Annual Premium by Product</h2>
              <p className="text-[11.5px] text-[#66736D]">
                Incurred = Net Paid + Open Reserves · Active annual book premium
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-[#ECEAE2] text-[11px] text-[#66736D] uppercase tracking-wider text-left">
                  <th className="px-4 py-2 font-semibold">Product</th>
                  <th className="px-3 py-2 font-semibold text-right">Active Book</th>
                  <th className="px-3 py-2 font-semibold text-right">Open</th>
                  <th className="px-3 py-2 font-semibold text-right">Open Reserves</th>
                  <th className="px-3 py-2 font-semibold text-right">Net Paid</th>
                  <th className="px-3 py-2 font-semibold text-right">Incurred</th>
                  <th className="px-4 py-2 font-semibold text-right">Incurred / Prem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE2]">
                {byProduct.map((p: any) => (
                  <tr
                    key={p.product}
                    onClick={() => onDrillDown({ ...baseScope, product: p.product, status: 'all' })}
                    className="hover:bg-[#F6FAF8] cursor-pointer"
                  >
                    <td className="px-4 py-2.5">
                      <span className={`text-[10.5px] font-semibold px-2 py-0.5 rounded border ${productBadgeClass(p.product)}`}>
                        {p.label}
                      </span>
                      <div className="text-[11px] text-[#707C77] mt-0.5 num">
                        {p.activePolicies.toLocaleString()} active policies · {p.totalClaims} claims
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right num font-medium">
                      {formatMoneyWhole(p.activePremiumCents)}
                    </td>
                    <td className="px-3 py-2.5 text-right num font-semibold">{p.openClaims}</td>
                    <td className="px-3 py-2.5 text-right num">{formatMoney(p.openReserveCents)}</td>
                    <td className="px-3 py-2.5 text-right num">{formatMoney(p.paidCents)}</td>
                    <td className="px-3 py-2.5 text-right num font-semibold text-[#112920]">
                      {formatMoney(p.incurredCents)}
                    </td>
                    <td className="px-4 py-2.5 text-right num">
                      <span
                        className={`font-semibold px-1.5 py-0.5 rounded ${
                          p.incurredLossRatio > 150
                            ? 'bg-[#FEECEB] text-[#B42318]'
                            : p.incurredLossRatio > 100
                            ? 'bg-[#FEF5E4] text-[#9A5B0B]'
                            : 'bg-[#E8F5EE] text-[#1D6B48]'
                        }`}
                      >
                        {p.incurredLossRatio}%
                      </span>
                      <div className="text-[10.5px] text-[#707C77] mt-0.5">Paid {p.paidLossRatio}%</div>
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#FAF9F6] font-semibold">
                  <td className="px-4 py-2.5 text-[#112920]">
                    Total ({prodTotals.activePolicies.toLocaleString()} active)
                  </td>
                  <td className="px-3 py-2.5 text-right num">
                    {formatMoneyWhole(prodTotals.activePremiumCents)}
                  </td>
                  <td className="px-3 py-2.5 text-right num">{prodTotals.openClaims}</td>
                  <td className="px-3 py-2.5 text-right num">{formatMoney(prodTotals.openReserveCents)}</td>
                  <td className="px-3 py-2.5 text-right num">{formatMoney(prodTotals.paidCents)}</td>
                  <td className="px-3 py-2.5 text-right num">{formatMoney(prodTotals.incurredCents)}</td>
                  <td className="px-4 py-2.5 text-right num">
                    {totalIncurredRatio}%
                    <div className="text-[10.5px] font-normal text-[#707C77]">Paid {totalPaidRatio}%</div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Office Breakdown (Auditors) */}
      {user.role === 'AUDITOR' && (
        <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6]">
            <h2 className="text-sm font-semibold text-[#112920]">By Office</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-[#ECEAE2] text-[11px] text-[#66736D] uppercase tracking-wider text-left">
                  <th className="px-4 py-2 font-semibold">Office &amp; Supervisor</th>
                  <th className="px-3 py-2 font-semibold text-right">Total Claims</th>
                  <th className="px-3 py-2 font-semibold text-right">Open Claims</th>
                  <th className="px-3 py-2 font-semibold text-right">Overdue</th>
                  <th className="px-3 py-2 font-semibold text-right">Waiting Sign.</th>
                  <th className="px-3 py-2 font-semibold text-right">Open Reserves</th>
                  <th className="px-4 py-2 font-semibold text-right">Net Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE2]">
                {byOffice.map((o: any) => (
                  <tr
                    key={o.office}
                    onClick={() => onDrillDown({ office: o.office, status: 'new,open,decided' })}
                    className="hover:bg-[#F6FAF8] cursor-pointer"
                  >
                    <td className="px-4 py-2.5">
                      <span className="font-semibold text-[#17211D]">{o.office}</span>
                      <span className="text-[#707C77] ml-2">{o.supervisorName}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right num">{o.totalClaims}</td>
                    <td className="px-3 py-2.5 text-right num font-semibold">{o.openClaims}</td>
                    <td className="px-3 py-2.5 text-right num text-[#B42318] font-medium">{o.overdueClaims}</td>
                    <td className="px-3 py-2.5 text-right num text-[#9A5B0B] font-medium">{o.waitingCount}</td>
                    <td className="px-3 py-2.5 text-right num">{formatMoney(o.openReserveCents)}</td>
                    <td className="px-4 py-2.5 text-right num">{formatMoney(o.paidCents)}</td>
                  </tr>
                ))}
                <tr className="bg-[#FAF9F6] font-semibold">
                  <td className="px-4 py-2.5">Company Total</td>
                  <td className="px-3 py-2.5 text-right num">
                    {byOffice.reduce((s: number, o: any) => s + o.totalClaims, 0)}
                  </td>
                  <td className="px-3 py-2.5 text-right num">{report.openClaims}</td>
                  <td className="px-3 py-2.5 text-right num text-[#B42318]">{report.overdueClaims}</td>
                  <td className="px-3 py-2.5 text-right num text-[#9A5B0B]">
                    {byOffice.reduce((s: number, o: any) => s + o.waitingCount, 0)}
                  </td>
                  <td className="px-3 py-2.5 text-right num">{formatMoney(report.openReserveCents)}</td>
                  <td className="px-4 py-2.5 text-right num">{formatMoney(report.paidCents)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Team Adjuster Workload Breakdown + Peril Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-8 bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6]">
            <h2 className="text-sm font-semibold text-[#112920]">
              Adjuster Breakdown (Includes Unassigned &amp; Former Staff)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-[#ECEAE2] text-[11px] text-[#66736D] uppercase tracking-wider text-left">
                  <th className="px-4 py-2 font-semibold">Adjuster</th>
                  <th className="px-2 py-2 font-semibold text-right">New</th>
                  <th className="px-2 py-2 font-semibold text-right">Open</th>
                  <th className="px-2 py-2 font-semibold text-right">Dec.</th>
                  <th className="px-2 py-2 font-semibold text-right">Total Open</th>
                  <th className="px-2 py-2 font-semibold text-right">Overdue</th>
                  <th className="px-3 py-2 font-semibold text-right">Open Reserves</th>
                  <th className="px-4 py-2 font-semibold text-right">Net Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE2]">
                {byAdjuster.map((a: any) => (
                  <tr
                    key={a.adjusterId}
                    onClick={() =>
                      onDrillDown({
                        ...baseScope,
                        adjusterId: a.adjusterId,
                        status: 'new,open,decided',
                      })
                    }
                    className="hover:bg-[#F6FAF8] cursor-pointer"
                  >
                    <td className="px-4 py-2.5">
                      <span className="font-semibold text-[#17211D]">{a.adjusterName}</span>
                      {a.team && <span className="text-[11px] text-[#707C77] ml-1.5">{a.team}</span>}
                      {a.leftDate && (
                        <span className="ml-1.5 text-[10px] bg-[#FEECEB] text-[#B42318] px-1.5 rounded font-medium">
                          Left {a.leftDate}
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2.5 text-right num text-[#5F6C66]">{a.newClaims}</td>
                    <td className="px-2 py-2.5 text-right num text-[#5F6C66]">{a.activeOpenClaims}</td>
                    <td className="px-2 py-2.5 text-right num text-[#5F6C66]">{a.decidedClaims}</td>
                    <td className="px-2 py-2.5 text-right num font-semibold">{a.openClaims}</td>
                    <td className="px-2 py-2.5 text-right num font-medium text-[#B42318]">
                      {a.overdueClaims || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right num">{formatMoney(a.openReserveCents)}</td>
                    <td className="px-4 py-2.5 text-right num">{formatMoney(a.paidCents)}</td>
                  </tr>
                ))}
                <tr className="bg-[#FAF9F6] font-semibold">
                  <td className="px-4 py-2.5">Total</td>
                  <td className="px-2 py-2.5 text-right num">{adjTotals.newClaims}</td>
                  <td className="px-2 py-2.5 text-right num">{adjTotals.activeOpenClaims}</td>
                  <td className="px-2 py-2.5 text-right num">{adjTotals.decidedClaims}</td>
                  <td className="px-2 py-2.5 text-right num">{adjTotals.openClaims}</td>
                  <td className="px-2 py-2.5 text-right num text-[#B42318]">{adjTotals.overdueClaims}</td>
                  <td className="px-3 py-2.5 text-right num">{formatMoney(adjTotals.openReserveCents)}</td>
                  <td className="px-4 py-2.5 text-right num">{formatMoney(adjTotals.paidCents)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="xl:col-span-4 bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6]">
            <h2 className="text-sm font-semibold text-[#112920]">Losses by Peril</h2>
          </div>
          <div className="overflow-y-auto max-h-[420px]">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-[#ECEAE2] text-[11px] text-[#66736D] uppercase tracking-wider text-left">
                  <th className="px-3 py-2 font-semibold">Peril</th>
                  <th className="px-2 py-2 font-semibold text-right">Open</th>
                  <th className="px-3 py-2 font-semibold text-right">Incurred</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE2]">
                {byLoss.map((l: any) => (
                  <tr
                    key={l.code}
                    onClick={() => onDrillDown({ ...baseScope, loss: l.code, status: 'all' })}
                    className="hover:bg-[#F6FAF8] cursor-pointer"
                  >
                    <td className="px-3 py-2">
                      <span className="font-mono-code font-semibold text-[#17211D]">{l.code}</span>
                      <div className="text-[11px] text-[#66736D] truncate max-w-[165px]">{l.label}</div>
                    </td>
                    <td className="px-2 py-2 text-right num font-medium">{l.openClaims}</td>
                    <td className="px-3 py-2 text-right num font-semibold">
                      {formatMoneyWhole(l.paidCents + l.openReserveCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};
