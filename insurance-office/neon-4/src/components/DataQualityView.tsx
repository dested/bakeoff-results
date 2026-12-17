import React, { useEffect, useState } from 'react';
import { ShieldAlert, UserX, AlertTriangle, Link2, FileWarning, Database } from 'lucide-react';
import { api } from '../api';
import { ClaimsFilterState } from '../types';
import { formatMoney, formatMoneyWhole } from '../utils/format';

interface Props {
  refreshKey: number;
  onOpenClaim: (id: string) => void;
  onDrillDown: (filters: ClaimsFilterState) => void;
}

export const DataQualityView: React.FC<Props> = ({ refreshKey, onOpenClaim, onDrillDown }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showAllDups, setShowAllDups] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .getDataQuality()
      .then(setData)
      .finally(() => setLoading(false));
  }, [refreshKey]);

  if (loading && !data) {
    return <div className="p-8 text-sm text-[#66736D]">Loading data hygiene ledger...</div>;
  }
  if (!data) return null;

  const { summary, migrationStats } = data;

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <div>
        <div className="text-[11.5px] font-mono-code uppercase tracking-wider text-[#66736D]">
          Legacy 2004 Migration &amp; Exceptions Audit · Full details in DATA.md
        </div>
        <h1 className="font-serif-brand text-2xl font-medium text-[#112920] mt-0.5 flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-[#B42318]" />
          Data Hygiene &amp; Legacy Exceptions
        </h1>
        <p className="text-xs text-[#5F6C66] mt-0.5">
          Nothing from the 2026-12-01 legacy export was silently dropped or concealed. Every format conversion, linked duplicate, and rule violation is surfaced here.
        </p>
      </div>

      {/* Format Normalizations Card */}
      <section className="bg-white border border-[#E3E0D6] rounded-lg p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#4C5853] mb-3">
          <Database className="w-4 h-4 text-[#1B4332]" />
          Automated Import Normalizations Applied Cleanly
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded bg-[#FAF9F6] border border-[#ECEAE2]">
            <div className="text-[#66736D]">Harbor MM/DD/YYYY Dates</div>
            <div className="num font-semibold text-base text-[#112920] mt-0.5">
              {(migrationStats.harborSlashPolicies ?? 0) +
                (migrationStats.harborSlashClaims ?? 0) +
                (migrationStats.harborSlashPayments ?? 0)}{' '}
              rows
            </div>
            <div className="text-[11px] text-[#707C77]">
              {migrationStats.harborSlashPolicies} policies · {migrationStats.harborSlashClaims} claims ·{' '}
              {migrationStats.harborSlashPayments} payments → ISO YYYY-MM-DD
            </div>
          </div>
          <div className="p-3 rounded bg-[#FAF9F6] border border-[#ECEAE2]">
            <div className="text-[#66736D]">Mixed USD / CENTS Switch</div>
            <div className="num font-semibold text-base text-[#112920] mt-0.5">
              {(migrationStats.usdClaims ?? 0) + (migrationStats.usdPayments ?? 0)} USD rows
            </div>
            <div className="text-[11px] text-[#707C77]">
              Pre-Feb 2024 USD decimals converted to exact integer cents
            </div>
          </div>
          <div className="p-3 rounded bg-[#FAF9F6] border border-[#ECEAE2]">
            <div className="text-[#66736D]">Linked Duplicate Customers</div>
            <div className="num font-semibold text-base text-[#112920] mt-0.5">
              {summary.duplicateCustomers} pairs
            </div>
            <div className="text-[11px] text-[#707C77]">
              All 2,400 IDs preserved; unified in search &amp; household view
            </div>
          </div>
          <div className="p-3 rounded bg-[#FAF9F6] border border-[#ECEAE2]">
            <div className="text-[#66736D]">Phone Formats Standardized</div>
            <div className="num font-semibold text-base text-[#112920] mt-0.5">
              {migrationStats.normalizedPhones ?? 0} rows
            </div>
            <div className="text-[11px] text-[#707C77]">555-xxx-xxxx normalized to (555) xxx-xxxx</div>
          </div>
        </div>
      </section>

      {/* Grid of Actionable Exception Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* 1. Quarantined Orphan Payment */}
        <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#FEECEB]/60 border-b border-[#F5C2BE] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#8A1C14] flex items-center gap-2">
              <FileWarning className="w-4 h-4" />
              Quarantined Orphan Payment ({summary.orphanPayments})
            </h2>
          </div>
          <div className="p-4 text-xs space-y-2">
            {data.orphanPayments.map((o: any) => (
              <div key={o.id} className="p-3 rounded bg-[#FAF9F6] border border-[#E3E0D6] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono-code font-semibold text-[#B42318]">
                    {o.id} → Missing Claim {o.claim_ref}
                  </span>
                  <span className="num font-semibold text-[#112920]">{formatMoney(o.amount_cents)}</span>
                </div>
                <div className="text-[#4C5853]">
                  Date: <span className="font-mono-code">{o.payment_date}</span> · Payee: <strong>{o.payee}</strong> ·
                  Entered by: {o.entered_by_name} ({o.entered_by}) · Status: {o.status}
                </div>
                <div className="text-[11px] text-[#66736D]">{o.reason}</div>
              </div>
            ))}
          </div>
        </section>

        {/* 2. Departed Adjuster Abandoned Claims */}
        <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#FEECEB]/60 border-b border-[#F5C2BE] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#8A1C14] flex items-center gap-2">
              <UserX className="w-4 h-4" />
              Former Adjuster Open Claims ({summary.departedOpenClaims} · {formatMoneyWhole(summary.departedOpenReserveCents)})
            </h2>
            <button
              type="button"
              onClick={() => onDrillDown({ scope: 'departed', status: 'new,open,decided' })}
              className="text-xs font-semibold text-[#B42318] hover:underline cursor-pointer"
            >
              Open in List →
            </button>
          </div>
          <div className="divide-y divide-[#ECEAE2] max-h-[240px] overflow-y-auto text-xs">
            {data.departedClaims.length === 0 ? (
              <div className="p-4 text-[#1D6B48]">All claims from former staff have been reassigned.</div>
            ) : (
              data.departedClaims.map((c: any) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onOpenClaim(c.id)}
                  className="w-full px-4 py-2 text-left hover:bg-[#FAF9F6] flex items-center justify-between cursor-pointer"
                >
                  <div>
                    <span className="font-mono-code font-semibold text-[#1B4332]">{c.id}</span>
                    <span className="ml-2 font-medium text-[#17211D]">{c.customerName}</span>
                    <span className="ml-2 text-[11px] text-[#707C77]">
                      {c.adjusterName} (left {c.leftDate})
                    </span>
                  </div>
                  <span className="num font-semibold text-[#B42318]">{formatMoney(c.reserveCents)}</span>
                </button>
              ))
            )}
          </div>
        </section>

        {/* 3. Legacy Over-Policy-Limit Claims */}
        <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#112920] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#B42318]" />
              Paid Over Policy Limit ({summary.overLimitClaims}, {summary.overLimitOpenClaims} still open)
            </h2>
            <button
              type="button"
              onClick={() => onDrillDown({ anomaly: 'over_limit', status: 'all' })}
              className="text-xs text-[#1B4332] hover:underline cursor-pointer"
            >
              Open in List →
            </button>
          </div>
          <div className="divide-y divide-[#ECEAE2] text-xs">
            {data.overLimitClaims.map((c: any) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onOpenClaim(c.id)}
                className="w-full px-4 py-2.5 text-left hover:bg-[#FAF9F6] flex items-center justify-between gap-2 cursor-pointer"
              >
                <div>
                  <span className="font-mono-code font-semibold text-[#1B4332]">{c.id}</span>
                  <span className="ml-2 font-medium text-[#17211D]">{c.customerName}</span>
                  <span className="ml-2 text-[11px] text-[#707C77]">
                    {c.product} · {c.status.toUpperCase()}
                  </span>
                </div>
                <div className="text-right num">
                  <span className="font-semibold text-[#B42318]">{formatMoney(c.paidCents)}</span>
                  <span className="text-[#707C77]"> / lim {formatMoneyWhole(c.limitCents)}</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 4. Uncovered Claims (Open + Historically Paid) */}
        <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#112920]">
              Open Uncovered Claims ({summary.uncoveredOpenClaims} · {formatMoneyWhole(summary.uncoveredOpenReserveCents)}) &amp; Legacy Paid ({summary.uncoveredPaidClaims})
            </h2>
            <button
              type="button"
              onClick={() => onDrillDown({ anomaly: 'uncovered_open', status: 'new,open,decided' })}
              className="text-xs text-[#1B4332] hover:underline cursor-pointer"
            >
              Open in List →
            </button>
          </div>
          <div className="divide-y divide-[#ECEAE2] max-h-[260px] overflow-y-auto text-xs">
            {data.uncoveredPaid.map((c: any) => (
              <button
                key={`paid-${c.id}`}
                type="button"
                onClick={() => onOpenClaim(c.id)}
                className="w-full px-4 py-2 text-left bg-[#FEECEB]/35 hover:bg-[#FEECEB]/60 flex items-center justify-between cursor-pointer"
              >
                <div>
                  <span className="font-mono-code font-semibold text-[#B42318]">{c.id}</span>
                  <span className="ml-2 font-medium">{c.customerName}</span>
                  <span className="ml-2 text-[11px] text-[#B42318]">
                    PAID despite loss {c.lossDate} &lt; start {c.policyStart}
                  </span>
                </div>
                <span className="num font-semibold text-[#B42318]">{formatMoney(c.paidCents)}</span>
              </button>
            ))}
            {data.uncoveredOpen.map((c: any) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onOpenClaim(c.id)}
                className="w-full px-4 py-2 text-left hover:bg-[#FAF9F6] flex items-center justify-between cursor-pointer"
              >
                <div>
                  <span className="font-mono-code font-semibold text-[#1B4332]">{c.id}</span>
                  <span className="ml-2 font-medium">{c.customerName}</span>
                  <span className="ml-2 text-[11px] text-[#66736D]">
                    {c.lossCode} · {c.adjusterName} ({c.office})
                  </span>
                </div>
                <span className="num font-semibold text-[#9A5B0B]">{formatMoney(c.reserveCents)}</span>
              </button>
            ))}
          </div>
        </section>

        {/* 5. Same-Day Same-Policy Storm Pairs */}
        <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#112920]">
              Possible Duplicate / Same-Day Storm Claim Pairs ({summary.sameDayClaimPairs})
            </h2>
          </div>
          <div className="divide-y divide-[#ECEAE2] text-xs">
            {data.sameDayClaimPairs.map((pair: any) => (
              <div key={`${pair.claimA}-${pair.claimB}`} className="p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-[#17211D]">
                    {pair.customerName} · <span className="font-mono-code">{pair.policyId}</span> · {pair.lossDate} ({pair.lossCode})
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenClaim(pair.claimA)}
                    className="text-left p-2 rounded bg-[#FAF9F6] border border-[#E3E0D6] hover:border-[#1B4332] cursor-pointer"
                  >
                    <div className="font-mono-code font-semibold text-[#1B4332]">
                      {pair.claimA} ({pair.statusA.toUpperCase()})
                    </div>
                    <div className="text-[11px] text-[#66736D]">
                      {pair.adjNameA} · Res {formatMoney(pair.resA)}
                    </div>
                    <div className="text-[11px] text-[#4C5853] truncate mt-0.5">{pair.whA}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenClaim(pair.claimB)}
                    className="text-left p-2 rounded bg-[#FAF9F6] border border-[#E3E0D6] hover:border-[#1B4332] cursor-pointer"
                  >
                    <div className="font-mono-code font-semibold text-[#1B4332]">
                      {pair.claimB} ({pair.statusB.toUpperCase()})
                    </div>
                    <div className="text-[11px] text-[#66736D]">
                      {pair.adjNameB} · Res {formatMoney(pair.resB)}
                    </div>
                    <div className="text-[11px] text-[#4C5853] truncate mt-0.5">{pair.whB}</div>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Closed Claims with Stale Reserves */}
        <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
          <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#112920]">
              Closed Claims Carrying Stale Reserves ({summary.staleClosedReserves} · {formatMoney(summary.staleClosedReserveCents)})
            </h2>
            <button
              type="button"
              onClick={() => onDrillDown({ anomaly: 'stale_reserve', status: 'closed' })}
              className="text-xs text-[#1B4332] hover:underline cursor-pointer"
            >
              Open in List →
            </button>
          </div>
          <div className="divide-y divide-[#ECEAE2] max-h-[260px] overflow-y-auto text-xs">
            {data.staleClosedReserves.map((c: any) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onOpenClaim(c.id)}
                className="w-full px-4 py-2 text-left hover:bg-[#FAF9F6] flex items-center justify-between cursor-pointer"
              >
                <div>
                  <span className="font-mono-code font-semibold text-[#1B4332]">{c.id}</span>
                  <span className="ml-2 font-medium">{c.customerName}</span>
                  <span className="ml-2 text-[11px] text-[#707C77]">
                    Closed {c.closedDate} · {c.office}
                  </span>
                </div>
                <span className="num font-semibold text-[#9A5B0B]">{formatMoney(c.reserveCents)}</span>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* 7. 46 Linked Duplicate Customer Pairs */}
      <section className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
        <div className="px-4 py-3 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#112920] flex items-center gap-2">
            <Link2 className="w-4 h-4 text-[#9A5B0B]" />
            Linked Duplicate Customer Records ({data.duplicateCustomers.length} pairs)
          </h2>
          <button
            type="button"
            onClick={() => setShowAllDups((v) => !v)}
            className="text-xs text-[#1B4332] hover:underline cursor-pointer"
          >
            {showAllDups ? 'Show fewer' : `Show all ${data.duplicateCustomers.length}`}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#FAF9F6] border-b border-[#ECEAE2] text-[11px] text-[#66736D] uppercase tracking-wider text-left">
                <th className="px-4 py-2 font-semibold">Primary Record</th>
                <th className="px-3 py-2 font-semibold">Linked Duplicate Alias</th>
                <th className="px-3 py-2 font-semibold">Match Key</th>
                <th className="px-4 py-2 font-semibold text-right">Policies Combined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE2]">
              {(showAllDups ? data.duplicateCustomers : data.duplicateCustomers.slice(0, 10)).map((d: any) => (
                <tr key={d.duplicateId}>
                  <td className="px-4 py-2">
                    <span className="font-mono-code text-[#1B4332] font-semibold">{d.primaryId}</span>{' '}
                    <span className="font-medium text-[#17211D]">{d.primaryName}</span>
                    <div className="text-[11px] text-[#707C77]">
                      {d.primaryAddress}, {d.town} · since {d.primarySince}
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <span className="font-mono-code text-[#9A5B0B] font-semibold">{d.duplicateId}</span>{' '}
                    <span className="font-medium text-[#17211D]">{d.duplicateName}</span>
                    <div className="text-[11px] text-[#707C77]">
                      {d.duplicateAddress} · raw phone {d.duplicatePhone} · since {d.duplicateSince}
                    </div>
                  </td>
                  <td className="px-3 py-2 font-mono-code text-[11px] text-[#5F6C66]">
                    {d.primaryPhone} · b.{d.born}
                  </td>
                  <td className="px-4 py-2 text-right num text-[#3E4B45]">
                    {d.primaryPolicies} + {d.duplicatePolicies}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
