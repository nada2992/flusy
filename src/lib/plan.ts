/**
 * Cash-flow planner: simulates the coming months one by one.
 *
 *   income  = salary + freelance + extra work hours (what-if) + one-off income (جمعية payout, money owed back, bonuses)
 *   free    = salary + freelance − commitments (each ends on its own end date)
 *             − fixed debt installments − installments of purchases already made
 *   save    = the monthly saving amount (chosen, or recommended by saveAdvice); spend = free − save
 *   surplus = income − spend − commitments − one-off expenses  → goes to debts first (nearest due date, then smallest),
 *             then to goals (nearest deadline first). With the "split" strategy it is shared 50/50.
 */
import type { AppData, Debt, RecurringPayment, SavingsGoal } from './types';
import { addMonths, currentMonth, monthKey } from './format';
import { debtLeft } from './calc';

export type Milestone =
  | { kind: 'debtPaid'; name: string }
  | { kind: 'goalReached'; name: string; purchase: boolean; installment?: number; months?: number }
  | { kind: 'commitmentEnds'; name: string; amount: number }
  | { kind: 'installmentEnds'; name: string; amount: number }
  | { kind: 'payout'; name: string; amount: number }
  | { kind: 'event'; name: string; amount: number; type: 'income' | 'expense' }
  | { kind: 'deficit'; amount: number; hours: number | null };

export interface MonthRow {
  ym: string;
  salary: number;
  extra: number;
  oneOffIn: number;
  living: number; // money available to spend that month
  commitments: number;
  oneOffOut: number;
  income: number;
  out: number;
  surplus: number;
  toDebts: number;
  toGoals: number;
  cash: number; // unallocated cash carried forward (negative = shortfall)
  debtRemaining: number;
  goalsSaved: number;
  goalSaved: Record<string, number>;
  debtRem: Record<string, number>;
  milestones: Milestone[];
}

export interface PlanResult {
  start: string;
  rows: MonthRow[];
  salary: number;
  /** monthly saving amount used by the plan */
  save: number;
  saveAuto: boolean;
  advice: SaveAdvice;
  freelance: number;
  /** extra income from the what-if hours */
  extraIncome: number;
  /** derived from the salary: salary / work hours in a month */
  hourlyRate: number;
  salaryAuto: boolean;
  totalDebt: number;
  debtFreeYm: string | null;
  debtPayoff: Record<string, string | null>;
  goalReached: Record<string, string | null>;
  firstDeficit: string | null;
  /** per goal/debt with a deadline that the plan misses: extra money (and hours) needed per month */
  shortfalls: { id: string; name: string; kind: 'goal' | 'debt'; deadline: string; perMonth: number; hours: number | null }[];
}

const HORIZON = 60;
/** 22 working days × 8 hours */
export const WORK_HOURS_PER_MONTH = 176;
const monthlyFactor = (r: RecurringPayment) => (r.frequency === 'weekly' ? 52 / 12 : 1);

/* ---------- estimates from history ---------- */
function lastFullMonths(n: number) {
  return Array.from({ length: n }, (_, i) => addMonths(currentMonth(), -(i + 1)));
}

export function estimateSalary(d: AppData) {
  const rec = d.recurring.filter(r => r.active && r.type === 'income' && !r.isGameya)
    .reduce((s, r) => s + (r.frequency === 'yearly' ? r.amount / 12 : r.amount * monthlyFactor(r)), 0);
  if (rec > 0) return rec;
  const months = lastFullMonths(3);
  const totals = months.map(ym => d.transactions.filter(t => t.type === 'income' && t.categoryId === 'c-salary' && monthKey(t.date) === ym).reduce((s, t) => s + t.amount, 0));
  const withData = totals.filter(x => x > 0);
  return withData.length ? Math.round(withData.reduce((a, b) => a + b, 0) / withData.length) : 0;
}

/** Average day-to-day spending: expenses that are not recurring commitments and not debt payments. */
export function estimateLiving(d: AppData) {
  const months = lastFullMonths(3);
  const commitments = d.recurring.filter(r => r.type === 'expense');
  // a manually-entered rent/installment payment matches a commitment → already counted there
  const isCommitment = (t: AppData['transactions'][number]) =>
    !!t.recurringId || commitments.some(r => r.categoryId === t.categoryId && Math.abs(r.amount - t.amount) <= r.amount * 0.02);
  const totals = months.map(ym => d.transactions
    .filter(t => t.type === 'expense' && !t.debtId && !isCommitment(t) && monthKey(t.date) === ym)
    .reduce((s, t) => s + t.amount, 0));
  const withData = totals.filter(x => x > 0);
  return withData.length ? Math.round(withData.reduce((a, b) => a + b, 0) / withData.length) : 0;
}

