/** A compact, model-friendly summary of the user's finances (shared by the in-app coach and the claude.ai hand-off). */
import type { AppData } from './types';
import { accountBalance, budgetState, debtLeft, monthTotals, totalBalance } from './calc';
import { addMonths, currentMonth, today } from './format';
import { purchaseNeed, simulate } from './plan';
import { translate, type TKey } from './i18n';

/* ---------- snapshot of the user's finances ---------- */
export function financeSnapshot(d: AppData) {
  const tr = (k: string) => translate('en', k as TKey);
  const catName = (id?: string) => {
    const c = d.categories.find(x => x.id === id);
    return !c ? 'Other' : c.key ? tr(`cat.${c.key}`) : c.name || '';
  };
  const ym = currentMonth();
  const m = monthTotals(d, ym);
  const plan = simulate(d);
  const first = plan.rows[0];
  const last3 = [1, 2, 3].map(i => addMonths(ym, -i)).map(x => {
    const t = monthTotals(d, x);
    return { month: x, income: t.income, expenses: t.expense };
  });
  return {
    today: today(),
    currency: d.settings.currency,
    savingsTargetPercentOfIncome: d.settings.savingsTarget,
    totalBalance: totalBalance(d),
    accounts: d.accounts.map(a => ({ name: a.name, type: a.type, balance: accountBalance(d, a.id) })),
    thisMonth: {
      month: ym, income: m.income, expenses: m.expense,
      expensesByCategory: Object.fromEntries([...m.byCategory.entries()].map(([id, v]) => [catName(id), v])),
    },
    previousMonths: last3,
    budgets: d.budgets.map(b => {
      const spent = b.categoryId ? m.byCategory.get(b.categoryId) || 0 : m.expense;
      return { category: b.categoryId ? catName(b.categoryId) : 'Whole month', limit: b.limit, spentThisMonth: spent, usedPercent: Math.round(budgetState(spent, b.limit).pct) };
    }),
    debtsIOwe: d.debts.filter(x => x.direction === 'owe' && debtLeft(x) > 0).map(x => ({ person: x.person, remaining: debtLeft(x), dueDate: x.dueDate, fixedMonthlyPayment: x.monthlyPayment, note: x.note })),
    owedToMe: d.debts.filter(x => x.direction === 'owed' && debtLeft(x) > 0).map(x => ({ person: x.person, remaining: debtLeft(x), dueDate: x.dueDate })),
    commitments: d.recurring.filter(r => r.active).map(r => ({
      name: r.name, type: r.type, amount: r.amount, frequency: r.frequency, nextDue: r.nextDue, endDate: r.endDate,
      gameya: r.isGameya ? { payoutDate: r.payoutDate, payoutAmount: r.payoutAmount } : undefined,
    })),
    goals: d.goals.map(g => {
      const pn = purchaseNeed(g);
      return {
        name: g.name, kind: g.kind || 'saving', price: g.target, saved: g.saved, deadline: g.deadline,
        downPaymentNeeded: pn.installment ? pn.need : undefined, installment: pn.installment ? { monthly: Math.round(pn.installment), months: pn.months } : undefined,
        plannedReachMonth: plan.goalReached[g.id],
      };
    }),
    plan: {
      monthlySalary: plan.salary, salaryIsEstimated: plan.salaryAuto,
      freelancePerMonth: plan.freelance, hourlyRateFromSalary: Math.round(plan.hourlyRate),
      savePerMonth: plan.save, saveIsRecommended: plan.saveAuto, recommendedSave: plan.advice.recommended, freeAfterCommitments: plan.advice.free,
      availableToSpendNextMonth: first?.living,
      nextMonth: first && { income: first.income, out: first.out, surplus: first.surplus },
      debtFreeMonth: plan.debtFreeYm, firstShortfallMonth: plan.firstDeficit,
      missedDeadlines: plan.shortfalls.map(s => ({ name: s.name, kind: s.kind, deadline: s.deadline, extraNeededPerMonth: Math.round(s.perMonth), workHours: s.hours })),
      strategy: d.plan.strategy,
      expectedOneOffs: d.plan.events,
    },
  };
}
