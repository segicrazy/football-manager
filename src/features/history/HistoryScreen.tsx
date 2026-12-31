import { useMemo, useState, type Dispatch } from 'react';
import { Modal } from '../../components/Modal';
import type { Action } from '../../state/reducer';
import { StandingsTable } from '../../components/StandingsTable';
import { EventIcon } from '../../components/EventIcon';
import { TeamCrest } from '../../components/TeamCrest';
import { getLeague, getTeam } from '../../data';
import { countryOf } from '../../data/countries';
import { eventDef } from '../../data/events';
import { editionLabel } from '../../domain/event';
import { seasonLabel } from '../../domain/season';
import { firstChampions, records } from '../../domain/records';
import { HallOfFame, Museum } from './HallOfFame';
import type { GameState, SeasonSummary } from '../../domain/types';

function Winner({ title, teamId }: { title: string; teamId: string | null }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 rounded-xl bg-slate-800/60 p-2 text-center">
      <span className="text-[11px] text-slate-400">{title}</span>
      {teamId ? <TeamCrest team={getTeam(teamId)} size={36} /> : <span className="h-9 content-center text-slate-600">—</span>}
      <span className="w-full truncate text-xs font-semibold">{teamId ? getTeam(teamId).name : 'не визначено'}</span>
    </div>
  );
}

