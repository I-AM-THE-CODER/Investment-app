import React, { useState } from 'react';
import { X, ChevronLeft, ChevronRight, PlusCircle, RefreshCw, ShieldCheck, Save } from 'lucide-react';

interface TutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddNote?: () => void;
}

const STEPS = [
  {
    icon: PlusCircle,
    title: '1. Add Your Real Investment',
    description:
      'Click "Add Note" in the top bar and enter your equity-linked note terms in MYR (or any currency you choose): principal amount, stock ticker (like 1155.KL for Maybank or AAPL), strike price, coupon rate, downside barrier %, and term length.',
    tip: 'For Bursa Malaysia stocks on Yahoo Finance, add ".KL" after the stock code (e.g., 1155.KL, 1295.KL, 5347.KL).',
  },
  {
    icon: RefreshCw,
    title: '2. Check Live Prices or Simulate Moves',
    description:
      'Click "Refresh Price" to fetch the latest quote automatically using your ticker symbol or website URL. You can also drag the Spot Price slider or tap the quick scenario buttons to test what happens if the stock rises or falls.',
    tip: 'Note: Automatic online price fetching runs on the full-stack server. If you open the app on static hosting like GitHub Pages, you can type spot prices directly.',
  },
  {
    icon: ShieldCheck,
    title: '3. Read Barrier Safety & Payoff Table',
    description:
      'The top cards show your current spot vs. strike price, whether your protection barrier is intact or breached, your coupon income, and estimated market value. Scroll down to the Maturity Payoff Table to see exact payouts in MYR across market moves.',
    tip: 'You can also expand the Contract Terms Assistant at the bottom to ask plain-English questions about break-even or downside risk.',
  },
  {
    icon: Save,
    title: '4. Edit, Switch & Save Automatically',
    description:
      'All notes you create are saved automatically in your browser. Click "Edit Terms" anytime to update numbers, switch currency, add a valuation link, or delete a note. You can track multiple notes using the dropdown in the top bar.',
    tip: 'Click "Guide" in the top bar anytime you want to reopen this tutorial.',
  },
];

export const TutorialModal: React.FC<TutorialModalProps> = ({ isOpen, onClose, onAddNote }) => {
  const [stepIndex, setStepIndex] = useState(0);

  if (!isOpen) return null;

  const current = STEPS[stepIndex];
  const Icon = current.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === STEPS.length - 1;

  const handleClose = () => {
    setStepIndex(0);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Quick Tutorial • Step {stepIndex + 1} of {STEPS.length}
            </span>
            <h2
              id="tutorial-modal-title"
              className="mt-1 text-base font-semibold text-slate-900 dark:text-white"
            >
              How to Use Equity-Linked Note Tracker
            </h2>
          </div>
          <button
            onClick={handleClose}
            aria-label="Close tutorial"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step Content */}
        <div className="mt-5 rounded-lg border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
              <Icon className="h-4 w-4" />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {current.title}
              </h3>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {current.description}
              </p>
              <p className="rounded-md bg-white px-2.5 py-2 text-[11px] leading-relaxed text-slate-500 border border-slate-200/80 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                {current.tip}
              </p>
            </div>
          </div>
        </div>

        {/* Progress Dots */}
        <div className="mt-4 flex items-center justify-center gap-1.5">
          {STEPS.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setStepIndex(idx)}
              aria-label={`Go to step ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIndex
                  ? 'w-5 bg-slate-900 dark:bg-slate-100'
                  : 'w-1.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600'
              }`}
            />
          ))}
        </div>

        {/* Footer Controls */}
        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
            disabled={isFirst}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Back
          </button>

          <div className="flex items-center gap-2">
            {isLast && onAddNote && (
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onAddNote();
                }}
                className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Add First Note
              </button>
            )}

            {!isLast ? (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.min(STEPS.length - 1, i + 1))}
                className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleClose}
                className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
