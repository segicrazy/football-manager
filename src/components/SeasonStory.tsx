import { useState } from 'react';
import { seasonLabel } from '../domain/season';
import type { SeasonStory } from '../state/timeline';
import { StrengthShift } from './Strength';

/** «Історія по сезонах»: згорнута, рахується лише після розгортання. */
export function SeasonStoryBlock({ load }: { load: () => SeasonStory[] }) {
  const [open, setOpen] = useState(false);
  const seasons = open ? load() : [];
  return (
    <details className="card p-2" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="min-h-9 cursor-pointer content-center px-1 font-bold">Історія по сезонах</summary>
      {open && seasons.length === 0 && <p className="p-1 text-sm text-slate-400">Ще немає зіграних сезонів.</p>}
      <ul className="space-y-2">
        {seasons.map((s) => (
          <li key={s.year} className="rounded-lg bg-slate-800 p-2 text-sm">
            <p className="flex flex-wrap items-center justify-between gap-x-2">
              <b>{seasonLabel(s.year)}</b>
              {s.strength && (
                <span className="text-xs text-slate-300">
                  Сила: <StrengthShift from={s.strength.from} to={s.strength.to} />
                </span>
              )}
            </p>
            <dl className="mt-1 divide-y divide-slate-700/60">
              {s.lines.map((line, i) => (
                <div key={i} className="py-1">
                  <dt className="text-xs text-slate-400">{line.tournament}</dt>
                  <dd className={line.won ? 'font-bold text-amber-300' : ''}>
                    {line.won && '🏆 '}
                    {line.result}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </details>
  );
}
