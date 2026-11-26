import type { AppData, Category } from './types';

/** Categorical palette — distinguishable in both light and dark themes. */
export const PALETTE = ['#2f7d6d', '#e07b39', '#4f7bd9', '#c4577a', '#8a6bd1', '#c9a227', '#2e9db5', '#7c8f3a', '#b0603d', '#6b7280', '#d1495b', '#3f8f4f'];

const ex = (key: string, icon: string, color: string): Category => ({ id: `c-${key}`, key, type: 'expense', icon, color });
const inc = (key: string, icon: string, color: string): Category => ({ id: `c-${key}`, key, type: 'income', icon, color });

export const DEFAULT_CATEGORIES: Category[] = [
  ex('food', 'utensils', PALETTE[1]),
  ex('transport', 'car', PALETTE[2]),
  ex('bills', 'zap', PALETTE[5]),
  ex('rent', 'home', PALETTE[0]),
  ex('shopping', 'shopping-bag', PALETTE[3]),
  ex('health', 'heart-pulse', PALETTE[10]),
  ex('entertainment', 'popcorn', PALETTE[4]),
  ex('education', 'graduation-cap', PALETTE[6]),
  ex('internet', 'smartphone', PALETTE[7]),
  ex('subscriptions', 'repeat', PALETTE[8]),
  ex('installments', 'credit-card', PALETTE[11]),
  ex('personal', 'sparkles', PALETTE[3]),
  ex('gifts', 'gift', PALETTE[1]),
  ex('other', 'package', PALETTE[9]),
  inc('salary', 'briefcase', PALETTE[0]),
  inc('freelance', 'laptop', PALETTE[2]),
  inc('bonus', 'award', PALETTE[5]),
  inc('investment', 'trending-up', PALETTE[4]),
  inc('otherIncome', 'coins', PALETTE[9]),
];

export function defaultData(): AppData {
  return {
    version: 2,
    settings: { lang: 'ar', theme: 'system', currency: 'EGP', savingsTarget: 20, hideBalance: false, name: '' },
    accounts: [{ id: 'a-cash', name: 'Cash', type: 'cash', openingBalance: 0 }],
    categories: DEFAULT_CATEGORIES.map(c => ({ ...c })),
    transactions: [],
    budgets: [],
    goals: [],
    recurring: [],
    debts: [],
    plan: { salary: null, livingCost: null, extraHours: 0, hourlyRate: 0, startCash: 0, strategy: 'debtsFirst', events: [] },
  };
}

export const CURRENCIES = ['EGP', 'USD', 'EUR', 'SAR', 'AED', 'KWD', 'QAR', 'GBP'];
export const GOAL_ICONS = ['target', 'shield', 'plane', 'home', 'car', 'laptop', 'smartphone', 'graduation-cap', 'gift', 'heart', 'piggy-bank', 'gem'];
export const CATEGORY_ICONS = ['utensils', 'car', 'zap', 'home', 'shopping-bag', 'heart-pulse', 'popcorn', 'graduation-cap', 'smartphone', 'repeat',
  'credit-card', 'sparkles', 'gift', 'package', 'coffee', 'dumbbell', 'baby', 'paw-print', 'shirt', 'fuel', 'plane', 'briefcase', 'laptop', 'coins'];
