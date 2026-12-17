import React, { useEffect, useState } from 'react';
import { Stamp, Check, CheckCircle2, AlertTriangle, ShieldAlert } from 'lucide-react';
import { api, ApiError } from '../api';
import { User } from '../types';
import { formatMoney, formatMoneyWhole, productBadgeClass } from '../utils/format';

interface Props {
  user: User;
  refreshKey: number;
  onOpenClaim: (id: string) => void;
  onDataChanged: () => void;
}

export const ApprovalsView: React.FC<Props> = ({ user, refreshKey, onOpenClaim, onDataChanged }) => {
  const [approvals, setApprovals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getApprovals();
      setApprovals(res.approvals ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [user.id, refreshKey]);

  const handleApprove = async (p: any) => {
    setBusyId(p.id);
    setMsg(null);
    try {
      await api.approvePayment(p.id);
      setMsg({
        tone: 'ok',
        text: `Signed and released ${p.id} (${formatMoney(p.amountCents)} to ${p.payee}) on claim ${p.claimId}.`,
      });
      await load();
      onDataChanged();
    } catch (err: any) {
      setMsg({ tone: 'err', text: err instanceof ApiError ? err.message : 'Approval failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const totalWaiting = approvals.reduce((s, p) => s + p.amountCents, 0);

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11.5px] font-mono-code uppercase tracking-wider text-[#66736D]">
            Second-Signature Controls · {user.team ?? 'All Offices'}
          </div>
          <h1 className="font-serif-brand text-2xl font-medium text-[#112920] mt-0.5">
            Payments Waiting for Approval
          </h1>
          <p className="text-xs text-[#5F6C66] mt-0.5">
            Every payout over an adjuster&apos;s single-payment authority holds here. Nobody may sign for their own payment.
          </p>
        </div>
        <div className="px-4 py-2 rounded-lg bg-white border border-[#E3E0D6] text-right">
          <div className="text-[11px] text-[#707C77]">Total Waiting</div>
          <div className="num text-lg font-semibold text-[#9A5B0B]">
            {approvals.length} · {formatMoney(totalWaiting)}
          </div>
        </div>
      </div>

      {msg && (
        <div
          className={`px-3.5 py-2.5 rounded-md border text-xs font-medium flex items-center gap-2 ${
            msg.tone === 'ok'
              ? 'bg-[#E8F5EE] border-[#B6DFC8] text-[#1B4332]'
              : 'bg-[#FEECEB] border-[#F5C2BE] text-[#B42318]'
          }`}
        >
          {msg.tone === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          {msg.text}
        </div>
      )}

      <div className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
        {loading && approvals.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#707C77]">Loading waiting payments...</div>
        ) : approvals.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#1D6B48] flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            All caught up — no payments are currently waiting for a second signature.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#FAF9F6] border-b border-[#E3E0D6] text-[11px] text-[#66736D] uppercase tracking-wider text-left">
                  <th className="px-4 py-2.5 font-semibold">Payment &amp; Claim</th>
                  <th className="px-3 py-2.5 font-semibold">Office / Entered By</th>
                  <th className="px-3 py-2.5 font-semibold">Payee &amp; Customer</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Amount</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Already Paid / Limit</th>
                  <th className="px-3 py-2.5 font-semibold">Checks</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEAE2]">
                {approvals.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FAF9F6]">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onOpenClaim(p.claimId)}
                        className="font-mono-code font-semibold text-[#1B4332] hover:underline cursor-pointer"
                      >
                        {p.claimId}
                      </button>
                      <div className="font-mono-code text-[11px] text-[#707C77]">
                        {p.id} · {p.date}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-[#17211D]">{p.enteredByName}</div>
                      <div className="text-[11px] text-[#66736D]">
                        {p.office} · Limit {formatMoneyWhole(p.enteredByLimitCents)}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-[#17211D]">{p.payee}</div>
                      <div className="text-[11px] text-[#66736D] flex items-center gap-1.5 mt-0.5">
                        <span className={`text-[10px] font-semibold px-1 rounded border ${productBadgeClass(p.product)}`}>
                          {p.product}
                        </span>
                        <span>{p.customerName}</span>
                        <span className="font-mono-code">{p.policyId}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right num font-semibold text-sm text-[#112920] whitespace-nowrap">
                      {formatMoney(p.amountCents)}
                    </td>
                    <td className="px-3 py-3 text-right num text-[11.5px] text-[#4C5853] whitespace-nowrap">
                      <div>Paid: {formatMoney(p.alreadyPaidCents)}</div>
                      <div className="text-[#707C77]">Limit: {formatMoneyWhole(p.policyLimitCents)}</div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      {p.covered && p.alreadyPaidCents + p.amountCents <= p.policyLimitCents ? (
                        <span className="text-[11px] font-medium text-[#1D6B48] bg-[#E8F5EE] px-2 py-0.5 rounded">
                          Covered · In Limit
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold text-[#B42318] bg-[#FEECEB] px-2 py-0.5 rounded inline-flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3" />
                          Rule Conflict
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenClaim(p.claimId)}
                          className="px-2.5 py-1 rounded border border-[#CCC7B9] bg-white hover:bg-[#F0EFEA] text-[#3E4B45] font-medium cursor-pointer"
                        >
                          Open Claim
                        </button>
                        {p.canApprove ? (
                          <button
                            type="button"
                            data-testid={`queue-approve-${p.id}`}
                            disabled={busyId === p.id}
                            onClick={() => handleApprove(p)}
                            className="px-2.5 py-1 rounded bg-[#1B4332] hover:bg-[#143326] text-white font-semibold inline-flex items-center gap-1 disabled:opacity-50 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Sign &amp; Pay
                          </button>
                        ) : p.isSelfEntered ? (
                          <span className="text-[11px] text-[#9A5B0B] font-medium inline-flex items-center gap-1 px-2">
                            <Stamp className="w-3 h-3" />
                            Needs another signer
                          </span>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
