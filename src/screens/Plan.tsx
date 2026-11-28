import { useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowDownCircle, CalendarCheck, CalendarClock, CheckCircle2, Clock, Gift, PartyPopper, Plus, Settings2, ShoppingCart, Unlock,
} from 'lucide-react';
import { useStore } from '../lib/store';
import { useNav } from '../App';
import { estimateLiving, simulate, type Milestone, type MonthRow } from '../lib/plan';
import { debtLeft } from '../lib/calc';
import { currentMonth, dateLabel, daysInMonth, monthLabel, parseAmount, uid } from '../lib/format';
import { DualLine } from '../components/Charts';
import { Empty, MonthSwitcher } from '../components/UI';
import { AskClaudeLink } from '../components/AskClaude';

const C_DEBT = '#e07b39';
const C_SAVE = '#2f7d6d';

function monthsBetween(a: string, b: string) {
  return (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
}

export default function Plan() {
  const { data, t, money, setData, toast } = useStore();
  const { open } = useNav();
  const lang = data.settings.lang;
  const [delta, setDelta] = useState(0);
  const [saveInput, setSaveInput] = useState(data.plan.saveAmount != null ? String(data.plan.saveAmount) : '');
  const [showAll, setShowAll] = useState(false);
  const [flowYm, setFlowYm] = useState<string | null>(null);
  const [plan, base] = useMemo(() => [simulate(data, delta), delta ? simulate(data, 0) : null], [data, delta]);
  const p = data.plan;
  const first = plan.rows[0];
  const now = currentMonth();
  const flow = plan.rows.find(r => r.ym === flowYm) || first;
  const flowFree = flow.income - flow.commitments - flow.oneOffOut;
  const adv = plan.advice;
  const avgSpend = estimateLiving(data);
  const applySave = () => {
    const v = saveInput.trim() === '' ? null : Math.max(0, parseAmount(saveInput));
    setData(d => ({ ...d, plan: { ...d.plan, saveAmount: v } }));
    toast(t('common.saved'));
  };
  const useRecommended = () => { setSaveInput(''); setData(d => ({ ...d, plan: { ...d.plan, saveAmount: null } })); };
  const useAsBudget = () => {
    const limit = Math.round(first.living);
    setData(d => {
      const has = d.budgets.some(b => b.categoryId === null);
      return { ...d, budgets: has ? d.budgets.map(b => (b.categoryId === null ? { ...b, limit } : b)) : [...d.budgets, { id: uid(), categoryId: null, limit }] };
    });
    toast(t('p.budgetSet', { x: money(limit) }));
  };

  /* key months: anything happening, plus the first 3 */
  const lastEventIdx = plan.rows.reduce((acc, r, i) => (r.milestones.length ? i : acc), 2);
  const horizon = plan.rows.slice(0, Math.min(plan.rows.length, Math.max(12, lastEventIdx + 3)));
  const visible = showAll ? horizon : horizon.filter((r, i) => i < 3 || r.milestones.length > 0);

  const gainMonths = base && base.debtFreeYm && plan.debtFreeYm ? monthsBetween(plan.debtFreeYm, base.debtFreeYm) : null;
  const allDoneIdx = plan.rows.findIndex(r => r.debtRemaining <= 0.005 && data.goals.filter(g => g.target > 0).every(g => plan.goalReached[g.id] && plan.goalReached[g.id] !== null && (plan.goalReached[g.id] === 'done' || plan.goalReached[g.id]! <= r.ym)));

  const commitments = data.recurring.filter(r => r.active && r.type === 'expense').sort((a, b) => (a.endDate || '9999').localeCompare(b.endDate || '9999'));
  const fixedDebts = data.debts.filter(x => x.direction === 'owe' && x.monthlyPayment && debtLeft(x) > 0);

  if (plan.salary <= 0 && plan.freelance <= 0) {
    return (
      <div className="card">
        <Empty icon={<CalendarCheck size={26} />} title={t('p.empty')} hint={t('p.setupHint')}
          action={<button className="btn primary small" onClick={() => open({ kind: 'planSettings' })}>{t('p.setup')}</button>} />
      </div>
    );
  }

  return (
    <>
      {/* ---------- headline ---------- */}
      <section className="hero compact">
        <div className="hero-top"><span>{plan.totalDebt > 0 ? t('p.debtFree') : t('p.monthlySurplus')}</span><span>{t('p.startsFrom', { m: monthLabel(plan.start, lang) })}</span></div>
        {plan.totalDebt > 0 ? (
          plan.debtFreeYm ? (
            <>
              <div className="hero-amount">{monthLabel(plan.debtFreeYm, lang)}</div>
              <div className="hero-sub">{t('p.debtFreeIn', { n: monthsBetween(now, plan.debtFreeYm) })}</div>
            </>
          ) : <div className="hero-amount small">{t('p.notWithin')}</div>
        ) : (
          <>
            <div className="hero-amount">{money(first.surplus)}</div>
            <div className="hero-sub">{t('p.noDebts')}</div>
          </>
        )}
        <div className="hero-split">
          <div><span>{t('p.debtLeft')}</span><b>{money(plan.totalDebt)}</b></div>
          <div><span>{t('p.save')}</span><b>{money(plan.save)}</b></div>
        </div>
      </section>

      {/* ---------- warnings ---------- */}
      {(plan.firstDeficit || plan.shortfalls.length > 0) && (
        <section className="alerts">
          {plan.firstDeficit && <div className="alert neg"><AlertTriangle size={17} /><span>{t('p.warnDeficit', { m: monthLabel(plan.firstDeficit, lang) })}</span></div>}
          {plan.shortfalls.map(s => (
            <div key={s.id} className="alert warn"><Clock size={17} />
              <span>{t(s.kind === 'goal' ? 'p.shortGoal' : 'p.shortDebt', { name: s.name, x: money(s.perMonth), d: dateLabel(s.deadline, lang, true) })}
                {s.hours != null && <> · {t('p.hours', { n: s.hours })}</>}</span>
            </div>
          ))}
        </section>
      )}

      <AskClaudeLink variant="banner" question={t('c.askPlanPrompt')} />

      {/* ---------- monthly flow ---------- */}
      <section className="card">
        <div className="card-head"><h3>{t('p.monthlySurplus')}</h3>
          <button className="link with-icon" onClick={() => open({ kind: 'planSettings' })}><Settings2 size={15} />{t('p.setup')}</button></div>
        <div className="flow-month"><MonthSwitcher month={flow.ym} onChange={setFlowYm} min={plan.rows[0].ym} max={plan.rows[plan.rows.length - 1].ym} /></div>
        <div className="flow">
          <div><span>{t('p.salary')}{plan.salaryAuto && <em>{t('p.auto')}</em>}</span><b className="pos">+{money(plan.salary)}</b></div>
          {plan.freelance > 0 && <div><span>{t('p.freelance')}</span><b className="pos">+{money(plan.freelance)}</b></div>}
          {plan.extraIncome > 0 && <div><span>{t('p.extraWork')} <small>({delta}h × {money(plan.hourlyRate)})</small></span><b className="pos">+{money(plan.extraIncome)}</b></div>}
          {flow.oneOffIn > 0 && <div><span>{t('p.events')}</span><b className="pos">+{money(flow.oneOffIn)}</b></div>}
          <div><span>{t('p.commitments')}</span><b>−{money(flow.commitments)}</b></div>
          {flow.oneOffOut > 0 && <div><span>{t('p.events')}</span><b>−{money(flow.oneOffOut)}</b></div>}
          <div className="total"><span>{t('p.free')}</span><b className={flowFree < 0 ? 'neg' : ''}>{money(flowFree)}</b></div>
        </div>
        <div className="split-bar">
          <div className="save"><span>{t('p.save')}</span><b>{money(flow.surplus)}</b></div>
          <div className="spend"><span>{t('p.spend')}</span><b>{money(flow.living)}</b><small>{t('p.spendDay', { x: money(flow.living / daysInMonth(flow.ym)) })}</small></div>
        </div>
      </section>

      {/* ---------- save vs spend advice ---------- */}
      <section className="card">
        <div className="card-head"><h3>{t('p.adviceTitle')}</h3></div>
        <div className="advice-figure"><span>{t('p.recommended')}</span><b>{money(adv.recommended)}</b><small>{t('p.perMonth')}</small></div>
        <ul className="advice-why">
          <li>{t('p.whyFree', { x: money(adv.free) })}</li>
          <li>{t('p.whyPct', { p: adv.pct, x: money(adv.base) })}</li>
          {adv.deadlineNeed > 0 && <li>{t('p.whyDeadlines', { x: money(adv.deadlineNeed) })}</li>}
          {avgSpend > 0 && <li>{t('p.avgSpend', { x: money(avgSpend) })}</li>}
        </ul>
        {adv.short && <div className="alert warn" style={{ marginTop: 10 }}><AlertTriangle size={17} /><span>{t('p.tooMuch', { x: money(adv.deadlineNeed), y: money(adv.free) })}</span></div>}
        <div className="field" style={{ marginTop: 14 }}>
          <span className="field-label">{t('p.mySave')}</span>
          <div className="inline-input">
            <input inputMode="decimal" dir="ltr" value={saveInput} onChange={e => setSaveInput(e.target.value)} placeholder={String(adv.recommended)} />
            <button type="button" className="btn primary small" onClick={applySave}>{t('common.save')}</button>
          </div>
          <small className="muted">{plan.saveAuto ? t('p.usingRec') : <button type="button" className="link" onClick={useRecommended}>{t('p.useRec')}</button>}</small>
        </div>
        <button type="button" className="btn soft small" style={{ marginTop: 12 }} onClick={useAsBudget}>{t('p.setBudget', { x: money(Math.round(first.living)) })}</button>
      </section>

      {/* ---------- what if ---------- */}
      <section className="card">
        <div className="card-head"><h3>{t('p.whatIf')}</h3><b className="accent">{t('p.whatIfHours', { n: delta })}</b></div>
        {plan.hourlyRate > 0 ? (
          <>
            <input className="range" type="range" min={0} max={80} step={5} value={delta} onChange={e => setDelta(Number(e.target.value))} />
            <div className="budget-foot">
              <span>{t('p.whatIfIncome', { x: money(delta * plan.hourlyRate) })}</span>
              {delta > 0 && plan.totalDebt > 0 && (
                <span className={gainMonths ? 'pos' : ''}>{gainMonths ? t('p.whatIfGain', { n: gainMonths }) : t('p.whatIfSame')}</span>
              )}
            </div>
          </>
        ) : <p className="muted small-pad">{t('p.whatIfRate')}</p>}
      </section>

      {/* ---------- chart ---------- */}
      {(plan.totalDebt > 0 || horizon.some(r => r.goalsSaved > 0)) && (
        <section className="card">
          <div className="card-head"><h3>{t('p.chart')}</h3></div>
          <div className="chart-legend">
            <span><i style={{ background: C_DEBT }} />{t('p.debtLeft')}</span>
            <span><i style={{ background: C_SAVE }} />{t('p.saved')}</span>
          </div>
          <DualLine a={[plan.totalDebt, ...horizon.map(r => r.debtRemaining)]} b={[data.goals.reduce((s, g) => s + (g.target > 0 ? g.saved : 0), 0), ...horizon.map(r => r.goalsSaved)]}
            labels={[now, ...horizon.map(r => r.ym)].map(ym => monthLabel(ym, lang, true))} colors={[C_DEBT, C_SAVE]} />
        </section>
      )}

      {/* ---------- timeline ---------- */}
      <section className="card">
        <div className="card-head"><h3>{t('p.timeline')}</h3>
          <button className="link" onClick={() => setShowAll(!showAll)}>{showAll ? t('p.showLess') : t('p.showAll')}</button></div>
        <ol className="timeline">
          {visible.map(r => <TimelineRow key={r.ym} r={r} />)}
        </ol>
        {allDoneIdx >= 0 && (plan.totalDebt > 0 || data.goals.some(g => g.target > 0)) && (
          <div className="done-banner"><PartyPopper size={18} />{t('p.allDone', { m: monthLabel(plan.rows[allDoneIdx].ym, lang) })}</div>
        )}
      </section>

      {/* ---------- commitments ---------- */}
      <section className="card">
        <div className="card-head"><h3>{t('p.commitmentsList')}</h3>
          <button className="link with-icon" onClick={() => open({ kind: 'recurring' })}><Plus size={15} />{t('p.addCommitment')}</button></div>
        {commitments.length === 0 && fixedDebts.length === 0 && <p className="muted small-pad">{t('r.noneHint')}</p>}
        {commitments.map(r => (
          <button key={r.id} className="row" onClick={() => open({ kind: 'recurring', item: r })}>
            <span className="tile" style={{ width: 38, height: 38 }}><CalendarClock size={18} strokeWidth={1.75} /></span>
            <span className="row-main"><b>{r.name}{r.isGameya && <span className="tag">{lang === 'ar' ? 'جمعية' : 'Gameya'}</span>}</b>
              <small>{r.endDate ? t('p.endsOn', { d: dateLabel(r.endDate, lang, true) }) : t('p.noEnd')}{r.isGameya && r.payoutDate ? ` · ${t('r.payout', { d: dateLabel(r.payoutDate, lang, true) })}` : ''}</small></span>
            <span className="row-amt">{money(r.amount)}</span>
          </button>
        ))}
        {fixedDebts.map(x => (
          <button key={x.id} className="row" onClick={() => open({ kind: 'debt', debt: x })}>
            <span className="avatar-letter" style={{ width: 38, height: 38 }}>{x.person.charAt(0).toUpperCase()}</span>
            <span className="row-main"><b>{x.person}</b><small>{t('d.leftOf', { x: money(debtLeft(x)), y: money(x.amount) })}</small></span>
            <span className="row-amt">{money(x.monthlyPayment!)}</span>
          </button>
        ))}
      </section>

      {/* ---------- one-offs ---------- */}
      <section className="card">
        <div className="card-head"><h3>{t('p.events')}</h3>
          <button className="link with-icon" onClick={() => open({ kind: 'planEvent' })}><Plus size={15} />{t('common.add')}</button></div>
        {p.events.length === 0 && <p className="muted small-pad">{t('p.eventsHint')}</p>}
        {[...p.events].sort((a, b) => a.date.localeCompare(b.date)).map(e => (
          <button key={e.id} className="row" onClick={() => open({ kind: 'planEvent', event: e })}>
            <span className="tile" style={{ width: 38, height: 38 }}>{e.type === 'income' ? <Gift size={18} strokeWidth={1.75} /> : <ArrowDownCircle size={18} strokeWidth={1.75} />}</span>
            <span className="row-main"><b>{e.name}</b><small>{dateLabel(e.date, lang, true)}</small></span>
            <span className={`row-amt ${e.type === 'income' ? 'pos' : ''}`}>{e.type === 'income' ? '+' : '−'}{money(e.amount)}</span>
          </button>
        ))}
        <p className="note" style={{ margin: '8px 0 0' }}>{t('p.owedBack')}</p>
      </section>
    </>
  );
}

function TimelineRow({ r }: { r: MonthRow }) {
  const { data, t, money } = useStore();
  const lang = data.settings.lang;
  const label = (m: Milestone) => {
    switch (m.kind) {
      case 'debtPaid': return { icon: <CheckCircle2 size={15} />, cls: 'pos', text: t('p.ms.debtPaid', { name: m.name }) };
      case 'goalReached': return {
        icon: m.purchase ? <ShoppingCart size={15} /> : <PartyPopper size={15} />, cls: 'pos',
        text: (m.purchase ? t('p.ms.purchase', { name: m.name }) : t('p.ms.goal', { name: m.name })) + (m.installment ? ` — ${t('p.ms.purchaseInst', { x: money(m.installment), n: m.months! })}` : ''),
      };
      case 'commitmentEnds': return { icon: <Unlock size={15} />, cls: 'accent', text: t('p.ms.commitmentEnds', { name: m.name, x: money(m.amount) }) };
      case 'installmentEnds': return { icon: <Unlock size={15} />, cls: 'accent', text: t('p.ms.installmentEnds', { name: m.name, x: money(m.amount) }) };
      case 'payout': return { icon: <Gift size={15} />, cls: 'pos', text: t('p.ms.payout', { name: m.name, x: money(m.amount) }) };
      case 'event': return { icon: <Gift size={15} />, cls: m.type === 'income' ? 'pos' : '', text: t(m.type === 'income' ? 'p.ms.in' : 'p.ms.out', { name: m.name, x: money(m.amount) }) };
      case 'deficit': return { icon: <AlertTriangle size={15} />, cls: 'neg', text: t('p.ms.deficit', { x: money(m.amount) }) + (m.hours != null ? ` — ${t('p.ms.deficitHours', { n: m.hours })}` : '') };
    }
  };
  const hasWin = r.milestones.some(m => m.kind === 'debtPaid' || m.kind === 'goalReached');
  const bad = r.cash < 0;
  return (
    <li className={`tl ${hasWin ? 'win' : ''} ${bad ? 'bad' : ''}`}>
      <div className="tl-dot" />
      <div className="tl-body">
        <div className="tl-head">
          <b>{monthLabel(r.ym, lang)}</b>
          <span className={r.surplus < 0 ? 'neg' : 'muted'}>{t('p.surplus')} {money(r.surplus)}</span>
        </div>
        {(r.toDebts > 0 || r.toGoals > 0) && (
          <div className="tl-alloc">
            {r.toDebts > 0 && <span><i style={{ background: C_DEBT }} />{t('p.toDebts')} {money(r.toDebts)}</span>}
            {r.toGoals > 0 && <span><i style={{ background: C_SAVE }} />{t('p.toGoals')} {money(r.toGoals)}</span>}
          </div>
        )}
        {r.milestones.map((m, i) => {
          const l = label(m);
          return <div key={i} className={`tl-ms ${l.cls}`}>{l.icon}<span>{l.text}</span></div>;
        })}
      </div>
    </li>
  );
}

