'use client';

import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import PageHeader from '../components/PageHeader';
import TransactionRow from '../components/TransactionRow';
import {
  formatMoney,
  getMonthLongName,
  getMonthShortName,
  getTodayISO,
} from '../utils/formatters';
import {
  getAvailableMonths,
  groupExpensesByCategory,
  isCreditCardBillTx,
  isCreditCardTx,
  isInvestmentTx,
  sortNewest,
  sumByType,
  transactionsInMonth,
} from '../utils/analytics';

gsap.registerPlugin(ScrollTrigger);

export default function Dashboard({
  transactions,
  expenseCategories,
  month,
  onMonthChange,
  currency,
  creditCardLimit,
  onAdd,
}) {
  const containerRef = useRef(null);

  const todayISO = getTodayISO();
  const effectiveTransactions = transactions.filter(
    (t) => !t.date || t.date <= todayISO
  );
  const nonCreditCardTransactions = effectiveTransactions.filter(
    (t) => !isCreditCardTx(t)
  );
  const availableMonths = getAvailableMonths(transactions, month);
  const monthTx = transactionsInMonth(effectiveTransactions, month);
  const monthBankTx = transactionsInMonth(nonCreditCardTransactions, month);
  const totalBalance =
    sumByType(nonCreditCardTransactions, 'INCOME') -
    sumByType(nonCreditCardTransactions, 'EXPENSE');
  const monthIncome = sumByType(monthBankTx, 'INCOME');
  const monthInvested = sumByType(
    monthBankTx.filter(isInvestmentTx),
    'EXPENSE'
  );
  const monthExpense = sumByType(
    monthBankTx.filter((t) => !isInvestmentTx(t)),
    'EXPENSE'
  );
  const monthSaved = monthIncome - monthExpense - monthInvested;
  const monthCCRaw = sumByType(monthTx.filter(isCreditCardTx), 'EXPENSE');
  const monthCCPaid = sumByType(monthTx.filter(isCreditCardBillTx), 'EXPENSE');
  const monthCCSpent = Math.max(0, monthCCRaw - monthCCPaid);
  const numericCCLimit = Number(creditCardLimit) || 0;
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

  useLayoutEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || !containerRef.current) return;

    const ctx = gsap.context(() => {
      const on = (t, s = 'top 85%', end = 'top 35%') => ({
        trigger: t,
        start: s,
        end,
        scrub: 0.6,
      });

      gsap.to('.top .giant', {
        scale: 0.6,
        opacity: 0.15,
        transformOrigin: 'left center',
        ease: 'none',
        scrollTrigger: on('.top', 'top 10%', 'bottom top'),
      });
      gsap.from('.words span', {
        opacity: 0.1,
        y: 30,
        stagger: 0.1,
        scrollTrigger: on('.words'),
      });
      gsap.utils.toArray('.line').forEach((l) =>
        gsap.from(l, {
          xPercent: 18,
          opacity: 0,
          scrollTrigger: on(l, 'top 95%', 'top 65%'),
        })
      );
      gsap.utils.toArray('.cat i').forEach((l) =>
        gsap.from(l, {
          scaleX: 0,
          scrollTrigger: on(l, 'top 95%', 'top 55%'),
        })
      );

      const track = containerRef.current.querySelector('.track');
      const pin = containerRef.current.querySelector('.pin');
      if (track && pin) {
        const dist = () => Math.max(0, track.scrollWidth - pin.clientWidth);
        gsap.to(track, {
          x: () => -dist(),
          ease: 'none',
          scrollTrigger: {
            trigger: '.pin',
            start: 'top top',
            end: () => '+=' + dist(),
            pin: true,
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        });
      }
    }, containerRef);

    return () => ctx.revert();
  }, [month, transactions.length, currency]);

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
    <div className="ed" ref={containerRef}>
      <PageHeader title={greeting} extra={monthSelect} onAdd={onAdd} />

      <section className="top">
        <p className="say">Total balance</p>
        <strong className="giant">{formatMoney(totalBalance, currency)}</strong>
        <p>All time. Scroll to see {longMonth}.</p>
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
        <div className="line">
          <span>Invested</span>
          <b>{formatMoney(monthInvested, currency)}</b>
        </div>
        {numericCCLimit > 0 ? (
          <div className="line">
            <span>Credit card</span>
            <b className="out">
              {formatMoney(monthCCSpent, currency)} /{' '}
              {formatMoney(numericCCLimit, currency)}
            </b>
          </div>
        ) : null}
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

      <section className="pin">
        <h2>Spending, month by month</h2>
        <div className="track">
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
