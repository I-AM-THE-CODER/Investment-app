import React, { useState, useEffect } from 'react';
import { X, Save, Trash2 } from 'lucide-react';
import { EquityLinkedInvestment, ProductStructureType } from '../types';
import { COMMON_CURRENCIES, getCurrencySymbol } from '../utils/formatters';
import { DEFAULT_CURRENCY } from '../data/initialData';

interface EditInvestmentModalProps {
  isOpen: boolean;
  investment: EquityLinkedInvestment;
  onClose: () => void;
  onSave: (updated: EquityLinkedInvestment) => void;
  onDelete: (id: string) => void;
}

export const EditInvestmentModal: React.FC<EditInvestmentModalProps> = ({
  isOpen,
  investment,
  onClose,
  onSave,
  onDelete,
}) => {
  const [formData, setFormData] = useState<EquityLinkedInvestment>({ ...investment });
  const [customCurrency, setCustomCurrency] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setFormData({ ...investment, currency: investment.currency || DEFAULT_CURRENCY });
      setCustomCurrency(
        COMMON_CURRENCIES.some((c) => c.code === (investment.currency || DEFAULT_CURRENCY))
          ? ''
          : investment.currency || DEFAULT_CURRENCY
      );
      setConfirmDelete(false);
    }
  }, [isOpen, investment]);

  if (!isOpen) return null;

  const handleChange = (field: keyof EquityLinkedInvestment, value: unknown) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleCurrencySelect = (code: string) => {
    if (code === 'CUSTOM') {
      handleChange('currency', customCurrency || DEFAULT_CURRENCY);
    } else {
      handleChange('currency', code);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...formData,
      currency: (formData.currency || DEFAULT_CURRENCY).toUpperCase(),
      underlyingTicker: formData.underlyingTicker.trim().toUpperCase(),
      websiteUrl: formData.websiteUrl?.trim() || undefined,
    });
    onClose();
  };

  const currSym = getCurrencySymbol(formData.currency || DEFAULT_CURRENCY);
  const inputClass =
    'w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-hidden dark:border-slate-700 dark:bg-slate-800 dark:text-white';
  const labelClass = 'text-xs font-medium text-slate-600 dark:text-slate-300 block mb-1';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Edit Investment Terms
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Update contract details, currency, or valuation source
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

        <form onSubmit={handleSubmit} className="mt-4 space-y-5">
          {/* Note Details */}
          <div className="space-y-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
              Note Details &amp; Currency
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className={labelClass}>Investment Name</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Issuer / Bank</label>
                <input
                  type="text"
                  required
                  value={formData.issuer}
                  onChange={(e) => handleChange('issuer', e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelClass}>Currency</label>
                <select
                  value={
                    COMMON_CURRENCIES.some((c) => c.code === formData.currency)
                      ? formData.currency
                      : 'CUSTOM'
                  }
                  onChange={(e) => handleCurrencySelect(e.target.value)}
                  className={inputClass}
                >
                  {COMMON_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                  <option value="CUSTOM">Other Currency</option>
                </select>
                {!COMMON_CURRENCIES.some((c) => c.code === formData.currency) && (
                  <input
                    type="text"
                    placeholder="e.g. THB"
                    value={formData.currency}
                    onChange={(e) => handleChange('currency', e.target.value.toUpperCase())}
                    className={`${inputClass} mt-1.5 uppercase font-mono`}
                  />
                )}
              </div>
              <div>
                <label className={labelClass}>Structure Type</label>
                <select
                  value={formData.structureType}
                  onChange={(e) =>
                    handleChange('structureType', e.target.value as ProductStructureType)
                  }
                  className={inputClass}
                >
                  <option value="autocall_barrier">Autocallable Yield Note</option>
                  <option value="reverse_convertible">Barrier Reverse Convertible</option>
                  <option value="capital_protected">Capital-Protected Note</option>
                  <option value="digital_barrier">Digital Coupon Term Note</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Principal ({currSym.trim()})</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={formData.notional}
                  onChange={(e) => handleChange('notional', parseFloat(e.target.value) || 0)}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          </div>

          {/* Underlying Equity */}
          <div className="space-y-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
              Underlying Stock
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className={labelClass}>Ticker</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 1155.KL"
                  value={formData.underlyingTicker}
                  onChange={(e) => handleChange('underlyingTicker', e.target.value.toUpperCase())}
                  className={`${inputClass} font-mono uppercase`}
                />
              </div>
              <div>
                <label className={labelClass}>Name</label>
                <input
                  type="text"
                  required
                  value={formData.underlyingName}
                  onChange={(e) => handleChange('underlyingName', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Strike ({currSym.trim()})</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={formData.strikePrice}
                  onChange={(e) => handleChange('strikePrice', parseFloat(e.target.value) || 0)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>Current Spot ({currSym.trim()})</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={formData.currentUnderlyingPrice}
                  onChange={(e) =>
                    handleChange('currentUnderlyingPrice', parseFloat(e.target.value) || 0)
                  }
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          </div>

          {/* Coupon & Dates */}
          <div className="space-y-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
              Coupon &amp; Term
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className={labelClass}>Coupon (% p.a.)</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={formData.couponRatePercent}
                  onChange={(e) =>
                    handleChange('couponRatePercent', parseFloat(e.target.value) || 0)
                  }
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>Frequency</label>
                <select
                  value={formData.couponFrequency}
                  onChange={(e) =>
                    handleChange(
                      'couponFrequency',
                      e.target.value as EquityLinkedInvestment['couponFrequency']
                    )
                  }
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
                <label className={labelClass}>Issue Date</label>
                <input
                  type="date"
                  value={formData.issueDate}
                  onChange={(e) => handleChange('issueDate', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Maturity Date</label>
                <input
                  type="date"
                  value={formData.maturityDate}
                  onChange={(e) => handleChange('maturityDate', e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Barriers */}
          <div className="space-y-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
              Barriers &amp; Discount Rate
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={labelClass}>Downside Barrier (%)</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={formData.barrierLevelPercent}
                  onChange={(e) =>
                    handleChange('barrierLevelPercent', parseFloat(e.target.value) || 0)
                  }
                  className={`${inputClass} font-mono`}
                />
                <p className="mt-1 text-[11px] text-slate-400 font-mono">
                  {currSym}
                  {(formData.strikePrice * (formData.barrierLevelPercent / 100)).toFixed(2)}
                </p>
              </div>
              <div>
                <label className={labelClass}>Autocall Level (%)</label>
                <input
                  type="number"
                  step="any"
                  value={formData.autocallLevelPercent || 100}
                  onChange={(e) =>
                    handleChange('autocallLevelPercent', parseFloat(e.target.value) || 100)
                  }
                  className={`${inputClass} font-mono`}
                />
                <p className="mt-1 text-[11px] text-slate-400 font-mono">
                  {currSym}
                  {(formData.strikePrice * ((formData.autocallLevelPercent || 100) / 100)).toFixed(
                    2
                  )}
                </p>
              </div>
              <div>
                <label className={labelClass}>Discount Rate (%)</label>
                <input
                  type="number"
                  step="any"
                  value={formData.discountRatePercent}
                  onChange={(e) =>
                    handleChange('discountRatePercent', parseFloat(e.target.value) || 4.5)
                  }
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          </div>

          {/* Valuation Source */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/30">
            <label className={labelClass}>Valuation Website URL (Optional)</label>
            <input
              type="url"
              placeholder="Leave blank to fetch live quote by ticker"
              value={formData.websiteUrl || ''}
              onChange={(e) => handleChange('websiteUrl', e.target.value)}
              className={`${inputClass} bg-white dark:bg-slate-900 font-mono`}
            />
            <label className="mt-2 flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.autoCheckDaily ?? true}
                onChange={(e) => handleChange('autoCheckDaily', e.target.checked)}
                className="rounded border-slate-300 accent-slate-900 dark:accent-slate-100"
              />
              Auto-check price once daily when opening the app
            </label>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div>
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Note
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-rose-600 dark:text-rose-400">Delete this note?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(investment.id);
                      onClose();
                    }}
                    className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-500"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs text-slate-500 hover:text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                <Save className="h-3.5 w-3.5" />
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
