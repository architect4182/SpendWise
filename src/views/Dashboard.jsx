'use client';

import PageHeader from '../components/PageHeader';
import TransactionRow from '../components/TransactionRow';
import {
  formatMoney,
  getMonthLongName,
  getMonthShortName,
} from '../utils/formatters';
import {
  getAvailableMonths,
  groupExpensesByCategory,
  sortNewest,
  sumByType,
  transactionsInMonth,
} from '../utils/analytics';

export default function Dashboard({
  transactions,
  expenseCategories,
  month,
  onMonthChange,
  currency,
  onAdd,
}) {
  const availableMonths = getAvailableMonths(transactions, month);
  const monthTx = transactionsInMonth(transactions, month);
  const totalBalance =
    sumByType(transactions, 'INCOME') - sumByType(transactions, 'EXPENSE');
  const monthIncome = sumByType(monthTx, 'INCOME');
  const monthExpense = sumByType(monthTx, 'EXPENSE');
  const monthSaved = monthIncome - monthExpense;
  const catBreakdown = groupExpensesByCategory(monthTx, expenseCategories);
  const recentTx = sortNewest(monthTx).slice(0, 5);
  const last6Months = availableMonths.slice(-6);

  const longMonth = getMonthLongName(month);
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const say = monthIncome
    ? monthIncome >= monthExpense
      ? `You kept ${Math.round(((monthIncome - monthExpense) / monthIncome) * 100)}% of what you earned in ${longMonth}.`
      : `You spent ${formatMoney(monthExpense - monthIncome, currency)} more than you earned in ${longMonth}.`
    : `No income recorded yet in ${longMonth}.`;

  const monthSelect = (
    <select
      id="month"
      aria-label="Month"
      value={month}
      onChange={(e) => onMonthChange(e.target.value)}
    >
      {[...availableMonths].reverse().map((m) => (
        <option key={m} value={m}>
          {getMonthShortName(m)} {m.slice(0, 4)}
        </option>
      ))}
    </select>
  );

  return (
    <div className="ed">
      <PageHeader title={greeting} extra={monthSelect} onAdd={onAdd} />

      <section className="top">
        <p className="say">Total balance</p>
        <strong className="giant">{formatMoney(totalBalance, currency)}</strong>
        <p>All time. {longMonth} summary below.</p>
      </section>

      <section>
        <p className="say words">
          {say.split(' ').map((w, idx) => (
            <span key={`${w}-${idx}`}>{w}</span>
          ))}
        </p>
      </section>

      <section>
        <div className="line">
          <span>Income</span>
          <b className="in">{formatMoney(monthIncome, currency)}</b>
        </div>
        <div className="line">
          <span>Expenses</span>
          <b className="out">{formatMoney(monthExpense, currency)}</b>
        </div>
        <div className="line">
          <span>Saved</span>
          <b>{formatMoney(monthSaved, currency)}</b>
        </div>
      </section>

      <section className="cats">
        <h2>Where it went</h2>
        {catBreakdown.length ? (
          catBreakdown.map(([name, val]) => (
            <div className="cat" key={name}>
              <div>
                <span>{name}</span>
                <span>{formatMoney(val, currency)}</span>
              </div>
              <i style={{ width: `${(val / catBreakdown[0][1]) * 100}%` }} />
            </div>
          ))
        ) : (
          <p>No expenses this month.</p>
        )}
      </section>

      <section>
        <h2>Spending, month by month</h2>
        <div
          className="track"
          style={{ flexWrap: 'wrap', width: '100%' }}
        >
          {last6Months.map((m) => {
            const mList = transactionsInMonth(transactions, m);
            return (
              <article key={m}>
                <strong>{getMonthShortName(m)}</strong>
                <p className="out">
                  Spent {formatMoney(sumByType(mList, 'EXPENSE'), currency)}
                </p>
                <p className="in">
                  Earned {formatMoney(sumByType(mList, 'INCOME'), currency)}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      <section>
        <h2>Recent transactions</h2>
        {recentTx.length ? (
          recentTx.map((tx) => (
            <TransactionRow key={tx.id} tx={tx} currency={currency} />
          ))
        ) : (
          <p className="m">
            Nothing matches. Change the filters or add a transaction.
          </p>
        )}
      </section>
    </div>
  );
}
