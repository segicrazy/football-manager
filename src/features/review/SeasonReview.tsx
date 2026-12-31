import { useState, type Dispatch } from 'react';
import { doubles, honours } from '../../domain/honours';
import { YearAward } from '../history/HallOfFame';
import type { Action } from '../../state/reducer';
import { EventIcon } from '../../components/EventIcon';
import { Modal } from '../../components/Modal';
import { StrengthShift } from '../../components/Strength';
import { TeamCrest } from '../../components/TeamCrest';
import { shareImage } from '../../share';
import { getTeam, nations } from '../../data';
import { COUNTRIES } from '../../data/countries';
import { seasonReview, type CountryWinners, type Extreme, type Mover } from '../../domain/review';
import { seasonLabel } from '../../domain/season';
import type { GameState } from '../../domain/types';
import { strengthChanges, type StrengthChange } from '../../state/timeline';

/** Країни, чиї чемпіони видно одразу, у цьому порядку. */
const TOP_LEAGUES = ['england', 'spain', 'germany', 'italy', 'france', 'ukraine'];

const flagOf = (country: string) => `${import.meta.env.BASE_URL}${nations.find((n) => n.name === country)?.flag}`;

function Club({ id, size = 22 }: { id: string; size?: number }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <TeamCrest team={getTeam(id)} size={size} />
      <span className="truncate font-semibold">{getTeam(id).name}</span>
    </span>
  );
}

function Highlight({ title, teamId, note }: { title: string; teamId: string; note: string }) {
  return (
    <div className="rounded-xl bg-slate-800 p-3">
      <p className="text-xs text-slate-400">{title}</p>
      <Club id={teamId} />
      <p className="mt-0.5 text-xs text-slate-300">{note}</p>
    </div>
  );
}

const moved = (m: Mover) => `з ${m.from}-го на ${m.to}-те місце серед учасників єврокубків`;
const perGame = (e: Extreme) => `${e.goals} за ${e.played} матчів (${(e.goals / e.played).toFixed(2)} за гру)`;

