import { useMemo, useState } from 'react';
import { TeamCrest } from '../../components/TeamCrest';
import { usePaged } from '../../components/ShowMore';
import { clubs, getTeam } from '../../data';
import { COUNTRIES } from '../../data/countries';
import { entrySizes, type EventDef } from '../../domain/event';
import { shuffle } from '../../domain/random';
import type { EuroEntries } from '../../domain/types';

interface Props {
  def: EventDef;
  entries: EuroEntries;
  rating: (id: string) => number;
  /** Клуб → єврокубок, де він уже грає. */
  elsewhere: Map<string, string>;
  onChange: (entries: EuroEntries) => void;
  /** Заповнює всі три єврокубки за підсумками ліг. */
  onFromLeagues: () => void;
  /** Країни без дограного сезону — для них клуби буде взято за силою. */
  estimated: string[];
}

type Part = 'main' | 'qualifying';
const PART: Record<Part, string> = { main: 'Основний етап', qualifying: 'Кваліфікація' };

/** Ручний вибір учасників єврокубка з наявних клубів. */
export function EuroSetup({ def, entries, rating, elsewhere, onChange, onFromLeagues, estimated }: Props) {
  const [chosenPart, setPart] = useState<Part>(def.entrySizes!.main ? 'main' : 'qualifying');
  const [country, setCountry] = useState('all');
  const [search, setSearch] = useState('');
  const part = entries.withQualifying ? chosenPart : 'main';
  const sizes = entrySizes(def, entries);
  const list = entries[part];
  const full = list.length >= sizes[part];
  const query = search.trim().toLowerCase();

  const options = useMemo(
    () =>
      clubs
        .filter((t) => t.tier !== 3 && (country === 'all' || t.country === country) && t.name.toLowerCase().includes(query))
        .sort((a, b) => rating(b.id) - rating(a.id)),
    [country, query, rating],
  );
  const { visible, more } = usePaged(options, `${country}:${query}`);

  const toggle = (id: string) => {
    if (list.includes(id)) onChange({ ...entries, [part]: list.filter((x) => x !== id) });
    else if (!full) onChange({ ...entries, [part]: [...list, id] });
  };

  /** Добирає вільні місця: обране вручну лишається. */
  const fill = (order: (ids: string[]) => string[]) => {
    const taken = new Set([...entries.main, ...entries.qualifying]);
    const queue = order(clubs.filter((t) => t.tier !== 3).map((t) => t.id).filter((id) => !taken.has(id) && !elsewhere.has(id)));
    const main = [...entries.main, ...queue.splice(0, sizes.main - entries.main.length)];
    const qualifying = [...entries.qualifying, ...queue.splice(0, sizes.qualifying - entries.qualifying.length)];
    onChange({ ...entries, main, qualifying, ordered: false });
  };

  const switchMode = (withQualifying: boolean) => {
    const next = entrySizes(def, { ...entries, withQualifying });
    onChange({ main: entries.main.slice(0, next.main), qualifying: entries.qualifying.slice(0, next.qualifying), withQualifying, ordered: false });
  };

  const count = entries.main.length + entries.qualifying.length;
  const total = sizes.main + sizes.qualifying;

  return (
    <section className="space-y-3" aria-label="Учасники">
      <label className="card flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 text-sm">
        <input type="checkbox" className="size-5 accent-emerald-500" checked={entries.withQualifying} onChange={(e) => switchMode(e.target.checked)} />
        <span>
          <span className="block font-semibold">З кваліфікацією</span>
          <span className="block text-xs text-slate-400">
            {entries.withQualifying
              ? `Одразу в основному етапі: ${sizes.main}, вступають у кваліфікації: ${sizes.qualifying}. Решту місць займають клуби, що вибули з вищого турніру. Перемикач спільний для трьох єврокубків.`
              : 'Усі 36 клубів одразу в основному етапі'}
          </span>
        </span>
      </label>

      <div className="space-y-1">
        <button type="button" className="btn btn-primary w-full" onClick={onFromLeagues}>
          📋 Заповнити за підсумками ліг
        </button>
        <p className="text-xs text-slate-400">
          Заповнює всі три єврокубки за квотами країн. Місця країн, яких немає в застосунку, дістаються наступним клубам за таблицями.
          {estimated.length > 0 && ` Без дограного сезону (клуби за силою): ${estimated.join(', ')}.`}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-primary" disabled={count === total} onClick={() => fill((ids) => shuffle(ids))}>
          🎲 Рандом
        </button>
        <button type="button" className="btn" disabled={count === total} onClick={() => fill((ids) => ids.sort((a, b) => rating(b) - rating(a)))}>
          🏅 За рейтингом
        </button>
      </div>

      {entries.withQualifying && (
        <div className="segmented grid-cols-2">
          {(['main', 'qualifying'] as const).map((id) => (
            <button key={id} type="button" aria-pressed={part === id} onClick={() => setPart(id)}>
              {PART[id]} {entries[id].length}/{sizes[id]}
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">
          {PART[part]}: {list.length} з {sizes[part]}
        </p>
        <button type="button" className="link-btn" disabled={!list.length} onClick={() => onChange({ ...entries, [part]: [] })}>
          Очистити
        </button>
      </div>
      {list.length > 0 && (
        <ul className="flex max-h-44 flex-wrap gap-1 overflow-y-auto">
          {list.map((id) => (
            <li key={id}>
              <button type="button" className="flex min-h-9 items-center gap-1.5 rounded-md bg-slate-800 px-2 text-xs" onClick={() => toggle(id)} aria-label={`Прибрати ${getTeam(id).name}`}>
                <TeamCrest team={getTeam(id)} size={16} />
                {getTeam(id).short ?? getTeam(id).name} ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-2 gap-2">
        <input className="field w-full min-w-0" placeholder="Пошук" aria-label="Пошук клубу" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="field w-full min-w-0" aria-label="Країна" value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="all">Усі країни</option>
          {COUNTRIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>
      <ul className="card divide-y divide-slate-800">
        {visible.length === 0 && <li className="p-4 text-center text-sm text-slate-400">Нічого не знайдено.</li>}
        {visible.map((t) => {
          const active = list.includes(t.id);
          const other = entries[part === 'main' ? 'qualifying' : 'main'].includes(t.id) ? PART[part === 'main' ? 'qualifying' : 'main'] : elsewhere.get(t.id);
          return (
            <li key={t.id}>
              <button
                type="button"
                aria-pressed={active}
                disabled={other !== undefined || (!active && full)}
                onClick={() => toggle(t.id)}
                className={`flex min-h-11 w-full items-center gap-2.5 px-3 text-left text-sm disabled:cursor-default disabled:opacity-50 ${active ? 'bg-emerald-600/20' : ''}`}
              >
                <TeamCrest team={t} size={22} />
                <span className="min-w-0 flex-1 truncate font-medium">{t.name}</span>
                <span className="text-xs text-slate-400">{other ?? (active ? '✓' : '')}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {more}
    </section>
  );
}
