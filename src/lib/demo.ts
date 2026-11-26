import type { AppData, Transaction } from './types';
import { defaultData } from './defaults';
import { addMonths, currentMonth, today } from './format';

/** Sample data for previewing the UI (dev only: open the app with #demo). */
export function demoData(): AppData {
  const d = defaultData();
  d.settings.name = 'Sara';
  d.accounts = [
    { id: 'a-cash', name: 'Cash', type: 'cash', openingBalance: 1500 },
    { id: 'a-bank', name: 'CIB', type: 'bank', openingBalance: 12000 },
    { id: 'a-wallet', name: 'Vodafone Cash', type: 'wallet', openingBalance: 400 },
  ];
  const tx: Transaction[] = [];
  const add = (ym: string, day: number, type: 'income' | 'expense', amount: number, cat: string, acc = 'a-bank', note = '') => {
    const date = `${ym}-${String(day).padStart(2, '0')}`;
    if (date > today()) return;
    tx.push({ id: `${ym}${day}${cat}${amount}`, type, amount, date, accountId: acc, categoryId: `c-${cat}`, note, createdAt: Date.now() });
  };
  for (let i = 5; i >= 0; i--) {
    const ym = addMonths(currentMonth(), -i);
    const k = 1 + ((i * 7) % 5) / 10;
    add(ym, 1, 'income', 18000, 'salary', 'a-bank');
    if (i % 2 === 0) add(ym, 12, 'income', 3500, 'freelance', 'a-bank', 'Logo project');
    add(ym, 2, 'expense', 5000, 'rent', 'a-bank');
    add(ym, 3, 'expense', 450, 'internet', 'a-wallet', 'WE Internet');
    add(ym, 5, 'expense', Math.round(1400 * k), 'food', 'a-cash', 'Carrefour');
    add(ym, 9, 'expense', Math.round(650 * k), 'transport', 'a-cash', 'Uber');
    add(ym, 14, 'expense', Math.round(900 * k), 'bills', 'a-bank', 'Electricity');
    add(ym, 17, 'expense', Math.round(1200 * k), 'shopping', 'a-bank', 'Zara');
    add(ym, 20, 'expense', Math.round(500 * k), 'entertainment', 'a-cash', 'Cinema');
    add(ym, 23, 'expense', Math.round(800 * k), 'food', 'a-cash', 'Talabat');
    add(ym, 25, 'expense', 250, 'subscriptions', 'a-bank', 'Netflix');
  }
  d.transactions = tx;
  d.budgets = [
    { id: 'b1', categoryId: null, limit: 12000 },
    { id: 'b2', categoryId: 'c-food', limit: 2500 },
    { id: 'b3', categoryId: 'c-shopping', limit: 1000 },
    { id: 'b4', categoryId: 'c-transport', limit: 900 },
  ];
  const t = today();
  const plusDays = (n: number) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  d.goals = [
    { id: 'g1', name: 'Emergency fund', target: 50000, saved: 21500, icon: 'shield', color: '#2f7d6d', deadline: plusDays(240), createdAt: 1 },
    { id: 'g2', name: 'Summer trip', target: 15000, saved: 6200, icon: 'plane', color: '#4f7bd9', deadline: plusDays(150), createdAt: 2 },
    { id: 'g3', name: 'New laptop', target: 30000, saved: 30000, icon: 'laptop', color: '#8a6bd1', createdAt: 3 },
    { id: 'g4', name: 'Car', target: 650000, saved: 0, icon: 'car', color: '#c4577a', createdAt: 4, kind: 'purchase', downPaymentPct: 25, installmentMonths: 60 },
  ];
  d.recurring = [
    { id: 'r1', name: 'Rent', amount: 5000, type: 'expense', categoryId: 'c-rent', accountId: 'a-bank', frequency: 'monthly', nextDue: plusDays(3), active: true },
    { id: 'r2', name: 'WE Internet', amount: 450, type: 'expense', categoryId: 'c-internet', accountId: 'a-wallet', frequency: 'monthly', nextDue: plusDays(1), active: true },
    { id: 'r3', name: 'Netflix', amount: 250, type: 'expense', categoryId: 'c-subscriptions', accountId: 'a-bank', frequency: 'monthly', nextDue: plusDays(12), active: true },
    { id: 'r4', name: 'Phone installment', amount: 1200, type: 'expense', categoryId: 'c-installments', accountId: 'a-bank', frequency: 'monthly', nextDue: plusDays(-2), active: true, endDate: plusDays(118) },
    { id: 'r5', name: 'جمعية الشغل', amount: 2000, type: 'expense', categoryId: 'c-other', accountId: 'a-cash', frequency: 'monthly', nextDue: plusDays(5), active: true,
      endDate: plusDays(280), isGameya: true, payoutDate: plusDays(160), payoutAmount: 20000 },
  ];
  d.plan = { salary: 18000, livingCost: null, extraHours: 20, hourlyRate: 200, startCash: 0, strategy: 'debtsFirst',
    events: [{ id: 'e1', name: 'Annual bonus', amount: 9000, date: plusDays(70), type: 'income' }] };
  d.debts = [
    { id: 'd1', direction: 'owe', person: 'Mona', amount: 2000, paid: 500, note: 'Loan', dueDate: plusDays(10), createdAt: Date.now() },
    { id: 'd4', direction: 'owe', person: 'Credit card', amount: 28000, paid: 0, note: 'Visa', createdAt: Date.now() },
    { id: 'd5', direction: 'owe', person: 'Bank loan', amount: 45000, paid: 0, monthlyPayment: 2500, createdAt: Date.now() },
    { id: 'd6', direction: 'owe', person: 'Uncle', amount: 15000, paid: 0, dueDate: plusDays(200), createdAt: Date.now() },
    { id: 'd2', direction: 'owed', person: 'Sara', amount: 750, paid: 0, note: 'Dinner', createdAt: Date.now() },
    { id: 'd3', direction: 'owed', person: 'Ahmed', amount: 1200, paid: 0, dueDate: t, createdAt: Date.now() },
  ];
  return d;
}
