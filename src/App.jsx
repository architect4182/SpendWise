'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { animate } from 'motion';
import { supabase } from './lib/supabaseClient';
import Navbar from './components/Navbar';
import LaunchScreen from './components/LaunchScreen';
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
import { CC_BILL_PREFIX } from './utils/analytics';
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
  const [creditCardLimit, setCreditCardLimit] = useState('0');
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
    error: '',
    confirmLabel: 'Confirm',
    busy: false,
    action: null,
  });

  const mainRef = useRef(null);
  const autoSalaryLockRef = useRef(false);
  const calendarSyncLockRef = useRef(false);
  const syncedSalaryMonthsRef = useRef(new Set());
  const syncedCalendarKeysRef = useRef(new Set());
  const toastTimerRef = useRef(null);
  const [toast, setToast] = useState('');

  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast('');
    }, 1000);
  }, []);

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
      setCreditCardLimit(savedSettings.creditCardLimit || '0');
      setAutoSalary(savedSettings.autoSalary);
      settingsLoadedRef.current = true;
    } catch (err) {
      setError(err.message || 'Unable to load data. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Live Supabase Realtime sync across tabs/devices
  useEffect(() => {
    if (!supabase) return;
    let refreshTimer = null;
    const scheduleRefresh = () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(async () => {
        try {
          const [cats, txs, savedSettings, calEvs] = await Promise.all([
            fetchCategories(),
            fetchTransactions(),
            fetchSettings(),
            fetchCalendarEvents(),
          ]);
          setCategories(cats);
          setTransactions(txs);
          setCurrency(savedSettings.currency);
          setTheme(savedSettings.theme);
          setCreditCardLimit(savedSettings.creditCardLimit || '0');
          setAutoSalary(savedSettings.autoSalary);
          setCalendarEvents(calEvs);
        } catch {
          // ignore transient realtime refresh errors
        }
      }, 250);
    };

    const channel = supabase
      .channel('spendwise-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'categories' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'calendar_events' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'app_settings' },
        scheduleRefresh
      )
      .subscribe();

    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
      supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (!settingsLoadedRef.current) return;
    const timer = setTimeout(() => {
      saveSettings({ currency, theme, autoSalary, creditCardLimit }).catch(
        (err) => {
          setError(err.message || 'Failed to save settings.');
        }
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [currency, theme, autoSalary, creditCardLimit]);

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

    const expenseOnlyCalendarEvents = calendarEvents.filter((ev) => {
      const name = ev.name.trim().toLowerCase();
      const hasIncomeMatch = transactions.some(
        (t) =>
          t.type === 'INCOME' &&
          t.title.trim().toLowerCase() === name &&
          Number(t.amount) === Number(ev.amt)
      );
      const hasExpenseMatch = transactions.some(
        (t) =>
          t.type === 'EXPENSE' &&
          t.title.trim().toLowerCase() === name &&
          Number(t.amount) === Number(ev.amt)
      );
      return !(hasIncomeMatch && !hasExpenseMatch);
    });

    const pending = getPendingCalendarTransactions({
      events: expenseOnlyCalendarEvents,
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

        if (String(tx.notes || '').includes('Auto-synced from Calendar')) {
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
        showToast(`Deleted "${tx.title}"`);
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
      message: `Delete category "${cat.name}"? Any transactions using it will move to Other.`,
      error: '',
      confirmLabel: 'Delete',
      busy: false,
      action: async () => {
        const reassignedTo = await deleteCategory(cat.id);
        setCategories((prev) => prev.filter((c) => c.id !== cat.id));
        if (reassignedTo) {
          setTransactions((prev) =>
            prev.map((t) =>
              t.categoryId === cat.id
                ? {
                    ...t,
                    categoryId: reassignedTo.id,
                    cat: reassignedTo.name,
                    categoryColor: reassignedTo.color,
                  }
                : t
            )
          );
        }
        showToast(`Deleted "${cat.name}"`);
      },
    });
  };

  const handleRequestClearAll = () => {
    setConfirmDialog({
      isOpen: true,
      title: 'Clear all data',
      message:
        'This will permanently delete all transactions. Your categories will be preserved.',
      confirmLabel: 'Delete everything',
      busy: false,
      action: async () => {
        await clearAllTransactions();
        setTransactions([]);
        setMonth(getCurrentMonthYM());
        setPage('Transactions');
        showToast('All transactions deleted');
      },
    });
  };

  const handlePayCreditCardBill = async (amount) => {
    const billsCat =
      expenseCategories.find((c) => c.name.toLowerCase() === 'bills') ||
      expenseCategories.find((c) => c.name.toLowerCase() === 'other') ||
      expenseCategories[0];
    if (!billsCat) {
      throw new Error('No expense category available.');
    }
    const created = await createTransaction({
      categoryId: billsCat.id,
      title: 'Credit card bill payment',
      amount,
      type: 'EXPENSE',
      date: getTodayISO(),
      notes: CC_BILL_PREFIX,
    });
    setTransactions((prev) =>
      prev.some((t) => t.id === created.id) ? prev : [created, ...prev]
    );
    showToast('Credit card bill paid');
  };

  const handleConfirmAction = async () => {
    if (!confirmDialog.action) return;
    setConfirmDialog((prev) => ({ ...prev, busy: true, error: '' }));
    setError('');
    try {
      await confirmDialog.action();
      setConfirmDialog({
        isOpen: false,
        title: '',
        message: '',
        error: '',
        confirmLabel: 'Confirm',
        busy: false,
        action: null,
      });
    } catch (err) {
      setConfirmDialog((prev) => ({
        ...prev,
        busy: false,
        error: err.message || 'Operation failed.',
      }));
    }
  };

  if (loading) {
    return <LaunchScreen visible />;
  }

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

        {page === 'Dashboard' && (
          <Dashboard
            transactions={transactions}
            expenseCategories={expenseCategories}
            month={month}
            onMonthChange={setMonth}
            currency={currency}
            expenseCategories={expenseCategories}
            creditCardLimit={creditCardLimit}
            onAdd={openAddDrawer}
          />
        )}

        {page === 'Transactions' && (
          <Transactions
            transactions={transactions}
            categories={categories}
            currency={currency}
            expenseCategories={expenseCategories}
            onAdd={openAddDrawer}
            onEdit={openEditDrawer}
            onDelete={handleRequestDeleteTransaction}
          />
        )}

        {page === 'Calendar' && (
          <Calendar
            events={(() => {
              const baseEvents = calendarEvents.filter((ev) => {
                const name = ev.name.trim().toLowerCase();
                const hasIncomeMatch = transactions.some(
                  (t) =>
                    t.type === 'INCOME' &&
                    t.title.trim().toLowerCase() === name &&
                    Number(t.amount) === Number(ev.amt)
                );
                const hasExpenseMatch = transactions.some(
                  (t) =>
                    t.type === 'EXPENSE' &&
                    t.title.trim().toLowerCase() === name &&
                    Number(t.amount) === Number(ev.amt)
                );
                return !(hasIncomeMatch && !hasExpenseMatch);
              });

              const counts = new Map();
              baseEvents.forEach((ev) => {
                const key = `${ev.eventMonth || ''}|${Number(ev.day)}|${ev.name.trim().toLowerCase()}|${Number(ev.amt)}`;
                counts.set(key, (counts.get(key) || 0) + 1);
              });

              const extraFromTx = [];
              transactions.forEach((t) => {
                if (t.type !== 'EXPENSE' || Number(t.amount) <= 5000) return;
                const ym = t.date.slice(0, 7);
                const day = Number(t.date.slice(8, 10));
                const key = `${ym}|${day}|${t.title.trim().toLowerCase()}|${Number(t.amount)}`;
                const remaining = counts.get(key) || 0;
                if (remaining > 0) {
                  counts.set(key, remaining - 1);
                } else {
                  extraFromTx.push({
                    id: `tx-${t.id}`,
                    txId: t.id,
                    name: t.title,
                    tag: '1X',
                    day,
                    amt: Number(t.amount),
                    c: '#111827',
                    eventMonth: ym,
                  });
                }
              });

              return [...baseEvents, ...extraFromTx];
            })()}
            currency={currency}
            expenseCategories={expenseCategories}
            onAddEvent={async (payload) => {
              const created = await createCalendarEvent(payload);
              setCalendarEvents((prev) =>
                [...prev, created].sort((a, b) => a.day - b.day)
              );

              const todayISO = getTodayISO();
              const currentYM = todayISO.slice(0, 7);
              const maxDay = new Date(
                Number(currentYM.slice(0, 4)),
                Number(currentYM.slice(5, 7)),
                0
              ).getDate();
              const eventDateISO = `${currentYM}-${String(
                Math.min(Number(created.day), maxDay)
              ).padStart(2, '0')}`;

              if (eventDateISO <= todayISO && expenseCategories.length) {
                const defaultCategoryId =
                  created.categoryId ||
                  expenseCategories.find((c) => c.name.toLowerCase() === 'bills')?.id ||
                  expenseCategories.find((c) => c.name.toLowerCase() === 'other')?.id ||
                  expenseCategories[0]?.id;

                if (defaultCategoryId) {
                  const evNotes = String(created.notes || '').trim();
                  const isCC = evNotes.startsWith('[CC]');
                  const cleanNote = isCC ? evNotes.slice(4).trim() : evNotes;
                  const syncedNotes = `${isCC ? '[CC] ' : ''}Auto-synced from Calendar${cleanNote ? ` · ${cleanNote}` : ''}`;

                  syncedCalendarKeysRef.current.add(
                    `${eventDateISO}|${created.name.trim().toLowerCase()}|${created.amt}`
                  );

                  const txCreated = await createTransaction({
                    categoryId: defaultCategoryId,
                    title: created.name,
                    amount: created.amt,
                    type: 'EXPENSE',
                    date: eventDateISO,
                    notes: syncedNotes,
                  });
                  setTransactions((prev) =>
                    prev.some((t) => t.id === txCreated.id)
                      ? prev
                      : [txCreated, ...prev]
                  );
                }
              }
            }}
            onUpdateEvent={async (id, payload) => {
              if (String(id).startsWith('tx-')) {
                const txId = String(id).slice(3);
                const existingTx = transactions.find((t) => t.id === txId);
                if (!existingTx) return;
                const ym = existingTx.date.slice(0, 7);
                const maxDay = new Date(
                  Number(ym.slice(0, 4)),
                  Number(ym.slice(5, 7)),
                  0
                ).getDate();
                const newDateISO = `${ym}-${String(
                  Math.min(Number(payload.day), maxDay)
                ).padStart(2, '0')}`;
                  const updatedTx = await updateTransaction(txId, {
                    categoryId: payload.categoryId || existingTx.categoryId,
                    title: payload.name,
                    amount: payload.amt,
                    type: existingTx.type,
                    date: newDateISO,
                    notes:
                      payload.notes !== undefined
                        ? payload.notes
                        : existingTx.notes,
                  });
                setTransactions((prev) =>
                  prev.map((t) => (t.id === txId ? updatedTx : t))
                );
                return;
              }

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

                const syncedTx = transactions.find(
                  (t) =>
                    t.title.trim().toLowerCase() ===
                      previous.name.trim().toLowerCase() &&
                    Number(t.amount) === Number(previous.amt) &&
                    (String(t.notes || '').includes('Auto-synced from Calendar') ||
                      t.date === oldDateISO)
                );

                if (syncedTx) {
                  if (newDateISO > getTodayISO()) {
                    await deleteTransaction(syncedTx.id);
                    setTransactions((prev) =>
                      prev.filter((t) => t.id !== syncedTx.id)
                    );
                  } else {
                    const updatedTx = await updateTransaction(syncedTx.id, {
                      categoryId: payload.categoryId || syncedTx.categoryId,
                      title: updated.name,
                      amount: updated.amt,
                      type: syncedTx.type,
                      date: newDateISO,
                      notes:
                        payload.notes !== undefined
                          ? `${String(payload.notes).startsWith('[CC]') ? '[CC] ' : ''}Auto-synced from Calendar`
                          : syncedTx.notes || 'Auto-synced from Calendar',
                    });
                    setTransactions((prev) =>
                      prev.map((t) => (t.id === syncedTx.id ? updatedTx : t))
                    );
                  }
                }
              }
            }}
            onDeleteEvent={async (id) => {
              if (String(id).startsWith('tx-')) {
                const txId = String(id).slice(3);
                const targetTx = transactions.find((t) => t.id === txId);
                await deleteTransaction(txId);
                setTransactions((prev) => prev.filter((t) => t.id !== txId));
                showToast(`Deleted "${targetTx?.title || 'entry'}"`);
                return;
              }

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

                const syncedTx = transactions.find(
                  (t) =>
                    t.title.trim().toLowerCase() ===
                      target.name.trim().toLowerCase() &&
                    Number(t.amount) === Number(target.amt) &&
                    (String(t.notes || '').includes('Auto-synced from Calendar') ||
                      t.date === eventDateISO)
                );
                if (syncedTx) {
                  await deleteTransaction(syncedTx.id);
                  setTransactions((prev) =>
                    prev.filter((t) => t.id !== syncedTx.id)
                  );
                }
              }
              showToast(`Deleted "${target?.name || 'entry'}"`);
            }}
          />
        )}

        {page === 'Analytics' && (
          <Analytics
            transactions={transactions}
            expenseCategories={expenseCategories}
            currency={currency}
            expenseCategories={expenseCategories}
            onAdd={openAddDrawer}
          />
        )}

        {page === 'Settings' && (
          <Settings
            transactions={transactions}
            categories={categories}
            currency={currency}
            expenseCategories={expenseCategories}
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
            creditCardLimit={creditCardLimit}
            onCreditCardLimitChange={setCreditCardLimit}
            onPayCreditCardBill={handlePayCreditCardBill}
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
        error={confirmDialog.error}
        confirmLabel={confirmDialog.confirmLabel}
        busy={confirmDialog.busy}
        onConfirm={handleConfirmAction}
        onCancel={() =>
          setConfirmDialog((prev) => ({ ...prev, isOpen: false, error: '' }))
        }
      />

      {toast ? (
        <div className="toast-popup" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </>
  );
}
