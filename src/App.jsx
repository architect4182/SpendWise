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
} from './services/calendarService';
import { getCurrentMonthYM, getTodayISO } from './utils/formatters';
import { getPendingAutoSalaryPayload } from './utils/salaryScheduler';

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

    autoSalaryLockRef.current = true;
    createTransaction(payload)
      .then((created) => {
        setTransactions((prev) => [created, ...prev]);
      })
      .catch((err) => {
        setError(err.message || 'Failed to auto-add monthly salary.');
      })
      .finally(() => {
        autoSalaryLockRef.current = false;
      });
  }, [loading, autoSalary, incomeCategories, transactions]);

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

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'EXPENSE'),
    [categories]
  );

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
        setTransactions((prev) => [created, ...prev]);
        setMonth(created.date.slice(0, 7));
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
            onDeleteEvent={async (id) => {
              await deleteCalendarEvent(id);
              setCalendarEvents((prev) => prev.filter((e) => e.id !== id));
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
