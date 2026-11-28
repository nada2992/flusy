import { useState } from 'react';
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, CalendarClock, Eye, EyeOff, MessageCircle, Receipt, User } from 'lucide-react';
import { useStore } from '../lib/store';
import { useNav } from '../App';
import { budgetState, daysLeftInMonth, daysUntil, debtTotals, goalsSaved, monthTotals, totalBalance } from '../lib/calc';
import { addMonths, currentMonth, daysInMonth, today } from '../lib/format';
import { Donut, Progress } from '../components/Charts';
import { TxRow } from '../components/TxRow';
import { Empty, MonthSwitcher } from '../components/UI';
import type { TKey } from '../lib/i18n';

export default function Home() {
  const { data, t, money, catName, setSettings } = useStore();
  const { go, open, ask } = useNav();
  const ym = currentMonth();
  const m = monthTotals(data, ym);
  /* the budget card can look at other months */
  const [bm, setBm] = useState(ym);
  const bmT = bm === ym ? m : monthTotals(data, bm);
  const balance = totalBalance(data);
  const hide = data.settings.hideBalance;
  const mask = (s: string) => (hide ? '••••••' : s);

  const h = new Date().getHours();
  const greet: TKey = h < 12 ? 'greet.morning' : h < 17 ? 'greet.afternoon' : 'greet.evening';

  /* budget */
  const overall = data.budgets.find(b => b.categoryId === null);
  const bs = overall ? budgetState(bmT.expense, overall.limit) : null;
  const curBs = overall ? budgetState(m.expense, overall.limit) : null;
  const dl = bm > ym ? daysInMonth(bm) : daysLeftInMonth(bm);

  /* alerts: overspending, due payments, overdue debts */
  const alerts: { tone: 'neg' | 'warn'; text: string; onClick: () => void }[] = [];
  if (curBs && curBs.state !== 'ok') alerts.push({ tone: curBs.state === 'over' ? 'neg' : 'warn', text: t('b.alertOverall', { p: Math.round(curBs.pct) }), onClick: () => go('budget') });
  for (const b of data.budgets) {
    if (b.categoryId === null) continue;
    const spent = m.byCategory.get(b.categoryId) || 0;
    const s = budgetState(spent, b.limit);
    const c = data.categories.find(x => x.id === b.categoryId);
    if (s.state === 'over') alerts.push({ tone: 'neg', text: t('b.alertOver', { c: catName(c), x: money(-s.remaining) }), onClick: () => go('budget') });
    else if (s.state === 'near') alerts.push({ tone: 'warn', text: t('b.alertNear', { c: catName(c), p: Math.round(s.pct) }), onClick: () => go('budget') });
  }
  const upcoming = data.recurring.filter(r => r.active && daysUntil(r) <= 5).sort((a, b) => a.nextDue.localeCompare(b.nextDue));
  const lateDebts = data.debts.filter(x => x.direction === 'owe' && x.dueDate && x.dueDate < today() && x.amount > x.paid);
  for (const x of lateDebts) alerts.push({ tone: 'neg', text: `${t('d.overdue')}: ${x.person} — ${money(x.amount - x.paid)}`, onClick: () => go('more', 'debts') });

  /* savings */
  const target = (m.income * data.settings.savingsTarget) / 100;
  const debts = debtTotals(data);

  /* chart */
  const slices = [...m.byCategory.entries()].sort((a, b) => b[1] - a[1]).map(([id, v]) => {
    const c = data.categories.find(x => x.id === id);
    return { id, value: v, label: catName(c), color: c?.color || '#6b7280' };
  });
  const top = slices.slice(0, 5);
  const rest = slices.slice(5).reduce((s, x) => s + x.value, 0);
  if (rest > 0) top.push({ id: 'rest', value: rest, label: t('cat.other'), color: '#9ca3af' });

  const recent = [...data.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 5);

  return (
    <>
      <header className="home-head">
        <div>
          <small>{t(greet)}</small>
          <h1>{data.settings.name ? t('greet.welcomeName', { name: data.settings.name }) : t('greet.welcome')}</h1>
        </div>
        <div className="head-actions">
          <button className="avatar ai" onClick={() => ask()} aria-label={t('c.ask')}><MessageCircle size={19} /></button>
          <button className="avatar" onClick={() => go('more', 'settings')} aria-label={t('s.title')}><User size={20} /></button>
        </div>
      </header>

      <section className="hero">
        <div className="hero-top">
          <span>{t('m.totalBalance')}</span>
          <button onClick={() => setSettings({ hideBalance: !hide })} aria-label="toggle">{hide ? <EyeOff size={18} /> : <Eye size={18} />}</button>
        </div>
        <div className="hero-amount">{mask(money(balance, { decimals: true }))}</div>
        <div className="hero-split">
          <div>
            <span><ArrowDownLeft size={14} /> {t('m.income')}</span>
            <b>{mask(money(m.income))}</b>
          </div>
          <div>
            <span><ArrowUpRight size={14} /> {t('m.expenses')}</span>
            <b>{mask(money(m.expense))}</b>
          </div>
        </div>
      </section>

      {alerts.length > 0 && (
        <section className="alerts">
          {alerts.slice(0, 3).map((a, i) => (
            <button key={i} className={`alert ${a.tone}`} onClick={a.onClick}><AlertTriangle size={17} /><span>{a.text}</span></button>
          ))}
        </section>
      )}

      <section className="card">
        <div className="card-head">
          <h3>{t('m.monthlyBudget')}</h3>
          <MonthSwitcher month={bm} onChange={setBm} max={addMonths(ym, 12)} />
        </div>
        {overall && bs ? (
          <>
            <div className="budget-line">
              <b className={bs.state === 'over' ? 'neg' : ''}>{money(bmT.expense)}</b>
              <span className="muted">{t('common.of')} {money(overall.limit)}</span>
            </div>
            <Progress pct={bs.pct} tone={bs.state === 'over' ? 'neg' : bs.state === 'near' ? 'warn' : 'accent'} />
            <div className="budget-foot">
              <span>{bs.remaining >= 0 ? t('b.left', { x: money(bs.remaining) }) : t('b.over', { x: money(-bs.remaining) })}</span>
              <span>{Math.round(bs.pct)}% {t('m.used')}</span>
            </div>
            {dl > 0 && bs.remaining > 0 && <p className="hint">{t('b.perDay', { x: money(bs.remaining / dl) })}</p>}
          </>
        ) : (
          <div className="inline-empty">
            <span className="muted">{t('b.noneHint')}</span>
            <button className="btn small" onClick={() => open({ kind: 'budget', overall: true })}>{t('b.setOverall')}</button>
          </div>
        )}
      </section>

      <section className="stats-3">
        <button className="stat" onClick={() => go('goals')}>
          <span>{t('m.savingsRate')}</span>
          <b className={m.savingsRate < 0 ? 'neg' : ''}>{m.income > 0 ? `${Math.round(m.savingsRate)}%` : '—'}</b>
          <small>{t('m.netThisMonth')}: {money(m.net)}</small>
        </button>
        <button className="stat" onClick={() => go('goals')}>
          <span>{t('g.totalSaved')}</span>
          <b>{money(goalsSaved(data))}</b>
          <small>{target > 0 ? `${t('g.suggest')}: ${money(target)}` : `${data.goals.length} ${t('nav.goals')}`}</small>
        </button>
        <button className="stat" onClick={() => go('more', 'debts')}>
          <span>{t('d.title')}</span>
          <b className={debts.net < 0 ? 'neg' : debts.net > 0 ? 'pos' : ''}>{money(debts.net)}</b>
          <small>{t('d.iOwe')} {money(debts.owe)} · {t('d.owedToMe')} {money(debts.owed)}</small>
        </button>
      </section>

      {upcoming.length > 0 && (
        <section className="card">
          <div className="card-head"><h3>{t('m.upcoming')}</h3><button className="link" onClick={() => go('more', 'recurring')}>{t('common.seeAll')}</button></div>
          {upcoming.slice(0, 3).map(r => {
            const d = daysUntil(r);
            return (
              <button key={r.id} className="row" onClick={() => go('more', 'recurring')}>
                <span className={`tile ${d < 0 ? 'neg-tile' : ''}`} style={{ width: 40, height: 40 }}><CalendarClock size={19} strokeWidth={1.75} /></span>
                <span className="row-main"><b>{r.name}</b>
                  <small className={d < 0 ? 'neg' : ''}>{d < 0 ? t('r.overdue', { n: -d }) : d === 0 ? t('r.dueToday') : d === 1 ? t('r.dueTomorrow') : t('r.dueIn', { n: d })}</small></span>
                <span className="row-amt">{money(r.amount)}</span>
              </button>
            );
          })}
        </section>
      )}

      {slices.length > 0 && (
        <section className="card">
          <div className="card-head"><h3>{t('m.spendingChart')}</h3><button className="link" onClick={() => go('more', 'analytics')}>{t('a.title')}</button></div>
          <div className="donut-wrap">
            <Donut slices={top} center={<><small>{t('m.expenses')}</small><b>{money(m.expense)}</b></>} />
            <ul className="legend">
              {top.map(s => (
                <li key={s.id}><i style={{ background: s.color }} /><span>{s.label}</span><b>{Math.round((s.value / m.expense) * 100)}%</b></li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="card">
        <div className="card-head"><h3>{t('m.recent')}</h3>{data.transactions.length > 5 && <button className="link" onClick={() => go('activity')}>{t('common.seeAll')}</button>}</div>
        {recent.length ? recent.map(tx => <TxRow key={tx.id} tx={tx} onClick={() => open({ kind: 'tx', tx })} />)
          : <Empty icon={<Receipt size={26} />} title={t('m.noTx')} hint={t('m.noTxHint')} />}
      </section>
    </>
  );
}
