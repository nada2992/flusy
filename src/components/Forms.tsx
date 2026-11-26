import { useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import type { Account, AccountType, Budget, Category, Debt, Frequency, PlanEvent, RecurringPayment, SavingsGoal, Transaction, TxType } from '../lib/types';
import { estimateLiving, estimateSalary } from '../lib/plan';
import { advanceDate, parseAmount, today, uid } from '../lib/format';
import { debtLeft } from '../lib/calc';
import { CATEGORY_ICONS, GOAL_ICONS, PALETTE } from '../lib/defaults';
import { AmountInput, confirmDelete, Field, Segmented } from './UI';
import { ACCOUNT_ICON, Icon, IconTile } from './Icon';

type Done = () => void;

function DeleteBtn({ onClick }: { onClick: () => void }) {
  const { t } = useStore();
  return <button type="button" className="btn danger" onClick={onClick}><Trash2 size={17} />{t('common.delete')}</button>;
}

function CategoryPicker({ type, value, onChange }: { type: 'income' | 'expense'; value: string; onChange: (id: string) => void }) {
  const { data, catName } = useStore();
  return (
    <div className="cat-grid">
      {data.categories.filter(c => c.type === type).map(c => (
        <button type="button" key={c.id} className={`cat-chip ${value === c.id ? 'active' : ''}`} onClick={() => onChange(c.id)}>
          <IconTile name={c.icon} color={c.color} size={34} />
          <span>{catName(c)}</span>
        </button>
      ))}
    </div>
  );
}

function AccountSelect({ value, onChange, exclude }: { value: string; onChange: (id: string) => void; exclude?: string }) {
  const { data } = useStore();
  return (
    <select value={value} onChange={e => onChange(e.target.value)}>
      {data.accounts.filter(a => !a.archived && a.id !== exclude).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
    </select>
  );
}

/* ================= Transaction ================= */
export function TxForm({ tx, preset, onDone }: { tx?: Transaction; preset?: Partial<Transaction>; onDone: Done }) {
  const { data, t, upsert, remove, toast } = useStore();
  const firstAcc = data.accounts.find(a => !a.archived)?.id || '';
  const init = tx || ({ type: 'expense', date: today(), accountId: firstAcc, ...preset } as Partial<Transaction>);
  const [type, setType] = useState<TxType>(init.type || 'expense');
  const [amount, setAmount] = useState(init.amount ? String(init.amount) : '');
  const defaultCat = (ty: TxType) => data.categories.find(c => c.type === (ty === 'income' ? 'income' : 'expense'))?.id || '';
  const [categoryId, setCategoryId] = useState(init.categoryId || defaultCat(init.type || 'expense'));
  const [accountId, setAccountId] = useState(init.accountId || firstAcc);
  const [toAccountId, setTo] = useState(init.toAccountId || data.accounts.find(a => a.id !== (init.accountId || firstAcc) && !a.archived)?.id || '');
  const [date, setDate] = useState(init.date || today());
  const [note, setNote] = useState(init.note || '');

  const changeType = (ty: TxType) => {
    setType(ty);
    if (ty !== 'transfer') {
      const want = ty === 'income' ? 'income' : 'expense';
      if (data.categories.find(c => c.id === categoryId)?.type !== want) setCategoryId(defaultCat(ty));
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseAmount(amount);
    if (!amt) return toast(t('tx.needAmount'));
    if (type === 'transfer' && (!toAccountId || toAccountId === accountId)) return toast(t('tx.sameAccount'));
    upsert('transactions', {
      id: tx?.id || uid(), type, amount: amt, date: date || today(), accountId,
      toAccountId: type === 'transfer' ? toAccountId : undefined,
      categoryId: type === 'transfer' ? undefined : categoryId,
      note: note.trim(), recurringId: tx?.recurringId, createdAt: tx?.createdAt || Date.now(),
    });
    toast(t('common.saved'));
    onDone();
  };

  return (
    <form onSubmit={submit}>
      <Segmented<TxType> value={type} onChange={changeType}
        options={[['expense', t('m.expense')], ['income', t('m.income')], ...(data.accounts.length > 1 ? [['transfer', t('m.transfer')] as [TxType, string]] : [])]} />
      <AmountInput value={amount} onChange={setAmount} autoFocus />
      {type === 'transfer' ? (
        <>
          <div className="grid-2">
            <Field label={t('tx.from')}><AccountSelect value={accountId} onChange={setAccountId} /></Field>
            <Field label={t('tx.to')}><AccountSelect value={toAccountId} onChange={setTo} exclude={accountId} /></Field>
          </div>
          <p className="note">{t('tx.transferNote')}</p>
        </>
      ) : (
        <>
          <div className="field"><span className="field-label">{t('tx.category')}</span>
            <CategoryPicker type={type === 'income' ? 'income' : 'expense'} value={categoryId} onChange={setCategoryId} /></div>
          {data.accounts.length > 1 && <Field label={t('tx.account')}><AccountSelect value={accountId} onChange={setAccountId} /></Field>}
        </>
      )}
      <div className="grid-2">
        <Field label={t('tx.date')}><input type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
        <Field label={`${t('tx.note')} (${t('common.optional')})`}><input value={note} onChange={e => setNote(e.target.value)} placeholder={t('tx.notePh')} /></Field>
      </div>
      <button className="btn primary" type="submit">{t('common.save')}</button>
      {tx && <DeleteBtn onClick={() => { if (confirmDelete(t('common.confirmDelete'))) { remove('transactions', tx.id); toast(t('common.deleted')); onDone(); } }} />}
    </form>
  );
}

/* ================= Account ================= */
export function AccountForm({ account, onDone }: { account?: Account; onDone: Done }) {
  const { data, t, upsert, remove, toast } = useStore();
  const [name, setName] = useState(account?.name || '');
  const [type, setType] = useState<AccountType>(account?.type || 'bank');
  const [opening, setOpening] = useState(account ? String(account.openingBalance) : '');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast(t('ac.needName'));
    upsert('accounts', { id: account?.id || uid(), name: name.trim(), type, openingBalance: parseAmount(opening) * (opening.trim().startsWith('-') ? -1 : 1), archived: account?.archived });
    toast(t('common.saved')); onDone();
  };
  const used = account && data.transactions.some(x => x.accountId === account.id || x.toAccountId === account.id);
  const types: AccountType[] = ['cash', 'bank', 'card', 'wallet'];
  return (
    <form onSubmit={submit}>
      <Field label={t('ac.name')}><input value={name} onChange={e => setName(e.target.value)} placeholder={t('ac.namePh')} /></Field>
      <div className="field"><span className="field-label">{t('ac.type')}</span>
        <div className="choice-grid">
          {types.map(ty => (
            <button type="button" key={ty} className={`choice ${type === ty ? 'active' : ''}`} onClick={() => setType(ty)}>
              <Icon name={ACCOUNT_ICON[ty]} size={18} />{t(`ac.${ty}`)}
            </button>
          ))}
        </div>
      </div>
      <Field label={t('ac.opening')}><input inputMode="decimal" dir="ltr" value={opening} onChange={e => setOpening(e.target.value)} placeholder="0" /></Field>
      <button className="btn primary" type="submit">{t('common.save')}</button>
      {account && data.accounts.length > 1 && (
        <DeleteBtn onClick={() => {
          if (used) return toast(t('ac.cantDelete'));
          if (confirmDelete(t('common.confirmDelete'))) { remove('accounts', account.id); onDone(); }
        }} />
      )}
    </form>
  );
}

/* ================= Budget ================= */
export function BudgetForm({ budget, overall, onDone }: { budget?: Budget; overall?: boolean; onDone: Done }) {
  const { data, t, upsert, remove, toast, catName } = useStore();
  const isOverall = overall || budget?.categoryId === null;
  const taken = new Set(data.budgets.map(b => b.categoryId));
  const available = data.categories.filter(c => c.type === 'expense' && (!taken.has(c.id) || c.id === budget?.categoryId));
  const [categoryId, setCategoryId] = useState(budget?.categoryId || available[0]?.id || '');
  const [limit, setLimit] = useState(budget ? String(budget.limit) : '');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const l = parseAmount(limit);
    if (!l) return toast(t('tx.needAmount'));
    const existing = isOverall ? data.budgets.find(b => b.categoryId === null) : budget;
    upsert('budgets', { id: existing?.id || uid(), categoryId: isOverall ? null : categoryId, limit: l });
    toast(t('common.saved')); onDone();
  };
  return (
    <form onSubmit={submit}>
      <AmountInput value={limit} onChange={setLimit} autoFocus />
      {!isOverall && (
        <Field label={t('tx.category')}>
          <select value={categoryId} onChange={e => setCategoryId(e.target.value)} disabled={!!budget}>
            {available.map(c => <option key={c.id} value={c.id}>{catName(c)}</option>)}
          </select>
        </Field>
      )}
      <button className="btn primary" type="submit">{t('common.save')}</button>
      {budget && <DeleteBtn onClick={() => { remove('budgets', budget.id); onDone(); }} />}
    </form>
  );
}

/* ================= Goal ================= */
export function GoalForm({ goal, onDone }: { goal?: SavingsGoal; onDone: Done }) {
  const { t, upsert, remove, toast, money } = useStore();
  const [kind, setKind] = useState<'saving' | 'purchase'>(goal?.kind || 'saving');
  const [name, setName] = useState(goal?.name || '');
  const [target, setTarget] = useState(goal?.target ? String(goal.target) : '');
  const [saved, setSaved] = useState(goal ? String(goal.saved) : '');
  const [deadline, setDeadline] = useState(goal?.deadline || '');
  const [icon, setIcon] = useState(goal?.icon || 'target');
  const [color, setColor] = useState(goal?.color || PALETTE[0]);
  const [mode, setMode] = useState<'full' | 'inst'>(goal?.installmentMonths ? 'inst' : 'full');
  const [downPct, setDownPct] = useState(goal?.downPaymentPct != null ? String(goal.downPaymentPct) : '20');
  const [months, setMonths] = useState(goal?.installmentMonths ? String(goal.installmentMonths) : '36');

  const price = parseAmount(target);
  const dp = Math.min(100, parseAmount(downPct));
  const m = Math.round(parseAmount(months));
  const instValid = kind === 'purchase' && mode === 'inst' && m > 0 && dp < 100;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast(t('g.needName'));
    upsert('goals', {
      id: goal?.id || uid(), name: name.trim(), target: price, saved: parseAmount(saved),
      deadline: deadline || undefined, icon, color, createdAt: goal?.createdAt || Date.now(),
      kind, downPaymentPct: instValid ? dp : undefined, installmentMonths: instValid ? m : undefined,
    });
    toast(t('common.saved')); onDone();
  };
  return (
    <form onSubmit={submit}>
      <Segmented<'saving' | 'purchase'> value={kind} onChange={v => { setKind(v); if (v === 'purchase' && icon === 'target') setIcon('car'); }}
        options={[['saving', t('g.kindSaving')], ['purchase', t('g.kindPurchase')]]} />
      <Field label={t('g.name')}><input value={name} onChange={e => setName(e.target.value)} placeholder={kind === 'purchase' ? 'Car, Apartment…' : t('g.namePh')} /></Field>
      <div className="grid-2">
        <Field label={kind === 'purchase' ? t('g.price') : t('g.target')}><input inputMode="decimal" dir="ltr" value={target} onChange={e => setTarget(e.target.value)} placeholder="0" /></Field>
        <Field label={t('g.saved')}><input inputMode="decimal" dir="ltr" value={saved} onChange={e => setSaved(e.target.value)} placeholder="0" /></Field>
      </div>
      {kind === 'purchase' && (
        <>
          <Segmented<'full' | 'inst'> value={mode} onChange={setMode} options={[['full', t('g.payFull')], ['inst', t('g.installments')]]} />
          {mode === 'inst' && (
            <>
              <div className="grid-2">
                <Field label={t('g.downPct')}><input inputMode="numeric" dir="ltr" value={downPct} onChange={e => setDownPct(e.target.value)} /></Field>
                <Field label={t('g.instMonths')}><input inputMode="numeric" dir="ltr" value={months} onChange={e => setMonths(e.target.value)} /></Field>
              </div>
              {instValid && price > 0 && (
                <p className="hint" style={{ marginTop: -4, marginBottom: 14 }}>
                  {t('g.purchaseSummary', { d: money((price * dp) / 100), x: money((price * (100 - dp)) / 100 / m), n: m })}
                </p>
              )}
            </>
          )}
        </>
      )}
      <Field label={`${t('g.deadline')} (${t('common.optional')})`}><input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} /></Field>
      <div className="field"><span className="field-label">{t('g.icon')}</span>
        <div className="icon-pick">
          {GOAL_ICONS.map(i => (
            <button type="button" key={i} className={icon === i ? 'active' : ''} onClick={() => setIcon(i)} style={{ color }}><Icon name={i} size={20} /></button>
          ))}
        </div>
        <div className="color-pick">
          {PALETTE.slice(0, 8).map(c => <button type="button" key={c} style={{ background: c }} className={color === c ? 'active' : ''} onClick={() => setColor(c)} aria-label={c} />)}
        </div>
      </div>
      <button className="btn primary" type="submit">{t('common.save')}</button>
      {goal && <DeleteBtn onClick={() => { if (confirmDelete(t('common.confirmDelete'))) { remove('goals', goal.id); onDone(); } }} />}
    </form>
  );
}

