import { useMemo, useState } from 'react';
import { addDays, shortDate, weekStart } from '../../domain/calendar';
import type { GameState } from '../../domain/types';
import { agenda, type AgendaItem, type AgendaKind } from './agenda';

const COLOR: Record<AgendaKind, string> = { league: 'bg-emerald-400', cup: 'bg-amber-400', ucl: 'bg-sky-400', uel: 'bg-orange-500', uecl: 'bg-lime-400' };
const LEGEND: [AgendaKind, string][] = [['league', 'Ліга'], ['cup', 'Кубок'], ['ucl', 'ЛЧ'], ['uel', 'ЛЄ'], ['uecl', 'ЛК']];
const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const monthIndex = (d: Date) => d.getFullYear() * 12 + d.getMonth();

interface Props {
  state: GameState;
  /** Зіграний тиждень календаря (0 — перед стартом). */
  week: number;
  year: number;
  onItem: (item: AgendaItem) => void;
}

/** Місяць із крапками ігрових днів; під ним — лише те, що припадає на обраний день. */
export function MonthView({ state, week, year, onItem }: Props) {
  const items = useMemo(() => agenda(state), [state]);
  // Спершу показуємо найближчий незіграний день.
  const upcoming = items.find((i) => !i.done && i.date >= weekStart(year, Math.max(1, week))) ?? items.at(-1);
  const [picked, setPicked] = useState<Date | null>(null);
  const [shown, setShown] = useState<number | null>(null);
  const selected = picked ?? upcoming?.date ?? weekStart(year, 1);
  const month = shown ?? monthIndex(selected);
  const first = new Date(Math.floor(month / 12), month % 12, 1);
  const lead = (first.getDay() + 6) % 7;
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();

  const byDay = new Map<string, AgendaItem[]>();
  for (const item of items) byDay.set(key(item.date), [...(byDay.get(key(item.date)) ?? []), item]);
  const list = byDay.get(key(selected)) ?? [];
  const seasonFirst = year * 12 + 7;
  const seasonLast = (year + 1) * 12 + 4;

  return (
    <>
      <section className="card p-2" aria-label="Місяць">
        <div className="flex items-center justify-between">
          <button type="button" className="btn size-10 !p-0 text-xl" disabled={month <= seasonFirst} onClick={() => setShown(month - 1)} aria-label="Попередній місяць">
            ‹
          </button>
          <p className="text-sm font-bold first-letter:uppercase">{new Intl.DateTimeFormat('uk', { month: 'long', year: 'numeric' }).format(first)}</p>
          <button type="button" className="btn size-10 !p-0 text-xl" disabled={month >= seasonLast} onClick={() => setShown(month + 1)} aria-label="Наступний місяць">
            ›
          </button>
        </div>
        <div className="mt-1 grid grid-cols-7 text-center">
          {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map((d) => (
            <span key={d} className="py-1 text-[11px] text-slate-500">
              {d}
            </span>
          ))}
          {Array.from({ length }, (_, i) => {
            const date = addDays(first, i);
            const day = byDay.get(key(date)) ?? [];
            const active = key(date) === key(selected);
            return (
              <button
                key={i}
                type="button"
                style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}
                aria-pressed={active}
                aria-label={`${shortDate(date)}${day.length ? `, подій: ${day.length}` : ''}`}
                onClick={() => setPicked(date)}
                className={`flex min-h-10 flex-col items-center justify-center rounded-lg text-sm ${active ? 'bg-emerald-700 font-bold text-white' : day.length ? 'font-semibold' : 'text-slate-500'}`}
              >
                {date.getDate()}
                <span className="flex h-1.5 gap-0.5">
                  {[...new Set(day.map((x) => x.kind))].slice(0, 4).map((kind) => (
                    <span key={kind} className={`size-1.5 rounded-full ${COLOR[kind]}`} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-1 flex justify-center gap-3 text-[11px] text-slate-400">
          {LEGEND.map(([kind, label]) => (
            <span key={kind} className="flex items-center gap-1">
              <span className={`size-1.5 rounded-full ${COLOR[kind]}`} />
              {label}
            </span>
          ))}
        </p>
      </section>

      <section className="space-y-1" aria-label="Події дня">
        <h3 className="px-1 text-sm font-bold text-slate-300">{new Intl.DateTimeFormat('uk', { weekday: 'long', day: 'numeric', month: 'long' }).format(selected)}</h3>
        {list.length === 0 && <p className="card p-3 text-center text-sm text-slate-500">Цього дня матчів немає.</p>}
        {list.map((item, i) => (
          <button key={i} type="button" className="card flex min-h-12 w-full items-center gap-3 px-3 py-1.5 text-left" onClick={() => onItem(item)}>
            <span className={`h-8 w-1 shrink-0 rounded-full ${COLOR[item.kind]}`} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{item.title}</span>
              <span className="block truncate text-xs text-slate-400">{item.sub}</span>
            </span>
            <span className={item.done ? 'text-emerald-400' : 'text-slate-500'}>{item.done ? '✓' : '›'}</span>
          </button>
        ))}
      </section>
    </>
  );
}
