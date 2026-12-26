'use client';

import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import PageHeader from '../components/PageHeader';
import {
  CategoryDonut,
  IncomeExpenseBars,
  TrendLineCard,
} from '../components/Charts';
import { formatMoney, getTodayISO } from '../utils/formatters';
import {
  getAvailableMonths,
  groupExpensesByCategory,
  isCreditCardBillTx,
  isCreditCardTx,
  sumByType,
  transactionsInMonth,
} from '../utils/analytics';

export default function Analytics({
  transactions,
  expenseCategories,
  currency,
  onAdd,
}) {
  const containerRef = useRef(null);

  useLayoutEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || !containerRef.current || !transactions.length) return;

    const ctx = gsap.context(() => {
      gsap.from('.card', {
        y: 28,
        opacity: 0,
        duration: 0.7,
        stagger: 0.07,
        ease: 'expo.out',
        clearProps: 'transform,opacity',
      });
      gsap.from('.bar', {
        scaleY: 0,
        transformOrigin: 'bottom',
        duration: 0.7,
        stagger: 0.03,
        ease: 'power3.out',
      });
      gsap.from('circle', {
        opacity: 0,
        rotation: -200,
        svgOrigin: '60 60',
        duration: 1,
        stagger: 0.08,
        ease: 'expo.out',
      });
      containerRef.current.querySelectorAll('polyline').forEach((line) => {
        const len = line.getTotalLength();
        gsap.fromTo(
          line,
          { strokeDasharray: len, strokeDashoffset: len },
          { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut' }
        );
      });
    }, containerRef);

    return () => ctx.revert();
  }, [transactions.length, currency]);

  if (!transactions.length) {
    return (
      <>
        <PageHeader title="Analytics" onAdd={onAdd} />
        <p className="m">Add a transaction to see your patterns.</p>
      </>
    );
  }

  const todayISO = getTodayISO();
  const effectiveTransactions = transactions.filter(
    (t) => !t.date || t.date <= todayISO
  );
  const categoryTransactions = effectiveTransactions.filter(
    (t) => !isCreditCardBillTx(t)
  );
  const bankTransactions = effectiveTransactions.filter(
    (t) => !isCreditCardTx(t)
  );

  const months = getAvailableMonths(effectiveTransactions);
  const totalExpenses = sumByType(categoryTransactions, 'EXPENSE');
  const avgMonthlyExpenses = Math.round(totalExpenses / Math.max(1, months.length));
  const topCategory = groupExpensesByCategory(
    categoryTransactions,
    expenseCategories
  )[0];

  let runningSavings = 0;
  const savingsSeries = months.map((m) => {
    const mTx = transactionsInMonth(bankTransactions, m);
    runningSavings += sumByType(mTx, 'INCOME') - sumByType(mTx, 'EXPENSE');
    return runningSavings;
  });

  const spendingSeries = months.map((m) =>
    sumByType(transactionsInMonth(categoryTransactions, m), 'EXPENSE')
  );

  return (
    <div ref={containerRef}>
      <PageHeader title="Analytics" onAdd={onAdd} />

      <div className="g three">
        <div className="card">
          <p className="m">Average monthly expenses</p>
          <p className="n">{formatMoney(avgMonthlyExpenses, currency)}</p>
        </div>
        <div className="card">
          <p className="m">Total savings</p>
          <p className="n">{formatMoney(runningSavings, currency)}</p>
        </div>
        <div className="card">
          <p className="m">Highest category</p>
          <p className="n">{topCategory ? topCategory[0] : 'None yet'}</p>
        </div>
      </div>

      <div className="g two">
        <div className="card">
          <h2>Income vs expenses</h2>
          <IncomeExpenseBars transactions={bankTransactions} currency={currency} />
        </div>
        <div className="card">
          <h2>By category, all time</h2>
          <CategoryDonut
            transactions={categoryTransactions}
            expenseCategories={expenseCategories}
            currency={currency}
          />
        </div>
      </div>

      <div className="g two">
        <TrendLineCard
          title="Monthly spending"
          data={spendingSeries}
          months={months}
          currency={currency}
        />
        <TrendLineCard
          title="Savings over time"
          data={savingsSeries}
          months={months}
          currency={currency}
        />
      </div>
    </div>
  );
}
