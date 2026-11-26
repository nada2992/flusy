import { ArrowLeftRight } from 'lucide-react';
import { useStore } from '../lib/store';
import type { Transaction } from '../lib/types';
import { dateLabel, today, toISO } from '../lib/format';
import { IconTile } from './Icon';

export function relDay(date: string, lang: 'en' | 'ar', t: ReturnType<typeof useStore>['t']) {
  if (date === today()) return t('common.today');
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (date === toISO(y)) return t('common.yesterday');
  return dateLabel(date, lang);
}

export function TxRow({ tx, onClick, showDate = true }: { tx: Transaction; onClick?: () => void; showDate?: boolean }) {
  const { data, t, money, catName } = useStore();
  const lang = data.settings.lang;
  const acc = (id?: string) => data.accounts.find(a => a.id === id)?.name || '—';

  if (tx.type === 'transfer') {
    return (
      <button className="row" onClick={onClick}>
        <span className="tile" style={{ width: 40, height: 40 }}><ArrowLeftRight size={19} strokeWidth={1.75} /></span>
        <span className="row-main">
          <b>{tx.note || t('m.transfer')}</b>
          <small>{acc(tx.accountId)} → {acc(tx.toAccountId)}{showDate && ` · ${relDay(tx.date, lang, t)}`}</small>
        </span>
        <span className="row-amt muted-amt">{money(tx.amount)}</span>
      </button>
    );
  }
  const cat = data.categories.find(c => c.id === tx.categoryId);
  const isIn = tx.type === 'income';
  return (
    <button className="row" onClick={onClick}>
      <IconTile name={cat?.icon || 'package'} color={cat?.color} />
      <span className="row-main">
        <b>{tx.note || catName(cat)}</b>
        <small>{tx.note ? catName(cat) : acc(tx.accountId)}{showDate && ` · ${relDay(tx.date, lang, t)}`}</small>
      </span>
      <span className={`row-amt ${isIn ? 'pos' : ''}`}>{money(isIn ? tx.amount : -tx.amount, { sign: true })}</span>
    </button>
  );
}
