import React, { useState, useEffect } from 'react';
import { RefreshCw, ExternalLink, Check } from 'lucide-react';
import { EquityLinkedInvestment, CheckValuationResponse } from '../types';
import { formatCurrency } from '../utils/formatters';
import { DEFAULT_CURRENCY } from '../data/initialData';

interface WebsiteValuationCardProps {
  investment: EquityLinkedInvestment;
  onUpdateSpotPrice: (newPrice: number) => void;
  onUpdateInvestmentDetails?: (details: Partial<EquityLinkedInvestment>) => void;
  onEditUrl: () => void;
}

export const WebsiteValuationCard: React.FC<WebsiteValuationCardProps> = ({
  investment,
  onUpdateSpotPrice,
  onUpdateInvestmentDetails,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isEditingUrl, setIsEditingUrl] = useState(false);
  const [urlInput, setUrlInput] = useState(investment.websiteUrl || '');

  useEffect(() => {
    setUrlInput(investment.websiteUrl || '');
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [investment.id, investment.websiteUrl]);

  const handleSaveUrl = () => {
    const trimmed = urlInput.trim();
    if (onUpdateInvestmentDetails) {
      onUpdateInvestmentDetails({ websiteUrl: trimmed || undefined });
    }
    setIsEditingUrl(false);
  };

  const handleRefresh = async () => {
    const targetUrl = (isEditingUrl ? urlInput : investment.websiteUrl || '').trim();
    const targetTicker = (investment.underlyingTicker || '').trim();
    const targetName = (investment.underlyingName || '').trim();

    if (!targetUrl && !targetTicker && !targetName) {
      setErrorMsg('Add a stock ticker or website URL first.');
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const response = await fetch('/api/check-valuation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: targetUrl || undefined,
          ticker: targetTicker || undefined,
          name: targetName || undefined,
          strikePrice: investment.strikePrice,
          currency: investment.currency || DEFAULT_CURRENCY,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'Live stock price checks require the backend server. On static hosting like GitHub Pages, enter spot prices manually.'
        );
      }

      const data: CheckValuationResponse = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `Error: ${response.statusText}`);
      }

      const todayStr = new Date().toISOString().split('T')[0];
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const displayCurrency = data.currency || investment.currency || DEFAULT_CURRENCY;

      if (onUpdateInvestmentDetails) {
        onUpdateInvestmentDetails({
          lastCheckedAt: `${todayStr} ${nowStr}`,
          lastCheckedDate: todayStr,
          lastCheckedPrice: data.price,
          lastCheckedStatus: 'success',
          websiteUrl: targetUrl || investment.websiteUrl,
          underlyingTicker: data.resolvedTicker || investment.underlyingTicker,
        });
      }

      if (typeof data.price === 'number' && data.price > 0) {
        onUpdateSpotPrice(data.price);
        setSuccessMsg(
          `Updated to ${formatCurrency(data.price, displayCurrency, 2)} (${data.notes})`
        );
      } else {
        setErrorMsg('Could not find a valid price for this quote.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to check stock price.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/60">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              Stock Price Source
            </span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-mono font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {investment.underlyingTicker}
            </span>
            {investment.lastCheckedAt && (
              <span className="text-[11px] text-slate-400">
                • Checked: {investment.lastCheckedAt}
              </span>
            )}
          </div>

          {isEditingUrl ? (
            <div className="mt-2 flex items-center gap-2 max-w-lg">
              <input
                type="url"
                placeholder="Optional URL (blank uses ticker lookup)"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="flex-1 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white focus:outline-hidden"
              />
              <button
                type="button"
                onClick={handleSaveUrl}
                className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950"
              >
                <Check className="h-3 w-3" />
                Save
              </button>
            </div>
          ) : (
            <div className="mt-1 flex items-center gap-2 text-xs">
              {investment.websiteUrl ? (
                <>
                  <a
                    href={investment.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate max-w-sm text-slate-600 hover:text-slate-900 underline flex items-center gap-1 dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    <span className="truncate">{investment.websiteUrl}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setIsEditingUrl(true)}
                    className="text-slate-400 hover:text-slate-600 text-[11px] ml-1 dark:hover:text-slate-200"
                  >
                    Edit
                  </button>
                </>
              ) : (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>Direct live quote via ticker ({investment.underlyingTicker})</span>
                  <button
                    type="button"
                    onClick={() => setIsEditingUrl(true)}
                    className="text-slate-400 hover:text-slate-700 underline text-[11px] dark:hover:text-slate-200"
                  >
                    Add custom URL
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            {isLoading ? 'Checking...' : 'Refresh Price'}
          </button>
        </div>
      </div>

      {successMsg && (
        <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
          ✓ {successMsg}
        </p>
      )}
      {errorMsg && (
        <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">
          ✕ {errorMsg}
        </p>
      )}
    </div>
  );
};