/* ================= Plan ================= */
export function PlanSettingsForm({ onDone }: { onDone: Done }) {
  const { data, t, setData, toast, money } = useStore();
  const p = data.plan;
  const [salary, setSalary] = useState(p.salary != null ? String(p.salary) : '');
  const [living, setLiving] = useState(p.livingCost != null ? String(p.livingCost) : '');
  const [rate, setRate] = useState(p.hourlyRate ? String(p.hourlyRate) : '');
  const [hours, setHours] = useState(p.extraHours ? String(p.extraHours) : '');
  const [startCash, setStartCash] = useState(p.startCash ? String(p.startCash) : '');
  const [strategy, setStrategy] = useState(p.strategy);
  const estS = estimateSalary(data), estL = estimateLiving(data);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setData(d => ({
      ...d,
      plan: {
        ...d.plan,
        salary: salary.trim() === '' ? null : parseAmount(salary),
        livingCost: living.trim() === '' ? null : parseAmount(living),
        hourlyRate: parseAmount(rate), extraHours: parseAmount(hours), startCash: parseAmount(startCash), strategy,
      },
    }));
    toast(t('common.saved')); onDone();
  };
  return (
    <form onSubmit={submit}>
      <Field label={t('p.salary')} hint={`${t('p.autoHint')} · ${t('p.estimated', { x: money(estS) })}`}>
        <input inputMode="decimal" dir="ltr" value={salary} onChange={e => setSalary(e.target.value)} placeholder={String(Math.round(estS))} />
      </Field>
      <div className="grid-2">
        <Field label={t('p.hourlyRate')}><input inputMode="decimal" dir="ltr" value={rate} onChange={e => setRate(e.target.value)} placeholder="0" /></Field>
        <Field label={t('p.extraHours')}><input inputMode="decimal" dir="ltr" value={hours} onChange={e => setHours(e.target.value)} placeholder="0" /></Field>
      </div>
      <Field label={t('p.living')} hint={`${t('p.autoHint')} · ${t('p.estimated', { x: money(estL) })}`}>
        <input inputMode="decimal" dir="ltr" value={living} onChange={e => setLiving(e.target.value)} placeholder={String(Math.round(estL))} />
      </Field>
      <Field label={t('p.startCash')}><input inputMode="decimal" dir="ltr" value={startCash} onChange={e => setStartCash(e.target.value)} placeholder="0" /></Field>
      <div className="field"><span className="field-label">{t('p.strategy')}</span>
        <Segmented<'debtsFirst' | 'split'> value={strategy} onChange={setStrategy} options={[['debtsFirst', t('p.debtsFirst')], ['split', t('p.split')]]} />
      </div>
      <button className="btn primary" type="submit">{t('common.save')}</button>
    </form>
  );
}

