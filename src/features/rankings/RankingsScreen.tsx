import { useMemo, useState } from 'react';
import { Move } from '../../components/Move';
import { usePaged } from '../../components/ShowMore';
import { TeamCrest } from '../../components/TeamCrest';
import { getTeam } from '../../data';
import { COUNTRIES } from '../../data/countries';
import { CONFEDERATIONS } from '../../data/nations';
import { fifaRanking, uefaRanking, uefaSeasons, uefaYear } from '../../domain/ratings';
import type { GameState } from '../../domain/types';

export type RankingView = 'fifa' | 'uefa';

interface Props {
  state: GameState;
  view: RankingView;
  onView: (view: RankingView) => void;
  onTeam: (teamId: string) => void;
}

const number = (value: number, digits: number) => value.toLocaleString('uk', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function RankingsScreen({ state, view, onView, onTeam }: Props) {
  const [filters, setFilters] = useState<Record<RankingView, string>>({ fifa: 'all', uefa: 'all' });
  const [search, setSearch] = useState('');
  const isFifa = view === 'fifa';
  const all = useMemo(() => (isFifa ? fifaRanking(state) : uefaRanking(state)), [state, isFifa]);
  const seasons = useMemo(() => (isFifa ? [] : uefaSeasons(state)), [state, isFifa]);
  const lastYear = uefaYear(state);
  const filter = filters[view];
  const query = search.trim().toLowerCase();
  const rows = all.filter(({ teamId }) => {
    const team = getTeam(teamId);
    return (filter === 'all' || (isFifa ? team.confederation : team.country) === filter) && team.name.toLowerCase().includes(query);
  });
  const { visible, more } = usePaged(rows, `${view}:${filter}:${query}`);
  const options = isFifa ? CONFEDERATIONS.map((c) => ({ id: c.id as string, name: c.id })) : COUNTRIES;
  const filtered = filter !== 'all';

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="segmented grid-cols-2">
        <button type="button" aria-pressed={isFifa} onClick={() => onView('fifa')}>
          Рейтинг ФІФА (Збірні)
        </button>
        <button type="button" aria-pressed={!isFifa} onClick={() => onView('uefa')}>
          Рейтинг УЄФА (Клуби)
        </button>
      </div>

      <div className="flex gap-1 overflow-x-auto [scrollbar-width:none]" aria-label={isFifa ? 'Конфедерація' : 'Країна'}>
        {[{ id: 'all', name: 'Усі' }, ...options].map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={filter === o.id}
            onClick={() => setFilters({ ...filters, [view]: o.id })}
            className={`h-10 shrink-0 rounded-md px-3 text-xs font-semibold ${filter === o.id ? 'bg-emerald-700 text-white' : 'bg-slate-800 text-slate-300'}`}
          >
            {o.name}
          </button>
        ))}
      </div>
      <input className="field w-full" placeholder={isFifa ? 'Пошук збірної' : 'Пошук клубу'} aria-label="Пошук" value={search} onChange={(e) => setSearch(e.target.value)} />

      <div key={view} className="card fade-in overflow-hidden">
        <div className="overflow-x-auto overscroll-x-contain">
          <table className="w-full table-fixed border-separate border-spacing-0 text-[13px] leading-none tabular-nums" style={{ minWidth: isFifa ? 330 : 620 }}>
            <colgroup>
              <col style={{ width: 40 }} />
              <col />
              <col style={{ width: 58 }} />
              <col style={{ width: 82 }} />
              {seasons.map((_, i) => (
                <col key={i} style={{ width: 54 }} />
              ))}
            </colgroup>
            <thead className="text-xs text-slate-400">
              <tr className="h-9">
                <th className="sticky left-0 z-[1] bg-slate-900 text-center font-medium">#</th>
                <th className="sticky left-10 z-[1] bg-slate-900 pl-1 text-left font-medium">{isFifa ? 'Збірна' : 'Клуб'}</th>
                <th className="font-medium">Зміна</th>
                <th className="pr-3 text-right font-medium">Бали</th>
                {seasons.map((_, i) => (
                  <th key={i} className="font-medium">
                    {String((lastYear - 4 + i) % 100).padStart(2, '0')}/{String((lastYear - 3 + i) % 100).padStart(2, '0')}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => {
                const team = getTeam(r.teamId);
                const cell = 'border-t border-slate-800 group-hover:bg-slate-800';
                return (
                  <tr key={r.teamId} className="group h-12 cursor-pointer" onClick={() => onTeam(r.teamId)}>
                    <td className={`${cell} sticky left-0 z-[1] bg-slate-900 text-center font-bold text-slate-300`}>{r.rank}</td>
                    <td className={`${cell} sticky left-10 z-[1] bg-slate-900 pr-1 pl-1`}>
                      <button type="button" className="flex w-full items-center gap-2 text-left">
                        <TeamCrest team={team} size={24} />
                        <span className="min-w-0">
                          <span className="line-clamp-2 leading-[1.15] font-medium break-words">{team.name}</span>
                          {!filtered && (
                            <span className="mt-0.5 block text-[10px] text-slate-400">
                              {isFifa ? team.confederation : COUNTRIES.find((c) => c.id === team.country)?.name}
                            </span>
                          )}
                        </span>
                      </button>
                    </td>
                    <td className={`${cell} text-center text-xs font-semibold whitespace-nowrap`}>
                      <Move value={r.move} />
                    </td>
                    <td className={`${cell} pr-3 text-right whitespace-nowrap`}>
                      <span className="block text-sm font-bold">{number(r.points, isFifa ? 2 : 3)}</span>
                      {r.change !== 0 && (
                        <span className={`mt-0.5 block text-[10px] ${r.change > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                          {r.change > 0 ? '+' : ''}
                          {number(r.change, 2)}
                        </span>
                      )}
                    </td>
                    {seasons.map((s, i) => (
                      <td key={i} className={`${cell} text-center text-slate-400`}>
                        {s[r.teamId] ? number(s[r.teamId], 2) : '–'}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <p className="p-6 text-center text-slate-400">Нічого не знайдено.</p>}
      </div>
      {more}

      <details className="card p-3 text-sm text-slate-400">
        <summary className="min-h-8 cursor-pointer content-center font-semibold text-slate-200">Як рахуються бали</summary>
        {isFifa ? (
          <div className="space-y-2 pt-2">
            <p>
              P = P₀ + I × (W − Wₑ), де Wₑ = 1 / (10^(−dr/600) + 1), dr — різниця балів збірних. Стартові бали — офіційний рейтинг ФІФА за листопад 2026 року.
            </p>
            <p>I: 25 — відбори; 35 — фінальні турніри до 1/8 включно; 40 — від чвертьфіналу.</p>
            <p>W: 1 — перемога, 0,5 — нічия, 0 — поразка; за серією пенальті — 0,75 переможцю і 0,5 тому, хто поступився. У плей-оф фінальних турнірів за поразку бали не знімаються.</p>
          </div>
        ) : (
          <div className="space-y-2 pt-2">
            <p>Коефіцієнт — сума балів за п'ять сезонів. До 2025/26 — справжні бали клубів, з 2026/27 — зароблені в єврокубках застосунку.</p>
            <p>Перемога — 2, нічия — 1 (від основного етапу; кваліфікація та стики 9–24 не рахуються).</p>
            <p>
              ЛЧ: 6 балів за участь і до 6 за місце, 1,5 за кожен раунд від 1/8. ЛЄ: до 6 за місце, 1 за раунд, щонайменше 3. ЛК: до 4 за місце, 0,5 за раунд, щонайменше 2,5; вибулі в кваліфікації ЛК — 1,5 / 2 / 2,5.
            </p>
          </div>
        )}
      </details>
    </div>
  );
}
