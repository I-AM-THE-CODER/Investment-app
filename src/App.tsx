import React, { useState, useEffect, useRef } from 'react';
import { Plus, BookOpen } from 'lucide-react';
import { DEFAULT_CURRENCY } from './data/initialData';
import { EquityLinkedInvestment, CheckValuationResponse } from './types';
import { calculateInvestmentMetrics, calculatePayoffScenarios } from './utils/calculations';
import { Navbar } from './components/Navbar';
import { InvestmentHeader } from './components/InvestmentHeader';
import { UnderlyingSpotController } from './components/UnderlyingSpotController';
import { WebsiteValuationCard } from './components/WebsiteValuationCard';
import { PayoffMatrixTable } from './components/PayoffMatrixTable';
import { RiskMetricsPanel } from './components/RiskMetricsPanel';
import { AIAnalysisCard } from './components/AIAnalysisCard';
import { EditInvestmentModal } from './components/EditInvestmentModal';
import { NewInvestmentModal } from './components/NewInvestmentModal';
import { TutorialModal } from './components/TutorialModal';

const STORAGE_KEY = 'equity_linked_investments_v1';
const TUTORIAL_SEEN_KEY = 'equity_linked_tutorial_seen_v1';

function isLegacyPlaceholder(inv: EquityLinkedInvestment): boolean {
  return (
    inv.id === 'inv-1' &&
    inv.underlyingTicker === 'SPY' &&
    inv.issuer === 'Global Tier 1 Bank' &&
    inv.name === 'Equity-Linked Fixed Term Note'
  );
}

