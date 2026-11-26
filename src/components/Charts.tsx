import { useState } from 'react';

/* ---------- Donut ---------- */
export interface Slice { id: string; label: string; value: number; color: string }

export function Donut({ slices, size = 148, thickness = 18, center }: { slices: Slice[]; size?: number; thickness?: number; center?: React.ReactNode }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const gap = slices.length > 1 ? 2.5 : 0;
  let offset = 0;
  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--soft)" strokeWidth={thickness} />
        {total > 0 && slices.map(s => {
          const len = (s.value / total) * c;
          const el = (
            <circle key={s.id} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={thickness}
              strokeDasharray={`${Math.max(0, len - gap)} ${c}`} strokeDashoffset={-offset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}>
              <title>{s.label}</title>
            </circle>
          );
          offset += len;
          return el;
        })}
      </svg>
      {center && <div className="donut-center">{center}</div>}
    </div>
  );
}

/* ---------- Grouped bars: income vs expense per month ---------- */
export function BarsCompare({ data, labels, colors, format }: {
  data: { a: number; b: number }[]; labels: string[]; colors: [string, string]; format: (n: number) => string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...data.flatMap(d => [d.a, d.b]));
  const H = 140;
  return (
    <div className="bars" dir="ltr">
      <div className="bars-plot" style={{ height: H }}>
        {[0.5, 1].map(g => <div key={g} className="grid-line" style={{ bottom: g * H }} />)}
        {data.map((d, i) => (
          <button key={i} className={`bar-group ${active === i ? 'on' : ''}`} onClick={() => setActive(active === i ? null : i)}
            aria-label={`${labels[i]}: ${format(d.a)} / ${format(d.b)}`}>
            <span style={{ height: Math.max(2, (d.a / max) * H), background: colors[0] }} />
            <span style={{ height: Math.max(2, (d.b / max) * H), background: colors[1] }} />
            {active === i && (
              <div className="bar-tip">
                <div><i style={{ background: colors[0] }} />{format(d.a)}</div>
                <div><i style={{ background: colors[1] }} />{format(d.b)}</div>
              </div>
            )}
          </button>
        ))}
      </div>
      <div className="bars-labels">{labels.map((l, i) => <span key={i} className={active === i ? 'on' : ''}>{l}</span>)}</div>
    </div>
  );
}

/* ---------- Cumulative trend: this month vs last month ---------- */
export function TrendLine({ current, previous, todayIndex, colors }: {
  current: number[]; previous: number[]; todayIndex: number; colors: [string, string];
}) {
  const W = 320, H = 120, P = 4;
  const n = Math.max(current.length, previous.length);
  const max = Math.max(1, ...current.slice(0, todayIndex + 1), ...previous);
  const x = (i: number) => P + (i / Math.max(1, n - 1)) * (W - 2 * P);
  const y = (v: number) => H - P - (v / max) * (H - 2 * P);
  const path = (arr: number[]) => arr.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const cur = current.slice(0, todayIndex + 1);
  const area = cur.length ? `${path(cur)}L${x(cur.length - 1)},${H - P}L${x(0)},${H - P}Z` : '';
  return (
    <svg className="trend" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img">
      <line x1={P} x2={W - P} y1={H - P} y2={H - P} stroke="var(--line)" />
      {previous.length > 0 && <path d={path(previous)} fill="none" stroke={colors[1]} strokeWidth="2" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
      {area && <path d={area} fill={colors[0]} opacity=".12" />}
      {cur.length > 0 && <path d={path(cur)} fill="none" stroke={colors[0]} strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}

/* ---------- Two series over months (debt going down, savings going up) ---------- */
export function DualLine({ a, b, labels, colors }: { a: number[]; b: number[]; labels: string[]; colors: [string, string] }) {
  const W = 320, H = 130, P = 4;
  const n = Math.max(a.length, b.length);
  const max = Math.max(1, ...a, ...b);
  const x = (i: number) => P + (i / Math.max(1, n - 1)) * (W - 2 * P);
  const y = (v: number) => H - P - (v / max) * (H - 2 * P);
  const path = (arr: number[]) => arr.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const area = (arr: number[]) => `${path(arr)}L${x(arr.length - 1)},${H - P}L${x(0)},${H - P}Z`;
  const step = Math.max(1, Math.ceil(n / 6));
  return (
    <div dir="ltr">
      <svg className="trend" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img">
        <line x1={P} x2={W - P} y1={H - P} y2={H - P} stroke="var(--line)" />
        {a.length > 0 && <path d={area(a)} fill={colors[0]} opacity=".1" />}
        {b.length > 0 && <path d={area(b)} fill={colors[1]} opacity=".1" />}
        {a.length > 0 && <path d={path(a)} fill="none" stroke={colors[0]} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
        {b.length > 0 && <path d={path(b)} fill="none" stroke={colors[1]} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
      </svg>
      <div className="bars-labels">
        {labels.map((l, i) => (i % step === 0 ? <span key={i}>{l}</span> : null))}
      </div>
    </div>
  );
}

/* ---------- Progress ---------- */
export function Progress({ pct, tone = 'accent', height = 8 }: { pct: number; tone?: 'accent' | 'warn' | 'neg' | 'pos'; height?: number }) {
  return (
    <div className="progress" style={{ height }}>
      <i className={`tone-${tone}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  );
}