export function PlanEventForm({ event, onDone }: { event?: PlanEvent; onDone: Done }) {
  const { t, setData, toast } = useStore();
  const [type, setType] = useState<'income' | 'expense'>(event?.type || 'income');
  const [amount, setAmount] = useState(event ? String(event.amount) : '');
  const [name, setName] = useState(event?.name || '');
  const [date, setDate] = useState(event?.date || today());
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const a = parseAmount(amount);
    if (!a) return toast(t('tx.needAmount'));
    if (!name.trim()) return toast(t('r.needName'));
    const ev: PlanEvent = { id: event?.id || uid(), type, amount: a, name: name.trim(), date };
    setData(d => ({ ...d, plan: { ...d.plan, events: event ? d.plan.events.map(x => (x.id === ev.id ? ev : x)) : [...d.plan.events, ev] } }));
    toast(t('common.saved')); onDone();
  };
  const del = () => {
    setData(d => ({ ...d, plan: { ...d.plan, events: d.plan.events.filter(x => x.id !== event!.id) } }));
    onDone();
  };
  return (
    <form onSubmit={save}>
      <Segmented<'income' | 'expense'> value={type} onChange={setType} options={[['income', t('m.income')], ['expense', t('m.expense')]]} />
      <AmountInput value={amount} onChange={setAmount} autoFocus />
      <div className="grid-2">
        <Field label={t('p.eventName')}><input value={name} onChange={e => setName(e.target.value)} placeholder={t('p.eventsHint')} /></Field>
        <Field label={t('tx.date')}><input type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      </div>
      <button className="btn primary" type="submit">{t('common.save')}</button>
      {event && <DeleteBtn onClick={del} />}
    </form>
  );
}