/* ---------- how much to save ---------- */
export interface SaveAdvice {
  income: number;
  fixed: number; // commitments + fixed debt installments in the first plan month
  free: number; // income − fixed
  base: number; // savings target % of income
  pct: number;
  deadlineNeed: number; // per month, to hit every dated goal and debt in time
  recommended: number;
  short: boolean; // dated goals need more than is free
}

const monthsUntil = (from: string, ym: string) =>
  Math.max(1, (Number(ym.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(ym.slice(5, 7)) - Number(from.slice(5, 7)) + 1);

export function saveAdvice(d: AppData): SaveAdvice {
  const start = addMonths(currentMonth(), 1);
  const salary = d.plan.salary ?? estimateSalary(d);
  const income = salary + (d.plan.freelance || 0);
  const fixed = d.recurring.reduce((s, r) => s + recurringCostIn(r, start), 0)
    + d.debts.filter(x => x.direction === 'owe' && x.monthlyPayment && debtLeft(x) > 0).reduce((s, x) => s + Math.min(x.monthlyPayment!, debtLeft(x)), 0);
  const free = Math.max(0, income - fixed);
  const pct = d.settings.savingsTarget || 20;
  const base = (income * pct) / 100;
  let deadlineNeed = 0;
  for (const g of d.goals) {
    const need = purchaseNeed(g).need - g.saved;
    if (g.deadline && need > 0) deadlineNeed += need / monthsUntil(start, monthKey(g.deadline) < start ? start : monthKey(g.deadline));
  }
  for (const x of d.debts) {
    if (x.direction === 'owe' && x.dueDate && !x.monthlyPayment && debtLeft(x) > 0)
      deadlineNeed += debtLeft(x) / monthsUntil(start, monthKey(x.dueDate) < start ? start : monthKey(x.dueDate));
  }
  const recommended = Math.min(free, Math.ceil(Math.max(base, deadlineNeed) / 50) * 50);
  return { income, fixed, free, base, pct, deadlineNeed, recommended, short: deadlineNeed > free + 0.5 };
}

/* ---------- helpers ---------- */
function recurringCostIn(r: RecurringPayment, ym: string) {
  if (!r.active || r.type !== 'expense') return 0;
  const first = monthKey(r.nextDue);
  if (ym < first) return 0;
  if (r.endDate && ym > monthKey(r.endDate)) return 0;
  if (r.frequency === 'yearly') return ym.slice(5) === first.slice(5) ? r.amount : 0;
  return r.amount * monthlyFactor(r);
}

export function purchaseNeed(g: SavingsGoal) {
  if (g.kind === 'purchase' && g.installmentMonths && g.downPaymentPct != null && g.downPaymentPct < 100) {
    const down = (g.target * g.downPaymentPct) / 100;
    return { need: down, installment: (g.target - down) / g.installmentMonths, months: g.installmentMonths };
  }
  return { need: g.target, installment: 0, months: 0 };
}

function debtOrder(a: Debt & { rem: number }, b: Debt & { rem: number }) {
  return (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || a.rem - b.rem;
}

/* ---------- simulation ---------- */
export function simulate(d: AppData, extraHoursDelta = 0): PlanResult {
  const p = d.plan;
  const start = addMonths(currentMonth(), 1);
  const salaryAuto = p.salary == null;
  const salary = salaryAuto ? estimateSalary(d) : p.salary!;
  const advice = saveAdvice(d);
  const saveAuto = p.saveAmount == null;
  const save = saveAuto ? advice.recommended : p.saveAmount!;
  const freelance = p.freelance || 0;
  const hourlyRate = salary / WORK_HOURS_PER_MONTH;
  const extraIncome = Math.max(0, extraHoursDelta) * hourlyRate;
  const hoursFor = (amount: number) => (hourlyRate > 0 ? Math.ceil(amount / hourlyRate) : null);

  const debts = d.debts.filter(x => x.direction === 'owe' && debtLeft(x) > 0).map(x => ({ ...x, rem: debtLeft(x) }));
  const totalDebt = debts.reduce((s, x) => s + x.rem, 0);
  const owedBack = d.debts.filter(x => x.direction === 'owed' && debtLeft(x) > 0 && x.dueDate);
  const goals = d.goals
    .filter(g => g.target > 0)
    .map(g => ({ ...g, ...purchaseNeed(g), cur: g.saved, done: false, bought: false }))
    .sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999') || a.createdAt - b.createdAt);
  /** a goal with a date is reached (bought) on that date, even if the money is ready earlier */
  const buyMonth = (g: (typeof goals)[number]) =>
    g.deadline && monthKey(g.deadline) >= start ? monthKey(g.deadline) : null;
  for (const g of goals) if (g.cur >= g.need) { g.done = true; g.bought = !buyMonth(g); }

  const debtPayoff: Record<string, string | null> = Object.fromEntries(debts.map(x => [x.id, null]));
  const goalReached: Record<string, string | null> = Object.fromEntries(goals.map(g => [g.id, g.bought ? 'done' : null]));
  const purchaseInstallments: { name: string; amount: number; from: string; to: string }[] = [];
  const reach = (g: (typeof goals)[number], ym: string, ms: Milestone[]) => {
    g.bought = true; goalReached[g.id] = ym;
    if (g.installment > 0) {
      purchaseInstallments.push({ name: g.name, amount: g.installment, from: addMonths(ym, 1), to: addMonths(ym, g.months) });
      ms.push({ kind: 'goalReached', name: g.name, purchase: true, installment: g.installment, months: g.months });
    } else ms.push({ kind: 'goalReached', name: g.name, purchase: g.kind === 'purchase' });
  };

  const rows: MonthRow[] = [];
  let cash = p.startCash || 0;

  for (let i = 0; i < HORIZON; i++) {
    const ym = addMonths(start, i);
    const ms: Milestone[] = [];

    // goals whose money was ready earlier happen on their date
    for (const g of goals) if (g.done && !g.bought && buyMonth(g) === ym) reach(g, ym, ms);

    // income
    let oneOffIn = 0;
    for (const r of d.recurring) {
      if (r.active && r.isGameya && r.payoutDate && r.payoutAmount && monthKey(r.payoutDate) === ym) {
        oneOffIn += r.payoutAmount; ms.push({ kind: 'payout', name: r.name, amount: r.payoutAmount });
      }
    }
    for (const x of owedBack) {
      const when = monthKey(x.dueDate!) < start ? start : monthKey(x.dueDate!);
      if (when === ym) { oneOffIn += debtLeft(x); ms.push({ kind: 'event', name: x.person, amount: debtLeft(x), type: 'income' }); }
    }
    let oneOffOut = 0;
    for (const e of p.events) {
      if (monthKey(e.date) !== ym) continue;
      if (e.type === 'income') oneOffIn += e.amount; else oneOffOut += e.amount;
      ms.push({ kind: 'event', name: e.name, amount: e.amount, type: e.type });
    }

    // commitments
    let commitments = 0;
    for (const r of d.recurring) {
      commitments += recurringCostIn(r, ym);
      if (r.active && r.type === 'expense' && r.endDate && addMonths(monthKey(r.endDate), 1) === ym) {
        ms.push({ kind: 'commitmentEnds', name: r.name, amount: r.amount * monthlyFactor(r) });
      }
    }
    for (const pi of purchaseInstallments) {
      if (ym >= pi.from && ym <= pi.to) commitments += pi.amount;
      if (addMonths(pi.to, 1) === ym) ms.push({ kind: 'installmentEnds', name: pi.name, amount: pi.amount });
    }
    let fixedDebt = 0;
    for (const x of debts) {
      if (x.rem > 0 && x.monthlyPayment) {
        const pay = Math.min(x.monthlyPayment, x.rem);
        x.rem -= pay; fixedDebt += pay;
        if (x.rem <= 0.005) { x.rem = 0; debtPayoff[x.id] = ym; ms.push({ kind: 'debtPaid', name: x.person }); }
      }
    }

    const income = salary + freelance + extraIncome + oneOffIn;
    const living = Math.max(0, salary + freelance - commitments - fixedDebt - save);
    const out = living + commitments + fixedDebt + oneOffOut;
    const surplus = income - out;
    cash += surplus;

    // allocate
    let toDebts = fixedDebt, toGoals = 0;
    if (cash < 0) {
      ms.push({ kind: 'deficit', amount: -cash, hours: hoursFor(-cash) });
    } else {
      const openDebts = () => debts.filter(x => x.rem > 0 && !x.monthlyPayment).sort(debtOrder);
      const openGoals = () => goals.filter(g => !g.done);
      const payDebts = (budget: number) => {
        let used = 0;
        for (const x of openDebts()) {
          if (budget - used <= 0) break;
          const pay = Math.min(x.rem, budget - used);
          x.rem -= pay; used += pay;
          if (x.rem <= 0.005) { x.rem = 0; debtPayoff[x.id] = ym; ms.push({ kind: 'debtPaid', name: x.person }); }
        }
        return used;
      };
      const fundGoals = (budget: number) => {
        let used = 0;
        for (const g of openGoals()) {
          if (budget - used <= 0) break;
          const add = Math.min(g.need - g.cur, budget - used);
          g.cur += add; used += add;
          if (g.cur >= g.need - 0.005) {
            g.done = true;
            const when = buyMonth(g);
            if (!when || when <= ym) reach(g, ym, ms);
          }
        }
        return used;
      };
      if (p.strategy === 'split' && openDebts().length && openGoals().length) {
        const half = cash / 2;
        let d1 = payDebts(half);
        let g1 = fundGoals(cash - half);
        // whatever one side couldn't use goes to the other
        const left = cash - d1 - g1;
        if (left > 0) { d1 += payDebts(left); g1 += fundGoals(cash - d1 - g1); }
        toDebts += d1; toGoals += g1; cash -= d1 + g1;
      } else {
        const d1 = payDebts(cash); cash -= d1; toDebts += d1;
        const g1 = fundGoals(cash); cash -= g1; toGoals += g1;
      }
    }

    rows.push({
      ym, salary, extra: freelance + extraIncome, oneOffIn, living, commitments: commitments + fixedDebt, oneOffOut,
      income, out, surplus, toDebts, toGoals, cash,
      debtRemaining: debts.reduce((s, x) => s + x.rem, 0),
      goalsSaved: goals.reduce((s, g) => s + g.cur, 0),
      goalSaved: Object.fromEntries(goals.map(g => [g.id, g.cur])),
      debtRem: Object.fromEntries(debts.map(x => [x.id, x.rem])),
      milestones: ms,
    });
  }

  const debtFreeYm = totalDebt === 0 ? null : rows.find(r => r.debtRemaining <= 0.005)?.ym || null;

  // deadlines the plan misses
  const shortfalls: PlanResult['shortfalls'] = [];
  for (const g of goals) {
    if (!g.deadline || g.saved >= g.need) continue;
    const dl = monthKey(g.deadline);
    const reached = goalReached[g.id];
    if (reached && reached <= dl) continue;
    const row = rows.find(r => r.ym === dl) || rows[rows.length - 1];
    const monthsLeft = Math.max(1, rows.findIndex(r => r.ym === dl) + 1);
    const gap = g.need - (row?.goalSaved[g.id] ?? g.saved);
    if (gap > 0) shortfalls.push({ id: g.id, name: g.name, kind: 'goal', deadline: g.deadline, perMonth: gap / monthsLeft, hours: hoursFor(gap / monthsLeft) });
  }
  for (const x of d.debts.filter(x => x.direction === 'owe' && debtLeft(x) > 0 && x.dueDate)) {
    const dl = monthKey(x.dueDate!) < start ? start : monthKey(x.dueDate!);
    const paid = debtPayoff[x.id];
    if (paid && paid <= dl) continue;
    const idx = rows.findIndex(r => r.ym === dl);
    const monthsLeft = Math.max(1, idx + 1);
    const remAtDue = (idx >= 0 ? rows[idx] : rows[rows.length - 1]).debtRem[x.id] ?? 0;
    if (remAtDue > 0) shortfalls.push({ id: x.id, name: x.person, kind: 'debt', deadline: x.dueDate!, perMonth: remAtDue / monthsLeft, hours: hoursFor(remAtDue / monthsLeft) });
  }

  return {
    start, rows, salary, save, saveAuto, advice, freelance, extraIncome, hourlyRate, salaryAuto, totalDebt, debtFreeYm,
    debtPayoff, goalReached, firstDeficit: rows.find(r => r.cash < 0)?.ym || null, shortfalls,
  };
}
