export const CURRENCIES = {
  INR: { symbol: '₹', locale: 'en-IN', label: 'INR (₹)' },
  USD: { symbol: '$', locale: 'en-US', label: 'USD ($)' },
  EUR: { symbol: '€', locale: 'de-DE', label: 'EUR (€)' },
  GBP: { symbol: '£', locale: 'en-GB', label: 'GBP (£)' },
};

export function formatMoney(amount, currencyCode = 'INR') {
  const num = Number(amount) || 0;
  const cfg = CURRENCIES[currencyCode] || CURRENCIES.INR;
  const sign = num < 0 ? '−\u2009' : '';
  const formatted = Math.abs(num).toLocaleString(cfg.locale, {
    maximumFractionDigits: 2,
  });
  return `${sign}${cfg.symbol}${formatted}`;
}

export function getMonthShortName(ym) {
  return new Date(`${ym}-01T00:00`).toLocaleString('en-IN', { month: 'short' });
}

export function getMonthLongName(ym) {
  return new Date(`${ym}-01T00:00`).toLocaleString('en-IN', { month: 'long' });
}

export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthYM() {
  return getTodayISO().slice(0, 7);
}
