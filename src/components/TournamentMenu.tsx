import { useState } from 'react';
import { COUNTRIES, countryById } from '../data/countries';
import { EVENTS } from '../data/events';
import { getLeague, nations } from '../data';
import { EventIcon } from './EventIcon';

interface Props {
  title: string;
  favorites: readonly string[];
  /** Відкритий зараз турнір: id ліги або єврокубка. */
  current: string | null;
  onLeague: (leagueId: string) => void;
  onEvent: (eventId: string) => void;
  /** Закрити лігу й повернутися до чистого вибору. */
  onExit?: () => void;
}

/** Заголовок із меню швидкого переходу: обрані ліги та єврокубки. */
export function TournamentMenu({ title, favorites, current, onLeague, onEvent, onExit }: Props) {
  const [open, setOpen] = useState(false);
  const chosen = COUNTRIES.filter((c) => favorites.includes(c.id));
  // Поки нічого не обрано, пропонуємо п'ять провідних ліг та Україну.
  const list = chosen.length ? chosen : ['england', 'spain', 'italy', 'germany', 'france', 'ukraine'].flatMap((id) => countryById(id) ?? []);
  const item = (active: boolean) => `flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm font-semibold ${active ? 'bg-emerald-700 text-white' : 'hover:bg-slate-700'}`;
  const pick = (run: () => void) => () => {
    setOpen(false);
    run();
  };

  return (
    <>
      <button type="button" className="flex max-w-full items-center gap-1 text-left" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)}>
        <span className="truncate">{title}</span>
        <span aria-hidden="true" className="text-emerald-400">▾</span>
      </button>
      {open && (
        <>
          <button type="button" aria-label="Закрити меню" className="fixed inset-x-0 top-0 z-20 h-dvh cursor-default bg-black/50" onClick={() => setOpen(false)} />
          <div role="menu" className="absolute top-full left-2 z-30 mt-1 max-h-[65dvh] w-64 overflow-y-auto overscroll-contain rounded-xl border border-slate-700 bg-slate-800 p-1 text-slate-100 shadow-xl">
            {onExit && (
              <button type="button" role="menuitem" className={`${item(false)} text-rose-300`} onClick={pick(onExit)}>
                ✕ Вийти з ліги
              </button>
            )}
            <p className="px-2 py-1 text-[11px] font-bold text-slate-400 uppercase">{chosen.length ? 'Обрані ліги' : 'Провідні ліги (позначте ★ свої)'}</p>
            {list.map((c) => (
              <button key={c.id} type="button" role="menuitem" className={item(current === c.leagueId)} onClick={pick(() => onLeague(c.leagueId))}>
                <img src={`${import.meta.env.BASE_URL}${nations.find((n) => n.name === c.name)?.flag}`} alt="" width={24} height={18} className="rounded-[2px]" />
                <span className="truncate">{getLeague(c.leagueId).name}</span>
              </button>
            ))}
            <p className="px-2 pt-2 pb-1 text-[11px] font-bold text-slate-400 uppercase">Єврокубки</p>
            {EVENTS.filter((e) => e.kind === 'euro').map((e) => (
              <button key={e.id} type="button" role="menuitem" className={item(current === e.id)} onClick={pick(() => onEvent(e.id))}>
                <EventIcon id={e.id} icon={e.icon} size={24} />
                {e.name}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
