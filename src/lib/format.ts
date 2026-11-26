import type { Frequency, Lang } from './types';

const pad = (n: number) => String(n).padStart(2, '0');
const locale = (lang: Lang) => (lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US');

/* ---------- money ---------- */
const nfCache = new Map<string, Intl.NumberFormat>();
function nf(lang: Lang, currency: string, decimals: number) {
  const k = `${lang}|${currency}|${decimals}`;
  let f = nfCache.get(k);
  if (!f) {
    try {
      f = new Intl.NumberFormat(locale(lang), {
        style: 'currency', currency, currencyDisplay: lang === 'ar' ? 'symbol' : 'code',
        minimumFractionDigits: decimals, maximumFractionDigits: decimals,
      });
    } catch {
      f = new Intl.NumberFormat(locale(lang), { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    }
    nfCache.set(k, f);
  }
  return f;
}

export function formatMoney(n: number, lang: Lang, currency: string, opts: { decimals?: boolean; sign?: boolean } = {}) {
  const rounded = Math.round(n * 100) / 100;
  const decimals = opts.decimals || rounded % 1 !== 0 ? 2 : 0;
  const s = nf(lang, currency, decimals).format(Math.abs(rounded)).replace(/\u00a0/g, ' ').replace(/[\u200e\u200f\u061c]/g, '');
  const sign = rounded < 0 ? '−' : opts.sign && rounded > 0 ? '+' : '';
  return sign ? `${sign}${s}` : s;
}

export function formatNumber(n: number, digits = 0) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(n);
}

/** Accepts Arabic-Indic digits and comma/arabic decimal separators. */
export function parseAmount(v: string): number {
  const s = String(v || '')
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[٫,]/g, '.')
    .replace(/[^\d.]/g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/* ---------- dates (all local, YYYY-MM-DD strings) ---------- */
export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toISO(new Date());
export const monthKey = (date: string) => date.slice(0, 7);
export const currentMonth = () => today().slice(0, 7);
export const parseISO = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d || 1);
};

export function addMonths(ym: string, delta: number) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
export function daysInMonth(ym: string) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}
export function daysBetween(from: string, to: string) {
  return Math.round((parseISO(to).getTime() - parseISO(from).getTime()) / 86400000);
}

export function advanceDate(date: string, freq: Frequency) {
  const d = parseISO(date);
  if (freq === 'weekly') d.setDate(d.getDate() + 7);
  else {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + (freq === 'monthly' ? 1 : 12));
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  }
  return toISO(d);
}

export function monthLabel(ym: string, lang: Lang, short = false) {
  return new Intl.DateTimeFormat(locale(lang), short ? { month: 'short' } : { month: 'long', year: 'numeric' }).format(parseISO(ym + '-01'));
}
export function dateLabel(date: string, lang: Lang, withYear = false) {
  return new Intl.DateTimeFormat(locale(lang), { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}) }).format(parseISO(date));
}
export function weekdayLabel(date: string, lang: Lang) {
  return new Intl.DateTimeFormat(locale(lang), { weekday: 'long' }).format(parseISO(date));
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