export default function App() {
  const [investments, setInvestments] = useState<EquityLinkedInvestment[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((inv) => inv && typeof inv === 'object' && !isLegacyPlaceholder(inv));
        }
      }
    } catch (e) {
      console.error('Failed to parse saved investments', e);
    }
    return [];
  });

  const [activeId, setActiveId] = useState<string | null>(() => investments[0]?.id || null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState<boolean>(() => {
    try {
      return !localStorage.getItem(TUTORIAL_SEEN_KEY);
    } catch {
      return false;
    }
  });

  const hasTriggeredDailyCheck = useRef<Record<string, boolean>>({});

  // Sync investments to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(investments));
    } catch (e) {
      console.error('Failed to save to localStorage', e);
    }
  }, [investments]);

  // Keep activeId synced when list changes
  useEffect(() => {
    if (investments.length === 0) {
      if (activeId !== null) setActiveId(null);
      return;
    }
    if (!activeId || !investments.some((i) => i.id === activeId)) {
      setActiveId(investments[0].id);
    }
  }, [investments, activeId]);

  const activeInvestment =
    investments.find((i) => i.id === activeId) || investments[0] || null;

  // Automated Daily Check Logic (works via ticker OR custom website URL)
  useEffect(() => {
    if (!activeInvestment) return;

    const todayStr = new Date().toISOString().split('T')[0];
    const invId = activeInvestment.id;
    const hasSource = Boolean(activeInvestment.websiteUrl || activeInvestment.underlyingTicker);

    const shouldCheckDaily =
      activeInvestment.autoCheckDaily !== false &&
      hasSource &&
      activeInvestment.lastCheckedDate !== todayStr &&
      !hasTriggeredDailyCheck.current[invId];

    if (!shouldCheckDaily) return;

    hasTriggeredDailyCheck.current[invId] = true;

    const performDailyCheck = async () => {
      try {
        const response = await fetch('/api/check-valuation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: activeInvestment.websiteUrl || undefined,
            ticker: activeInvestment.underlyingTicker || undefined,
            name: activeInvestment.underlyingName || undefined,
            strikePrice: activeInvestment.strikePrice,
            currency: activeInvestment.currency || DEFAULT_CURRENCY,
          }),
        });

        const contentType = response.headers.get('content-type') || '';
        if (!response.ok || !contentType.includes('application/json')) return;

        const data: CheckValuationResponse = await response.json();
        const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

        if (typeof data.price === 'number' && data.price > 0) {
          setInvestments((prev) =>
            prev.map((inv) => {
              if (inv.id !== invId) return inv;
              return {
                ...inv,
                currentUnderlyingPrice: data.price as number,
                underlyingTicker: data.resolvedTicker || inv.underlyingTicker,
                lastCheckedAt: `${todayStr} ${nowStr} (Auto)`,
                lastCheckedDate: todayStr,
                lastCheckedPrice: data.price,
                lastCheckedStatus: 'success',
              };
            })
          );
        }
      } catch (err) {
        console.warn('Daily check could not reach endpoint:', err);
      }
    };

    performDailyCheck();
  }, [
    activeInvestment?.id,
    activeInvestment?.lastCheckedDate,
    activeInvestment?.websiteUrl,
    activeInvestment?.underlyingTicker,
    activeInvestment?.autoCheckDaily,
  ]);

  const handleCloseTutorial = () => {
    setIsTutorialOpen(false);
    try {
      localStorage.setItem(TUTORIAL_SEEN_KEY, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleUpdateSpotPrice = (newPrice: number) => {
    if (!activeInvestment) return;
    setInvestments((prev) =>
      prev.map((inv) =>
        inv.id === activeInvestment.id ? { ...inv, currentUnderlyingPrice: newPrice } : inv
      )
    );
  };

  const handleUpdateInvestmentDetails = (details: Partial<EquityLinkedInvestment>) => {
    if (!activeInvestment) return;
    setInvestments((prev) =>
      prev.map((inv) => (inv.id === activeInvestment.id ? { ...inv, ...details } : inv))
    );
  };

  const handleResetToStrike = () => {
    if (!activeInvestment) return;
    setInvestments((prev) =>
      prev.map((inv) =>
        inv.id === activeInvestment.id ? { ...inv, currentUnderlyingPrice: inv.strikePrice } : inv
      )
    );
  };

  const handleSaveInvestment = (updated: EquityLinkedInvestment) => {
    setInvestments((prev) => prev.map((inv) => (inv.id === updated.id ? updated : inv)));
  };

  const handleAddNewInvestment = (newInv: EquityLinkedInvestment) => {
    setInvestments((prev) => [newInv, ...prev]);
    setActiveId(newInv.id);
  };

  const handleDeleteInvestment = (id: string) => {
    setInvestments((prev) => prev.filter((inv) => inv.id !== id));
  };

  const metrics = activeInvestment ? calculateInvestmentMetrics(activeInvestment) : null;
  const scenarios = activeInvestment ? calculatePayoffScenarios(activeInvestment) : [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col font-sans antialiased">
      <Navbar
        investments={investments}
        activeId={activeId}
        onSelectInvestment={setActiveId}
        onNewInvestment={() => setIsNewModalOpen(true)}
        onEditActive={() => setIsEditModalOpen(true)}
        onOpenTutorial={() => setIsTutorialOpen(true)}
      />

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-6 space-y-5">
        {!activeInvestment || !metrics ? (
          <div className="mx-auto mt-10 max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900/60">
            <h1 className="text-lg font-semibold text-slate-900 dark:text-white">
              No Investments Added Yet
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              Start by adding your real equity-linked note in MYR (or any currency). Track live
              stock prices, barrier safety cushions, coupon income, and maturity payoffs.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsNewModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Your First Note
              </button>
              <button
                type="button"
                onClick={() => setIsTutorialOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Open Tutorial
              </button>
            </div>
          </div>
        ) : (
          <>
            <InvestmentHeader
              investment={activeInvestment}
              metrics={metrics}
              onEditTerms={() => setIsEditModalOpen(true)}
              onNewInvestment={() => setIsNewModalOpen(true)}
            />

            <UnderlyingSpotController
              investment={activeInvestment}
              metrics={metrics}
              onUpdateSpotPrice={handleUpdateSpotPrice}
              onResetToStrike={handleResetToStrike}
            />

            <WebsiteValuationCard
              investment={activeInvestment}
              onUpdateSpotPrice={handleUpdateSpotPrice}
              onUpdateInvestmentDetails={handleUpdateInvestmentDetails}
              onEditUrl={() => setIsEditModalOpen(true)}
            />

            <PayoffMatrixTable
              investment={activeInvestment}
              scenarios={scenarios}
              currentSpotPrice={activeInvestment.currentUnderlyingPrice}
            />

            <RiskMetricsPanel investment={activeInvestment} metrics={metrics} />

            <AIAnalysisCard investment={activeInvestment} metrics={metrics} />
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2">
          <span>
            Equity-Linked Investment Tracker • Currency:{' '}
            <strong className="text-slate-700 dark:text-slate-300">
              {activeInvestment?.currency || DEFAULT_CURRENCY}
            </strong>
          </span>
          <span>Deterministic Cash Flow Engine</span>
        </div>
      </footer>

      {activeInvestment && (
        <EditInvestmentModal
          isOpen={isEditModalOpen}
          investment={activeInvestment}
          onClose={() => setIsEditModalOpen(false)}
          onSave={handleSaveInvestment}
          onDelete={handleDeleteInvestment}
        />
      )}

      <NewInvestmentModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        onAdd={handleAddNewInvestment}
      />

      <TutorialModal
        isOpen={isTutorialOpen}
        onClose={handleCloseTutorial}
        onAddNote={investments.length === 0 ? () => setIsNewModalOpen(true) : undefined}
      />
    </div>
  );
}
