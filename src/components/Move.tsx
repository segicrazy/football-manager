/** Рух у рейтингу після останнього перерахунку. */
export function Move({ value }: { value: number }) {
  if (value === 0)
    return (
      <span className="text-slate-500" aria-label="без змін">
        —
      </span>
    );
  return value > 0 ? <span className="text-emerald-400">▲ +{value}</span> : <span className="text-red-400">▼ {value}</span>;
}
