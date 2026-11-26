import { CalendarClock, Check } from 'lucide-react';
import { useStore } from '../lib/store';
import { useNav } from '../App';
import { daysUntil, monthlyEquivalent } from '../lib/calc';
import { dateLabel } from '../lib/format';
import { IconTile } from '../components/Icon';
import { Empty, PageHeader } from '../components/UI';
import { useMarkRecurringPaid } from '../components/Forms';

export default function Recurring({ back }: { back: () => void }) {
  const { data, t, money, catName } = useStore();
  const { open } = useNav();
  const markPaid = useMarkRecurringPaid();
  const lang = data.settings.lang;
  const items = [...data.recurring].sort((a, b) => Number(b.active) - Number(a.active) || a.nextDue.localeCompare(b.nextDue));
  const monthlyOut = data.recurring.filter(r => r.active && r.type === 'expense').reduce((s, r) => s + monthlyEquivalent(r), 0);
  const monthlyIn = data.recurring.filter(r => r.active && r.type === 'income').reduce((s, r) => s + monthlyEquivalent(r), 0);

  const dueText = (d: number) => (d < 0 ? t('r.overdue', { n: -d }) : d === 0 ? t('r.dueToday') : d === 1 ? t('r.dueTomorrow') : t('r.dueIn', { n: d }));

  return (
    <>
      <PageHeader title={t('r.title')} back={back} />
      <div className="summary-row two">
        <div><span>{t('r.monthlyTotal')}</span><b>{money(monthlyOut)}</b></div>
        <div><span>{t('m.income')}</span><b className="pos">{money(monthlyIn)}</b></div>
      </div>
      {items.length === 0 ? (
        <div className="card"><Empty icon={<CalendarClock size={26} />} title={t('r.none')} hint={t('r.noneHint')}
          action={<button className="btn primary small" onClick={() => open({ kind: 'recurring' })}>{t('r.new')}</button>} /></div>
      ) : (
        <section className="card flush">
          {items.map(r => {
            const c = data.categories.find(x => x.id === r.categoryId);
            const d = daysUntil(r);
            const soon = r.active && d <= 3;
            return (
              <div key={r.id} className={`row ${r.active ? '' : 'dim'}`}>
                <button className="row-click" onClick={() => open({ kind: 'recurring', item: r })}>
                  <IconTile name={c?.icon || 'repeat'} color={c?.color} />
                  <span className="row-main">
                    <b>{r.name}{r.isGameya && <span className="tag">{lang === 'ar' ? 'جمعية' : 'Gameya'}</span>}</b>
                    <small className={d < 0 && r.active ? 'neg' : soon ? 'warn' : ''}>
                      {r.active ? `${dueText(d)} · ${dateLabel(r.nextDue, lang)}` : t('r.paused')} · {t(`r.${r.frequency}`)} · {catName(c)}
                      {r.endDate && ` · ${t('r.endsOn', { d: dateLabel(r.endDate, lang, true) })}`}
                    </small>
                  </span>
                  <span className={`row-amt ${r.type === 'income' ? 'pos' : ''}`}>{money(r.amount)}</span>
                </button>
                {r.active && d <= 7 && (
                  <button className="pay-btn" onClick={() => markPaid(r)} aria-label={t('r.markPaid')} title={t('r.markPaid')}><Check size={18} /></button>
                )}
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}
