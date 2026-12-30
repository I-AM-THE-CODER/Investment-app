import React from 'react';
import { Plus, SlidersHorizontal, HelpCircle } from 'lucide-react';
import { EquityLinkedInvestment } from '../types';

interface NavbarProps {
  investments: EquityLinkedInvestment[];
  activeId: string | null;
  onSelectInvestment: (id: string) => void;
  onNewInvestment: () => void;
  onEditActive: () => void;
  onOpenTutorial: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  investments,
  activeId,
  onSelectInvestment,
  onNewInvestment,
  onEditActive,
  onOpenTutorial,
}) => {
  const hasActive = Boolean(activeId && investments.length > 0);

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 h-14 gap-2">
        {/* Brand */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-bold text-xs">
            EQ
          </div>
          <span className="truncate text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Equity-Linked Note Tracker
          </span>
        </div>

        {/* Switcher & Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {investments.length > 1 && activeId && (
            <select
              value={activeId}
              onChange={(e) => onSelectInvestment(e.target.value)}
              aria-label="Select active investment note"
              className="max-w-44 truncate rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-slate-400 focus:outline-hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              {investments.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.name} ({inv.underlyingTicker})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={onOpenTutorial}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <HelpCircle className="h-3.5 w-3.5 text-slate-500" />
            <span className="hidden sm:inline">Guide</span>
          </button>

          {hasActive && (
            <button
              type="button"
              onClick={onEditActive}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
              <span className="hidden sm:inline">Edit Terms</span>
            </button>
          )}

          <button
            type="button"
            onClick={onNewInvestment}
            className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-800 transition-colors dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Note</span>
          </button>
        </div>
      </div>
    </header>
  );
};
