import React, { useEffect, useState } from 'react';
import { Search, Users, Phone, Mail, MapPin, FilePlus2, Link2, X } from 'lucide-react';
import { api } from '../api';
import { User } from '../types';
import { formatMoney, formatMoneyWhole, productBadgeClass, statusBadgeClass, statusLabel } from '../utils/format';

interface Props {
  user: User;
  initialQuery?: string;
  onOpenClaim: (id: string) => void;
  onOpenNewClaim: (policy: any) => void;
}

export const CustomersView: React.FC<Props> = ({ user, initialQuery = '', onOpenClaim, onOpenNewClaim }) => {
  const [q, setQ] = useState(initialQuery);
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);

  useEffect(() => {
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.searchCustomers(q, 60);
        setCustomers(res.customers ?? []);
      } finally {
        setLoading(false);
      }
    }, 150);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    api.getCustomerDetail(selectedId).then(setDetail).catch(() => {});
  }, [selectedId]);

  const canOpenClaim = user.role === 'INTAKE' || user.role === 'SUPERVISOR';

  return (
    <div className="h-full flex flex-col">
      <div className="px-6 py-4 bg-white border-b border-[#E3E0D6] space-y-2.5 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif-brand text-xl font-medium text-[#112920]">
              Customers &amp; Policies Directory
            </h1>
            <p className="text-xs text-[#5F6C66]">
              2,354 unique households (2,400 legacy customer IDs with 46 duplicate aliases linked) · 3,950 policies.
            </p>
          </div>
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 text-[#707C77] absolute left-3 top-2.5" />
            <input
              type="text"
              data-testid="customers-search-input"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Half a name, phone, town, or last 4 digits of policy..."
              className="w-full pl-9 pr-8 py-1.5 text-xs border border-[#CCC7B9] rounded-md bg-[#FAF9F6] focus:bg-white"
            />
            {q && (
              <button
                type="button"
                onClick={() => setQ('')}
                className="absolute right-2.5 top-2 text-[#707C77] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* Left Directory List */}
        <div className="lg:col-span-7 overflow-y-auto bg-white border-r border-[#E3E0D6] divide-y divide-[#ECEAE2]">
          {loading && customers.length === 0 && (
            <div className="p-8 text-center text-xs text-[#707C77]">Searching directory...</div>
          )}
          {!loading && customers.length === 0 && (
            <div className="p-8 text-center text-xs text-[#707C77]">No customers or policies match &ldquo;{q}&rdquo;.</div>
          )}
          {customers.map((c) => {
            const active = selectedId === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`w-full text-left px-5 py-3 transition-colors cursor-pointer ${
                  active ? 'bg-[#EEF6F1] shadow-[inset_3px_0_0_#1B4332]' : 'hover:bg-[#FAF9F6]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="font-semibold text-[13.5px] text-[#17211D]">{c.name}</span>
                      <span className="font-mono-code text-[11px] text-[#66736D]">{c.id}</span>
                      {c.hasDuplicateRecords && (
                        <span className="text-[10.5px] font-medium bg-[#FEF5E4] text-[#9A5B0B] border border-[#EED091] px-1.5 py-0.2 rounded inline-flex items-center gap-1">
                          <Link2 className="w-3 h-3" />
                          Linked alias
                        </span>
                      )}
                    </div>
                    <div className="text-[11.5px] text-[#5F6C66] mt-0.5">
                      {c.address}, {c.town} · <span className="font-mono-code">{c.phone}</span>
                    </div>
                  </div>
                  <span className="text-[11px] text-[#66736D] shrink-0">Since {c.sinceDate}</span>
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {c.policies.map((p: any) => (
                    <span
                      key={p.id}
                      className={`inline-flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded border ${
                        p.active
                          ? 'bg-[#FAF9F6] border-[#DDD9CC] text-[#2D3833]'
                          : 'bg-[#FAF9F6] border-[#ECEAE2] text-[#8A948F] line-through'
                      }`}
                    >
                      <span className={`text-[9.5px] font-semibold px-1 rounded border ${productBadgeClass(p.product)}`}>
                        {p.product}
                      </span>
                      <span className="font-mono-code">{p.id}</span>
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Detail Drawer */}
        <div className="lg:col-span-5 overflow-y-auto bg-[#F6F5F1] p-5">
          {!detail ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-xs text-[#707C77] py-12">
              <Users className="w-8 h-8 text-[#C5C0B2] mb-2" />
              <p>Select a customer on the left to inspect all policies, linked duplicate aliases, and claims.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-white border border-[#E3E0D6] rounded-lg p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[#112920]">{detail.primary.name}</h2>
                    <div className="text-xs text-[#66736D]">
                      <span className="font-mono-code">{detail.primary.id}</span> · Born {detail.primary.born} · Member since {detail.primary.since_date}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-[#4C5853] space-y-1 pt-1 border-t border-[#F0EFEA]">
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-[#707C77]" />
                    <span className="font-mono-code">{detail.primary.phone}</span>
                  </div>
                  {detail.primary.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-[#707C77]" />
                      <span>{detail.primary.email}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#707C77]" />
                    <span>
                      {detail.primary.address}, {detail.primary.town}
                    </span>
                  </div>
                </div>

                {detail.aliases.length > 1 && (
                  <div className="p-2.5 rounded bg-[#FEF5E4] border border-[#EED091] text-[11.5px] text-[#7D4908]">
                    <div className="font-semibold mb-1">Unified Duplicate Customer Records</div>
                    {detail.aliases.map((a: any) => (
                      <div key={a.id} className="font-mono-code text-[11px]">
                        {a.id}: &ldquo;{a.raw_name}&rdquo; · {a.raw_phone} · {a.address} (since {a.since_date})
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Policies */}
              <div className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
                <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E3E0D6] text-xs font-semibold uppercase tracking-wider text-[#4C5853]">
                  Policies ({detail.policies.length})
                </div>
                <div className="divide-y divide-[#ECEAE2]">
                  {detail.policies.map((p: any) => (
                    <div key={p.id} className="p-3.5 text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border ${productBadgeClass(p.product)}`}>
                            {p.product}
                          </span>
                          <span className="font-mono-code font-semibold text-[#112920]">{p.id}</span>
                          <span className="text-[11px] text-[#66736D]">({p.office})</span>
                        </div>
                        {canOpenClaim && (user.role !== 'SUPERVISOR' || p.office === user.team) && (
                          <button
                            type="button"
                            onClick={() => onOpenNewClaim({ ...p, customerName: detail.primary.name })}
                            className="px-2 py-0.5 rounded bg-[#1B4332] hover:bg-[#143326] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FilePlus2 className="w-3 h-3" />
                            New Claim
                          </button>
                        )}
                      </div>
                      <div className="font-medium text-[#2D3833]">{p.insured}</div>
                      <div className="text-[11px] text-[#5F6C66] num">
                        Limit {formatMoneyWhole(p.limitCents)} · Deductible {formatMoneyWhole(p.deductibleCents)} · Premium {formatMoneyWhole(p.premiumCents)}/yr
                      </div>
                      <div className="text-[11px] text-[#5F6C66]">
                        Covers: <span className="font-mono-code text-[#17211D]">{p.covers.join(' ')}</span> ·{' '}
                        {p.active ? (
                          <span className="text-[#1D6B48] font-medium">Active since {p.startDate}</span>
                        ) : (
                          <span className="text-[#B42318] font-medium">
                            Ended {p.endDate} ({p.endedBecause})
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Claims History */}
              <div className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
                <div className="px-4 py-2.5 bg-[#FAF9F6] border-b border-[#E3E0D6] text-xs font-semibold uppercase tracking-wider text-[#4C5853]">
                  Claims ({detail.claims.length})
                </div>
                <div className="divide-y divide-[#ECEAE2]">
                  {detail.claims.length === 0 && (
                    <div className="p-4 text-xs text-[#707C77]">No claims on file.</div>
                  )}
                  {detail.claims.map((cl: any) => (
                    <button
                      key={cl.id}
                      type="button"
                      onClick={() => onOpenClaim(cl.id)}
                      className="w-full text-left px-4 py-2.5 hover:bg-[#F6FAF8] flex items-center justify-between gap-2 text-xs cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono-code font-semibold text-[#1B4332]">{cl.id}</span>
                          <span className={`text-[10px] font-medium px-1.5 rounded border ${statusBadgeClass(cl.status)}`}>
                            {statusLabel(cl.status)}
                          </span>
                          <span className="font-mono-code text-[11px] text-[#66736D]">{cl.lossDate}</span>
                          <span className="font-mono-code text-[11px]">{cl.lossCode}</span>
                        </div>
                        <div className="text-[11.5px] text-[#5F6C66] truncate mt-0.5">{cl.whatHappened}</div>
                      </div>
                      <div className="text-right num shrink-0">
                        <div className="font-medium text-[#17211D]">{formatMoney(cl.reserveCents)}</div>
                        {cl.paidCents !== null && (
                          <div className="text-[10.5px] text-[#66736D]">Paid {formatMoney(cl.paidCents)}</div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
