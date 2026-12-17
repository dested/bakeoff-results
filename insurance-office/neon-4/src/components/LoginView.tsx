import React from 'react';
import { ShieldCheck, UserCheck, Users, Eye, Ban, ArrowRight } from 'lucide-react';
import { Role, User } from '../types';
import { BrandMark } from './BrandMark';
import { formatMoneyWhole, initials, roleBadgeClass } from '../utils/format';

interface Props {
  people: User[];
  portalDate: string;
  onSelectUser: (userId: string) => void;
  error?: string | null;
  loadingUserId?: string | null;
}

const ROLE_GROUPS: Array<{
  role: Role;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    role: 'ADJUSTER',
    title: 'Claims Adjusters',
    subtitle: 'Work own claims: facts, coverage, reserves, and payouts within authority limit.',
    icon: <UserCheck className="w-4 h-4 text-[#1B4332]" />,
  },
  {
    role: 'SUPERVISOR',
    title: 'Office Supervisors',
    subtitle: 'Monitor team load, overdue queues, second-signature approvals, and office numbers.',
    icon: <ShieldCheck className="w-4 h-4 text-[#8D5008]" />,
  },
  {
    role: 'INTAKE',
    title: 'Intake Desk',
    subtitle: 'Open claims from calls and emails, verify customer and policy, and hand off. No payment visibility.',
    icon: <Users className="w-4 h-4 text-[#224B5A]" />,
  },
  {
    role: 'AUDITOR',
    title: 'Internal Auditors',
    subtitle: 'Read-only access across all three lake offices, financial ledgers, and immutable audit trails.',
    icon: <Eye className="w-4 h-4 text-[#53367A]" />,
  },
];

export const LoginView: React.FC<Props> = ({
  people,
  portalDate,
  onSelectUser,
  error,
  loadingUserId,
}) => {
  const activePeople = people.filter((p) => p.active);
  const departedPeople = people.filter((p) => !p.active);

  return (
    <div className="min-h-screen bg-[#F6F5F1] flex flex-col">
      <header className="border-b border-[#E3E0D6] bg-white/90">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandMark size={32} />
            <div>
              <div className="font-serif-brand text-xl font-semibold tracking-tight text-[#112920] leading-none">
                Harbor &amp; Pine
              </div>
              <div className="text-[11.5px] text-[#66736D] mt-0.5">
                Lake Claims Desk · North Shore · South Shore · Harbor
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#4C5853]">
            <span className="font-mono-code bg-[#F0EFEA] border border-[#E3E0D6] px-2.5 py-1 rounded">
              Wed, {portalDate}
            </span>
            <span className="text-[#707C77]">2,400 lake families · 3,950 policies</span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-4">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-serif-brand text-2xl font-medium text-[#112920]">
              Good morning. Pick your desk to sign in.
            </h1>
            <p className="text-xs text-[#4C5853] mt-0.5">
              No passwords required. Choose any active staff member — your workspace, permissions, and payment limits apply immediately.
            </p>
          </div>
          {error && (
            <div className="text-xs bg-[#FEECEB] border border-[#F6C5C1] text-[#B42318] px-3 py-2 rounded-md font-medium">
              {error}
            </div>
          )}
        </div>

        <div className="space-y-3.5">
          {ROLE_GROUPS.map((group) => {
            const members = activePeople.filter((p) => p.role === group.role);
            return (
              <section key={group.role} className="bg-white border border-[#E3E0D6] rounded-lg overflow-hidden">
                <div className="px-4 py-2 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {group.icon}
                    <div>
                      <h2 className="text-[13px] font-semibold text-[#17211D] leading-tight">{group.title}</h2>
                      <p className="text-[11.5px] text-[#66736D]">{group.subtitle}</p>
                    </div>
                  </div>
                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded border ${roleBadgeClass(group.role)}`}>
                    {members.length} active
                  </span>
                </div>

                <div className="p-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2">
                  {members.map((p) => {
                    const isHeavy = p.role === 'ADJUSTER' && (p.openClaims ?? 0) >= 45;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        data-testid={`login-${p.id}`}
                        disabled={loadingUserId !== null}
                        onClick={() => onSelectUser(p.id)}
                        className="group text-left p-3 rounded-md border border-[#E3E0D6] hover:border-[#1B4332] hover:bg-[#F7FAF8] transition-colors flex items-start gap-3 cursor-pointer"
                      >
                        <div className="w-8 h-8 rounded-full bg-[#1B4332]/10 text-[#1B4332] font-semibold text-xs flex items-center justify-center shrink-0 group-hover:bg-[#1B4332] group-hover:text-white transition-colors">
                          {initials(p.name)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-semibold text-[13px] text-[#17211D] truncate">
                              {p.name}
                            </span>
                            <ArrowRight className="w-3.5 h-3.5 text-[#9AA5A0] opacity-0 group-hover:opacity-100 group-hover:text-[#1B4332] transition-opacity shrink-0" />
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 text-[11.5px] text-[#5F6C66]">
                            <span className="font-mono-code text-[11px]">{p.id}</span>
                            {p.team && (
                              <>
                                <span>·</span>
                                <span className="truncate">{p.team}</span>
                              </>
                            )}
                          </div>
                          <div className="flex items-center flex-wrap gap-1.5 mt-1.5 text-[11px]">
                            {p.limitCents !== null && (
                              <span className="font-mono-code bg-[#F0EFEA] text-[#3E4B45] px-1.5 py-0.5 rounded">
                                Limit {formatMoneyWhole(p.limitCents)}
                              </span>
                            )}
                            {p.role === 'ADJUSTER' && (
                              <span
                                className={`num px-1.5 py-0.5 rounded font-medium ${
                                  isHeavy
                                    ? 'bg-[#FEECEB] text-[#B42318]'
                                    : 'bg-[#EEF1F5] text-[#475467]'
                                }`}
                              >
                                {p.openClaims} open
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {departedPeople.length > 0 && (
            <section className="bg-[#FAF9F6] border border-[#E3E0D6] rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-[#66736D]">
                <Ban className="w-4 h-4 text-[#B42318]" />
                <div>
                  <span className="font-semibold text-[#3E4B45]">Deactivated Former Staff:</span>{' '}
                  {departedPeople.map((p) => (
                    <span key={p.id} className="inline-flex items-center gap-1.5 mr-3">
                      <span className="font-medium text-[#4C5853]">{p.name}</span>
                      <span className="font-mono-code text-[11px]">({p.id})</span>
                      <span>· {p.team} · Left {p.leftDate} ·</span>
                      <span className="text-[#B42318] font-medium">
                        {p.openClaims} open claims pending reassignment
                      </span>
                    </span>
                  ))}
                </div>
              </div>
              <span className="text-[11px] font-mono-code text-[#8A948F]">Sign-in blocked (403)</span>
            </section>
          )}
        </div>
      </main>
    </div>
  );
};
