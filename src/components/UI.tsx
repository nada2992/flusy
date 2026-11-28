import { useEffect, useRef, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { addMonths, currentMonth, monthLabel } from '../lib/format';

/* ---------- Bottom sheet ---------- */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.classList.add('locked');
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('locked'); };
  }, [open, onClose]);
  return (
    <>
      <div className={`backdrop ${open ? 'open' : ''}`} onClick={onClose} />
      <section className={`sheet ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {open && children}
      </section>
    </>
  );
}

/* ---------- Form bits ---------- */
export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function AmountInput({ value, onChange, autoFocus }: { value: string; onChange: (v: string) => void; autoFocus?: boolean }) {
  const { data } = useStore();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (autoFocus && !value) { const t = setTimeout(() => ref.current?.focus(), 300); return () => clearTimeout(t); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="amount-input">
      <span>{data.settings.currency}</span>
      <input ref={ref} inputMode="decimal" placeholder="0" value={value} onChange={e => onChange(e.target.value)} dir="ltr" />
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="seg" role="tablist">
      {options.map(([v, l]) => (
        <button key={v} type="button" role="tab" aria-selected={value === v} className={value === v ? 'active' : ''} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  );
}

export function Empty({ icon, title, hint, action }: { icon: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">{icon}</div>
      <b>{title}</b>
      {hint && <p>{hint}</p>}
      {action}
    </div>
  );
}

export function MonthSwitcher({ month, onChange, min, max = currentMonth() }: { month: string; onChange: (m: string) => void; min?: string; max?: string }) {
  const { data } = useStore();
  const rtl = data.settings.lang === 'ar';
  const Prev = rtl ? ChevronRight : ChevronLeft;
  const Next = rtl ? ChevronLeft : ChevronRight;
  return (
    <div className="month-switch">
      <button onClick={() => onChange(addMonths(month, -1))} disabled={!!min && month <= min} aria-label="Previous month"><Prev size={18} /></button>
      <span>{monthLabel(month, data.settings.lang)}</span>
      <button onClick={() => onChange(addMonths(month, 1))} disabled={month >= max} aria-label="Next month"><Next size={18} /></button>
    </div>
  );
}

export function PageHeader({ title, right, back }: { title: string; right?: ReactNode; back?: () => void }) {
  const { data } = useStore();
  const Back = data.settings.lang === 'ar' ? ChevronRight : ChevronLeft;
  return (
    <header className="page-head">
      {back && <button className="icon-btn" onClick={back} aria-label="Back"><Back size={20} /></button>}
      <h1>{title}</h1>
      <div className="page-head-right">{right}</div>
    </header>
  );
}

export function Toast() {
  const { toastMsg } = useStore();
  return <div className={`toast ${toastMsg ? 'show' : ''}`} role="status">{toastMsg}</div>;
}

export const confirmDelete = (msg: string) => window.confirm(msg);
