export function getLastWorkingDayOfMonth(year, monthIndex0) {
  const lastDay = new Date(year, monthIndex0 + 1, 0);
  const dow = lastDay.getDay();
  if (dow === 6) {
    lastDay.setDate(lastDay.getDate() - 1);
  } else if (dow === 0) {
    lastDay.setDate(lastDay.getDate() - 2);
  }
  const y = lastDay.getFullYear();
  const m = String(lastDay.getMonth() + 1).padStart(2, '0');
  const d = String(lastDay.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPendingAutoSalaryPayload({
  enabled,
  amount,
  title = 'Salary',
  categoryId,
  incomeCategories,
  transactions,
  todayISO,
}) {
  if (!enabled) return null;

  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) return null;

  const resolvedCategoryId =
    categoryId && incomeCategories.some((c) => c.id === categoryId)
      ? categoryId
      : incomeCategories.find((c) => c.name.toLowerCase() === 'salary')?.id ||
        incomeCategories[0]?.id;

  if (!resolvedCategoryId) return null;

  const year = Number(todayISO.slice(0, 4));
  const monthIndex0 = Number(todayISO.slice(5, 7)) - 1;
  const lastWorkingDayISO = getLastWorkingDayOfMonth(year, monthIndex0);

  if (todayISO < lastWorkingDayISO) return null;

  const currentYM = todayISO.slice(0, 7);
  const alreadyAdded = transactions.some(
    (t) =>
      t.type === 'INCOME' &&
      t.date.startsWith(currentYM) &&
      (t.notes === 'Auto-added monthly salary' ||
        (t.categoryId === resolvedCategoryId && t.date === lastWorkingDayISO))
  );

  if (alreadyAdded) return null;

  return {
    categoryId: resolvedCategoryId,
    title: String(title || 'Salary').trim() || 'Salary',
    amount: numericAmount,
    type: 'INCOME',
    date: lastWorkingDayISO,
    notes: 'Auto-added monthly salary',
  };
}