export function GoalMoneyForm({ goal, withdraw, amount: preset, onDone }: { goal: SavingsGoal; withdraw?: boolean; amount?: number; onDone: Done }) {
  const { t, upsert, toast } = useStore();
  const [amount, setAmount] = useState(preset ? String(Math.round(preset)) : '');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const a = parseAmount(amount);
    if (!a) return toast(t('tx.needAmount'));
    upsert('goals', { ...goal, saved: Math.max(0, goal.saved + (withdraw ? -a : a)) });
    toast(t('common.saved')); onDone();
  };
  return (
    <form onSubmit={submit}>
      <div className="sheet-sub"><IconTile name={goal.icon} color={goal.color} size={36} /><b>{goal.name}</b></div>
      <AmountInput value={amount} onChange={setAmount} autoFocus />
      <button className="btn primary" type="submit"><Check size={18} />{withdraw ? t('g.withdraw') : t('g.addMoney')}</button>
    </form>
  );
}

/* ================= Recurring ================= */
export function RecurringForm({ item, onDone }: { item?: RecurringPayment; onDone: Done }) {
  const { data, t, upsert, remove, toast } = useStore();
  const firstAcc = data.accounts.find(a => !a.archived)?.id || '';
  const [name, setName] = useState(item?.name || '');
  const [amount, setAmount] = useState(item ? String(item.amount) : '');
  const [type, setType] = useState<'income' | 'expense'>(item?.type || 'expense');
  const [categoryId, setCategoryId] = useState(item?.categoryId || 'c-bills');
  const [accountId, setAccountId] = useState(item?.accountId || firstAcc);
  const [frequency, setFrequency] = useState<Frequency>(item?.frequency || 'monthly');
  const [nextDue, setNextDue] = useState(item?.nextDue || today());
  const [active, setActive] = useState(item?.active ?? true);
  const [endDate, setEndDate] = useState(item?.endDate || '');
  const [isGameya, setIsGameya] = useState(!!item?.isGameya);
  const [payoutDate, setPayoutDate] = useState(item?.payoutDate || '');
  const [payoutAmount, setPayoutAmount] = useState(item?.payoutAmount ? String(item.payoutAmount) : '');
  // default جمعية payout = monthly amount × number of months
  const gameyaMonths = endDate && nextDue ? (Number(endDate.slice(0, 4)) - Number(nextDue.slice(0, 4))) * 12 + Number(endDate.slice(5, 7)) - Number(nextDue.slice(5, 7)) + 1 : 0;
  const payoutDefault = parseAmount(amount) * Math.max(0, gameyaMonths);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast(t('r.needName'));
    const a = parseAmount(amount);
    if (!a) return toast(t('tx.needAmount'));
    upsert('recurring', {
      id: item?.id || uid(), name: name.trim(), amount: a, type, categoryId, accountId, frequency, nextDue, active,
      endDate: endDate || undefined,
      isGameya: type === 'expense' && isGameya ? true : undefined,
      payoutDate: type === 'expense' && isGameya && payoutDate ? payoutDate : undefined,
      payoutAmount: type === 'expense' && isGameya ? parseAmount(payoutAmount) || payoutDefault || undefined : undefined,
    });
    toast(t('common.saved')); onDone();
  };
  return (
    <form onSubmit={submit}>
      <Segmented<'income' | 'expense'> value={type} onChange={v => { setType(v); setCategoryId(v === 'income' ? 'c-salary' : 'c-bills'); }}
        options={[['expense', t('m.expense')], ['income', t('m.income')]]} />
      <AmountInput value={amount} onChange={setAmount} autoFocus />
      <Field label={t('r.name')}><input value={name} onChange={e => setName(e.target.value)} placeholder={t('r.namePh')} /></Field>
      <div className="field"><span className="field-label">{t('tx.category')}</span><CategoryPicker type={type} value={categoryId} onChange={setCategoryId} /></div>
      <div className="grid-2">
        <Field label={t('r.frequency')}>
          <select value={frequency} onChange={e => setFrequency(e.target.value as Frequency)}>
            <option value="weekly">{t('r.weekly')}</option><option value="monthly">{t('r.monthly')}</option><option value="yearly">{t('r.yearly')}</option>
          </select>
        </Field>
        <Field label={t('r.nextDue')}><input type="date" value={nextDue} onChange={e => setNextDue(e.target.value)} /></Field>
      </div>
      <Field label={t('r.endDate')}><input type="date" value={endDate} min={nextDue} onChange={e => setEndDate(e.target.value)} /></Field>
      {type === 'expense' && (
        <label className="check"><input type="checkbox" checked={isGameya} onChange={e => setIsGameya(e.target.checked)} />{t('r.gameya')}</label>
      )}
      {type === 'expense' && isGameya && (
        <div className="grid-2">
          <Field label={t('r.payoutDate')}><input type="date" value={payoutDate} onChange={e => setPayoutDate(e.target.value)} /></Field>
          <Field label={t('r.payoutAmount')}><input inputMode="decimal" dir="ltr" value={payoutAmount} onChange={e => setPayoutAmount(e.target.value)} placeholder={payoutDefault ? String(payoutDefault) : '0'} /></Field>
        </div>
      )}
      {data.accounts.length > 1 && <Field label={t('tx.account')}><AccountSelect value={accountId} onChange={setAccountId} /></Field>}
      {item && (
        <label className="check"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} />{t('r.active')}</label>
      )}
      <button className="btn primary" type="submit">{t('common.save')}</button>
      {item && <DeleteBtn onClick={() => { if (confirmDelete(t('common.confirmDelete'))) { remove('recurring', item.id); onDone(); } }} />}
    </form>
  );
}

