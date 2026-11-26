import { useState } from 'react';
import { Download, FileSpreadsheet, Plus, Trash2, Upload } from 'lucide-react';
import { useStore } from '../lib/store';
import { useNav } from '../App';
import { CURRENCIES, defaultData } from '../lib/defaults';
import { parseAmount, today } from '../lib/format';
import { IconTile } from '../components/Icon';
import { Field, PageHeader, Segmented } from '../components/UI';
import type { Lang, Theme } from '../lib/types';

function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function SettingsScreen({ back }: { back: () => void }) {
  const { data, t, setSettings, replaceAll, toast, catName } = useStore();
  const { open } = useNav();
  const s = data.settings;
  const [pct, setPct] = useState(String(s.savingsTarget));
  const [catType, setCatType] = useState<'expense' | 'income'>('expense');

  const exportCsv = () => {
    const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['Date', 'Type', 'Amount', 'Currency', 'Category', 'Account', 'To account', 'Note']];
    for (const x of [...data.transactions].sort((a, b) => a.date.localeCompare(b.date))) {
      rows.push([
        x.date, x.type, String(x.amount), s.currency,
        x.categoryId ? catName(data.categories.find(c => c.id === x.categoryId)) : '',
        data.accounts.find(a => a.id === x.accountId)?.name || '',
        data.accounts.find(a => a.id === x.toAccountId)?.name || '', x.note || '',
      ]);
    }
    // BOM so Excel opens Arabic text correctly
    download(`flusy-transactions-${today()}.csv`, '﻿' + rows.map(r => r.map(esc).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  };

  const restore = () => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'application/json,.json';
    inp.onchange = async () => {
      try {
        const d = JSON.parse(await inp.files![0].text());
        if (!d || !Array.isArray(d.transactions)) throw new Error();
        if (!window.confirm(t('s.restoreConfirm'))) return;
        replaceAll(d); toast(t('s.restored'));
      } catch { toast(t('s.badFile')); }
    };
    inp.click();
  };

  return (
    <>
      <PageHeader title={t('s.title')} back={back} />

      <section className="card">
        <Field label={t('s.profile')}><input value={s.name} onChange={e => setSettings({ name: e.target.value })} /></Field>
        <div className="field"><span className="field-label">{t('s.language')}</span>
          <Segmented<Lang> value={s.lang} onChange={v => setSettings({ lang: v })} options={[['ar', 'العربية'], ['en', 'English']]} /></div>
        <div className="field"><span className="field-label">{t('s.theme')}</span>
          <Segmented<Theme> value={s.theme} onChange={v => setSettings({ theme: v })} options={[['system', t('s.system')], ['light', t('s.light')], ['dark', t('s.dark')]]} /></div>
        <div className="grid-2">
          <Field label={t('s.currency')}>
            <select value={s.currency} onChange={e => setSettings({ currency: e.target.value })}>
              {CURRENCIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label={t('s.savingsTarget')}>
            <input inputMode="numeric" dir="ltr" value={pct} onChange={e => setPct(e.target.value)}
              onBlur={() => { const v = Math.min(100, Math.max(0, parseAmount(pct))); setPct(String(v)); setSettings({ savingsTarget: v }); }} />
          </Field>
        </div>
      </section>

      <p className="section-label">{t('s.categories')}</p>
      <section className="card">
        <Segmented<'expense' | 'income'> value={catType} onChange={setCatType} options={[['expense', t('m.expenses')], ['income', t('m.income')]]} />
        <div className="cat-list">
          {data.categories.filter(c => c.type === catType).map(c => (
            <button key={c.id} className="cat-chip" onClick={() => open({ kind: 'category', category: c })}>
              <IconTile name={c.icon} color={c.color} size={34} /><span>{catName(c)}</span>
            </button>
          ))}
          <button className="cat-chip add" onClick={() => open({ kind: 'category' })}><span className="tile" style={{ width: 34, height: 34 }}><Plus size={17} /></span><span>{t('common.add')}</span></button>
        </div>
      </section>

      <p className="section-label">{t('s.data')}</p>
      <section className="card flush">
        <button className="menu-row" onClick={exportCsv}><FileSpreadsheet size={20} /><span className="row-main"><b>{t('s.exportCsv')}</b></span></button>
        <button className="menu-row" onClick={() => download(`flusy-backup-${today()}.json`, JSON.stringify(data, null, 2), 'application/json')}><Download size={20} /><span className="row-main"><b>{t('s.backup')}</b></span></button>
        <button className="menu-row" onClick={restore}><Upload size={20} /><span className="row-main"><b>{t('s.restore')}</b></span></button>
        <button className="menu-row danger" onClick={() => { if (window.confirm(t('s.resetConfirm'))) { replaceAll({ ...defaultData(), settings: { ...defaultData().settings, lang: s.lang, theme: s.theme } }); } }}>
          <Trash2 size={20} /><span className="row-main"><b>{t('s.reset')}</b></span>
        </button>
      </section>
      <p className="note">{t('s.local')}</p>
    </>
  );
}
