import type { Result } from '../domain/standings';

const STYLE: Record<Result, { className: string; label: string }> = {
  W: { className: 'bg-emerald-500', label: 'перемога' },
  D: { className: 'bg-yellow-400', label: 'нічия' },
  L: { className: 'bg-rose-500', label: 'поразка' },
};

/** Останні матчі: від старішого (ліворуч) до новішого. */
export function FormDots({ form }: { form: Result[] }) {
  return (
    <span
      className="inline-flex h-2 items-center gap-0.5"
      role="img"
      aria-label={form.length ? `Форма: ${form.map((r) => STYLE[r].label).join(', ')}` : 'Ще не грали'}
    >
      {form.map((result, i) => (
        <span key={i} className={`size-2 rounded-full ${STYLE[result].className}`} />
      ))}
    </span>
  );
}