/** Records the payment as a transaction and moves the due date forward. */
export function useMarkRecurringPaid() {
  const { data, setData, t, toast } = useStore();
  return (r: RecurringPayment) => {
    const tx: Transaction = {
      id: uid(), type: r.type, amount: r.amount, date: r.nextDue > today() ? today() : r.nextDue,
      accountId: data.accounts.some(a => a.id === r.accountId) ? r.accountId : data.accounts[0].id,
      categoryId: r.categoryId, note: r.name, recurringId: r.id, createdAt: Date.now(),
    };
    setData(d => ({
      ...d,
      transactions: [...d.transactions, tx],
      recurring: d.recurring.map(x => {
        if (x.id !== r.id) return x;
        const next = advanceDate(x.nextDue, x.frequency);
        // last installment paid → the commitment is finished
        return { ...x, nextDue: next, active: x.endDate && next > x.endDate ? false : x.active };
      }),
    }));
    toast(t('r.paid'));
  };
}

/* ================= Debt ================= */
export function DebtForm({ debt, direction, onDone }: { debt?: Debt; direction?: 'owe' | 'owed'; onDone: Done }) {
  const { t, upsert, remove, toast } = useStore();
  const [dir, setDir] = useState<'owe' | 'owed'>(debt?.direction || direction || 'owe');
  const [person, setPerson] = useState(debt?.person || '');
  const [amount, setAmount] = useState(debt ? String(debt.amount) : '');
  const [paid, setPaid] = useState(debt ? String(debt.paid || 0) : '0');
  const [note, setNote] = useState(debt?.note || '');
  const [due, setDue] = useState(debt?.dueDate || '');
  const [monthly, setMonthly] = useState(debt?.monthlyPayment ? String(debt.monthlyPayment) : '');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!person.trim()) return toast(t('d.needPerson'));
    const a = parseAmount(amount);
    if (!a) return toast(t('tx.needAmount'));
    upsert('debts', {
      id: debt?.id || uid(), direction: dir, person: person.trim(), amount: a, paid: Math.min(a, parseAmount(paid)),
      note: note.trim(), dueDate: due || undefined, monthlyPayment: parseAmount(monthly) || undefined, createdAt: debt?.createdAt || Date.now(),
    });
    toast(t('common.saved')); onDone();
  };
  return (
    <form onSubmit={submit}>
      <Segmented<'owe' | 'owed'> value={dir} onChange={setDir} options={[['owe', t('d.iOwe')], ['owed', t('d.owedToMe')]]} />
      <AmountInput value={amount} onChange={setAmount} autoFocus />
      <Field label={t('d.person')}><input value={person} onChange={e => setPerson(e.target.value)} placeholder={t('d.personPh')} /></Field>
      <div className="grid-2">
        {debt && <Field label={t('d.paid')}><input inputMode="decimal" dir="ltr" value={paid} onChange={e => setPaid(e.target.value)} /></Field>}
        <Field label={`${t('r.nextDue')} (${t('common.optional')})`}><input type="date" value={due} onChange={e => setDue(e.target.value)} /></Field>
      </div>
      {dir === 'owe' && <Field label={t('d.monthly')}><input inputMode="decimal" dir="ltr" value={monthly} onChange={e => setMonthly(e.target.value)} placeholder="0" /></Field>}
      <Field label={`${t('tx.note')} (${t('common.optional')})`}><input value={note} onChange={e => setNote(e.target.value)} /></Field>
      <button className="btn primary" type="submit">{t('common.save')}</button>
      {debt && <DeleteBtn onClick={() => { if (confirmDelete(t('common.confirmDelete'))) { remove('debts', debt.id); onDone(); } }} />}
    </form>
  );
}

