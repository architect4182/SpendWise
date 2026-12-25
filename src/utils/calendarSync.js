export function getPendingCalendarTransactions({
  events,
  expenseCategories,
  transactions,
  todayISO,
}) {
  if (!events.length || !expenseCategories.length) return [];

  const defaultCategoryId =
    expenseCategories.find((c) => c.name.toLowerCase() === 'bills')?.id ||
    expenseCategories.find((c) => c.name.toLowerCase() === 'other')?.id ||
    expenseCategories[0]?.id;

  if (!defaultCategoryId) return [];

  const year = Number(todayISO.slice(0, 4));
  const monthIndex0 = Number(todayISO.slice(5, 7)) - 1;
  const maxDay = new Date(year, monthIndex0 + 1, 0).getDate();
  const currentYM = todayISO.slice(0, 7);

  const pending = [];

  for (const ev of events) {
    if (ev.eventMonth && ev.eventMonth > currentYM) continue;

    const clampedDay = Math.min(Number(ev.day), maxDay);
    const eventDateISO = `${currentYM}-${String(clampedDay).padStart(2, '0')}`;

    // Only sync due events (today or earlier); skip upcoming future dates
    if (eventDateISO > todayISO) continue;

    const alreadySynced = transactions.some(
      (t) =>
        t.date.startsWith(currentYM) &&
        t.title.toLowerCase() === String(ev.name).trim().toLowerCase() &&
        (t.notes === 'Auto-synced from Calendar' || t.date === eventDateISO)
    );

    if (!alreadySynced) {
      pending.push({
        categoryId: defaultCategoryId,
        title: String(ev.name).trim(),
        amount: Number(ev.amt),
        type: 'EXPENSE',
        date: eventDateISO,
        notes: 'Auto-synced from Calendar',
      });
    }
  }

  return pending;
}
