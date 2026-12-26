export const CC_NOTE_PREFIX = '[CC]';
export const CC_BILL_PREFIX = '[CC_BILL]';

export function isCreditCardTx(tx) {
  const notes = String(tx?.notes || '');
  return Boolean(
    tx &&
      tx.type === 'EXPENSE' &&
      notes.startsWith(CC_NOTE_PREFIX) &&
      !notes.startsWith(CC_BILL_PREFIX)
  );
}

export function isCreditCardBillTx(tx) {
  return Boolean(
    tx &&
      tx.type === 'EXPENSE' &&
      String(tx.notes || '').startsWith(CC_BILL_PREFIX)
  );
}

export function isInvestmentTx(tx) {
  const cat = String(tx?.cat || '').trim().toLowerCase();
  return Boolean(
    tx && tx.type === 'EXPENSE' && (cat === 'investment' || cat === 'investments')
  );
}

export function stripCreditCardPrefix(notes) {
  const s = String(notes || '');
  return s.startsWith(CC_NOTE_PREFIX) ? s.slice(CC_NOTE_PREFIX.length).trim() : s;
}

export function sumByType(transactions, type) {
  return transactions
    .filter((t) => t.type === type)
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
}

export function transactionsInMonth(transactions, monthYM) {
  return transactions.filter((t) => t.date && t.date.startsWith(monthYM));
}

export function getAvailableMonths(transactions, fallbackMonth) {
  const set = new Set(transactions.map((t) => t.date.slice(0, 7)));
  if (fallbackMonth) set.add(fallbackMonth);
  return [...set].sort();
}

export function sortNewest(transactions) {
  return [...transactions].sort((a, b) => {
    const dateCmp = b.date.localeCompare(a.date);
    if (dateCmp !== 0) return dateCmp;
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
}

export function groupExpensesByCategory(transactions, expenseCategories) {
  const totals = new Map();
  expenseCategories.forEach((c) => totals.set(c.name, 0));

  transactions.forEach((t) => {
    if (t.type === 'EXPENSE') {
      totals.set(t.cat, (totals.get(t.cat) || 0) + Number(t.amount || 0));
    }
  });

  return [...totals.entries()]
    .filter(([, value]) => value > 0)
    .sort((a, b) => b[1] - a[1]);
}

export function transactionsToCsv(transactions) {
  const header = 'date,title,category,type,amount,notes';
  const rows = transactions.map((t) =>
    [t.date, t.title, t.cat, t.type, t.amount, t.notes || '']
      .map((v) => `"${String(v).replace(/"/g, '""')}"`)
      .join(',')
  );
  return [header, ...rows].join('\n');
}
