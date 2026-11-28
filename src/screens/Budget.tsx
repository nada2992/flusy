import { useState } from 'react';
import { PieChart, Plus } from 'lucide-react';
import { useStore } from '../lib/store';
import { useNav } from '../App';
import { budgetState, daysLeftInMonth, monthTotals } from '../lib/calc';
import { addMonths, currentMonth, daysInMonth } from '../lib/format';
import { Progress } from '../components/Charts';
import { IconTile } from '../components/Icon';
import { Empty, MonthSwitcher, PageHeader } from '../components/UI';

export default function BudgetScreen() {
  const { data, t, money, catName } = useStore();
  const { open } = useNav();
  const [month, setMonth] = useState(currentMonth());
  const m = monthTotals(data, month);
  const overall = data.budgets.find(b => b.categoryId === null);
  const catBudgets = data.budgets.filter(b => b.categoryId !== null)
    .map(b => ({ b, spent: m.byCategory.get(b.categoryId!) || 0 }))
    .map(x => ({ ...x, s: budgetState(x.spent, x.b.limit) }))
    .sort((a, b) => b.s.pct - a.s.pct);
  const budgetedIds = new Set(catBudgets.map(x => x.b.categoryId));
  const unbudgeted = [...m.byCategory.entries()].filter(([id]) => !budgetedIds.has(id)).sort((a, b) => b[1] - a[1]);
  const os = overall ? budgetState(m.expense, overall.limit) : null;
  const dl = month > currentMonth() ? daysInMonth(month) : daysLeftInMonth(month);
  const tone = (st: string) => (st === 'over' ? 'neg' : st === 'near' ? 'warn' : 'accent') as 'neg' | 'warn' | 'accent';

  return (
    <>
      <PageHeader title={t('b.title')} right={<MonthSwitcher month={month} onChange={setMonth} max={addMonths(currentMonth(), 12)} />} />

      <section className="card">
        <div className="card-head"><h3>{t('b.overall')}</h3>{overall && <button className="link" onClick={() => open({ kind: 'budget', budget: overall })}>{t('common.edit')}</button>}</div>
        {overall && os ? (
          <>
            <div className="big-figure">
              <b className={os.state === 'over' ? 'neg' : ''}>{money(Math.abs(os.remaining))}</b>
              <span>{os.remaining >= 0 ? t('m.remaining') : t('b.over', { x: '' }).trim()}</span>
            </div>
            <Progress pct={os.pct} tone={tone(os.state)} height={10} />
            <div className="budget-foot">
              <span>{money(m.expense)} {t('common.of')} {money(overall.limit)}</span>
              <span>{Math.round(os.pct)}%</span>
            </div>
            {dl > 0 && os.remaining > 0 && <p className="hint">{t('b.perDay', { x: money(os.remaining / dl) })}</p>}
          </>
        ) : (
          <Empty icon={<PieChart size={26} />} title={t('b.none')} hint={t('b.noneHint')}
            action={<button className="btn primary small" onClick={() => open({ kind: 'budget', overall: true })}>{t('b.setOverall')}</button>} />
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h3>{t('b.byCategory')}</h3>
          <button className="link with-icon" onClick={() => open({ kind: 'budget' })}><Plus size={16} />{t('b.addCategory')}</button>
        </div>
        {catBudgets.length === 0 && <p className="muted small-pad">{t('b.noneHint')}</p>}
        {catBudgets.map(({ b, spent, s }) => {
          const c = data.categories.find(x => x.id === b.categoryId);
          return (
            <button key={b.id} className="budget-row" onClick={() => open({ kind: 'budget', budget: b })}>
              <IconTile name={c?.icon || 'package'} color={c?.color} size={38} />
              <span className="budget-body">
                <span className="budget-title"><b>{catName(c)}</b><span>{money(spent)} / {money(b.limit)}</span></span>
                <Progress pct={s.pct} tone={tone(s.state)} height={6} />
                <small className={s.state === 'over' ? 'neg' : s.state === 'near' ? 'warn' : 'muted'}>
                  {s.state === 'over' ? t('b.over', { x: money(-s.remaining) }) : s.state === 'near' ? t('b.near', { p: Math.round(s.pct) }) : t('b.left', { x: money(s.remaining) })}
                </small>
              </span>
            </button>
          );
        })}
      </section>

      {unbudgeted.length > 0 && (
        <section className="card">
          <div className="card-head"><h3>{t('b.unbudgeted')}</h3></div>
          {unbudgeted.map(([id, v]) => {
            const c = data.categories.find(x => x.id === id);
            return (
              <div key={id} className="row static">
                <IconTile name={c?.icon || 'package'} color={c?.color} size={36} />
                <span className="row-main"><b>{catName(c)}</b></span>
                <span className="row-amt">{money(v)}</span>
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}
