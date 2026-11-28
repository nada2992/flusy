import { createContext, useCallback, useContext, useState } from 'react';
import { ArrowLeftRight, Home as HomeIcon, LayoutGrid, PieChart, Plus, Route } from 'lucide-react';
import { useStore } from './lib/store';
import type { Account, Budget, Category, Debt, PlanEvent, RecurringPayment, SavingsGoal, Transaction } from './lib/types';
import { Sheet, Toast } from './components/UI';
import { AccountForm, BudgetForm, CategoryForm, DebtForm, DebtPayForm, GoalForm, GoalMoneyForm, PlanEventForm, PlanSettingsForm, RecurringForm, TxForm } from './components/Forms';
import { SmsForm } from './components/SmsForm';
import Home from './screens/Home';
import Activity from './screens/Activity';
import BudgetScreen from './screens/Budget';
import PlanTab from './screens/PlanTab';
import More from './screens/More';
import Accounts from './screens/Accounts';
import Recurring from './screens/Recurring';
import Debts from './screens/Debts';
import Analytics from './screens/Analytics';
import SettingsScreen from './screens/Settings';
import Coach from './screens/Coach';

export type Tab = 'home' | 'activity' | 'budget' | 'goals' | 'more';
export type Page = 'accounts' | 'recurring' | 'debts' | 'analytics' | 'settings' | 'coach';

export type SheetReq =
  | { kind: 'tx'; tx?: Transaction; preset?: Partial<Transaction> }
  | { kind: 'account'; account?: Account }
  | { kind: 'budget'; budget?: Budget; overall?: boolean }
  | { kind: 'goal'; goal?: SavingsGoal }
  | { kind: 'goalMoney'; goal: SavingsGoal; withdraw?: boolean; amount?: number }
  | { kind: 'recurring'; item?: RecurringPayment }
  | { kind: 'debt'; debt?: Debt; direction?: 'owe' | 'owed' }
  | { kind: 'debtPay'; debt: Debt }
  | { kind: 'category'; category?: Category }
  | { kind: 'planSettings' }
  | { kind: 'planEvent'; event?: PlanEvent; name?: string }
  | { kind: 'sms' };

interface Nav {
  tab: Tab;
  page: Page | null;
  go: (tab: Tab, page?: Page | null) => void;
  open: (s: SheetReq) => void;
  /** open the Ask-Claude page, optionally with a question filled in */
  ask: (prompt?: string) => void;
}
const NavCtx = createContext<Nav | null>(null);
export const useNav = () => useContext(NavCtx)!;

