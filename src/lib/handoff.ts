/**
 * Free "Ask Claude" path: the Claude API has no free tier, but a free claude.ai account does.
 * We copy a ready-made question plus the user's finance summary to the clipboard; the button
 * itself is a link that opens claude.ai, where they paste it into a new chat.
 * The app sends nothing anywhere by itself.
 */
import type { AppData, Lang } from './types';
import { financeSnapshot } from './snapshot';

export const CLAUDE_URL = 'https://claude.ai/new';
/** claude.ai prefills the message box from `q`, truncating at about 14,000 characters. */
const Q_LIMIT = 13000;

/**
 * Link that opens claude.ai with the question and finance summary already in the message box.
 * If the summary would be cut off, the link carries only the question and the user pastes the
 * full copy instead (the click also copies it).
 */
export function claudeLink(d: AppData, question?: string): { href: string; prefilled: boolean } {
  const full = buildClaudePrompt(d, question);
  if (full.length <= Q_LIMIT) return { href: `${CLAUDE_URL}?q=${encodeURIComponent(full)}`, prefilled: true };
  return { href: CLAUDE_URL, prefilled: false };
}

export function buildClaudePrompt(d: AppData, question?: string): string {
  const lang: Lang = d.settings.lang;
  const data = JSON.stringify(financeSnapshot(d));
  const lines = lang === 'ar'
    ? [
      'إنت مستشار مالي شخصي. دي بيانات فلوسي من تطبيق FLUSY بصيغة JSON (الأرقام بالـ ' + d.settings.currency + '، و"debtsIOwe" يعني ديون عليا، و"owedToMe" يعني فلوس ليا، و"gameya" يعني جمعية).',
      question?.trim() || 'حلل وضعي وقولي: 1) أهم 3 خطوات أعملها الشهر ده، 2) إزاي أخلص ديوني أسرع، 3) أفكار واقعية أزود بيها دخلي بأرقام تقريبية.',
      'رد بالمصري، باختصار، ومن غير جداول. لو محتاج معلومة عن مهاراتي أو وقتي اسألني.',
    ]
    : [
      `You are my personal financial coach. Below is my data from the FLUSY app as JSON (amounts in ${d.settings.currency}; "gameya" is a rotating savings circle).`,
      question?.trim() || 'Analyse my situation and tell me: 1) the 3 most useful steps for this month, 2) how to pay off my debts faster, 3) realistic ways to earn more, with rough numbers.',
      'Keep it short, no tables. Ask me about my skills or time if you need to.',
    ];
  return [...lines, '', '<finances>', data, '</finances>'].join('\n');
}

/**
 * Copies synchronously inside the tap (works on plain http and iOS too), and also tries the
 * async Clipboard API as a backup. Call it from the click handler of the link that opens claude.ai.
 */
export function copyClaudePrompt(d: AppData, question?: string): boolean {
  const text = buildClaudePrompt(d, question);
  let ok = false;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    ok = document.execCommand('copy');
    ta.remove();
  } catch { /* try the async API below */ }
  if (!ok && navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).catch(() => { /* nothing else to try */ });
    ok = true;
  }
  return ok;
}