function RecordBook({ state }: { state: GameState }) {
  const list = useMemo(() => records(state), [state.seasons, state.history]);
  const first = firstChampions(state.history);
  if (!list.length && !first.length) return null;
  return (
    <details className="card mx-auto mb-3 max-w-2xl p-3">
      <summary className="min-h-11 cursor-pointer content-center font-bold">📖 Книга рекордів</summary>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {list.map((r) => (
          <li key={r.id} className="flex items-center gap-3 rounded-xl bg-slate-800/60 p-2">
            <TeamCrest team={getTeam(r.teamId)} size={32} />
            <span className="min-w-0">
              <span className="block text-[11px] text-slate-400">
                {r.icon} {r.title}
              </span>
              <span className="block truncate text-sm font-bold">{getTeam(r.teamId).name}</span>
              <span className="block text-xs text-slate-400">{r.text}</span>
            </span>
          </li>
        ))}
      </ul>
      {first.length > 0 && (
        <details className="mt-2">
          <summary className="min-h-11 cursor-pointer content-center text-sm text-emerald-400">Перші чемпіони ({first.length})</summary>
          <ul className="divide-y divide-slate-800 text-sm">
            {first.map((f) => (
              <li key={f.leagueId} className="flex min-h-10 items-center gap-2">
                <TeamCrest team={getTeam(f.teamId)} size={20} />
                <span className="flex-1 truncate">{getTeam(f.teamId).name}</span>
                <span className="text-xs text-slate-400">
                  {getLeague(f.leagueId).name} {seasonLabel(f.year)}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </details>
  );
}

/** Підтвердження видалення сезону з архіву. */
function DeleteSeason({ season, dispatch, onClose }: { season: SeasonSummary; dispatch: Dispatch<Action>; onClose: () => void }) {
  const [rewind, setRewind] = useState(false);
  const { leagueId, startYear: year } = season;
  return (
    <Modal title="Видалити сезон" onClose={onClose}>
      <p className="text-sm">
        {countryOf(leagueId).name} · сезон {seasonLabel(year)} зникне з Історії разом із трофеями та рекордами. Інші ліги не зміняться.
      </p>
      <label className="card flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 text-sm">
        <input type="checkbox" className="size-5 shrink-0 accent-emerald-500" checked={rewind} onChange={(e) => setRewind(e.target.checked)} />
        Повернути лігу на сезон {seasonLabel(year)} і почати його заново (пізніші сезони теж зникнуть)
      </label>
      <button
        type="button"
        className="btn w-full !border-rose-500 !bg-rose-900"
        onClick={() => {
          dispatch({ type: rewind ? 'rewindLeague' : 'deleteSeason', leagueId, year });
          onClose();
        }}
      >
        🗑️ Видалити
      </button>
      <button type="button" className="btn w-full" onClick={onClose}>
        Скасувати
      </button>
    </Modal>
  );
}

type View = 'archive' | 'hall' | 'museum';

export function HistoryScreen({ state, dispatch, onTeam }: { state: GameState; dispatch: Dispatch<Action>; onTeam: (teamId: string) => void }) {
  const [view, setView] = useState<View>('archive');
  return (
    <div className="space-y-3">
      <div className="segmented mx-auto max-w-2xl grid-cols-3">
        {([['archive', 'Архів'], ['hall', 'Зала слави'], ['museum', 'Музей']] as const).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>
            {label}
          </button>
        ))}
      </div>
      {view === 'archive' ? (
        <Archive state={state} dispatch={dispatch} />
      ) : (
        <div className="mx-auto max-w-2xl">
          {view === 'hall' ? <HallOfFame state={state} dispatch={dispatch} onTeam={onTeam} /> : <Museum state={state} initial={state.career?.teamId ?? null} onTeam={onTeam} />}
        </div>
      )}
    </div>
  );
}

function Archive({ state, dispatch }: { state: GameState; dispatch: Dispatch<Action> }) {
  const { history, eventHistory: events } = state;
  const [doomed, setDoomed] = useState<SeasonSummary | null>(null);
  if (history.length === 0 && events.length === 0) {
    return (
      <>
      <RecordBook state={state} />
      <p className="card mx-auto max-w-md p-6 text-center text-slate-400">
        Архів порожній. Коли почнете новий сезон (⚙ → «Новий сезон»), підсумки поточного з'являться тут.
      </p>
      </>
    );
  }

  return (
    <>
    <RecordBook state={state} />
    <ul className="mx-auto max-w-2xl space-y-3">
      {[...events].reverse().map((e, i) => {
        const def = eventDef(e.eventId);
        return (
          <li key={`${e.eventId}-${e.edition}-${i}`} className="card space-y-3 p-3">
            <h2 className="font-bold">
              <EventIcon id={def.id} icon={def.icon} size={22} /> {def.name} {editionLabel(def, e.edition)}
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <Winner title="Переможець" teamId={e.winnerId} />
              <Winner title="Фіналіст" teamId={e.runnerUpId} />
            </div>
          </li>
        );
      })}
      {[...history].reverse().map((s, i) => {
        const country = countryOf(s.leagueId);
        const [main, ...others] = country.cups;
        return (
          <li key={`${s.leagueId}-${s.startYear}-${i}`} className="card space-y-3 p-3">
            <h2 className="font-bold">
              {country.name} · сезон {seasonLabel(s.startYear)}
              {!s.leagueComplete && <span className="ml-2 text-xs font-normal text-amber-300">ліга не догравалась</span>}
            </h2>
            <div className={`grid gap-2 ${others.length ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
              <Winner title={s.leagueComplete ? 'Чемпіон' : 'Лідер'} teamId={s.championId} />
              <Winner title={main.tab} teamId={s.cupWinnerId} />
              {others.map((cup) => (
                <Winner key={cup.id} title={cup.tab} teamId={s.otherCups?.[cup.id] ?? null} />
              ))}
              <Winner title="Суперкубок" teamId={s.superCup?.winnerId ?? null} />
            </div>
            <button type="button" className="link-btn !text-rose-300" onClick={() => setDoomed(s)}>
              🗑️ Видалити сезон
            </button>
            <details>
              <summary className="min-h-11 cursor-pointer content-center text-sm text-emerald-400">Фінальна таблиця</summary>
              <StandingsTable rows={s.table} zones={getLeague(s.leagueId).zones} />
            </details>
          </li>
        );
      })}
    </ul>
    {doomed && <DeleteSeason season={doomed} dispatch={dispatch} onClose={() => setDoomed(null)} />}
    </>
  );
}
