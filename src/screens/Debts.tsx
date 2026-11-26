import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Check, HandCoins } from 'lucide-react';
import { useStore } from '../lib/store';
import { useNav } from '../App';
import { debtLeft, debtTotals } from '../lib/calc';
import { dateLabel, today, toISO } from '../lib/format';
import { Progress } from '../components/Charts';
import { Empty, PageHeader, Segmented } from '../components/UI';

export default function Debts({ back }: { back: () => void }) {
  const { data, t, money } = useStore();
  const { open } = useNav();
  const [dir, setDir] = useState<'owe' | 'owed'>('owe');
  const lang = data.settings.lang;
  const tot = debtTotals(data);
  const list = data.debts.filter(x => x.direction === dir)
    .sort((a, b) => Number(debtLeft(a) === 0) - Number(debtLeft(b) === 0) || (a.dueDate || '9').localeCompare(b.dueDate || '9'));

  return (
    <>
      <PageHeader title={t('d.title')} back={back} />
      <section className="hero compact">
        <div className="hero-top"><span>{tot.net >= 0 ? t('d.netOwed') : t('d.netOwe')}</span></div>
        <div className="hero-amount">{money(Math.abs(tot.net))}</div>
        <div className="hero-split">
          <div><span><ArrowUpRight size={14} /> {t('d.iOwe')}</span><b>{money(tot.owe)}</b></div>
          <div><span><ArrowDownLeft size={14} /> {t('d.owedToMe')}</span><b>{money(tot.owed)}</b></div>
        </div>
      </section>

      <Segmented<'owe' | 'owed'> value={dir} onChange={setDir} options={[['owe', t('d.iOwe')], ['owed', t('d.owedToMe')]]} />

      {list.length === 0 ? (
        <div className="card"><Empty icon={<HandCoins size={26} />} title={t('d.none')}
          action={<button className="btn primary small" onClick={() => open({ kind: 'debt', direction: dir })}>{t('d.new')}</button>} /></div>
      ) : (
        <section className="card flush">
          {list.map(x => {
            const left = debtLeft(x);
            const late = left > 0 && x.dueDate && x.dueDate < today();
            return (
              <div key={x.id} className={`row debt ${left === 0 ? 'dim' : ''}`}>
                <button className="row-click" onClick={() => open({ kind: 'debt', debt: x })}>
                  <span className="avatar-letter">{x.person.trim().charAt(0).toUpperCase()}</span>
                  <span className="row-main">
                    <b>{x.person}{left === 0 && <span className="tag pos">{t('d.settled')}</span>}{late && <span className="tag neg">{t('d.overdue')}</span>}</b>
                    <small>{[x.note, x.dueDate && left > 0 ? t('d.due', { d: dateLabel(x.dueDate, lang) }) : ''].filter(Boolean).join(' · ') || dateLabel(toISO(new Date(x.createdAt)), lang)}</small>
                    {x.paid > 0 && left > 0 && <Progress pct={(x.paid / x.amount) * 100} tone="pos" height={4} />}
                  </span>
                  <span className={`row-amt ${dir === 'owe' ? 'neg' : 'pos'}`}>{money(left || x.amount)}</span>
                </button>
                {left > 0 && <button className="pay-btn" onClick={() => open({ kind: 'debtPay', debt: x })} aria-label={t('d.record')}><Check size={18} /></button>}
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}
