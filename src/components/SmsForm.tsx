import { useMemo, useState } from 'react';
import { ClipboardPaste, MessageSquareText } from 'lucide-react';
import { useStore } from '../lib/store';
import { useNav } from '../App';
import { parseSms } from '../lib/sms';
import { dateLabel, today, uid } from '../lib/format';
import { IconTile } from './Icon';

/** Paste a bank / wallet SMS → read amount, type, date, merchant → save as a transaction. */
export function SmsForm({ onDone }: { onDone: () => void }) {
  const { data, t, money, catName, upsert, toast } = useStore();
  const { open } = useNav();
  const lang = data.settings.lang;
  const [text, setText] = useState('');
  const p = useMemo(() => (text.trim() ? parseSms(text, data) : null), [text, data]);

  const paste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) setText(clip);
    } catch {
      toast(t('sms.pasteFailed'));
    }
  };

  const firstAcc = data.accounts.find(a => !a.archived)?.id || '';
  const accountId = p?.accountId || firstAcc;
  const date = p?.date || today();
  const cat = p?.categoryId ? data.categories.find(c => c.id === p.categoryId) : undefined;
  const acc = data.accounts.find(a => a.id === accountId);
  const ready = !!(p && p.amount && p.type && p.categoryId);
  const duplicate = !!(p && p.amount && data.transactions.some(x => x.amount === p.amount && x.date === date && x.type === p.type));
  const preset = p ? {
    type: p.type || 'expense', amount: p.amount || undefined, date, accountId,
    categoryId: p.categoryId || undefined, note: p.merchant || '',
  } : undefined;

  const save = () => {
    if (!p || !ready) return;
    upsert('transactions', {
      id: uid(), type: p.type!, amount: p.amount!, date, accountId, categoryId: p.categoryId!,
      note: p.merchant || '', createdAt: Date.now(),
    });
    toast(t('common.saved'));
    onDone();
  };

  return (
    <div>
      <div className="field">
        <span className="field-label">{t('sms.label')}</span>
        <textarea className="sms-input" rows={5} value={text} onChange={e => setText(e.target.value)} placeholder={t('sms.ph')} dir="auto" />
        <button type="button" className="btn soft small" style={{ marginTop: 8 }} onClick={paste}><ClipboardPaste size={16} />{t('sms.paste')}</button>
      </div>

      {p && (
        <div className="sms-result">
          {p.amount && p.type ? (
            <>
              <div className="sms-head">
                {cat ? <IconTile name={cat.icon} color={cat.color} size={40} /> : <span className="tile" style={{ width: 40, height: 40 }}><MessageSquareText size={19} /></span>}
                <span className="row-main">
                  <b>{p.merchant || (cat ? catName(cat) : t(p.type === 'income' ? 'm.income' : 'm.expense'))}</b>
                  <small>{t(p.type === 'income' ? 'm.income' : 'm.expense')} · {dateLabel(date, lang, true)}{acc ? ` · ${acc.name}` : ''}</small>
                </span>
                <b className={`row-amt ${p.type === 'income' ? 'pos' : ''}`}>{p.type === 'income' ? '+' : '−'}{money(p.amount)}</b>
              </div>
              {!p.date && <p className="note">{t('sms.noDate')}</p>}
              {!p.categoryId && <p className="note">{t('sms.noCategory')}</p>}
              {p.last4 && !data.accounts.some(a => a.name.includes(p.last4!)) && <p className="note">{t('sms.accountHint', { n: p.last4 })}</p>}
              {duplicate && <p className="hint warn-text">{t('sms.duplicate')}</p>}
            </>
          ) : (
            <p className="note">{t('sms.notRead')}</p>
          )}
        </div>
      )}

      {p && ready && <button type="button" className="btn primary" onClick={save}>{t('common.save')}</button>}
      {p && (
        <button type="button" className={`btn ${ready ? 'ghost' : 'primary'}`} style={{ marginTop: 8 }} onClick={() => open({ kind: 'tx', preset })}>
          {ready ? t('sms.editFirst') : t('sms.complete')}
        </button>
      )}
    </div>
  );
}
