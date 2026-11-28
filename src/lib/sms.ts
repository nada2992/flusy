/**
 * Reads a bank / wallet SMS (Arabic or English) and pulls out what's needed for a transaction:
 * amount, income or expense, date, merchant, and the last digits of the card/account.
 * Works on the common Egyptian formats (CIB, NBE, Banque Misr, QNB, InstaPay, wallets) without
 * knowing any one bank's exact wording.
 */
import type { AppData, TxType } from './types';
import { today } from './format';

export interface ParsedSms {
  amount: number | null;
  type: TxType | null;
  date: string | null;
  merchant: string | null;
  last4: string | null;
  accountId: string | null;
  categoryId: string | null;
}

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function normalize(text: string) {
  return text
    .replace(/[٠-٩]/g, d => String(AR_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, d => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/٫/g, '.').replace(/٬/g, ',')
    .replace(/[‎‏‪-‮]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const CUR = '(?:EGP|E\\.?G\\.?P|LE|L\\.E\\.?|E£|£|جنيه(?:ا)?(?: مصري)?|جنية|ج\\.?م\\.?|جم)';
const NUM = '(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)';
const BALANCE = /(balance|bal\b|available|avl|الرصيد|رصيدك|رصيد|المتاح|الحد المتاح|limit)/i;

function findAmount(s: string): number | null {
  const patterns = [new RegExp(`${CUR}\\s*${NUM}`, 'gi'), new RegExp(`${NUM}\\s*${CUR}`, 'gi')];
  const hits: { idx: number; value: number }[] = [];
  for (const re of patterns) {
    for (const m of s.matchAll(re)) {
      const raw = m[1];
      const value = Number(raw.replace(/,/g, ''));
      if (!value) continue;
      // skip amounts that are the remaining balance / available limit
      const before = s.slice(Math.max(0, m.index! - 28), m.index!);
      if (BALANCE.test(before)) continue;
      hits.push({ idx: m.index!, value });
    }
  }
  if (hits.length) return hits.sort((a, b) => a.idx - b.idx)[0].value;
  // no currency written: take the first decimal number that isn't a date, time or card number
  const loose = /(?:^|[^\d/:\-*xX])(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+\.\d{1,2})(?![\d/:\-])/g;
  for (const m of s.matchAll(loose)) {
    const before = s.slice(Math.max(0, m.index! - 28), m.index!);
    if (BALANCE.test(before)) continue;
    const v = Number(m[1].replace(/,/g, ''));
    if (v) return v;
  }
  return null;
}

const INCOME = [
  'credited', 'received', 'deposit', 'deposited', 'refund', 'refunded', 'reversal', 'salary', 'incoming', 'cashback', 'added to',
  'إيداع', 'ايداع', 'إضافة', 'اضافة', 'أضيف', 'اضيف', 'استلام', 'استلمت', 'تم استلام', 'وارد', 'تحويل وارد', 'مرتب', 'راتب', 'استرداد', 'مرتجع',
];
const EXPENSE = [
  'debited', 'debit', 'purchase', 'purchased', 'spent', 'withdrawn', 'withdrawal', 'paid', 'payment', 'charged', 'sent', 'transferred to', 'pos', 'atm',
  'خصم', 'شراء', 'سحب', 'دفع', 'سداد', 'تحويل صادر', 'تم تحويل', 'حولت', 'مدين', 'مشتريات',
];

function findType(s: string): TxType | null {
  const low = s.toLowerCase();
  const first = (words: string[]) => {
    let best = Infinity;
    for (const w of words) {
      const re = /^[a-z ]+$/.test(w) ? new RegExp(`\\b${w}\\b`) : new RegExp(w);
      const m = low.match(re);
      if (m && m.index! < best) best = m.index!;
    }
    return best;
  };
  const i = first(INCOME), e = first(EXPENSE);
  if (i === Infinity && e === Infinity) return null;
  return i < e ? 'income' : 'expense';
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  يناير: 1, فبراير: 2, مارس: 3, ابريل: 4, أبريل: 4, مايو: 5, يونيو: 6, يوليو: 7, اغسطس: 8, أغسطس: 8, سبتمبر: 9, اكتوبر: 10, أكتوبر: 10, نوفمبر: 11, ديسمبر: 12,
};

function iso(y: number, m: number, d: number) {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const s = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return s > today() ? null : s; // a bank message can't be from the future
}

function findDate(s: string): string | null {
  let m = s.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  if (m) return iso(+m[3], +m[2], +m[1]); // Egyptian banks write day/month/year
  m = s.match(/\b(\d{1,2})[-\s]?([A-Za-z]{3})[a-z]*[-\s,]*(\d{2,4})?\b/);
  if (m && MONTHS[m[2].toLowerCase()]) return iso(m[3] ? +m[3] : new Date().getFullYear(), MONTHS[m[2].toLowerCase()], +m[1]);
  m = s.match(/(\d{1,2})\s*(يناير|فبراير|مارس|ابريل|أبريل|مايو|يونيو|يوليو|اغسطس|أغسطس|سبتمبر|اكتوبر|أكتوبر|نوفمبر|ديسمبر)\s*(\d{4})?/);
  if (m) return iso(m[3] ? +m[3] : new Date().getFullYear(), MONTHS[m[2]], +m[1]);
  m = s.match(/\b(\d{1,2})\/(\d{1,2})\b(?![/\d])/); // dd/mm without year
  if (m) return iso(new Date().getFullYear(), +m[2], +m[1]);
  return null;
}

function findLast4(s: string): string | null {
  const m = s.match(/(?:\*+|x{2,}|X{2,}|ending(?: with| in)?|ending:|ينتهي ب|المنتهي ب|المنتهية ب|رقم)\s*(\d{3,4})\b/i);
  return m ? m[1] : null;
}

function findMerchant(s: string): string | null {
  // Arabic letters aren't "word" characters for \b, so stop words are matched by spaces instead
  const stop = /(?=\s+(?:on|at|in|via|ref|reference|card|بتاريخ|يوم|في يوم|الساعة|رقم|بطاقة|على|عن طريق|بواسطة|من خلال)(?:\s|$)|[.,،;:\n]|\s+\d|$)/.source;
  const pats = [
    new RegExp(/\b(?:at|from|to|merchant:?)\s+([A-Za-z0-9&'_\- ]{2,40}?)/.source + stop, 'gi'),
    new RegExp(/(?:^|\s)(?:لدى|لدي|عند|من|إلى|الى|لـ|في)\s+([^\d.,،;:]{2,40}?)/.source + stop, 'g'),
  ];
  for (const re of pats) {
    for (const m of s.matchAll(re)) {
      const v = m[1].trim();
      if (!v || /^(your|you|account|card|حسابك|حساب|بطاقتك|بطاقة|البطاقة|كارت|رصيد)/i.test(v) || BALANCE.test(v)) continue;
      return v;
    }
  }
  return null;
}

const CATEGORY_HINTS: [string, RegExp][] = [
  ['c-food', /talabat|elmenus|mcdonald|kfc|pizza|burger|cafe|coffee|starbucks|costa|restaurant|مطعم|كافيه|كافيتريا|طلبات|بيتزا/i],
  ['c-food', /carrefour|spinneys|hyper|market|seoudi|metro|kazyon|oscar|bim|بقالة|سوبر ?ماركت|هايبر|كارفور|سعودي|خضار|فاكهة/i],
  ['c-transport', /uber|careem|indrive|swvl|didi|fuel|petrol|wataniya|mobil|total|chillout|بنزين|وقود|اوبر|كريم|مواصلات|كاريم/i],
  ['c-internet', /vodafone|orange|etisalat|e&|\bwe\b|telecom|فودافون|اورنج|اتصالات|المصرية للاتصالات|شحن رصيد|باقة/i],
  ['c-bills', /electric|water|gas|كهرباء|مياه|غاز|فاتورة/i],
  ['c-shopping', /amazon|noon|jumia|shein|zara|h&m|defacto|lc waikiki|mall|نون|امازون|جوميا|مول/i],
  ['c-health', /pharma|pharmacy|clinic|hospital|lab|seif|el ?ezaby|صيدلية|صيدليه|مستشفى|عيادة|معمل|العزبي|سيف/i],
  ['c-subscriptions', /netflix|spotify|anghami|shahid|osn|youtube|apple\.com|google|icloud|chatgpt|openai|anthropic|claude/i],
  ['c-education', /school|university|course|udemy|coursera|مدرسة|جامعة|كورس/i],
  ['c-entertainment', /cinema|vox|ticket|سينما|تذاكر/i],
];

export function parseSms(text: string, d: AppData): ParsedSms {
  const s = normalize(text);
  const amount = findAmount(s);
  const type = findType(s);
  const date = findDate(s);
  const merchant = findMerchant(s);
  const last4 = findLast4(s);

  // account: one whose name has the card digits, else the first bank/card account
  const accounts = d.accounts.filter(a => !a.archived);
  const byDigits = last4 ? accounts.find(a => a.name.includes(last4)) : undefined;
  const bankish = accounts.find(a => a.type === 'bank' || a.type === 'card' || a.type === 'wallet');
  const accountId = (byDigits || bankish)?.id || null;

  let categoryId: string | null = null;
  if (type === 'income') {
    categoryId = /salary|payroll|مرتب|راتب/i.test(s) ? 'c-salary' : 'c-otherIncome';
  } else if (type === 'expense') {
    const hit = CATEGORY_HINTS.find(([, re]) => re.test(merchant || '') || re.test(s));
    categoryId = hit ? hit[0] : null;
    if (!categoryId && /atm|سحب/i.test(s)) categoryId = 'c-other';
  }
  if (categoryId && !d.categories.some(c => c.id === categoryId)) categoryId = null;

  return { amount, type, date, merchant, last4, accountId, categoryId };
}
