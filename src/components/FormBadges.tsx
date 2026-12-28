import type { Result } from '../domain/standings';

export const RESULT: Record<Result, { letter: string; className: string; label: string }> = {
  W: { letter: 'В', className: 'bg-emerald-600 text-white', label: 'перемога' },
  D: { letter: 'Н', className: 'bg-amber-400 text-slate-950', label: 'нічия' },
  L: { letter: 'П', className: 'bg-red-600 text-white', label: 'поразка' },
};

/** Останні матчі квадратиками: від старішого (ліворуч) до новішого. */
export function FormBadges({ form }: { form: Result[] }) {
  return (
    <span
      className="inline-flex items-center gap-0.5"
      role="img"
      aria-label={form.length ? `Форма: ${form.map((r) => RESULT[r].label).join(', ')}` : 'Ще не грали'}
    >
      {form.map((r, i) => (
        <span key={i} className={`grid size-[18px] place-items-center rounded-[3px] text-[11px] leading-none font-bold ${RESULT[r].className}`}>
          {RESULT[r].letter}
        </span>
      ))}
    </span>
  );
}