export function DebtPayForm({ debt, onDone }: { debt: Debt; onDone: Done }) {
  const { data, t, setData, toast, money } = useStore();
  const left = debtLeft(debt);
  const [amount, setAmount] = useState(String(left));
  const [record, setRecord] = useState(true);
  const [accountId, setAccountId] = useState(data.accounts.find(a => !a.archived)?.id || '');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const a = Math.min(parseAmount(amount), left);
    if (!a) return toast(t('tx.needAmount'));
    const owe = debt.direction === 'owe';
    setData(d => ({
      ...d,
      debts: d.debts.map(x => (x.id === debt.id ? { ...x, paid: (x.paid || 0) + a } : x)),
      transactions: record ? [...d.transactions, {
        id: uid(), type: owe ? 'expense' : 'income', amount: a, date: today(), accountId,
        categoryId: owe ? 'c-other' : 'c-otherIncome', note: owe ? t('d.payTo', { p: debt.person }) : t('d.receiveFrom', { p: debt.person }),
        debtId: debt.id, createdAt: Date.now(),
      } as Transaction] : d.transactions,
    }));
    toast(a >= left ? t('d.settled') : t('d.leftOf', { x: money(left - a), y: money(debt.amount) }));
    onDone();
  };
  return (
    <form onSubmit={submit}>
      <div className="sheet-sub"><b>{debt.person}</b><span className="muted">{t('d.leftOf', { x: money(left), y: money(debt.amount) })}</span></div>
      <AmountInput value={amount} onChange={setAmount} />
      <label className="check"><input type="checkbox" checked={record} onChange={e => setRecord(e.target.checked)} />{t('d.addToBook')}</label>
      {record && data.accounts.length > 1 && <Field label={t('tx.account')}><AccountSelect value={accountId} onChange={setAccountId} /></Field>}
      <button className="btn primary" type="submit"><Check size={18} />{debt.direction === 'owe' ? t('d.record') : t('d.recordReceive')}</button>
    </form>
  );
}

