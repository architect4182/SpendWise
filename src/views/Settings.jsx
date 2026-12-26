'use client';

import { useState } from 'react';
import PageHeader from '../components/PageHeader';
import WalletLogo from '../components/WalletLogo';
import {
  CURRENCIES,
  formatMoney,
  getCurrentMonthYM,
  getMonthLongName,
  getTodayISO,
} from '../utils/formatters';
import {
  isCreditCardBillTx,
  isCreditCardTx,
  sortNewest,
  sumByType,
  transactionsInMonth,
  transactionsToCsv,
} from '../utils/analytics';
import { getLastWorkingDayOfMonth } from '../utils/salaryScheduler';

export default function Settings({
  transactions,
  categories,
  currency,
  onCurrencyChange,
  onToggleTheme,
  onAddCategory,
  onDeleteCategory,
  onClearAll,
  onAdd,
  autoSalary,
  onAutoSalaryChange,
  creditCardLimit,
  onCreditCardLimitChange,
  onPayCreditCardBill,
}) {
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState('EXPENSE');
  const [catError, setCatError] = useState('');
  const [addingCat, setAddingCat] = useState(false);
  const [csvVisible, setCsvVisible] = useState(false);
  const [ccPayAmount, setCcPayAmount] = useState('');
  const [payingCC, setPayingCC] = useState(false);

  const todayISO = getTodayISO();
  const currentMonth = getCurrentMonthYM();
  const todaySpent = sumByType(
    transactions.filter((t) => t.date === todayISO && t.type === 'EXPENSE'),
    'EXPENSE'
  );
  const monthTx = transactionsInMonth(transactions, currentMonth);
  const currentMonthSpent = sumByType(monthTx, 'EXPENSE');
  const currentMonthCCRaw = sumByType(
    monthTx.filter(isCreditCardTx),
    'EXPENSE'
  );
  const currentMonthCCPaid = sumByType(
    monthTx.filter(isCreditCardBillTx),
    'EXPENSE'
  );
  const currentMonthCCSpent = Math.max(0, currentMonthCCRaw - currentMonthCCPaid);
  const numericCCLimit = Number(creditCardLimit) || 0;
  const remainingCCLimit = numericCCLimit - currentMonthCCSpent;

  const handlePayCC = async () => {
    const amtToPay = Number(ccPayAmount || currentMonthCCSpent);
    if (!Number.isFinite(amtToPay) || amtToPay <= 0) return;
    setPayingCC(true);
    try {
      await onPayCreditCardBill(amtToPay);
      setCcPayAmount('');
    } finally {
      setPayingCC(false);
    }
  };
  const csvText = transactionsToCsv(sortNewest(transactions));

  const handleAddCategory = async () => {
    setCatError('');
    const trimmed = newCatName.trim();
    if (!trimmed) {
      setCatError('Enter a category name.');
      return;
    }
    setAddingCat(true);
    try {
      await onAddCategory({ name: trimmed, type: newCatType });
      setNewCatName('');
    } catch (err) {
      setCatError(err.message || 'Could not add category.');
    } finally {
      setAddingCat(false);
    }
  };

  const handleDownloadCsv = () => {
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `spendwise-${todayISO}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const widgetChips = [
    [
      'Food',
      'M7 3v7a2 2 0 0 0 4 0V3M9 3v18M17 21V3c-3 2-3 8 0 10',
    ],
    [
      'Transport',
      'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v3M17 16v3',
    ],
    [
      'Shopping',
      'M5 8h14l-1 12H6zM9 10V7a3 3 0 0 1 6 0v3',
    ],
    [
      'Bills',
      'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
    ],
  ];

  const expenseCategories = categories.filter((c) => c.type === 'EXPENSE');
  const incomeCategories = categories.filter((c) => c.type === 'INCOME');
  const defaultSalaryCatId =
    autoSalary.categoryId ||
    incomeCategories.find((c) => c.name.toLowerCase() === 'salary')?.id ||
    incomeCategories[0]?.id ||
    '';
  const lastWorkingDay = getLastWorkingDayOfMonth(
    Number(todayISO.slice(0, 4)),
    Number(todayISO.slice(5, 7)) - 1
  );

  return (
    <>
      <PageHeader title="Settings" onAdd={onAdd} />

      <div className="settings-grid">
        <div className="card settings-card">
        <label>
          Currency
          <select
            value={currency}
            onChange={(e) => onCurrencyChange(e.target.value)}
          >
            {Object.entries(CURRENCIES).map(([code, cfg]) => (
              <option key={code} value={code}>
                {cfg.label}
              </option>
            ))}
          </select>
        </label>

        <button id="theme" type="button" onClick={onToggleTheme}>
          Switch light / dark theme
        </button>

        <button
          id="csv"
          type="button"
          onClick={() => setCsvVisible((v) => !v)}
        >
          {csvVisible ? 'Hide CSV export' : 'Show CSV export'}
        </button>

        {csvVisible ? (
          <>
            <textarea
              id="out"
              readOnly
              rows={6}
              value={csvText}
              onFocus={(e) => e.target.select()}
              style={{
                font: 'inherit',
                background: 'var(--bg)',
                color: 'var(--ink)',
              }}
            />
            <button type="button" onClick={handleDownloadCsv}>
              Download CSV file
            </button>
          </>
        ) : null}

        <button id="clear" type="button" className="out" onClick={onClearAll}>
          Clear all data
        </button>
      </div>

      <div className="card settings-card">
        <h2 style={{ marginBottom: 0 }}>Monthly salary</h2>
        <div className="switch-row">
          <div>
            <div>Auto-add monthly salary</div>
            <p className="m" style={{ fontSize: '12px' }}>
              Last working day this month: {lastWorkingDay}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            className="switch"
            aria-checked={autoSalary.enabled}
            aria-label="Auto-add monthly salary"
            onClick={() =>
              onAutoSalaryChange({
                ...autoSalary,
                enabled: !autoSalary.enabled,
                categoryId: defaultSalaryCatId,
              })
            }
          >
            <i />
          </button>
        </div>

        {autoSalary.enabled ? (
          <>
            <label>
              Monthly salary amount ({CURRENCIES[currency]?.symbol || '₹'})
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={autoSalary.amount}
                onChange={(e) =>
                  onAutoSalaryChange({ ...autoSalary, amount: e.target.value })
                }
              />
            </label>
            <label>
              Salary category
              <select
                value={defaultSalaryCatId}
                onChange={(e) =>
                  onAutoSalaryChange({
                    ...autoSalary,
                    categoryId: e.target.value,
                  })
                }
              >
                {incomeCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </>
        ) : null}
      </div>

      <div className="card settings-card">
        <h2 style={{ marginBottom: 0 }}>Credit card</h2>
        <label>
          Monthly credit card limit ({CURRENCIES[currency]?.symbol || '₹'})
          <input
            type="number"
            min="0"
            step="0.01"
            placeholder="0"
            value={creditCardLimit}
            onChange={(e) => onCreditCardLimitChange(e.target.value)}
          />
        </label>
        <p className="m" style={{ fontSize: '12px' }}>
          Credit card expenses are tracked separately and do not deduct from your final balance.
        </p>
        {numericCCLimit > 0 ? (
          <div style={{ display: 'grid', gap: '10px' }}>
            <div className="leg">
              <span className="m">Used this month</span>
              <span className="out">{formatMoney(currentMonthCCSpent, currency)}</span>
            </div>
            <div className="leg">
              <span className="m">Remaining limit</span>
              <span className={remainingCCLimit >= 0 ? 'in' : 'out'}>
                {formatMoney(remainingCCLimit, currency)}
              </span>
            </div>
            {currentMonthCCSpent > 0 ? (
              <div className="cc-pay-row">
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder={String(currentMonthCCSpent)}
                  value={ccPayAmount}
                  onChange={(e) => setCcPayAmount(e.target.value)}
                />
                <button
                  type="button"
                  className="p"
                  disabled={payingCC}
                  onClick={handlePayCC}
                >
                  {payingCC ? 'Paying...' : 'Pay CC bill'}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="card settings-card">
        <h2 style={{ marginBottom: 0 }}>Manage categories</h2>
        <label>
          Category type
          <select
            value={newCatType}
            onChange={(e) => setNewCatType(e.target.value)}
          >
            <option value="EXPENSE">Expense</option>
            <option value="INCOME">Income</option>
          </select>
        </label>

        <label>
          New {newCatType === 'EXPENSE' ? 'expense' : 'income'} category
          <input
            id="newCat"
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCategory();
              }
            }}
          />
        </label>

        {catError ? <p className="out">{catError}</p> : null}

        <button
          id="addCat"
          type="button"
          disabled={addingCat}
          onClick={handleAddCategory}
        >
          {addingCat ? 'Adding...' : 'Add category'}
        </button>

        <div className="cat-chips">
          {(newCatType === 'EXPENSE' ? expenseCategories : incomeCategories).map(
            (c) => (
              <span className="cat-chip" key={c.id}>
                {c.name}
                <button
                  type="button"
                  aria-label={`Delete ${c.name}`}
                  onClick={() => onDeleteCategory(c)}
                >
                  ×
                </button>
              </span>
            )
          )}
        </div>
      </div>
      </div>

      <div className="card" style={{ marginTop: '16px' }}>
        <h2>iPhone and iPad widget</h2>
        <div className="wall">
          <figure>
            <div className="widget">
              <div className="wtop">
                <span className="m" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <WalletLogo size={16} />
                  Today
                </span>
                <button
                  type="button"
                  className="p plus"
                  aria-label="Add expense"
                  onClick={() => onAdd()}
                >
                  +
                </button>
              </div>
              <div>
                <b>{formatMoney(todaySpent, currency)}</b>
                <div className="m">spent</div>
              </div>
            </div>
            Small
          </figure>

          <figure>
            <div className="widget med">
              <div className="wtop">
                <strong>Quick add</strong>
                <span className="m">{formatMoney(todaySpent, currency)} today</span>
              </div>
              <div className="chips">
                {widgetChips.map(([label, path]) => (
                  <button
                    key={label}
                    type="button"
                    data-w={label}
                    onClick={() => onAdd(label)}
                  >
                    <i>
                      <svg viewBox="0 0 24 24">
                        <path d={path} />
                      </svg>
                    </i>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            Medium
          </figure>

          <figure>
            <div className="widget lg">
              <div>
                <span className="m">Spent in {getMonthLongName(currentMonth)}</span>
                <br />
                <b>{formatMoney(currentMonthSpent, currency)}</b>
              </div>
              <div>
                {sortNewest(transactions)
                  .slice(0, 4)
                  .map((t) => (
                    <div className="wrow" key={t.id}>
                      <span>{t.title}</span>
                      <span className={t.type === 'INCOME' ? 'in' : ''}>
                        {t.type === 'INCOME' ? '+' : '-'}
                        {formatMoney(t.amount, currency)}
                      </span>
                    </div>
                  ))}
              </div>
              <button type="button" className="p" onClick={() => onAdd()}>
                Add transaction
              </button>
            </div>
            Large, iPad and iPhone
          </figure>
        </div>

        <h2 style={{ marginTop: '20px' }}>Add a one-tap button today</h2>
        <ol style={{ paddingLeft: '18px' }}>
          <li>Host SpendWise at your own web address.</li>
          <li>In the Shortcuts app, create a shortcut with the Open URLs action.</li>
          <li>Enter your address followed by #add.</li>
          <li>Add the Shortcuts widget to your Home Screen and choose that shortcut.</li>
        </ol>
      </div>
    </>
  );
}
