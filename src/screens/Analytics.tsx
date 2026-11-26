import { useState } from 'react';
import { BarChart3, TrendingDown, TrendingUp } from 'lucide-react';
import { useStore } from '../lib/store';
import { dailyCumulative, daysLeftInMonth, monthSeries, monthTotals } from '../lib/calc';
import { addMonths, currentMonth, daysInMonth, monthLabel } from '../lib/format';
import { BarsCompare, Donut, TrendLine } from '../components/Charts';
import { IconTile } from '../components/Icon';
import { Empty, MonthSwitcher, PageHeader } from '../components/UI';

const C_INCOME = '#2f7d6d';
const C_EXPENSE = '#e07b39';

export default function Analytics({ back }: { back: () => void }) {
  const { data, t, money, catName } = useStore();
  const lang = data.settings.lang;
  const [month, setMonth] = useState(currentMonth());
  const m = monthTotals(data, month);
  const prev = monthTotals(data, addMonths(month, -1));
  const series = monthSeries(data, month, 6);
  const isCurrent = month === currentMonth();
  const daysElapsed = isCurrent ? daysInMonth(month) - daysLeftInMonth(month) + 1 : daysInMonth(month);
  const avgDaily = m.expense / Math.max(1, daysElapsed);
  const change = prev.expense > 0 ? ((m.expense - prev.expense) / prev.expense) * 100 : null;

  const cats = [...m.byCategory.entries()].sort((a, b) => b[1] - a[1]).map(([id, v]) => {
    const c = data.categories.find(x => x.id === id);
    return { id, value: v, label: catName(c), color: c?.color || '#6b7280', icon: c?.icon || 'package', prev: prev.byCategory.get(id) || 0 };
  });

  const compact = (n: number) => money(n);
  const hasData = series.some(s => s.income || s.expense);

  return (
    <>
      <PageHeader title={t('a.title')} back={back} right={<MonthSwitcher month={month} onChange={setMonth} />} />

      <div className="kpis">
        <div className="kpi"><span>{t('m.income')}</span><b>{money(m.income)}</b></div>
        <div className="kpi"><span>{t('m.expenses')}</span><b>{money(m.expense)}</b>
          {change !== null && (
            <small className={change > 0 ? 'neg' : 'pos'}>{change > 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />} {Math.abs(Math.round(change))}% {t('a.vsLast')}</small>
          )}
        </div>
        <div className="kpi"><span>{t('m.savingsRate')}</span><b className={m.savingsRate < 0 ? 'neg' : ''}>{m.income > 0 ? `${Math.round(m.savingsRate)}%` : '—'}</b></div>
        <div className="kpi"><span>{t('a.avgDaily')}</span><b>{money(avgDaily)}</b></div>
      </div>

      {!hasData ? (
        <div className="card"><Empty icon={<BarChart3 size={26} />} title={t('a.noData')} /></div>
      ) : (
        <>
          <section className="card">
            <div className="card-head"><h3>{t('a.incomeVsExpense')}</h3><span className="muted">{t('a.last6')}</span></div>
            <div className="chart-legend">
              <span><i style={{ background: C_INCOME }} />{t('m.income')}</span>
              <span><i style={{ background: C_EXPENSE }} />{t('m.expenses')}</span>
            </div>
            <BarsCompare data={series.map(s => ({ a: s.income, b: s.expense }))} labels={series.map(s => monthLabel(s.ym, lang, true))}
              colors={[C_INCOME, C_EXPENSE]} format={compact} />
          </section>

          <section className="card">
            <div className="card-head"><h3>{t('a.trend')}</h3></div>
            <div className="chart-legend">
              <span><i style={{ background: C_EXPENSE }} />{monthLabel(month, lang)}</span>
              <span><i className="dashed" style={{ borderColor: '#9ca3af' }} />{monthLabel(addMonths(month, -1), lang)}</span>
            </div>
            <TrendLine current={dailyCumulative(data, month)} previous={dailyCumulative(data, addMonths(month, -1))}
              todayIndex={daysElapsed - 1} colors={[C_EXPENSE, '#9ca3af']} />
          </section>

          {cats.length > 0 && (
            <section className="card">
              <div className="card-head"><h3>{t('a.breakdown')}</h3></div>
              <div className="donut-wrap center">
                <Donut slices={cats} size={168} thickness={20} center={<><small>{t('a.topCategory')}</small><b className="ellipsis">{cats[0].label}</b></>} />
              </div>
              {cats.map(c => {
                const diff = c.prev > 0 ? ((c.value - c.prev) / c.prev) * 100 : null;
                return (
                  <div key={c.id} className="row static">
                    <IconTile name={c.icon} color={c.color} size={36} />
                    <span className="row-main">
                      <b>{c.label}</b>
                      <small>{Math.round((c.value / m.expense) * 100)}%{diff !== null && <span className={diff > 0 ? 'neg' : 'pos'}> · {diff > 0 ? '↑' : '↓'}{Math.abs(Math.round(diff))}%</span>}</small>
                    </span>
                    <span className="row-amt">{money(c.value)}</span>
                  </div>
                );
              })}
            </section>
          )}
        </>
      )}
    </>
  );
}
