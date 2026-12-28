/** Лінійний графік; invert — коли менше значення кращe (місце в таблиці). */
export function LineChart({ values, labels, invert, label, max }: { values: number[]; labels: string[]; invert?: boolean; label: string; max?: number }) {
  if (values.length < 2) return null;
  const low = invert ? 1 : Math.min(...values) - 3;
  const high = invert ? Math.max(max ?? 0, ...values) : Math.max(...values) + 3;
  const x = (i: number) => 24 + (i * 268) / (values.length - 1);
  const y = (v: number) => 10 + ((invert ? v - low : high - v) / (high - low || 1)) * 80;
  const ticks = [...new Set([0, values.length - 1, Math.floor((values.length - 1) / 2)])];
  return (
    <figure>
      <figcaption className="mb-1 text-sm text-slate-400">{label}</figcaption>
      <svg viewBox="0 0 300 108" className="w-full" role="img" aria-label={`${label}: ${values.join(', ')}`}>
        {[low, high].map((v) => (
          <g key={v}>
            <line x1="24" x2="292" y1={y(v)} y2={y(v)} className="stroke-slate-700" strokeDasharray="3 3" />
            <text x="18" y={y(v) + 3} textAnchor="end" className="fill-slate-500 text-[9px]">
              {v}
            </text>
          </g>
        ))}
        <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" className="stroke-emerald-400" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={x(values.length - 1)} cy={y(values.at(-1)!)} r="3.5" className="fill-emerald-400" />
        {ticks.map((i) => (
          <text key={i} x={x(i)} y="105" textAnchor={i === 0 ? 'start' : i === values.length - 1 ? 'end' : 'middle'} className="fill-slate-500 text-[9px]">
            {labels[i]}
          </text>
        ))}
      </svg>
    </figure>
  );
}

export function Bars({ rows, label }: { rows: { name: string; value: number }[]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <figure className="card space-y-1 p-3">
      <figcaption className="text-sm text-slate-400">{label}</figcaption>
      {rows.map((r) => (
        <div key={r.name} className="flex items-center gap-2 text-xs">
          <span className="w-24 truncate">{r.name}</span>
          <span className="h-3 flex-1">
            <span className="block h-full rounded-r bg-emerald-600" style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="w-14 text-right tabular-nums">{r.value.toLocaleString('uk', { maximumFractionDigits: 3 })}</span>
        </div>
      ))}
    </figure>
  );
}
