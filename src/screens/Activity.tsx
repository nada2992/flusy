import { useMemo, useState } from 'react';
import { MessageSquareText, Receipt, Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { useNav } from '../App';
import { currentMonth, monthKey } from '../lib/format';
import { monthTotals } from '../lib/calc';
import { TxRow, relDay } from '../components/TxRow';
import { Empty, MonthSwitcher, PageHeader, Segmented } from '../components/UI';
import type { TxType } from '../lib/types';

export default function Activity() {
  const { data, t, money, catName } = useStore();
  const { open } = useNav();
  const [month, setMonth] = useState(currentMonth());
  const [type, setType] = useState<'all' | TxType>('all');
  const [q, setQ] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [cat, setCat] = useState('');
  const [acc, setAcc] = useState('');
  const lang = data.settings.lang;
  const m = monthTotals(data, month);

  const list = useMemo(() => {
    const query = q.trim().toLowerCase();
    return data.transactions
      .filter(x => (query ? true : monthKey(x.date) === month)) // search covers all months
      .filter(x => type === 'all' || x.type === type)
      .filter(x => !cat || x.categoryId === cat)
      .filter(x => !acc || x.accountId === acc || x.toAccountId === acc)
      .filter(x => {
        if (!query) return true;
        const c = data.categories.find(c => c.id === x.categoryId);
        const a = data.accounts.find(a => a.id === x.accountId);
        return [x.note, catName(c), a?.name, String(x.amount)].some(s => s && s.toLowerCase().includes(query));
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  }, [data, month, type, q, cat, acc, catName]);

  const groups = useMemo(() => {
    const g: { date: string; items: typeof list; net: number }[] = [];
    for (const x of list) {
      let last = g[g.length - 1];
      if (!last || last.date !== x.date) { last = { date: x.date, items: [], net: 0 }; g.push(last); }
      last.items.push(x);
      last.net += x.type === 'income' ? x.amount : x.type === 'expense' ? -x.amount : 0;
    }
    return g;
  }, [list]);

  const filtersOn = !!cat || !!acc;

  return (
    <>
      <PageHeader title={t('nav.activity')} right={<div className="head-actions">
        <button className="icon-btn" onClick={() => open({ kind: 'sms' })} aria-label={t('sms.title')} title={t('sms.title')}><MessageSquareText size={18} /></button>
        <MonthSwitcher month={month} onChange={setMonth} /></div>} />

      <div className="summary-row">
        <div><span>{t('m.income')}</span><b className="pos">{money(m.income)}</b></div>
        <div><span>{t('m.expenses')}</span><b>{money(m.expense)}</b></div>
        <div><span>{t('m.netThisMonth')}</span><b className={m.net < 0 ? 'neg' : ''}>{money(m.net)}</b></div>
      </div>

      <div className="search">
        <Search size={18} />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder={t('tx.searchPh')} />
        {q && <button onClick={() => setQ('')} aria-label="clear"><X size={16} /></button>}
        <button className={`filter-btn ${filtersOn ? 'on' : ''}`} onClick={() => setShowFilters(!showFilters)} aria-label="filters"><SlidersHorizontal size={18} /></button>
      </div>

      {showFilters && (
        <div className="filters grid-2">
          <select value={cat} onChange={e => setCat(e.target.value)}>
            <option value="">{t('tx.category')}: {t('common.all')}</option>
            {data.categories.map(c => <option key={c.id} value={c.id}>{catName(c)}</option>)}
          </select>
          <select value={acc} onChange={e => setAcc(e.target.value)}>
            <option value="">{t('tx.account')}: {t('common.all')}</option>
            {data.accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
      )}

      <Segmented<'all' | TxType> value={type} onChange={setType}
        options={[['all', t('common.all')], ['expense', t('m.expenses')], ['income', t('m.income')], ['transfer', t('m.transfer')]]} />

      {groups.length ? groups.map(g => (
        <section key={g.date} className="day-group">
          <div className="day-head"><span>{relDay(g.date, lang, t)}</span><span className={g.net > 0 ? 'pos' : ''}>{money(g.net, { sign: true })}</span></div>
          <div className="card flush">{g.items.map(x => <TxRow key={x.id} tx={x} showDate={false} onClick={() => open({ kind: 'tx', tx: x })} />)}</div>
        </section>
      )) : (
        <div className="card"><Empty icon={<Receipt size={26} />} title={q || filtersOn ? t('tx.noResults') : t('m.noTx')} hint={q || filtersOn ? undefined : t('m.noTxHint')} /></div>
      )}
    </>
  );
}
