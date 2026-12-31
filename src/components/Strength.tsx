/** «було → стало» зі знаком зміни. */
export function StrengthShift({ from, to }: { from: number; to: number | null }) {
  if (to === null) return <span className="tabular-nums">{from} · сезон триває</span>;
  const delta = to - from;
  return (
    <span className="tabular-nums">
      {from} → <b>{to}</b>{' '}
      <span className={delta > 0 ? 'font-bold text-emerald-400' : delta < 0 ? 'font-bold text-rose-400' : 'text-slate-500'}>
        {delta > 0 ? `+${delta}` : delta < 0 ? delta : '0'}
      </span>
    </span>
  );
}
