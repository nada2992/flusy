import { useMemo } from 'react';
import { Minus, Plus, Target } from 'lucide-react';
import { useStore } from '../lib/store';
import { useNav } from '../App';
import { goalsSaved, goalStats, monthTotals } from '../lib/calc';
import { purchaseNeed, simulate } from '../lib/plan';
import { currentMonth, dateLabel, monthLabel } from '../lib/format';
import type { SavingsGoal } from '../lib/types';
import { Progress } from '../components/Charts';
import { IconTile } from '../components/Icon';
import { Empty, PageHeader } from '../components/UI';

export default function Goals({ embedded }: { embedded?: boolean }) {
  const { data, t, money } = useStore();
  const { open } = useNav();
  const lang = data.settings.lang;
  const m = monthTotals(data, currentMonth());
  const pct = data.settings.savingsTarget;
  const suggested = (m.income * pct) / 100;
  const total = goalsSaved(data);
  // for an installment purchase, the money to collect is the down payment
  const need = (g: SavingsGoal) => purchaseNeed(g).need;
  const totalTarget = data.goals.reduce((s, g) => s + need(g), 0);
  const isDone = (g: SavingsGoal) => goalStats(g.saved, need(g)).done;
  const goals = [...data.goals].sort((a, b) => (isDone(a) === isDone(b) ? a.createdAt - b.createdAt : isDone(a) ? 1 : -1));
  const plan = useMemo(() => simulate(data), [data]);

  return (
    <>
      {!embedded && <PageHeader title={t('g.title')} />}

      <section className="hero compact">
        <div className="hero-top"><span>{t('g.totalSaved')}</span>{totalTarget > 0 && <span>{Math.round(Math.min(100, (total / totalTarget) * 100))}%</span>}</div>
        <div className="hero-amount">{money(total)}</div>
        {totalTarget > 0 && <Progress pct={(total / totalTarget) * 100} tone="pos" height={6} />}
        <div className="hero-split">
          <div><span>{t('g.suggest')}</span><b>{m.income > 0 ? money(suggested) : '—'}</b></div>
          <div><span>{t('m.savingsRate')}</span><b>{m.income > 0 ? `${Math.round(m.savingsRate)}%` : '—'}</b></div>
        </div>
      </section>

      {goals.length === 0 ? (
        <div className="card"><Empty icon={<Target size={26} />} title={t('g.none')} hint={t('g.noneHint')}
          action={<button className="btn primary small" onClick={() => open({ kind: 'goal' })}>{t('g.new')}</button>} /></div>
      ) : goals.map(g => {
        const pn = purchaseNeed(g);
        const s = goalStats(g.saved, pn.need, g.deadline);
        const planned = plan.goalReached[g.id];
        return (
          <section key={g.id} className="card goal">
            <button className="goal-head" onClick={() => open({ kind: 'goal', goal: g })}>
              <IconTile name={g.icon} color={g.color} size={44} />
              <span className="row-main">
                <b>{g.name}</b>
                <small>
                  {s.done ? t('g.done')
                    : g.deadline ? `${dateLabel(g.deadline, lang, true)} · ${s.daysLeft! > 0 ? t('g.daysLeft', { n: s.daysLeft! }) : t('g.overdue')}`
                    : g.target > 0 ? `${t('m.remaining')} ${money(s.remaining)}` : ''}
                </small>
              </span>
              {g.target > 0 && <span className="goal-pct" style={{ color: g.color }}>{Math.round(s.pct)}%</span>}
            </button>
            <div className="goal-amounts"><b>{money(g.saved)}</b>{pn.need > 0 && <span>{t('common.of')} {money(pn.need)}</span>}</div>
            {pn.need > 0 && <div className="progress" style={{ height: 8 }}><i style={{ width: `${s.pct}%`, background: g.color }} /></div>}
            {pn.installment > 0 && (
              <p className="goal-meta">{money(g.target)} · {t('g.purchaseSummary', { d: money(pn.need), x: money(pn.installment), n: pn.months })}</p>
            )}
            {!s.done && pn.need > 0 && (
              <p className="goal-meta strong">{planned && planned !== 'done' ? t('g.planned', { m: monthLabel(planned, lang) }) : t('g.plannedNever')}</p>
            )}
            {s.perMonth && <p className="hint">{t('g.perMonth', { x: money(s.perMonth) })}</p>}
            <div className="goal-actions">
              <button className="btn soft small" onClick={() => open({ kind: 'goalMoney', goal: g, amount: !s.done && suggested > 0 ? Math.min(suggested, s.remaining || suggested) : undefined })}><Plus size={16} />{t('g.addMoney')}</button>
              <button className="btn ghost small" onClick={() => open({ kind: 'goalMoney', goal: g, withdraw: true })} disabled={g.saved <= 0}><Minus size={16} />{t('g.withdraw')}</button>
            </div>
          </section>
        );
      })}
    </>
  );
}