/* ================= Category ================= */
export function CategoryForm({ category, onDone }: { category?: Category; onDone: Done }) {
  const { t, upsert, remove, toast, catName, data } = useStore();
  const [name, setName] = useState(category ? catName(category) : '');
  const [type, setType] = useState<'income' | 'expense'>(category?.type || 'expense');
  const [icon, setIcon] = useState(category?.icon || 'package');
  const [color, setColor] = useState(category?.color || PALETTE[2]);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast(t('ac.needName'));
    const renamed = category?.key && name.trim() === catName(category);
    upsert('categories', { id: category?.id || uid(), type, icon, color, ...(renamed ? { key: category!.key } : { name: name.trim() }) });
    toast(t('common.saved')); onDone();
  };
  const used = category && data.transactions.some(x => x.categoryId === category.id);
  return (
    <form onSubmit={submit}>
      {!category && <Segmented<'income' | 'expense'> value={type} onChange={setType} options={[['expense', t('m.expense')], ['income', t('m.income')]]} />}
      <Field label={t('s.categoryName')}><input value={name} onChange={e => setName(e.target.value)} /></Field>
      <div className="field"><span className="field-label">{t('g.icon')}</span>
        <div className="icon-pick">
          {CATEGORY_ICONS.map(i => <button type="button" key={i} className={icon === i ? 'active' : ''} onClick={() => setIcon(i)} style={{ color }}><Icon name={i} size={20} /></button>)}
        </div>
        <div className="color-pick">
          {PALETTE.map(c => <button type="button" key={c} style={{ background: c }} className={color === c ? 'active' : ''} onClick={() => setColor(c)} aria-label={c} />)}
        </div>
      </div>
      <button className="btn primary" type="submit">{t('common.save')}</button>
      {category && !used && !category.key && <DeleteBtn onClick={() => { remove('categories', category.id); onDone(); }} />}
    </form>
  );
}
