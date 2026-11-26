import { ArrowLeftRight } from 'lucide-react';
import { useStore } from '../lib/store';
import { useNav } from '../App';
import { accountBalance, totalBalance } from '../lib/calc';
import { ACCOUNT_ICON, IconTile } from '../components/Icon';
import { PageHeader } from '../components/UI';

export default function Accounts({ back }: { back: () => void }) {
  const { data, t, money } = useStore();
  const { open } = useNav();
  const colors: Record<string, string> = { cash: '#2f7d6d', bank: '#4f7bd9', card: '#c4577a', wallet: '#e07b39' };
  return (
    <>
      <PageHeader title={t('ac.title')} back={back} />
      <section className="hero compact">
        <div className="hero-top"><span>{t('m.totalBalance')}</span></div>
        <div className="hero-amount">{money(totalBalance(data), { decimals: true })}</div>
      </section>
      <section className="card flush">
        {data.accounts.map(a => {
          const bal = accountBalance(data, a.id);
          return (
            <button key={a.id} className="row" onClick={() => open({ kind: 'account', account: a })}>
              <IconTile name={ACCOUNT_ICON[a.type]} color={colors[a.type]} />
              <span className="row-main"><b>{a.name}</b><small>{t(`ac.${a.type}`)}</small></span>
              <span className={`row-amt ${bal < 0 ? 'neg' : ''}`}>{money(bal)}</span>
            </button>
          );
        })}
      </section>
      {data.accounts.length > 1 && (
        <button className="btn soft" onClick={() => open({ kind: 'tx', preset: { type: 'transfer' } })}><ArrowLeftRight size={17} />{t('ac.transfer')}</button>
      )}
      <p className="note">{t('tx.transferNote')}</p>
    </>
  );
}
