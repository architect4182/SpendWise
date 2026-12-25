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
        Number(t.amount) === Number(ev.amt) &&
        (String(t.notes || '').includes('Auto-synced from Calendar') ||
          t.date === eventDateISO)
    );

    if (!alreadySynced) {
      const evNotes = String(ev.notes || '').trim();
      const isCC = evNotes.startsWith('[CC]');
      const cleanNote = isCC ? evNotes.slice(4).trim() : evNotes;
      const syncedNotes = `${isCC ? '[CC] ' : ''}Auto-synced from Calendar${cleanNote ? ` · ${cleanNote}` : ''}`;

      pending.push({
        categoryId: ev.categoryId || defaultCategoryId,
        title: String(ev.name).trim(),
        amount: Number(ev.amt),
        type: 'EXPENSE',
        date: eventDateISO,
        notes: syncedNotes,
      });
    }
  }

  return pending;
}
