/**
 * Currency and Number Formatting Utilities
 */

export const COMMON_CURRENCIES = [
  { code: 'MYR', label: 'MYR (RM) - Malaysian Ringgit' },
  { code: 'USD', label: 'USD ($) - US Dollar' },
  { code: 'SGD', label: 'SGD (S$) - Singapore Dollar' },
  { code: 'EUR', label: 'EUR (€) - Euro' },
  { code: 'GBP', label: 'GBP (£) - British Pound' },
  { code: 'AUD', label: 'AUD (A$) - Australian Dollar' },
  { code: 'HKD', label: 'HKD (HK$) - Hong Kong Dollar' },
  { code: 'JPY', label: 'JPY (¥) - Japanese Yen' },
  { code: 'CAD', label: 'CAD (C$) - Canadian Dollar' },
  { code: 'CHF', label: 'CHF - Swiss Franc' },
  { code: 'NZD', label: 'NZD (NZ$) - New Zealand Dollar' },
];

const CURRENCY_SYMBOLS: Record<string, string> = {
  MYR: 'RM ',
  USD: '$',
  EUR: '€',
  GBP: '£',
  AUD: 'A$',
  CAD: 'C$',
  CHF: 'CHF ',
  JPY: '¥',
  SGD: 'S$',
  HKD: 'HK$',
  NZD: 'NZ$',
  CNY: '¥',
  SEK: 'kr ',
  NOK: 'kr ',
};

export function getCurrencySymbol(currency: string = 'MYR'): string {
  if (!currency) return 'RM ';
  const clean = currency.trim();
  const upper = clean.toUpperCase();
  if (CURRENCY_SYMBOLS[upper]) {
    return CURRENCY_SYMBOLS[upper];
  }
  if (clean.length <= 2 && !/^[a-zA-Z]+$/.test(clean)) {
    return clean;
  }
  return `${upper} `;
}

export function formatCurrency(
  amount: number,
  currency: string = 'MYR',
  decimals: number = 2
): string {
  if (amount === null || amount === undefined || isNaN(amount)) return '-';
  const sym = getCurrencySymbol(currency);
  return `${sym}${amount.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}
