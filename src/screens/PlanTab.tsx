import { useState } from 'react';
import { useStore } from '../lib/store';
import { PageHeader, Segmented } from '../components/UI';
import Plan from './Plan';
import Goals from './Goals';

export default function PlanTab() {
  const { t } = useStore();
  const [view, setView] = useState<'plan' | 'goals'>(() => (import.meta.env.DEV && location.hash.includes('view=goals') ? 'goals' : 'plan'));
  return (
    <>
      <PageHeader title={view === 'plan' ? t('p.title') : t('g.title')} />
      <Segmented<'plan' | 'goals'> value={view} onChange={setView} options={[['plan', t('p.tabPlan')], ['goals', t('p.tabGoals')]]} />
      {view === 'plan' ? <Plan /> : <Goals embedded />}
    </>
  );
}
