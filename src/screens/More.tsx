import { BarChart3, CalendarClock, ChevronLeft, ChevronRight, HandCoins, MessageCircle, Settings, Wallet } from 'lucide-react';
import { useStore } from '../lib/store';
import { useNav, type Page } from '../App';
import { debtTotals, monthlyEquivalent, totalBalance } from '../lib/calc';
import { PageHeader } from '../components/UI';

export default function More() {
  const { data, t, money } = useStore();
  const { go } = useNav();
  const Chevron = data.settings.lang === 'ar' ? ChevronLeft : ChevronRight;
  const d = debtTotals(data);
  const monthly = data.recurring.filter(r => r.active && r.type === 'expense').reduce((s, r) => s + monthlyEquivalent(r), 0);

  const item = (page: Page, Icon: typeof Wallet, title: string, sub: string, color: string) => (
    <button className="menu-row" onClick={() => go('more', page)}>
      <span className="tile" style={{ width: 40, height: 40, color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}><Icon size={20} strokeWidth={1.75} /></span>
      <span className="row-main"><b>{title}</b><small>{sub}</small></span>
      <Chevron size={18} className="muted" />
    </button>
  );

  return (
    <>
      <PageHeader title={t('more.title')} />
      <p className="section-label">{t('more.tools')}</p>
      <section className="card flush">
        {item('coach', MessageCircle, t('c.title'), t('c.subtitle'), '#c96442')}
        {item('accounts', Wallet, t('ac.title'), `${data.accounts.length} · ${money(totalBalance(data))}`, '#2f7d6d')}
        {item('recurring', CalendarClock, t('r.title'), `${t('r.monthlyTotal')}: ${money(monthly)}`, '#e07b39')}
        {item('debts', HandCoins, t('d.title'), `${t('d.iOwe')} ${money(d.owe)} · ${t('d.owedToMe')} ${money(d.owed)}`, '#c4577a')}
        {item('analytics', BarChart3, t('a.title'), t('a.last6'), '#4f7bd9')}
      </section>
      <p className="section-label">{t('more.app')}</p>
      <section className="card flush">
        {item('settings', Settings, t('s.title'), `${data.settings.lang === 'ar' ? 'العربية' : 'English'} · ${data.settings.currency}`, '#6b7280')}
      </section>
      <p className="footnote">FLUSY · Personal Finance Made Simple</p>
    </>
  );
}
