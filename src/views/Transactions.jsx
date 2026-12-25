'use client';

import { useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader';
import TransactionRow from '../components/TransactionRow';
import { sortNewest } from '../utils/analytics';

export default function Transactions({
  transactions,
  categories,
  currency,
  onAdd,
  onEdit,
  onDelete,
}) {
  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterCat, setFilterCat] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [dateFocused, setDateFocused] = useState(false);
  const [sortOrder, setSortOrder] = useState('n');

  const uniqueCategoryNames = useMemo(
    () => [...new Set(categories.map((c) => c.name))].sort(),
    [categories]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = sortNewest(
      transactions.filter(
        (t) =>
          t.title.toLowerCase().includes(q) &&
          (!filterType || t.type === filterType) &&
          (!filterCat || t.cat === filterCat) &&
          (!filterDate || t.date === filterDate)
      )
    );
    return sortOrder === 'o' ? [...list].reverse() : list;
  }, [transactions, query, filterType, filterCat, filterDate, sortOrder]);

  return (
    <>
      <PageHeader title="Transactions" onAdd={onAdd} />

      <div className="filters">
        <input
          id="q"
          placeholder="Search by title"
          aria-label="Search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          id="fType"
          aria-label="Type"
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
        >
          <option value="">All types</option>
          <option value="INCOME">Income</option>
          <option value="EXPENSE">Expense</option>
        </select>
        <select
          id="fCat"
          aria-label="Category"
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
        >
          <option value="">All categories</option>
          {uniqueCategoryNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <input
          id="fDate"
          type={filterDate || dateFocused ? 'date' : 'text'}
          placeholder="Date"
          aria-label="Date"
          value={filterDate}
          onFocus={() => setDateFocused(true)}
          onBlur={() => setDateFocused(false)}
          onChange={(e) => setFilterDate(e.target.value)}
        />
        <select
          id="sort"
          aria-label="Sort"
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
        >
          <option value="n">Newest</option>
          <option value="o">Oldest</option>
        </select>
      </div>

      <div className="card" id="list">
        {filtered.length ? (
          filtered.map((tx) => (
            <TransactionRow
              key={tx.id}
              tx={tx}
              currency={currency}
              showActions
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))
        ) : (
          <p className="m">
            Nothing matches. Change the filters or add a transaction.
          </p>
        )}
      </div>
    </>
  );
}
