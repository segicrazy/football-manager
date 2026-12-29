import { useState } from 'react';
import { getLeague, nations } from '../data';
import { COUNTRIES } from '../data/countries';
import { EVENTS } from '../data/events';
import { EventIcon } from './EventIcon';

interface Props {
  favorites: readonly string[];
  onLeague: (leagueId: string) => void;
  onEvent: (eventId: string) => void;
}

/** Чистий вибір: поки лігу не відкрили, «Матчі», «Таблиця» й «Кубок» не підставляють попередню. */
export function LeaguePicker({ favorites, onLeague, onEvent }: Props) {
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const list = COUNTRIES.filter((c) => c.name.toLowerCase().includes(query) || getLeague(c.leagueId).name.toLowerCase().includes(query)).sort(
    (a, b) => Number(favorites.includes(b.id)) - Number(favorites.includes(a.id)),
  );
  const item = 'card flex min-h-12 w-full items-center gap-3 px-3 text-left text-sm font-semibold active:scale-[0.99]';

  return (
    <div className="mx-auto max-w-md space-y-2">
      <div className="grid grid-cols-3 gap-1">
        {EVENTS.filter((e) => e.kind === 'euro').map((e) => (
          <button key={e.id} type="button" className="card flex min-w-0 flex-col items-center gap-1 px-1 py-2 text-center text-xs font-semibold" onClick={() => onEvent(e.id)}>
            <EventIcon id={e.id} icon={e.icon} size={36} />
            {e.name}
          </button>
        ))}
      </div>
      <input type="search" className="field w-full" placeholder="Пошук ліги або країни" aria-label="Пошук ліги" value={search} onChange={(e) => setSearch(e.target.value)} />
      <ul className="space-y-1">
        {list.map((c) => (
          <li key={c.id}>
            <button type="button" className={item} onClick={() => onLeague(c.leagueId)}>
              <img src={`${import.meta.env.BASE_URL}${nations.find((n) => n.name === c.name)?.flag}`} alt="" width={28} height={21} loading="lazy" className="shrink-0 rounded-[2px]" />
              <span className="min-w-0 flex-1 truncate">{getLeague(c.leagueId).name}</span>
              {favorites.includes(c.id) && <span className="text-amber-400">★</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
