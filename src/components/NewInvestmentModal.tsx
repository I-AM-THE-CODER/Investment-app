import React, { useState, useEffect } from 'react';
import { X, RefreshCw } from 'lucide-react';
import { EquityLinkedInvestment, ProductStructureType, CheckValuationResponse } from '../types';
import { COMMON_CURRENCIES, getCurrencySymbol } from '../utils/formatters';
import { DEFAULT_CURRENCY } from '../data/initialData';

interface NewInvestmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (newInv: EquityLinkedInvestment) => void;
}

export const NewInvestmentModal: React.FC<NewInvestmentModalProps> = ({
  isOpen,
  onClose,
  onAdd,
}) => {
  const [name, setName] = useState('');
  const [issuer, setIssuer] = useState('');
  const [structureType, setStructureType] = useState<ProductStructureType>('autocall_barrier');
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [customCurrency, setCustomCurrency] = useState('');
  const [notional, setNotional] = useState('');
  const [underlyingTicker, setUnderlyingTicker] = useState('');
  const [underlyingName, setUnderlyingName] = useState('');
  const [strikePrice, setStrikePrice] = useState('');
  const [currentPrice, setCurrentPrice] = useState('');
  const [couponRate, setCouponRate] = useState('');
  const [couponFrequency, setCouponFrequency] = useState<'Monthly' | 'Quarterly' | 'Semi-Annual' | 'Annual' | 'At Maturity'>('Quarterly');
  const [tenorYears, setTenorYears] = useState('2');
  const [barrierPercent, setBarrierPercent] = useState('70');
  const [autocallPercent, setAutocallPercent] = useState('100');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [autoCheckDaily, setAutoCheckDaily] = useState(true);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupStatus, setLookupStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setIssuer('');
      setStructureType('autocall_barrier');
      setCurrency(DEFAULT_CURRENCY);
      setCustomCurrency('');
      setNotional('');
      setUnderlyingTicker('');
      setUnderlyingName('');
      setStrikePrice('');
      setCurrentPrice('');
      setCouponRate('');
      setCouponFrequency('Quarterly');
      setTenorYears('2');
      setBarrierPercent('70');
      setAutocallPercent('100');
      setWebsiteUrl('');
      setAutoCheckDaily(true);
      setLookupStatus(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const effectiveCurrency = (currency === 'CUSTOM' ? (customCurrency || DEFAULT_CURRENCY) : currency).toUpperCase();
  const currSym = getCurrencySymbol(effectiveCurrency);
  const strikeNum = parseFloat(strikePrice) || 0;
  const barrierNum = parseFloat(barrierPercent) || 0;
  const autocallNum = parseFloat(autocallPercent) || 100;

  const handleLookupPrice = async () => {
    const queryTicker = underlyingTicker.trim();
    const queryName = underlyingName.trim();
    const queryUrl = websiteUrl.trim();
    if (!queryTicker && !queryName && !queryUrl) {
      setLookupStatus({ type: 'err', text: 'Enter a ticker (e.g. 1155.KL or MAYBANK) first.' });
      return;
    }

    setIsLookingUp(true);
    setLookupStatus(null);
    try {
      const resp = await fetch('/api/check-valuation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticker: queryTicker || undefined,
          name: queryName || undefined,
          url: queryUrl || undefined,
          currency: effectiveCurrency,
        }),
      });
      const ct = resp.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        throw new Error('Live lookup requires the backend server (enter price manually on static hosting).');
      }
      const data: CheckValuationResponse = await resp.json();
      if (!resp.ok || !data.price) {
        throw new Error(data.error || 'Could not find a live price for that stock.');
      }

      setCurrentPrice(String(data.price));
      if (data.resolvedTicker) setUnderlyingTicker(data.resolvedTicker);
      if (!underlyingName.trim() && data.name) setUnderlyingName(data.name);
      if (data.currency && COMMON_CURRENCIES.some((c) => c.code === data.currency)) {
        setCurrency(data.currency);
      }
      setLookupStatus({
        type: 'ok',
        text: `Found ${data.resolvedTicker || queryTicker}: ${getCurrencySymbol(data.currency || effectiveCurrency)}${data.price.toFixed(2)}`,
      });
    } catch (err: any) {
      setLookupStatus({ type: 'err', text: err?.message || 'Failed to look up stock price.' });
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const parsedNotional = parseFloat(notional);
    const parsedStrike = parseFloat(strikePrice);
    const parsedCurrent = parseFloat(currentPrice);
    const parsedCoupon = parseFloat(couponRate) || 0;
    const parsedTenor = parseFloat(tenorYears) || 1;
    const parsedBarrier = parseFloat(barrierPercent) || 70;
    const parsedAutocall = parseFloat(autocallPercent) || 100;

    if (!parsedNotional || parsedNotional <= 0 || !parsedStrike || parsedStrike <= 0) {
      return;
    }

    const today = new Date();
    const issueDateStr = today.toISOString().split('T')[0];
    const matDate = new Date(today);
    const months = Math.max(1, Math.round(parsedTenor * 12));
    matDate.setMonth(today.getMonth() + months);
    const maturityDateStr = matDate.toISOString().split('T')[0];

    const tickerUpper = underlyingTicker.trim().toUpperCase();
    const spotValue = !isNaN(parsedCurrent) && parsedCurrent > 0 ? parsedCurrent : parsedStrike;

    const newInvestment: EquityLinkedInvestment = {
      id: 'inv-' + Date.now(),
      name: name.trim(),
      issuer: issuer.trim() || 'Issuer',
      structureType,
      currency: effectiveCurrency,
      notional: parsedNotional,
      issueDate: issueDateStr,
      maturityDate: maturityDateStr,
      tenorYears: parsedTenor,
      underlyingTicker: tickerUpper,
      underlyingName: underlyingName.trim() || tickerUpper,
      strikePrice: parsedStrike,
      currentUnderlyingPrice: spotValue,
      couponRatePercent: parsedCoupon,
      couponFrequency,
      isCouponGuaranteed: true,
      barrierLevelPercent: parsedBarrier,
      autocallLevelPercent: parsedAutocall,
      discountRatePercent: 4.5,
      websiteUrl: websiteUrl.trim() || undefined,
      autoCheckDaily,
    };

    onAdd(newInvestment);
    onClose();
  };

  const inputClass =
    'w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-white';
  const labelClass = 'text-xs font-medium text-slate-600 dark:text-slate-300 block mb-1';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Add Investment Note
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter your actual contract terms below
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className={labelClass}>Investment Name</label>
            <input
              type="text"
              required
              placeholder="e.g. 2-Year Equity-Linked Note"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className={inputClass}
              >
                {COMMON_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
                <option value="CUSTOM">Other Currency</option>
              </select>
              {currency === 'CUSTOM' && (
                <input
                  type="text"
                  placeholder="e.g. THB"
                  value={customCurrency}
                  onChange={(e) => setCustomCurrency(e.target.value.toUpperCase())}
                  className={`${inputClass} mt-1.5 uppercase font-mono`}
                />
              )}
            </div>
            <div>
              <label className={labelClass}>Issuer / Bank</label>
              <input
                type="text"
                required
                placeholder="Bank or issuer name"
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Principal ({currSym.trim()})</label>
              <input
                type="number"
                min="1"
                step="any"
                required
                placeholder="e.g. 50000"
                value={notional}
                onChange={(e) => setNotional(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelClass}>Stock Ticker</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 1155.KL or MAYBANK"
                  value={underlyingTicker}
                  onChange={(e) => setUnderlyingTicker(e.target.value.toUpperCase())}
                  className={`${inputClass} font-mono uppercase`}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Company / Underlying Name</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="e.g. Malayan Banking Berhad"
                    value={underlyingName}
                    onChange={(e) => setUnderlyingName(e.target.value)}
                    className={`${inputClass} flex-1`}
                  />
                  <button
                    type="button"
                    onClick={handleLookupPrice}
                    disabled={isLookingUp}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <RefreshCw className={`h-3 w-3 ${isLookingUp ? 'animate-spin' : ''}`} />
                    {isLookingUp ? 'Checking...' : 'Check Price'}
                  </button>
                </div>
              </div>
            </div>
            {lookupStatus && (
              <p
                className={`text-[11px] ${
                  lookupStatus.type === 'ok'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {lookupStatus.type === 'ok' ? '✓ ' : '✕ '}
                {lookupStatus.text}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Structure Type</label>
              <select
                value={structureType}
                onChange={(e) => setStructureType(e.target.value as ProductStructureType)}
                className={inputClass}
              >
                <option value="autocall_barrier">Autocallable Yield Note</option>
                <option value="reverse_convertible">Barrier Reverse Convertible</option>
                <option value="capital_protected">Capital-Protected Note</option>
                <option value="digital_barrier">Digital Coupon Term Note</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Strike Price ({currSym.trim()})</label>
              <input
                type="number"
                min="0.0001"
                step="any"
                required
                placeholder="0.00"
                value={strikePrice}
                onChange={(e) => setStrikePrice(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass}>Current Spot ({currSym.trim()})</label>
              <input
                type="number"
                min="0"
                step="any"
                placeholder="Optional"
                value={currentPrice}
                onChange={(e) => setCurrentPrice(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Coupon (% p.a.)</label>
              <input
                type="number"
                min="0"
                step="any"
                required
                placeholder="e.g. 8.0"
                value={couponRate}
                onChange={(e) => setCouponRate(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass}>Payout Frequency</label>
              <select
                value={couponFrequency}
                onChange={(e) => setCouponFrequency(e.target.value as EquityLinkedInvestment['couponFrequency'])}
                className={inputClass}
              >
                <option value="Quarterly">Quarterly</option>
                <option value="Monthly">Monthly</option>
                <option value="Semi-Annual">Semi-Annual</option>
                <option value="Annual">Annual</option>
                <option value="At Maturity">At Maturity</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Term (Years)</label>
              <input
                type="number"
                min="0.1"
                step="any"
                required
                value={tenorYears}
                onChange={(e) => setTenorYears(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Downside Barrier (% of Strike)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="any"
                required
                value={barrierPercent}
                onChange={(e) => setBarrierPercent(e.target.value)}
                className={`${inputClass} font-mono`}
              />
              {strikeNum > 0 && (
                <span className="text-[11px] text-slate-400 block mt-1 font-mono">
                  Barrier price: {currSym}{(strikeNum * (barrierNum / 100)).toFixed(2)}
                </span>
              )}
            </div>
            <div>
              <label className={labelClass}>Autocall Level (% of Strike)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={autocallPercent}
                onChange={(e) => setAutocallPercent(e.target.value)}
                className={`${inputClass} font-mono`}
              />
              {strikeNum > 0 && (
                <span className="text-[11px] text-slate-400 block mt-1 font-mono">
                  Call price: {currSym}{(strikeNum * (autocallNum / 100)).toFixed(2)}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/30">
            <label className={labelClass}>Valuation Website URL (Optional)</label>
            <input
              type="url"
              placeholder="Leave blank to fetch live quote directly by ticker"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              className={`${inputClass} bg-white dark:bg-slate-900 font-mono`}
            />
            <label className="mt-2 flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoCheckDaily}
                onChange={(e) => setAutoCheckDaily(e.target.checked)}
                className="rounded border-slate-300 accent-slate-900 dark:accent-slate-100"
              />
              Auto-check price once daily when opening the app
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              Save Investment
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
