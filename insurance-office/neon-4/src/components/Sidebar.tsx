import React, { useState } from 'react';
import {
  Sunrise,
  FileSpreadsheet,
  Stamp,
  Users,
  BarChart3,
  ShieldAlert,
  Plus,
  LogOut,
  Keyboard,
  ArrowLeftRight,
  ChevronDown,
} from 'lucide-react';
import { PageRoute, User } from '../types';
import { BrandMark } from './BrandMark';
import { formatMoneyWhole, initials, roleLabel } from '../utils/format';

interface Props {
  user: User;
  people: User[];
  portalDate: string;
  route: PageRoute;
  pendingApprovalCount: number;
  dataQualityBadgeCount: number;
  filmMode: boolean;
  onNavigate: (r: PageRoute) => void;
  onOpenNewClaim: () => void;
  onSwitchUser: (userId: string) => void;
  onSignOut: () => void;
  onOpenShortcuts: () => void;
}

export const Sidebar: React.FC<Props> = ({
  user,
  people,
  portalDate,
  route,
  pendingApprovalCount,
  dataQualityBadgeCount,
  filmMode,
  onNavigate,
  onOpenNewClaim,
  onSwitchUser,
  onSignOut,
  onOpenShortcuts,
}) => {
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const navItems: Array<{
    id: PageRoute['page'];
    label: string;
    shortcut: string;
    icon: React.ReactNode;
    badge?: number;
    badgeTone?: 'amber' | 'red';
    visible: boolean;
  }> = [
    {
      id: 'morning',
      label: 'Morning',
      shortcut: 'G M',
      icon: <Sunrise className="w-4 h-4" />,
      visible: true,
    },
    {
      id: 'claims',
      label: 'Claims',
      shortcut: 'G C',
      icon: <FileSpreadsheet className="w-4 h-4" />,
      visible: true,
    },
    {
      id: 'approvals',
      label: 'Approvals',
      shortcut: 'G A',
      icon: <Stamp className="w-4 h-4" />,
      badge: pendingApprovalCount > 0 ? pendingApprovalCount : undefined,
      badgeTone: 'amber',
      visible: user.role === 'SUPERVISOR' || user.role === 'AUDITOR',
    },
    {
      id: 'customers',
      label: 'Customers & Policies',
      shortcut: 'G U',
      icon: <Users className="w-4 h-4" />,
      visible: true,
    },
    {
      id: 'reports',
      label: 'Numbers & Reports',
      shortcut: 'G R',
      icon: <BarChart3 className="w-4 h-4" />,
      visible: user.role !== 'INTAKE',
    },
    {
      id: 'data-quality',
      label: 'Data Hygiene',
      shortcut: 'G D',
      icon: <ShieldAlert className="w-4 h-4" />,
      badge: dataQualityBadgeCount > 0 ? dataQualityBadgeCount : undefined,
      badgeTone: 'red',
      visible: user.role === 'SUPERVISOR' || user.role === 'AUDITOR',
    },
  ];

  const activePeople = people.filter((p) => p.active);

  return (
    <aside className="w-[232px] shrink-0 bg-[#122920] text-[#E6EFEA] flex flex-col border-r border-[#0D1E17] select-none">
      {/* Brand header */}
      <div className="px-4 py-3.5 border-b border-white/10">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'morning' })}
          className="flex items-center gap-2.5 text-left w-full cursor-pointer group"
        >
          <BrandMark size={28} inverted />
          <div>
            <div className="font-serif-brand text-[17px] font-semibold tracking-tight text-white leading-none">
              Harbor &amp; Pine
            </div>
            <div className="text-[11px] text-[#9BB7A9] mt-0.5 flex items-center gap-1.5">
              <span>Claims Desk</span>
              <span>·</span>
              <span className="font-mono-code text-[10.5px]">{portalDate}</span>
            </div>
          </div>
        </button>
      </div>

      {/* Primary New Claim CTA for Intake & Supervisor */}
      {(user.role === 'INTAKE' || user.role === 'SUPERVISOR') && (
        <div className="px-3 pt-3 pb-1">
          <button
            type="button"
            data-testid="new-claim-btn"
            onClick={onOpenNewClaim}
            className="w-full flex items-center justify-between px-3 py-2 rounded-md bg-[#2A624A] hover:bg-[#327357] text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
          >
            <span className="flex items-center gap-2">
              <Plus className="w-3.5 h-3.5" />
              Open New Claim
            </span>
            <span className="font-mono-code text-[10px] bg-black/20 px-1.5 py-0.5 rounded text-[#CFE4D9]">
              N
            </span>
          </button>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 px-2.5 py-3 space-y-0.5 overflow-y-auto">
        {navItems
          .filter((item) => item.visible)
          .map((item) => {
            const isActive =
              route.page === item.id || (route.page === 'claim' && item.id === 'claims');
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`nav-${item.id}`}
                onClick={() => onNavigate({ page: item.id } as PageRoute)}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-[13px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#224A39] text-white'
                    : 'text-[#BDD2C6] hover:bg-white/7 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={isActive ? 'text-[#9CD4B9]' : 'text-[#89A898]'}>{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {item.badge !== undefined && (
                    <span
                      className={`num text-[11px] font-semibold px-1.5 py-0.2 rounded-full ${
                        item.badgeTone === 'amber'
                          ? 'bg-[#F5B041] text-[#1F1606]'
                          : 'bg-[#E56B6F] text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </span>
              </button>
            );
          })}

        {user.role === 'AUDITOR' && (
          <div className="mt-4 mx-1 px-2.5 py-2 rounded-md bg-white/5 border border-white/10 text-[11px] text-[#B3C8BD]">
            <div className="font-semibold text-[#D6E7DE]">Read-Only Audit Desk</div>
            <div className="mt-0.5 leading-snug">
              All three offices visible. Editing and payments are disabled by policy.
            </div>
          </div>
        )}
        {user.role === 'INTAKE' && (
          <div className="mt-4 mx-1 px-2.5 py-2 rounded-md bg-white/5 border border-white/10 text-[11px] text-[#B3C8BD]">
            <div className="font-semibold text-[#D6E7DE]">Intake Desk</div>
            <div className="mt-0.5 leading-snug">
              Open claims, verify coverage, and assign adjusters. Payment ledgers are hidden.
            </div>
          </div>
        )}
      </nav>

      {/* Bottom user switcher & shortcuts */}
      <div className="p-2.5 border-t border-white/10 space-y-2 relative">
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={onOpenShortcuts}
            className="text-[11px] text-[#9BB7A9] hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Keyboard className="w-3.5 h-3.5" />
            Shortcuts
            <span className="font-mono-code text-[10px] bg-white/10 px-1 rounded">?</span>
          </button>
        </div>

        <button
          type="button"
          data-testid="user-switcher-btn"
          onClick={() => setSwitcherOpen((v) => !v)}
          className="w-full p-2 rounded-md bg-white/6 hover:bg-white/10 transition-colors flex items-center gap-2.5 text-left cursor-pointer"
        >
          <div className="w-8 h-8 rounded-full bg-[#2C654C] text-white font-semibold text-xs flex items-center justify-center shrink-0">
            {initials(user.name)}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] font-semibold text-white truncate leading-tight">
              {user.name}
            </div>
            <div className="text-[11px] text-[#9BB7A9] truncate">
              {roleLabel(user.role)}
              {user.team ? ` · ${user.team}` : ''}
            </div>
            {user.limitCents !== null && (
              <div className="text-[10.5px] font-mono-code text-[#89B9A2]">
                Limit {formatMoneyWhole(user.limitCents)}
              </div>
            )}
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-[#89A898] shrink-0" />
        </button>

        {switcherOpen && (
          <div
            data-testid="user-switcher-menu"
            className="absolute bottom-16 left-2.5 right-2.5 bg-white text-[#17211D] rounded-lg border border-[#D4D0C4] shadow-xl z-50 max-h-[380px] flex flex-col overflow-hidden"
          >
            <div className="px-3 py-2 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
              <span className="text-[11.5px] font-semibold text-[#4C5853] flex items-center gap-1.5">
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Switch Person
              </span>
              <button
                type="button"
                onClick={() => {
                  setSwitcherOpen(false);
                  onSignOut();
                }}
                className="text-[11px] text-[#B42318] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                All Desks
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-[#F0EFEA]">
              {activePeople.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`switch-user-${p.id}`}
                  onClick={() => {
                    setSwitcherOpen(false);
                    onSwitchUser(p.id);
                  }}
                  className={`w-full px-3 py-1.5 text-left hover:bg-[#F5F9F7] flex items-center justify-between gap-2 cursor-pointer ${
                    p.id === user.id ? 'bg-[#EAF3EE]' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#17211D] truncate">{p.name}</div>
                    <div className="text-[10.5px] text-[#66736D] truncate">
                      {roleLabel(p.role)}
                      {p.team ? ` · ${p.team}` : ''}
                    </div>
                  </div>
                  {p.limitCents !== null && (
                    <span className="font-mono-code text-[10px] text-[#5B6862] shrink-0">
                      {formatMoneyWhole(p.limitCents)}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
