export type Lang = 'en' | 'ar';
export type Theme = 'system' | 'light' | 'dark';
export type AccountType = 'cash' | 'bank' | 'card' | 'wallet';
export type TxType = 'income' | 'expense' | 'transfer';
export type Frequency = 'weekly' | 'monthly' | 'yearly';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  openingBalance: number;
  archived?: boolean;
}

export interface Category {
  id: string;
  /** translation key for built-in categories; custom categories use `name` */
  key?: string;
  name?: string;
  type: 'income' | 'expense';
  icon: string;
  color: string;
}

export interface Transaction {
  id: string;
  type: TxType;
  amount: number;
  date: string; // YYYY-MM-DD
  accountId: string;
  toAccountId?: string; // transfers only
  categoryId?: string; // income / expense only
  note?: string;
  recurringId?: string;
  /** set when the transaction is a debt payment (excluded from living-cost estimates) */
  debtId?: string;
  createdAt: number;
}

export interface Budget {
  id: string;
  /** null = overall monthly budget */
  categoryId: string | null;
  limit: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target: number;
  saved: number;
  deadline?: string;
  icon: string;
  color: string;
  createdAt: number;
  /** purchase = a big buy (car, flat…): target is the price, optionally with a down payment + installments */
  kind?: 'saving' | 'purchase';
  downPaymentPct?: number; // 0–100; 100 or undefined = pay in full
  installmentMonths?: number;
}

export interface RecurringPayment {
  id: string;
  name: string;
  amount: number;
  type: 'income' | 'expense';
  categoryId: string;
  accountId: string;
  frequency: Frequency;
  nextDue: string; // YYYY-MM-DD
  active: boolean;
  /** last payment date (installments, جمعية…) — after it the commitment ends */
  endDate?: string;
  /** جمعية: the month you receive the pot, and how much */
  isGameya?: boolean;
  payoutDate?: string;
  payoutAmount?: number;
}

export interface PlanEvent {
  id: string;
  name: string;
  amount: number;
  date: string; // YYYY-MM-DD
  type: 'income' | 'expense';
}

export interface PlanSettings {
  /** null = estimate automatically */
  salary: number | null;
  /** how much to put aside each month; null = use the recommended amount */
  saveAmount: number | null;
  freelance: number; // usual freelance income per month, added on top of the salary
  startCash: number; // cash already set aside for the plan
  strategy: 'debtsFirst' | 'split';
  events: PlanEvent[];
}

export interface Debt {
  id: string;
  /** owe = I owe them, owed = they owe me */
  direction: 'owe' | 'owed';
  person: string;
  amount: number;
  paid: number;
  note?: string;
  dueDate?: string;
  /** agreed fixed monthly installment, if any */
  monthlyPayment?: number;
  createdAt: number;
}

export interface Settings {
  lang: Lang;
  theme: Theme;
  currency: string;
  savingsTarget: number; // % of income
  hideBalance: boolean;
  name: string;
}

export interface AppData {
  version: 2;
  settings: Settings;
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  recurring: RecurringPayment[];
  debts: Debt[];
  plan: PlanSettings;
}
