import { useEffect, useRef, useState } from 'react';
import { EventIcon } from '../../components/EventIcon';
import { Modal } from '../../components/Modal';
import { TeamCrest } from '../../components/TeamCrest';
import { clubs, getTeam, leagues, nations } from '../../data';
import { countryById } from '../../data/countries';
import { EVENTS } from '../../data/events';
import type { Team } from '../../domain/types';

interface Props {
  onTeam: (teamId: string) => void;
  onLeague: (leagueId: string) => void;
  onEvent: (eventId: string) => void;
  onClose: () => void;
}

const LIMIT = 8;

/** Швидкий перехід: клуб чи збірна, ліга країни або турнір. */
export function SearchModal({ onTeam, onLeague, onEvent, onClose }: Props) {
  const [text, setText] = useState('');
  const input = useRef<HTMLInputElement>(null);
  // autoFocus тут не діє: <dialog> відкривається пізніше й забирає фокус на кнопку.
  useEffect(() => input.current?.focus(), []);
  const query = text.trim().toLowerCase();
  const has = (value: string) => value.toLowerCase().includes(query);
  const found = query.length >= 2;

  // Збіг з початку назви — першим, далі за силою.
  const teams: Team[] = found
    ? [...clubs, ...nations]
        .filter((t) => has(t.name) || (t.short !== undefined && has(t.short)))
        .sort((a, b) => Number(!a.name.toLowerCase().startsWith(query)) - Number(!b.name.toLowerCase().startsWith(query)) || b.strength - a.strength)
    : [];
  const foundLeagues = found ? [...leagues.values()].filter((l) => has(l.name) || has(countryById(l.country)?.name ?? '')) : [];
  const events = found ? EVENTS.filter((e) => has(e.name)) : [];

  const row = 'flex min-h-11 w-full items-center gap-2.5 px-2 text-left text-sm';

  return (
    <Modal title="Пошук" onClose={onClose}>
      <input ref={input} className="field w-full" placeholder="Клуб, збірна, ліга, країна чи турнір" aria-label="Пошук по всій базі" value={text} onChange={(e) => setText(e.target.value)} />
      {!found && <p className="text-sm text-slate-400">Введіть щонайменше дві літери.</p>}
      {found && !teams.length && !foundLeagues.length && !events.length && <p className="text-sm text-slate-400">Нічого не знайдено.</p>}

      {events.length > 0 && (
        <ul className="card divide-y divide-slate-800">
          {events.map((e) => (
            <li key={e.id}>
              <button type="button" className={row} onClick={() => onEvent(e.id)}>
                <span className="grid w-6 place-items-center">
                  <EventIcon id={e.id} icon={e.icon} size={24} />
                </span>
                <span className="font-semibold">{e.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {foundLeagues.length > 0 && (
        <ul className="card divide-y divide-slate-800">
          {foundLeagues.slice(0, LIMIT).map((l) => (
            <li key={l.id}>
              <button type="button" className={row} onClick={() => onLeague(l.id)}>
                <span className="w-6 text-center">⚽</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{l.name}</span>
                <span className="text-xs text-slate-400">{countryById(l.country)?.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {teams.length > 0 && (
        <ul className="card divide-y divide-slate-800">
          {teams.slice(0, 40).map((t) => (
            <li key={t.id}>
              <button type="button" className={row} onClick={() => onTeam(t.id)}>
                <TeamCrest team={getTeam(t.id)} size={22} />
                <span className="min-w-0 flex-1 truncate font-medium">{t.name}</span>
                <span className="text-xs text-slate-400">{t.confederation ?? countryById(t.country)?.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
