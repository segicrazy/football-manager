import { useState } from 'react';
import { Modal } from '../../components/Modal';
import { TeamCrest } from '../../components/TeamCrest';
import { getLeague, getTeam } from '../../data';
import { COUNTRIES } from '../../data/countries';
import { CONFEDERATIONS } from '../../data/nations';
import type { Team } from '../../domain/types';

/** Країна й ліга клубу з урахуванням вильотів і підвищень; для збірної — конфедерація. */
function caption(team: Team, moves: Record<string, string>): string {
  if (team.confederation) return `Збірна · ${CONFEDERATIONS.find((c) => c.id === team.confederation)?.name ?? team.confederation}`;
  const country = COUNTRIES.find((c) => c.id === team.country);
  if (!country) return 'Власна команда';
  const top = (moves[team.id] ?? team.division) === country.top;
  return `${country.name} · ${top ? getLeague(country.leagueId).name : 'нижчий дивізіон'}`;
}

interface Props {
  title: string;
  options: Team[];
  value: string;
  /** Команда з другого боку: вдруге її обрати не можна. */
  other: string;
  moves: Record<string, string>;
  onPick: (teamId: string) => void;
}

/** Кнопка з емблемою, що відкриває список команд із пошуком. */
export function TeamPicker({ title, options, value, other, moves, onPick }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const shown = open ? options.filter((t) => `${t.name} ${caption(t, moves)}`.toLowerCase().includes(query)) : [];
  const close = () => {
    setOpen(false);
    setSearch('');
  };

  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <span className="text-xs text-slate-400">{title}</span>
      {value ? <TeamCrest team={getTeam(value)} size={56} /> : <span className="size-14 rounded-full border border-dashed border-slate-600" />}
      <button type="button" className="field flex w-full min-w-0 items-center justify-between gap-1 !px-2 text-sm font-semibold" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span className="truncate">{value ? getTeam(value).name : 'Оберіть команду'}</span>
        <span aria-hidden="true" className="text-slate-400">
          ▾
        </span>
      </button>
      {open && (
        <Modal title={title} onClose={close}>
          <input type="search" className="field w-full" placeholder="Клуб, збірна або країна" aria-label="Пошук команди" value={search} onChange={(e) => setSearch(e.target.value)} />
          {/* Стала висота: з відкритою клавіатурою перші результати лишаються видимими. */}
          <ul className="h-[60dvh] divide-y divide-slate-800 overflow-y-auto overscroll-contain">
            {shown.length === 0 && <li className="py-6 text-center text-slate-400">Нічого не знайдено.</li>}
            {shown.map((t) => (
              <li key={t.id} className="[contain-intrinsic-size:auto_3rem] [content-visibility:auto]">
                <button
                  type="button"
                  className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-2 text-left disabled:opacity-40 ${t.id === value ? 'bg-emerald-700/40 ring-1 ring-emerald-400 ring-inset' : 'active:bg-slate-800'}`}
                  aria-pressed={t.id === value}
                  disabled={t.id === other}
                  onClick={() => {
                    onPick(t.id);
                    close();
                  }}
                >
                  <TeamCrest team={t} size={28} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{t.name}</span>
                    <span className="block truncate text-[11px] text-slate-400">{caption(t, moves)}</span>
                  </span>
                  {t.id === value && <span className="text-emerald-400">✓</span>}
                </button>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </div>
  );
}
