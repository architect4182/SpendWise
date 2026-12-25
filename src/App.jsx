'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { animate } from 'motion';
import Navbar from './components/Navbar';
import TransactionDrawer from './components/TransactionDrawer';
import ConfirmDialog from './components/ConfirmDialog';
import Dashboard from './views/Dashboard';
import Transactions from './views/Transactions';
import Calendar from './views/Calendar';
import Analytics from './views/Analytics';
import Settings from './views/Settings';
import {
  createCategory,
  deleteCategory,
  fetchCategories,
} from './services/categoriesService';
import {
  clearAllTransactions,
  createTransaction,
  deleteTransaction,
  fetchTransactions,
  updateTransaction,
} from './services/transactionsService';
import { fetchSettings, saveSettings } from './services/settingsService';
import {
  createCalendarEvent,
  deleteCalendarEvent,
  fetchCalendarEvents,
  updateCalendarEvent,
} from './services/calendarService';
import { getCurrentMonthYM, getTodayISO } from './utils/formatters';
import { getPendingAutoSalaryPayload } from './utils/salaryScheduler';
import { getPendingCalendarTransactions } from './utils/calendarSync';

export default function App() {
  const [page, setPage] = useState('Dashboard');
  const [month, setMonth] = useState(getCurrentMonthYM);
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [currency, setCurrency] = useState('INR');
  const [theme, setTheme] = useState('light');
  const [autoSalary, setAutoSalary] = useState({
    enabled: false,
    amount: '35000',
    categoryId: '',
  });
  const settingsLoadedRef = useRef(false);

  const [drawer, setDrawer] = useState({
    isOpen: false,
    editingTx: null,
    presetCategory: null,
  });
  const [savingTx, setSavingTx] = useState(false);

  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: '',
    message: '',
    confirmLabel: 'Confirm',
    busy: false,
    action: null,
  });

  const mainRef = useRef(null);
  const autoSalaryLockRef = useRef(false);
  const calendarSyncLockRef = useRef(false);
  const syncedSalaryMonthsRef = useRef(new Set());
  const syncedCalendarKeysRef = useRef(new Set());

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cats, txs, savedSettings, calEvs] = await Promise.all([
        fetchCategories(),
        fetchTransactions(),
        fetchSettings(),
        fetchCalendarEvents(),
      ]);
      setCategories(cats);
      setTransactions(txs);
      setCalendarEvents(calEvs);
      setCurrency(savedSettings.currency);
      setTheme(savedSettings.theme);
      setAutoSalary(savedSettings.autoSalary);
      settingsLoadedRef.current = true;
    } catch (err) {
      setError(err.message || 'Failed to connect to Supabase.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (!settingsLoadedRef.current) return;
    const timer = setTimeout(() => {
      saveSettings({ currency, theme, autoSalary }).catch((err) => {
        setError(err.message || 'Failed to save settings.');
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [currency, theme, autoSalary]);

  const incomeCategories = useMemo(
    () => categories.filter((c) => c.type === 'INCOME'),
    [categories]
  );
  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'EXPENSE'),
    [categories]
  );

  // Auto-add monthly salary on or after the last working day of the month
  useEffect(() => {
    if (loading || autoSalaryLockRef.current || !incomeCategories.length) return;
    const payload = getPendingAutoSalaryPayload({
      enabled: autoSalary.enabled,
      amount: autoSalary.amount,
      categoryId: autoSalary.categoryId,
      incomeCategories,
      transactions,
      todayISO: getTodayISO(),
    });
    if (!payload) return;

    const salaryKey = payload.date.slice(0, 7);
    if (syncedSalaryMonthsRef.current.has(salaryKey)) return;
    syncedSalaryMonthsRef.current.add(salaryKey);

    autoSalaryLockRef.current = true;
    createTransaction(payload)
      .then((created) => {
        setTransactions((prev) =>
          prev.some((t) => t.id === created.id) ? prev : [created, ...prev]
        );
      })
      .catch((err) => {
        syncedSalaryMonthsRef.current.delete(salaryKey);
        setError(err.message || 'Failed to auto-add monthly salary.');
      })
      .finally(() => {
        autoSalaryLockRef.current = false;
      });
  }, [loading, autoSalary, incomeCategories, transactions]);

  // Auto-sync due Calendar autopays / events for this month into Transactions
  useEffect(() => {
    if (
      loading ||
      calendarSyncLockRef.current ||
      !expenseCategories.length ||
      !calendarEvents.length
    ) {
      return;
    }

    const pending = getPendingCalendarTransactions({
      events: calendarEvents,
      expenseCategories,
      transactions,
      todayISO: getTodayISO(),
    }).filter((p) => {
      const key = `${p.date}|${p.title.toLowerCase()}|${p.amount}`;
      return !syncedCalendarKeysRef.current.has(key);
    });

    if (!pending.length) return;

    pending.forEach((p) => {
      syncedCalendarKeysRef.current.add(
        `${p.date}|${p.title.toLowerCase()}|${p.amount}`
      );
    });

    calendarSyncLockRef.current = true;
    Promise.all(pending.map((p) => createTransaction(p)))
      .then((createdList) => {
        setTransactions((prev) => {
          const existingIds = new Set(prev.map((t) => t.id));
          const fresh = createdList.filter((c) => !existingIds.has(c.id));
          return fresh.length ? [...fresh, ...prev] : prev;
        });
      })
      .catch((err) => {
        pending.forEach((p) => {
          syncedCalendarKeysRef.current.delete(
            `${p.date}|${p.title.toLowerCase()}|${p.amount}`
          );
        });
        setError(err.message || 'Failed to sync calendar events.');
      })
      .finally(() => {
        calendarSyncLockRef.current = false;
      });
  }, [loading, calendarEvents, expenseCategories, transactions]);

  // Card pointer glow effect
  useEffect(() => {
    const onPointerMove = (e) => {
      const card = e.target.closest?.('.card');
      if (card) {
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--x', `${e.clientX - rect.left}px`);
        card.style.setProperty('--y', `${e.clientY - rect.top}px`);
      }
    };
    window.addEventListener('pointermove', onPointerMove);
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  // Page transition animation
  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (mainRef.current && !still) {
      animate(mainRef.current, { opacity: [0.4, 1] }, { duration: 0.25 });
    }
  }, [page]);

  // #add deep-link support
  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash === '#add') {
        setDrawer({ isOpen: true, editingTx: null, presetCategory: null });
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  const openAddDrawer = useCallback((presetCategory = null) => {
    setDrawer({
      isOpen: true,
      editingTx: null,
      presetCategory: typeof presetCategory === 'string' ? presetCategory : null,
    });
  }, []);

  const openEditDrawer = useCallback((tx) => {
    setDrawer({ isOpen: true, editingTx: tx, presetCategory: null });
  }, []);

  const closeDrawer = useCallback(() => {
    setDrawer({ isOpen: false, editingTx: null, presetCategory: null });
    if (window.location.hash === '#add') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  const handleSaveTransaction = async (payload) => {
    setSavingTx(true);
    try {
      if (drawer.editingTx) {
        const updated = await updateTransaction(drawer.editingTx.id, payload);
        setTransactions((prev) =>
          prev.map((t) => (t.id === updated.id ? updated : t))
        );
      } else {
        const created = await createTransaction(payload);
        setTransactions((prev) =>
          prev.some((t) => t.id === created.id) ? prev : [created, ...prev]
        );
        setMonth(created.date.slice(0, 7));

        // Automatically add major expenses (> 5000) to Calendar as a one-time entry
        if (created.type === 'EXPENSE' && Number(created.amount) > 5000) {
          const eventDay = Number(created.date.slice(8, 10));
          const alreadyInCalendar = calendarEvents.some(
            (ev) =>
              ev.name.trim().toLowerCase() ===
                created.title.trim().toLowerCase() &&
              Number(ev.day) === eventDay &&
              Number(ev.amt) === Number(created.amount)
          );

          if (!alreadyInCalendar) {
            syncedCalendarKeysRef.current.add(
              `${created.date}|${created.title.trim().toLowerCase()}|${created.amount}`
            );
            const calCreated = await createCalendarEvent({
              name: created.title,
              tag: '1X',
              day: eventDay,
              amt: created.amount,
              c: '#111827',
            });
            setCalendarEvents((prev) =>
              [...prev, calCreated].sort((a, b) => a.day - b.day)
            );
          }
        }
      }
      closeDrawer();
    } finally {
      setSavingTx(false);
    }
  };

  const handleRequestDeleteTransaction = (tx) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Delete transaction',
      message: `Delete "${tx.title}"? This action cannot be undone.`,
      confirmLabel: 'Delete',
      busy: false,
      action: async () => {
        await deleteTransaction(tx.id);
        setTransactions((prev) => prev.filter((t) => t.id !== tx.id));

        if (tx.notes === 'Auto-synced from Calendar') {
          const matchingEvents = calendarEvents.filter(
            (ev) =>
              ev.name.trim().toLowerCase() === tx.title.trim().toLowerCase() &&
              Number(ev.amt) === Number(tx.amount)
          );
          if (matchingEvents.length) {
            await Promise.all(
              matchingEvents.map((ev) => deleteCalendarEvent(ev.id))
            );
            const removedIds = new Set(matchingEvents.map((ev) => ev.id));
            setCalendarEvents((prev) =>
              prev.filter((ev) => !removedIds.has(ev.id))
            );
          }
        }
      },
    });
  };

  const handleAddCategory = async ({ name, type }) => {
    const created = await createCategory({ name, type });
    setCategories((prev) =>
      [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
    );
  };

  const handleRequestDeleteCategory = (cat) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Delete category',
      message: `Delete category "${cat.name}"? Categories used by existing transactions cannot be deleted.`,
      confirmLabel: 'Delete',
      busy: false,
      action: async () => {
        await deleteCategory(cat.id);
        setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      },
    });
  };

  const handleRequestClearAll = () => {
    setConfirmDialog({
      isOpen: true,
      title: 'Clear all data',
      message:
        'This will permanently delete all transactions from Supabase. Your categories will be preserved.',
      confirmLabel: 'Delete everything',
      busy: false,
      action: async () => {
        await clearAllTransactions();
        setTransactions([]);
        setMonth(getCurrentMonthYM());
        setPage('Transactions');
      },
    });
  };

  const handleConfirmAction = async () => {
    if (!confirmDialog.action) return;
    setConfirmDialog((prev) => ({ ...prev, busy: true }));
    setError('');
    try {
      await confirmDialog.action();
      setConfirmDialog({
        isOpen: false,
        title: '',
        message: '',
        confirmLabel: 'Confirm',
        busy: false,
        action: null,
      });
    } catch (err) {
      setError(err.message || 'Operation failed.');
      setConfirmDialog((prev) => ({ ...prev, isOpen: false, busy: false }));
    }
  };

  return (
    <>
      <Navbar page={page} onNavigate={setPage} onAdd={openAddDrawer} />

      <main ref={mainRef}>
        {error ? (
          <div className="card status-bar err" role="alert">
            <span>{error}</span>
            <button type="button" onClick={loadData}>
              Retry
            </button>
          </div>
        ) : null}

        {loading ? (
          <div className="card status-bar">
            <span className="m">Loading your transactions from Supabase...</span>
          </div>
        ) : null}

        {page === 'Dashboard' && (
          <Dashboard
            transactions={transactions}
            expenseCategories={expenseCategories}
            month={month}
            onMonthChange={setMonth}
            currency={currency}
            onAdd={openAddDrawer}
          />
        )}

        {page === 'Transactions' && (
          <Transactions
            transactions={transactions}
            categories={categories}
            currency={currency}
            onAdd={openAddDrawer}
            onEdit={openEditDrawer}
            onDelete={handleRequestDeleteTransaction}
          />
        )}

        {page === 'Calendar' && (
          <Calendar
            events={calendarEvents}
            currency={currency}
            onAddEvent={async (payload) => {
              const created = await createCalendarEvent(payload);
              setCalendarEvents((prev) =>
                [...prev, created].sort((a, b) => a.day - b.day)
              );
            }}
            onUpdateEvent={async (id, payload) => {
              const previous = calendarEvents.find((ev) => ev.id === id);
              const updated = await updateCalendarEvent(id, payload);
              setCalendarEvents((prev) =>
                prev
                  .map((ev) => (ev.id === id ? updated : ev))
                  .sort((a, b) => a.day - b.day)
              );

              if (previous) {
                const currentYM = getTodayISO().slice(0, 7);
                const maxDay = new Date(
                  Number(currentYM.slice(0, 4)),
                  Number(currentYM.slice(5, 7)),
                  0
                ).getDate();
                const oldDateISO = `${currentYM}-${String(
                  Math.min(Number(previous.day), maxDay)
                ).padStart(2, '0')}`;
                const newDateISO = `${currentYM}-${String(
                  Math.min(Number(updated.day), maxDay)
                ).padStart(2, '0')}`;

                const syncedTxs = transactions.filter(
                  (t) =>
                    t.title.trim().toLowerCase() ===
                      previous.name.trim().toLowerCase() &&
                    Number(t.amount) === Number(previous.amt) &&
                    (t.notes === 'Auto-synced from Calendar' ||
                      t.date === oldDateISO)
                );

                if (syncedTxs.length) {
                  if (newDateISO > getTodayISO()) {
                    await Promise.all(
                      syncedTxs.map((t) => deleteTransaction(t.id))
                    );
                    const removedIds = new Set(syncedTxs.map((t) => t.id));
                    setTransactions((prev) =>
                      prev.filter((t) => !removedIds.has(t.id))
                    );
                  } else {
                    const updatedTxs = await Promise.all(
                      syncedTxs.map((t) =>
                        updateTransaction(t.id, {
                          categoryId: t.categoryId,
                          title: updated.name,
                          amount: updated.amt,
                          type: t.type,
                          date: newDateISO,
                          notes: t.notes || 'Auto-synced from Calendar',
                        })
                      )
                    );
                    const byId = new Map(updatedTxs.map((t) => [t.id, t]));
                    setTransactions((prev) =>
                      prev.map((t) => byId.get(t.id) || t)
                    );
                  }
                }
              }
            }}
            onDeleteEvent={async (id) => {
              const target = calendarEvents.find((ev) => ev.id === id);
              await deleteCalendarEvent(id);
              setCalendarEvents((prev) => prev.filter((e) => e.id !== id));

              if (target) {
                const currentYM = getTodayISO().slice(0, 7);
                const maxDay = new Date(
                  Number(currentYM.slice(0, 4)),
                  Number(currentYM.slice(5, 7)),
                  0
                ).getDate();
                const eventDateISO = `${currentYM}-${String(
                  Math.min(Number(target.day), maxDay)
                ).padStart(2, '0')}`;

                const syncedTxs = transactions.filter(
                  (t) =>
                    t.title.trim().toLowerCase() ===
                      target.name.trim().toLowerCase() &&
                    Number(t.amount) === Number(target.amt) &&
                    (t.notes === 'Auto-synced from Calendar' ||
                      t.date === eventDateISO)
                );
                if (syncedTxs.length) {
                  await Promise.all(
                    syncedTxs.map((t) => deleteTransaction(t.id))
                  );
                  const removedTxIds = new Set(syncedTxs.map((t) => t.id));
                  setTransactions((prev) =>
                    prev.filter((t) => !removedTxIds.has(t.id))
                  );
                }
              }
            }}
          />
        )}

        {page === 'Analytics' && (
          <Analytics
            transactions={transactions}
            expenseCategories={expenseCategories}
            currency={currency}
            onAdd={openAddDrawer}
          />
        )}

        {page === 'Settings' && (
          <Settings
            transactions={transactions}
            categories={categories}
            currency={currency}
            onCurrencyChange={setCurrency}
            onToggleTheme={() =>
              setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
            }
            onAddCategory={handleAddCategory}
            onDeleteCategory={handleRequestDeleteCategory}
            onClearAll={handleRequestClearAll}
            onAdd={openAddDrawer}
            autoSalary={autoSalary}
            onAutoSalaryChange={setAutoSalary}
          />
        )}
      </main>

      <TransactionDrawer
        isOpen={drawer.isOpen}
        editingTx={drawer.editingTx}
        presetCategory={drawer.presetCategory}
        categories={categories}
        currency={currency}
        saving={savingTx}
        onClose={closeDrawer}
        onSave={handleSaveTransaction}
      />

      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        confirmLabel={confirmDialog.confirmLabel}
        busy={confirmDialog.busy}
        onConfirm={handleConfirmAction}
        onCancel={() =>
          setConfirmDialog((prev) => ({ ...prev, isOpen: false }))
        }
      />
    </>
  );
}