function ChangeList({ list }: { list: StrengthChange[] }) {
  return (
    <ul className="divide-y divide-slate-800 text-sm">
      {list.map((c) => (
        // content-visibility: сотні рядків поза екраном браузер не малює.
        <li key={c.teamId} className="flex min-h-10 items-center justify-between gap-2 [contain-intrinsic-size:auto_2.5rem] [content-visibility:auto]">
          <Club id={c.teamId} size={18} />
          <span className="shrink-0">
            <StrengthShift from={c.from} to={c.to} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function AllChanges({ list }: { list: StrengthChange[] }) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'up' | 'down'>('all');
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const shown = open
    ? list.filter(
        (c) => (filter === 'all' || (filter === 'up' ? c.to > c.from : c.to < c.from)) && getTeam(c.teamId).name.toLowerCase().includes(query),
      )
    : [];
  return (
    <div className="space-y-2">
      <button type="button" className="btn w-full" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Сховати зміни сили' : 'Показати всі зміни сили'}
      </button>
      {open && (
        <>
          <div className="segmented grid-cols-3">
            {([['all', 'Усі'], ['up', 'Ріст (+)'], ['down', 'Падіння (-)']] as const).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
                {label}
              </button>
            ))}
          </div>
          <input type="search" className="field w-full" placeholder="Пошук команди" aria-label="Пошук команди" value={search} onChange={(e) => setSearch(e.target.value)} />
          <p className="text-xs text-slate-400">Команд: {shown.length}</p>
          <ChangeList list={shown} />
        </>
      )}
    </div>
  );
}

function AllWinners({ countries }: { countries: CountryWinners[] }) {
  return (
    <details className="card p-2">
      <summary className="min-h-9 cursor-pointer content-center px-1 font-bold">Усі чемпіони та володарі кубків</summary>
      {countries.length === 0 && <p className="p-1 text-sm text-slate-400">Ще жодного переможця.</p>}
      <ul className="divide-y divide-slate-800">
        {countries.map((c) => (
          <li key={c.id} className="space-y-1 px-1 py-2">
            <p className="flex items-center gap-2 text-xs font-bold text-slate-300">
              <img src={flagOf(c.name)} alt="" width={20} height={15} loading="lazy" className="shrink-0 rounded-[2px]" />
              {c.name}
            </p>
            {c.winners.map((w) => (
              <div key={w.title} className="flex min-h-7 items-center justify-between gap-2 text-sm">
                <Club id={w.teamId} size={18} />
                <span className="max-w-[45%] shrink-0 truncate text-right text-xs text-slate-400">{w.title}</span>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function SeasonReviewModal({ state, year, dispatch, onClose }: { state: GameState; year: number; dispatch: Dispatch<Action>; onClose: () => void }) {
  const review = seasonReview(state, year);
  const combos = doubles(honours(state)).filter((d) => d.year === year);
  const changes = strengthChanges(state, year);
  const top = TOP_LEAGUES.map((id) => {
    const country = COUNTRIES.find((c) => c.id === id)!;
    return { country, teamId: review.champions.find((c) => c.leagueId === country.leagueId)?.teamId };
  });
  const grown = changes?.list.filter((c) => c.to > c.from).slice(0, 3) ?? [];
  const fallen = changes?.list.filter((c) => c.to < c.from).slice(-3).reverse() ?? [];

  return (
    <Modal title={`Підсумки сезону ${seasonLabel(year)}`} onClose={onClose}>
      <ul className="grid grid-cols-3 gap-1.5">
        {review.euro.map((e) => (
          <li key={e.id} className="flex min-w-0 flex-col items-center gap-1 rounded-xl border border-amber-500/30 bg-slate-800 p-2 text-center">
            <span className="flex items-center gap-1 text-[10px] leading-tight text-slate-400">
              <EventIcon id={e.id} icon={e.icon} size={16} />
              {e.name}
            </span>
            {e.winner ? <TeamCrest team={getTeam(e.winner)} size={40} /> : <span className="grid size-10 place-items-center text-slate-600">?</span>}
            <span className="w-full truncate text-xs font-semibold">{e.winner ? getTeam(e.winner).name : 'ще триває'}</span>
          </li>
        ))}
      </ul>
      <ul className="grid grid-cols-3 gap-1.5">
        {top.map(({ country, teamId }) => (
          <li key={country.id} className="flex min-w-0 flex-col items-center gap-1 rounded-xl bg-slate-800 p-2 text-center">
            <img src={flagOf(country.name)} alt={country.name} width={20} height={15} className="rounded-[2px]" />
            {teamId ? <TeamCrest team={getTeam(teamId)} size={36} /> : <span className="grid size-9 place-items-center text-slate-600">?</span>}
            <span className="w-full truncate text-xs font-semibold">{teamId ? getTeam(teamId).name : 'ще триває'}</span>
          </li>
        ))}
      </ul>

      <button
        type="button"
        className="btn w-full"
        onClick={() =>
          void shareImage(`Підсумки сезону ${seasonLabel(year)}`, [
            { heading: 'Єврокубки', lines: review.euro.map((e) => [e.name, e.winner ? getTeam(e.winner).name : '—']) },
            ...(review.champions.length ? [{ heading: 'Чемпіони ліг', lines: review.champions.map((c): [string, string] => [c.league, getTeam(c.teamId).name]) }] : []),
          ])
        }
      >
        📤 Поділитися картинкою
      </button>

      <YearAward state={state} dispatch={dispatch} kind="clubs" year={year} />

      {combos.length > 0 && (
        <ul className="space-y-1" aria-label="Дублі та требли">
          {combos.map((d) => (
            <li key={d.teamId} className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-400/10 px-3">
              <Club id={d.teamId} />
              <span className="shrink-0 text-sm font-bold text-amber-300">{d.treble ? '🌟 Требл' : '✨ Дубль'}</span>
            </li>
          ))}
        </ul>
      )}

      <AllWinners countries={review.countries} />

      <section className="space-y-2" aria-label="Зміна сили">
        <h3 className="font-bold">
          Зміна сили{changes && <span className="text-xs font-normal text-slate-400"> · після сезону {seasonLabel(changes.year)}</span>}
        </h3>
        {!changes ? (
          <p className="text-sm text-slate-400">Сила змінюється, коли дограний чемпіонат переводите на новий сезон.</p>
        ) : (
          <>
            {grown.length > 0 && (
              <div className="rounded-xl bg-slate-800 px-3 py-2">
                <p className="text-xs text-emerald-400">🟢 Найбільший ріст</p>
                <ChangeList list={grown} />
              </div>
            )}
            {fallen.length > 0 && (
              <div className="rounded-xl bg-slate-800 px-3 py-2">
                <p className="text-xs text-rose-400">🔴 Найбільше падіння</p>
                <ChangeList list={fallen} />
              </div>
            )}
            <AllChanges list={changes.list} />
          </>
        )}
      </section>

      <div className="grid gap-2">
        {review.sensation && <Highlight title="🚀 Сенсація сезону" teamId={review.sensation.teamId} note={moved(review.sensation)} />}
        {review.disappointment && <Highlight title="📉 Розчарування" teamId={review.disappointment.teamId} note={moved(review.disappointment)} />}
        {review.fallen && <Highlight title="⬇️ Несподіваний виліт" teamId={review.fallen} note="залишає вищий дивізіон" />}
        {review.attack && <Highlight title="⚽ Найкраща атака ліг" teamId={review.attack.teamId} note={`забито ${perGame(review.attack)}`} />}
        {review.defence && <Highlight title="🛡 Найкращий захист ліг" teamId={review.defence.teamId} note={`пропущено ${perGame(review.defence)}`} />}
      </div>
    </Modal>
  );
}
