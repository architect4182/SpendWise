import { formatMoney, getMonthShortName } from '../utils/formatters';
import {
  getAvailableMonths,
  groupExpensesByCategory,
  sumByType,
  transactionsInMonth,
} from '../utils/analytics';

const shade = (i) => `color-mix(in srgb,var(--ink) ${90 - i * 12}%,var(--card))`;

export function IncomeExpenseBars({ transactions, currency }) {
  const ms = getAvailableMonths(transactions).slice(-6);
  if (!ms.length) {
    return <p className="m">No transactions yet.</p>;
  }

  const max = Math.max(
    1,
    ...ms.map((m) => {
      const a = transactionsInMonth(transactions, m);
      return Math.max(sumByType(a, 'INCOME'), sumByType(a, 'EXPENSE'));
    })
  );

  return (
    <>
      <svg viewBox="0 0 360 170">
        {ms.map((m, i) => {
          const a = transactionsInMonth(transactions, m);
          const inc = sumByType(a, 'INCOME');
          const exp = sumByType(a, 'EXPENSE');
          const hInc = (inc / max) * 140;
          const hExp = (exp / max) * 140;

          return (
            <g key={m}>
              <rect
                className="bar"
                x={i * 60 + 12}
                y={145 - hInc}
                width="16"
                height={hInc}
                rx="4"
                style={{ fill: 'var(--in)' }}
              >
                <title>{formatMoney(inc, currency)}</title>
              </rect>
              <rect
                className="bar"
                x={i * 60 + 31}
                y={145 - hExp}
                width="16"
                height={hExp}
                rx="4"
                style={{ fill: 'var(--out)' }}
              >
                <title>{formatMoney(exp, currency)}</title>
              </rect>
              <text
                x={i * 60 + 30}
                y="164"
                textAnchor="middle"
                fontSize="11"
                fill="currentColor"
              >
                {getMonthShortName(m)}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="m">Green is income, red is expenses</p>
    </>
  );
}

export function CategoryDonut({ transactions, expenseCategories, currency }) {
  const data = groupExpensesByCategory(transactions, expenseCategories);
  const total = data.reduce((s, x) => s + x[1], 0);

  if (!total) {
    return <p className="m">No expenses this month. Add one to see the breakdown.</p>;
  }

  let off = 0;
  const segments = data.map(([name, val], i) => {
    const p = (val / total) * 100;
    const seg = { name, val, p, offset: -off, color: shade(i) };
    off += p;
    return seg;
  });

  return (
    <>
      <svg viewBox="0 0 120 120" style={{ maxWidth: '170px', margin: 'auto' }}>
        {segments.map((seg) => (
          <circle
            key={seg.name}
            cx="60"
            cy="60"
            r="45"
            fill="none"
            strokeWidth="18"
            pathLength="100"
            strokeDasharray={`${Math.max(0, seg.p - 0.8)} ${100 - seg.p + 0.8}`}
            strokeDashoffset={seg.offset}
            transform="rotate(-90 60 60)"
            style={{ stroke: seg.color }}
          />
        ))}
      </svg>
      {segments.map((seg) => (
        <div className="leg" key={seg.name}>
          <span>
            <i style={{ background: seg.color }} />
            {seg.name}
          </span>
          <span>{formatMoney(seg.val, currency)}</span>
        </div>
      ))}
    </>
  );
}

export function TrendLineCard({ title, data, months, currency }) {
  if (!months.length) return null;
  const hi = Math.max(1, ...data);
  const lo = Math.min(0, ...data);
  const span = hi - lo || 1;
  const points = data
    .map(
      (y, i) =>
        `${10 + (i * 300) / Math.max(1, data.length - 1)},${120 - ((y - lo) / span) * 110}`
    )
    .join(' ');

  return (
    <div className="card">
      <h2>{title}</h2>
      <svg viewBox="0 0 320 130">
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          points={points}
        />
      </svg>
      <div className="leg m">
        <span>{getMonthShortName(months[0])}</span>
        <span>
          {getMonthShortName(months[months.length - 1])}:{' '}
          {formatMoney(data[data.length - 1], currency)}
        </span>
      </div>
    </div>
  );
}
