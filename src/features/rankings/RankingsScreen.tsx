import { useMemo, useState } from 'react';
import { Move } from '../../components/Move';
import { TeamCrest } from '../../components/TeamCrest';
import { getTeam } from '../../data';
import { Bars } from '../../components/Charts';
import { COUNTRIES } from '../../data/countries';
import { CONFEDERATIONS } from '../../data/nations';
import { countryAllTime, countryTable, latestCountryYear } from '../../domain/countryRanking';
import { championsSlots } from '../../domain/access';
import { CLUB_BONUS, fifaRanking, uefaRanking, uefaSeasons, uefaYear } from '../../domain/ratings';
import type { GameState } from '../../domain/types';

export type RankingView = 'fifa' | 'uefa' | 'countries';

interface Props {
  state: GameState;
  view: RankingView;
  onView: (view: RankingView) => void;
  onTeam: (teamId: string) => void;
}

const number = (value: number, digits: number) => value.toLocaleString('uk', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function RankingsScreen({ state, view, onView, onTeam }: Props) {
  const [filters, setFilters] = useState<Record<RankingView, string>>({ fifa: 'all', uefa: 'all', countries: 'all' });
  const [search, setSearch] = useState('');
  const isFifa = view === 'fifa';
  const all = useMemo(() => (isFifa ? fifaRanking(state) : uefaRanking(state)), [state, isFifa]);
  const isCountries = view === 'countries';
  const seasons = useMemo(() => (isFifa ? [] : uefaSeasons(state)), [state, isFifa]);
  const lastYear = uefaYear(state);
  const filter = filters[view];
  const query = search.trim().toLowerCase();
  const rows = all.filter(({ teamId }) => {
    const team = getTeam(teamId);
    return (filter === 'all' || (isFifa ? team.confederation : team.country) === filter) && team.name.toLowerCase().includes(query);
  });
  const visible = rows;
  const options = isFifa ? CONFEDERATIONS.map((c) => ({ id: c.id as string, name: c.id })) : COUNTRIES;
  const filtered = filter !== 'all';

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="segmented grid-cols-3">
        <button type="button" aria-pressed={isFifa} onClick={() => onView('fifa')}>
          ФІФА (Збірні)
        </button>
        <button type="button" aria-pressed={view === 'uefa'} onClick={() => onView('uefa')}>
          УЄФА (Клуби)
        </button>
        <button type="button" aria-pressed={isCountries} onClick={() => onView('countries')}>
          Країни (УЄФА)
        </button>
      </div>

      {isCountries ? (
        <Countries state={state} />
      ) : (
        <>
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
                    {seasons.map((s, i) => {
                      const d = s[r.teamId] ?? 0;
                      return (
                        <td key={i} className={`${cell} text-center ${d > 0 ? 'text-emerald-400' : d < 0 ? 'text-red-400' : 'text-slate-400'}`}>
                          {d ? `${d > 0 ? '+' : ''}${number(d, 1)}` : '–'}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <p className="p-6 text-center text-slate-400">Нічого не знайдено.</p>}
      </div>

      <details className="card p-3 text-sm text-slate-400">
        <summary className="min-h-8 cursor-pointer content-center font-semibold text-slate-200">Як рахуються бали</summary>
        {isFifa ? (
          <div className="space-y-2 pt-2">
            <p>
              P = P₀ + I × (W − Wₑ), де Wₑ = 1 / (10^(−dr/600) + 1), dr — різниця балів збірних. Усі починають з нуля; нижче нуля бали не опускаються.
            </p>
            <p>I: 25 — відбори; 35 — фінальні турніри до 1/8 включно; 40 — від чвертьфіналу. Ліга націй: групи ліг A / B / C / D — 15 / 10 / 6 / 3, стики — 10, «Фінал 4» і 1/4 — 25.</p>
            <p>Вага регіону: Європа й Південна Америка — 1; Африка та Північна Америка — 0,6–0,7; Азія — 0,5–0,6; Океанія — 0,3. Фінальна частина чемпіонату світу — повна вага для всіх.</p>
            <p>W: 1 — перемога, 0,5 — нічия, 0 — поразка; за серією пенальті — 0,75 переможцю і 0,5 тому, хто поступився. У плей-оф фінальних турнірів за поразку бали не знімаються.</p>
          </div>
        ) : (
          <div className="space-y-2 pt-2">
            <p>Та сама формула, що й у ФІФА: P = P₀ + I × (W − Wₑ). Враховується різниця балів у рейтингу, а не сила клубу. Усі починають з нуля, нижче нуля бали не опускаються, старі сезони не згорають.</p>
            <p>I — кваліфікація / основний етап / плей-оф: ЛЧ 6 / 30 / 40, ЛЄ 4 / 18 / 24, ЛК 2 / 9 / 12; Суперкубок УЄФА — 20.</p>
            <p>Бонуси за стадії (основний етап, стики, 1/8, 1/4, 1/2, фінал, перемога): {Object.entries(CLUB_BONUS).map(([id, list]) => `${{ ucl: 'ЛЧ', uel: 'ЛЄ', uecl: 'ЛК' }[id]} ${list.join(' / ')}`).join('; ')}.</p>
            <p>Колонки праворуч — зміна балів за кожен із п'яти останніх сезонів.</p>
          </div>
        )}
      </details>
        </>
      )}
    </div>
  );
}

function Countries({ state }: { state: GameState }) {
  const [allTime, setAllTime] = useState(false);
  return (
    <>
      <div className="segmented grid-cols-2">
        <button type="button" aria-pressed={!allTime} onClick={() => setAllTime(false)}>
          5 сезонів
        </button>
        <button type="button" aria-pressed={allTime} onClick={() => setAllTime(true)}>
          За весь час
        </button>
      </div>
      {allTime ? <AllTimeTable state={state} /> : <CountryTable state={state} />}
    </>
  );
}

/** Усі зіграні в застосунку сезони разом; на місця в єврокубках не впливає. */
function AllTimeTable({ state }: { state: GameState }) {
  const rows = countryAllTime(state);
  return (
    <div className="card divide-y divide-slate-800 px-3">
      {rows.length === 0 && <p className="py-6 text-center text-slate-400">Ще не зіграно жодного матчу єврокубків.</p>}
      {rows.map((r) => (
        <div key={r.id} className="flex min-h-11 items-center gap-3 text-sm">
          <b className="w-6 text-center text-slate-300 tabular-nums">{r.rank}</b>
          <span className="min-w-0 flex-1 truncate font-medium">{r.name}</span>
          <span className="text-xs text-slate-400">сезонів: {r.seasons}</span>
          <b className="w-16 text-right tabular-nums">{number(r.total, 3)}</b>
        </div>
      ))}
    </div>
  );
}

/** Коефіцієнти країн УЄФА: п'ять сезонів і місця в Лізі чемпіонів, які вони дають. */
function CountryTable({ state }: { state: GameState }) {
  const last = latestCountryYear(state);
  const rows = countryTable(state, last);
  const label = (year: number) => `${String(year % 100).padStart(2, '0')}/${String((year + 1) % 100).padStart(2, '0')}`;
  const years = Array.from({ length: 5 }, (_, i) => last - 4 + i);
  const cell = 'border-t border-slate-800';
  return (
    <>
      <h2 className="font-bold">Коефіцієнти країн (УЄФА)</h2>
      <Bars label="Перші десять країн" rows={rows.slice(0, 10).map((r) => ({ name: r.name, value: r.total }))} />
      <div className="card overflow-hidden">
        <div className="overflow-x-auto overscroll-x-contain">
          <table className="w-full table-fixed border-separate border-spacing-0 text-[13px] leading-none tabular-nums" style={{ minWidth: 600 }}>
            <colgroup>
              <col style={{ width: 36 }} />
              <col />
              <col style={{ width: 62 }} />
              <col style={{ width: 40 }} />
              <col style={{ width: 46 }} />
              {years.map((y) => (
                <col key={y} style={{ width: 52 }} />
              ))}
            </colgroup>
            <thead className="text-xs text-slate-400">
              <tr className="h-9">
                <th className="sticky left-0 z-[1] bg-slate-900 text-center font-medium">#</th>
                <th className="sticky left-9 z-[1] bg-slate-900 pl-1 text-left font-medium">Країна</th>
                <th className="text-right font-medium">Разом</th>
                <th className="font-medium" title="Клубів у Лізі чемпіонів">ЛЧ</th>
                <th className="font-medium">Зміна</th>
                {years.map((y) => (
                  <th key={y} className="font-medium">
                    {label(y)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const inApp = COUNTRIES.some((c) => c.id === r.id);
                return (
                  <tr key={r.id} className="h-11">
                    <td className={`${cell} sticky left-0 z-[1] bg-slate-900 text-center font-bold text-slate-300`}>{r.rank}</td>
                    <td className={`${cell} sticky left-9 z-[1] truncate bg-slate-900 pl-1 font-medium whitespace-nowrap ${inApp ? '' : 'text-slate-500'}`}>{r.name}</td>
                    <td className={`${cell} text-right text-sm font-bold`}>{number(r.total, 3)}</td>
                    <td className={`${cell} text-center text-slate-300`}>{championsSlots(r.rank).length}</td>
                    <td className={`${cell} text-center text-xs font-semibold`}>
                      <Move value={r.move} />
                    </td>
                    {r.seasons.map((v, i) => (
                      <td key={i} className={`${cell} text-center text-slate-400`}>
                        {v ? number(v, 3) : '–'}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-xs text-slate-400">
        До 2025/26 — справжні коефіцієнти, далі лише матчі, зіграні в застосунку: бали клубів країни в єврокубках, поділені на кількість клубів. Країни сірим
        кольором не мають клубів у застосунку, тож нових балів не набирають. Квоти сезону визначаються за п'ятьма попередніми сезонами.
      </p>
    </>
  );
}