export default function App() {
  const { t } = useStore();
  // dev only: #demo&tab=budget&page=… opens a screen directly (used for screenshots)
  const devParams = import.meta.env.DEV ? new URLSearchParams(location.hash.slice(1).replace(/^[^&]*&?/, '')) : null;
  const [tab, setTab] = useState<Tab>((devParams?.get('tab') as Tab) || 'home');
  const [page, setPage] = useState<Page | null>((devParams?.get('page') as Page) || null);
  const [sheet, setSheet] = useState<SheetReq | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const go = useCallback((tb: Tab, pg: Page | null = null) => {
    setTab(tb); setPage(pg); window.scrollTo(0, 0);
  }, []);
  const open = useCallback((s: SheetReq) => { setSheet(s); setSheetOpen(true); }, []);
  const [coachPrompt, setCoachPrompt] = useState<{ text?: string; n: number }>({ n: 0 });
  const ask = useCallback((prompt?: string) => {
    setCoachPrompt(p => ({ text: prompt, n: p.n + 1 }));
    setTab('more'); setPage('coach'); window.scrollTo(0, 0);
  }, []);
  const close = useCallback(() => setSheetOpen(false), []);

  const sheetTitle = (s: SheetReq | null): string => {
    if (!s) return '';
    switch (s.kind) {
      case 'tx': return s.tx ? t('tx.edit') : t('tx.new');
      case 'account': return s.account ? t('ac.edit') : t('ac.new');
      case 'budget': return s.overall || s.budget?.categoryId === null ? t('b.setOverall') : t('b.addCategory');
      case 'goal': return s.goal ? t('g.edit') : t('g.new');
      case 'goalMoney': return s.withdraw ? t('g.withdraw') : t('g.addMoney');
      case 'recurring': return s.item ? t('r.edit') : t('r.new');
      case 'debt': return s.debt ? s.debt.person : t('d.new');
      case 'debtPay': return s.debt.direction === 'owe' ? t('d.record') : t('d.recordReceive');
      case 'category': return s.category ? t('common.edit') : t('s.newCategory');
      case 'planSettings': return t('p.setup');
      case 'planEvent': return t('p.newEvent');
      case 'sms': return t('sms.title');
    }
  };

  const sheetBody = (s: SheetReq) => {
    switch (s.kind) {
      case 'tx': return <TxForm tx={s.tx} preset={s.preset} onDone={close} />;
      case 'account': return <AccountForm account={s.account} onDone={close} />;
      case 'budget': return <BudgetForm budget={s.budget} overall={s.overall} onDone={close} />;
      case 'goal': return <GoalForm goal={s.goal} onDone={close} />;
      case 'goalMoney': return <GoalMoneyForm goal={s.goal} withdraw={s.withdraw} amount={s.amount} onDone={close} />;
      case 'recurring': return <RecurringForm item={s.item} onDone={close} />;
      case 'debt': return <DebtForm debt={s.debt} direction={s.direction} onDone={close} />;
      case 'debtPay': return <DebtPayForm debt={s.debt} onDone={close} />;
      case 'category': return <CategoryForm category={s.category} onDone={close} />;
      case 'planSettings': return <PlanSettingsForm onDone={close} />;
      case 'planEvent': return <PlanEventForm event={s.event} name={s.name} onDone={close} />;
      case 'sms': return <SmsForm onDone={close} />;
    }
  };

  const fab = () => {
    if (tab === 'goals') return open({ kind: 'goal' });
    if (page === 'debts') return open({ kind: 'debt' });
    if (page === 'recurring') return open({ kind: 'recurring' });
    if (page === 'accounts') return open({ kind: 'account' });
    open({ kind: 'tx' });
  };
  const showFab = !(tab === 'more' && (page === null || page === 'settings' || page === 'analytics' || page === 'coach')) && tab !== 'budget';

  const screen = () => {
    if (tab === 'more' && page) {
      const back = () => setPage(null);
      if (page === 'accounts') return <Accounts back={back} />;
      if (page === 'recurring') return <Recurring back={back} />;
      if (page === 'debts') return <Debts back={back} />;
      if (page === 'analytics') return <Analytics back={back} />;
      if (page === 'settings') return <SettingsScreen back={back} />;
      if (page === 'coach') return <Coach key={coachPrompt.n} back={back} initialPrompt={coachPrompt.text} />;
    }
    if (tab === 'home') return <Home />;
    if (tab === 'activity') return <Activity />;
    if (tab === 'budget') return <BudgetScreen />;
    if (tab === 'goals') return <PlanTab />;
    return <More />;
  };

  const tabs: [Tab, string, typeof HomeIcon][] = [
    ['home', t('nav.home'), HomeIcon], ['activity', t('nav.activity'), ArrowLeftRight],
    ['budget', t('nav.budget'), PieChart], ['goals', t('nav.plan'), Route], ['more', t('nav.more'), LayoutGrid],
  ];

  return (
    <NavCtx.Provider value={{ tab, page, go, open, ask }}>
      <main className="app">{screen()}</main>

      {showFab && <button className="fab" onClick={fab} aria-label={t('common.add')}><Plus size={24} strokeWidth={2.2} /></button>}

      <nav className="tabbar">
        {tabs.map(([k, label, I]) => (
          <button key={k} className={tab === k ? 'active' : ''} onClick={() => go(k)} aria-current={tab === k ? 'page' : undefined}>
            <I size={22} strokeWidth={tab === k ? 2.1 : 1.75} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <Sheet open={sheetOpen} onClose={close} title={sheetTitle(sheet)}>{sheet && sheetBody(sheet)}</Sheet>
      <Toast />
    </NavCtx.Provider>
  );
}
