import CompanyLogo from './CompanyLogo';
import { formatMoney, getMonthShortName } from '../utils/formatters';
import { isCreditCardTx } from '../utils/analytics';

export default function TransactionRow({
  tx,
  currency,
  showActions = false,
  onEdit,
  onDelete,
}) {
  const day = Number(tx.date.slice(8));
  const monthLabel = getMonthShortName(tx.date.slice(0, 7));

  return (
    <div className={`row${showActions ? '' : ' no-act'}`}>
      <span>
        {day} {monthLabel}
      </span>
      <span>
        <CompanyLogo
          name={tx.title}
          size={32}
          borderRadius={10}
          style={{ marginRight: 12 }}
          fallback={<em>{tx.cat.charAt(0)}</em>}
        />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {tx.title}
        </span>
      </span>
      <span className="m">
        {tx.cat}
        {isCreditCardTx(tx) ? ' · CC' : ''}
      </span>
      <span className={tx.type === 'INCOME' ? 'in' : 'out'}>
        {tx.type === 'INCOME' ? '+' : '−\u2009'}
        {formatMoney(tx.amount, currency)}
      </span>
      {showActions ? (
        <span>
          <button type="button" onClick={() => onEdit(tx)}>
            Edit
          </button>
          <button type="button" onClick={() => onDelete(tx)}>
            Delete
          </button>
        </span>
      ) : null}
    </div>
  );
}
