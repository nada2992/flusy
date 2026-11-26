import type { AppData, Debt, RecurringPayment, Transaction } from './types';
import { addMonths, currentMonth, daysBetween, daysInMonth, monthKey, parseISO, today } from './format';

/* ---------- balances ----------
 * Total Balance = Opening balances + Income − Expenses.
 * Transfers move money between accounts and never change the total. */
export function accountBalance(d: AppData, accountId: string) {
  const acc = d.accounts.find(a => a.id === accountId);
  let bal = acc ? acc.openingBalance : 0;
  for (const t of d.transactions) {
    if (t.type === 'income' && t.accountId === accountId) bal += t.amount;
    else if (t.type === 'expense' && t.accountId === accountId) bal -= t.amount;
    else if (t.type === 'transfer') {
      if (t.accountId === accountId) bal -= t.amount;
      if (t.toAccountId === accountId) bal += t.amount;
    }
  }
  return bal;
}

export function totalBalance(d: AppData) {
  return d.accounts.reduce((s, a) => s + accountBalance(d, a.id), 0);
}

export const goalsSaved = (d: AppData) => d.goals.reduce((s, g) => s + g.saved, 0);

/* ---------- monthly ---------- */
export interface MonthTotals {
  income: number;
  expense: number;
  net: number; // Savings = Income − Expenses
  savingsRate: number; // Savings / Income × 100
  byCategory: Map<string, number>;
  tx: Transaction[];
}

export function monthTotals(d: AppData, ym: string): MonthTotals {
  let income = 0, expense = 0;
  const byCategory = new Map<string, number>();
  const tx = d.transactions.filter(t => monthKey(t.date) === ym);
  for (const t of tx) {
    if (t.type === 'income') income += t.amount;
    else if (t.type === 'expense') {
      expense += t.amount;
      const k = t.categoryId || 'c-other';
      byCategory.set(k, (byCategory.get(k) || 0) + t.amount);
    }
  }
  const net = income - expense;
  return { income, expense, net, savingsRate: income > 0 ? (net / income) * 100 : 0, byCategory, tx };
}

export function monthSeries(d: AppData, endYm: string, n: number) {
  const out: { ym: string; income: number; expense: number }[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const ym = addMonths(endYm, -i);
    const m = monthTotals(d, ym);
    out.push({ ym, income: m.income, expense: m.expense });
  }
  return out;
}

/** Cumulative spend per day of month (for trend lines). */
export function dailyCumulative(d: AppData, ym: string) {
  const days = daysInMonth(ym);
  const arr = new Array(days).fill(0);
  for (const t of d.transactions) {
    if (t.type === 'expense' && monthKey(t.date) === ym) arr[Number(t.date.slice(8)) - 1] += t.amount;
  }
  for (let i = 1; i < days; i++) arr[i] += arr[i - 1];
  return arr as number[];
}

/* ---------- budgets ----------
 * Remaining Budget = Budget Limit − Actual Expenses; Budget Usage = Expenses / Budget × 100 */
export type BudgetState = 'ok' | 'near' | 'over';
export function budgetState(spent: number, limit: number): { pct: number; remaining: number; state: BudgetState } {
  const pct = limit > 0 ? (spent / limit) * 100 : 0;
  return { pct, remaining: limit - spent, state: pct > 100 ? 'over' : pct >= 80 ? 'near' : 'ok' };
}

/** Remaining days in month including today (only meaningful for the current month). */
export function daysLeftInMonth(ym: string) {
  if (ym !== currentMonth()) return 0;
  return daysInMonth(ym) - parseISO(today()).getDate() + 1;
}

/* ---------- goals ---------- */
export function goalStats(saved: number, target: number, deadline?: string) {
  const pct = target > 0 ? Math.min(100, (saved / target) * 100) : 0;
  const remaining = Math.max(0, target - saved);
  let daysLeft: number | null = null;
  let perMonth: number | null = null;
  if (deadline) {
    daysLeft = daysBetween(today(), deadline);
    if (daysLeft > 0 && remaining > 0) perMonth = remaining / Math.max(1, daysLeft / 30.44);
  }
  return { pct, remaining, daysLeft, perMonth, done: target > 0 && saved >= target };
}

/* ---------- recurring ---------- */
export const daysUntil = (r: RecurringPayment) => daysBetween(today(), r.nextDue);
export function monthlyEquivalent(r: RecurringPayment) {
  return r.frequency === 'weekly' ? (r.amount * 52) / 12 : r.frequency === 'yearly' ? r.amount / 12 : r.amount;
}

/* ---------- debts ---------- */
export const debtLeft = (x: Debt) => Math.max(0, x.amount - (x.paid || 0));
export function debtTotals(d: AppData) {
  let owe = 0, owed = 0;
  for (const x of d.debts) {
    const l = debtLeft(x);
    if (x.direction === 'owe') owe += l; else owed += l;
  }
  return { owe, owed, net: owed - owe };
}
