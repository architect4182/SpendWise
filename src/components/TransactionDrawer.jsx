'use client';

import { useEffect, useRef, useState } from 'react';
import { animate } from 'motion';
import WalletLogo from './WalletLogo';
import { CURRENCIES, getTodayISO } from '../utils/formatters';
import {
  CC_NOTE_PREFIX,
  isCreditCardTx,
  stripCreditCardPrefix,
} from '../utils/analytics';

export default function TransactionDrawer({
  isOpen,
  editingTx,
  presetCategory,
  categories,
  currency,
  saving,
  onClose,
  onSave,
}) {
  const [type, setType] = useState('EXPENSE');
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [notes, setNotes] = useState('');
  const [isCreditCard, setIsCreditCard] = useState(false);
  const [error, setError] = useState('');

  const drawerRef = useRef(null);
  const pillRef = useRef(null);
  const submittingRef = useRef(false);

  const availableCategories = categories.filter((c) => c.type === type);
  const currencySymbol = (CURRENCIES[currency] || CURRENCIES.INR).symbol;

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editingTx) {
      setType(editingTx.type);
      setAmount(String(editingTx.amount));
      setTitle(editingTx.title);
      setCategoryId(editingTx.categoryId);
      setDate(editingTx.date);
      setIsCreditCard(isCreditCardTx(editingTx));
      setNotes(stripCreditCardPrefix(editingTx.notes));
    } else {
      const initialType = 'EXPENSE';
      setType(initialType);
      setAmount('');
      setTitle('');
      setDate(getTodayISO());
      setIsCreditCard(false);
      setNotes('');

      const expCats = categories.filter((c) => c.type === initialType);
      const matched = presetCategory
        ? expCats.find((c) => c.name.toLowerCase() === presetCategory.toLowerCase())
        : null;
      setCategoryId(matched?.id || expCats[0]?.id || '');
    }
  }, [isOpen, editingTx, presetCategory, categories]);

  useEffect(() => {
    if (!isOpen) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (drawerRef.current && !still) {
      animate(
        drawerRef.current,
        { x: [60, 0], opacity: [0, 1] },
        { type: 'spring', stiffness: 300, damping: 30 }
      );
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !pillRef.current) return;
    const x = type === 'INCOME' ? '100%' : '0%';
    animate(pillRef.current, { x }, { type: 'spring', stiffness: 420, damping: 34 });
  }, [type, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const handleTypeSwitch = (nextType) => {
    setType(nextType);
    const matching = categories.filter((c) => c.type === nextType);
    if (!matching.some((c) => c.id === categoryId)) {
      setCategoryId(matching[0]?.id || '');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current || saving) return;
    setError('');

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter an amount greater than 0.');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a title.');
      return;
    }
    if (!categoryId) {
      setError('Please select a category.');
      return;
    }
    if (!date) {
      setError('Please select a date.');
      return;
    }

    submittingRef.current = true;
    const cleanNotes = notes.trim();
    const finalNotes =
      type === 'EXPENSE' && isCreditCard
        ? `${CC_NOTE_PREFIX}${cleanNotes ? ` ${cleanNotes}` : ''}`
        : cleanNotes;
    try {
      await onSave({
        type,
        amount: parsedAmount,
        title: title.trim(),
        categoryId,
        date,
        notes: finalNotes,
      });
    } catch (err) {
      setError(err.message || 'Could not save transaction.');
    } finally {
      submittingRef.current = false;
    }
  };

  return (
    <div
      id="scrim"
      onClick={(e) => {
        if (e.target.id === 'scrim' && !saving) onClose();
      }}
    >
      <form id="drawer" ref={drawerRef} onSubmit={handleSubmit}>
        <h2 id="ft" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <WalletLogo size={22} />
          {editingTx ? 'Edit transaction' : 'Add transaction'}
        </h2>
        <div className="seg">
          <i id="pill" ref={pillRef} />
          <button
            type="button"
            data-t="EXPENSE"
            onClick={() => handleTypeSwitch('EXPENSE')}
          >
            Expense
          </button>
          <button
            type="button"
            data-t="INCOME"
            onClick={() => handleTypeSwitch('INCOME')}
          >
            Income
          </button>
        </div>

        <label>
          Amount ({currencySymbol})
          <input
            name="amount"
            type="number"
            min="0.01"
            step="0.01"
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>

        <label>
          Title
          <input
            name="title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <label>
          Category
          <select
            name="cat"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            required
          >
            {availableCategories.length === 0 ? (
              <option value="">No categories available</option>
            ) : (
              availableCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))
            )}
          </select>
        </label>

        <label>
          Date
          <input
            name="date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>

        <label>
          Notes (optional)
          <input
            name="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>

        {type === 'EXPENSE' ? (
          <div className="switch-row">
            <div>
              <div>Credit card expense</div>
              <p className="m" style={{ fontSize: '12px' }}>
                Tracked separately from final balance
              </p>
            </div>
            <button
              type="button"
              role="switch"
              className="switch"
              aria-checked={isCreditCard}
              aria-label="Credit card expense"
              onClick={() => setIsCreditCard((v) => !v)}
            >
              <i />
            </button>
          </div>
        ) : null}

        {error ? <p className="out">{error}</p> : null}

        <button className="p" type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save transaction'}
        </button>
        <button type="button" id="cancel" disabled={saving} onClick={onClose}>
          Cancel
        </button>
      </form>
    </div>
  );
}
