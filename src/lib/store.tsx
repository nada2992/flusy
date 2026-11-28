import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppData, Category, Settings } from './types';
import { defaultData, DEFAULT_CATEGORIES } from './defaults';
import { formatMoney, today, uid } from './format';
import { translate, type TKey } from './i18n';
import { demoData } from './demo';

const KEY = 'flusy-data-v2';
const LEGACY_KEY = 'flousy-data-v1';

/* ---------- persistence & migration ---------- */
export function normalize(raw: Partial<AppData>): AppData {
  const def = defaultData();
  const d: AppData = {
    ...def,
    ...raw,
    version: 2,
    settings: { ...def.settings, ...(raw.settings || {}) },
    plan: { ...def.plan, ...(raw.plan || {}) },
  } as AppData;
  if (!Array.isArray(d.plan.events)) d.plan.events = [];
  if (typeof d.plan.freelance !== 'number') d.plan.freelance = 0;
  if (d.plan.saveAmount === undefined) d.plan.saveAmount = null;
  for (const k of ['accounts', 'categories', 'transactions', 'budgets', 'goals', 'recurring', 'debts'] as const) {
    if (!Array.isArray(d[k])) (d as any)[k] = (def as any)[k];
  }
  if (!d.accounts.length) d.accounts = def.accounts;
  // make sure built-in categories exist (new ones added in updates)
  for (const c of DEFAULT_CATEGORIES) if (!d.categories.some(x => x.id === c.id)) d.categories.push({ ...c });
  return d;
}

/** Imports data saved by the first (vanilla JS) version of the app. */
function migrateLegacy(old: any): AppData {
  const d = defaultData();
  const exMap: Record<string, string> = {
    'أكل': 'food', 'مواصلات': 'transport', 'فواتير': 'bills', 'إيجار': 'rent', 'لبس': 'shopping', 'صحة': 'health',
    'خروجات': 'entertainment', 'تسوق': 'shopping', 'تعليم': 'education', 'هدايا': 'gifts', 'موبايل ونت': 'internet', 'أخرى': 'other',
  };
  const inMap: Record<string, string> = { 'مرتب': 'salary', 'شغل إضافي': 'freelance' };
  d.settings.lang = 'ar';
  if (old.settings?.savePct != null) d.settings.savingsTarget = Number(old.settings.savePct) || 20;
  for (const t of old.tx || []) {
    const isIn = t.type === 'in';
    d.transactions.push({
      id: t.id || uid(), type: isIn ? 'income' : 'expense', amount: Number(t.amount) || 0, date: t.date || today(),
      accountId: 'a-cash', categoryId: 'c-' + (isIn ? inMap[t.cat] || 'otherIncome' : exMap[t.cat] || 'other'),
      note: t.note || '', createdAt: Date.now(),
    });
  }
  for (const x of old.debts || []) {
    d.debts.push({
      id: x.id || uid(), direction: x.dir === 'owed' ? 'owed' : 'owe', person: x.person || '', amount: Number(x.amount) || 0,
      paid: Number(x.paid) || 0, note: x.note || '', dueDate: x.due || undefined, createdAt: Date.now(),
    });
  }
  const saves: any[] = old.saves || [];
  const savedFor = (gid: string) => saves.filter(s => (s.goalId || '') === gid).reduce((a, s) => a + (Number(s.amount) || 0), 0);
  for (const g of old.goals || []) {
    d.goals.push({ id: g.id || uid(), name: g.name, target: Number(g.target) || 0, saved: Math.max(0, savedFor(g.id)), icon: 'target', color: '#2f7d6d', createdAt: Date.now() });
  }
  const general = savedFor('');
  if (general > 0) d.goals.push({ id: uid(), name: 'ادخار عام', target: 0, saved: general, icon: 'piggy-bank', color: '#2f7d6d', createdAt: Date.now() });
  return d;
}

/** Demo mode never writes to storage, so real data stays untouched. */
const DEMO = import.meta.env.DEV && location.hash.startsWith('#demo');

/** The in-app AI chat was removed: clear its key and history from this device. */
function clearOldChatData() {
  try { for (const k of ['flusy-gemini-key', 'flusy-chat-v2', 'flusy-ai-key', 'flusy-chat-v1', 'flusy-chat-applied']) localStorage.removeItem(k); } catch { /* ignore */ }
}

function load(): AppData {
  clearOldChatData();
  if (DEMO) {
    const d = normalize(demoData());
    if (location.hash.includes('en')) d.settings.lang = 'en';
    if (location.hash.includes('dark')) d.settings.theme = 'dark';
    return d;
  }
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) return migrateLegacy(JSON.parse(legacy));
  } catch { /* fall through */ }
  return defaultData();
}

/* ---------- context ---------- */
type Collection = 'accounts' | 'categories' | 'transactions' | 'budgets' | 'goals' | 'recurring' | 'debts';
type Item<K extends Collection> = AppData[K][number];

interface Store {
  data: AppData;
  setData: (fn: (d: AppData) => AppData) => void;
  upsert: <K extends Collection>(k: K, item: Item<K>) => void;
  remove: (k: Collection, id: string) => void;
  setSettings: (s: Partial<Settings>) => void;
  replaceAll: (d: AppData) => void;
  t: (key: TKey, vars?: Record<string, string | number>) => string;
  money: (n: number, opts?: { decimals?: boolean; sign?: boolean }) => string;
  catName: (c?: Category) => string;
  toast: (msg: string) => void;
  toastMsg: string | null;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setDataState] = useState<AppData>(load);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<number>();

  useEffect(() => {
    if (DEMO) return;
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* storage full or blocked */ }
  }, [data]);

  // language, direction and theme on <html>
  const { lang, theme } = data.settings;
  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    html.dataset.theme = theme;
  }, [lang, theme]);

  const setData = useCallback((fn: (d: AppData) => AppData) => setDataState(fn), []);
  const upsert = useCallback(<K extends Collection>(k: K, item: Item<K>) => {
    setDataState(d => {
      const list = d[k] as Item<K>[];
      const i = list.findIndex(x => x.id === item.id);
      const next = i >= 0 ? list.map(x => (x.id === item.id ? item : x)) : [...list, item];
      return { ...d, [k]: next };
    });
  }, []);
  const remove = useCallback((k: Collection, id: string) => {
    setDataState(d => ({ ...d, [k]: (d[k] as { id: string }[]).filter(x => x.id !== id) }));
  }, []);
  const setSettings = useCallback((s: Partial<Settings>) => setDataState(d => ({ ...d, settings: { ...d.settings, ...s } })), []);
  const replaceAll = useCallback((d: AppData) => setDataState(normalize(d)), []);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(null), 2200);
  }, []);

  const value = useMemo<Store>(() => {
    const t = (key: TKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
    return {
      data, setData, upsert, remove, setSettings, replaceAll, toast, toastMsg, t,
      money: (n, opts) => formatMoney(n, lang, data.settings.currency, opts),
      catName: c => (!c ? t('cat.other') : c.key ? t(`cat.${c.key}` as TKey) : c.name || ''),
    };
  }, [data, lang, setData, upsert, remove, setSettings, replaceAll, toast, toastMsg]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside provider');
  return s;
}
