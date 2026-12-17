import React from 'react';
import { X, Keyboard } from 'lucide-react';

export const KeyboardHelpModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const sections = [
    {
      title: 'Navigation',
      items: [
        ['G then M', 'Go to Morning desk'],
        ['G then C', 'Go to Claims list'],
        ['G then A', 'Go to Approvals queue'],
        ['G then U', 'Go to Customers & Policies'],
        ['G then R', 'Go to Numbers & Reports'],
        ['G then D', 'Go to Data Hygiene'],
        ['/', 'Focus search bar'],
        ['N', 'Open New Claim (Intake & Supervisors)'],
        ['Esc', 'Close modal or return to Claims list'],
      ],
    },
    {
      title: 'Claims List Workbench',
      items: [
        ['J / ↓', 'Move cursor down one row'],
        ['K / ↑', 'Move cursor up one row'],
        ['Enter', 'Open focused claim'],
        ['X', 'Toggle row checkbox for bulk action'],
        ['E', 'Export exact filtered screen rows to CSV'],
      ],
    },
    {
      title: 'Claim Detail',
      items: [
        ['Ctrl+Enter', 'Post note while typing'],
        ['Esc', 'Return to Claims list'],
      ],
    },
  ];

  return (
    <div className="fixed inset-0 bg-black/35 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white border border-[#D4D0C4] rounded-lg shadow-xl max-w-lg w-full overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 bg-[#FAF9F6] border-b border-[#E3E0D6] flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-[#112920]">
            <Keyboard className="w-4 h-4 text-[#1B4332]" />
            Keyboard Shortcuts
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[#EEEDE8] text-[#5F6C66] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {sections.map((sec) => (
            <div key={sec.title}>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#66736D] mb-2">
                {sec.title}
              </div>
              <div className="divide-y divide-[#F0EFEA] border border-[#E3E0D6] rounded-md">
                {sec.items.map(([keys, desc]) => (
                  <div key={keys} className="px-3 py-2 flex items-center justify-between text-xs">
                    <span className="text-[#2D3833]">{desc}</span>
                    <span className="kbd">{keys}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
