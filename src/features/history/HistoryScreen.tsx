import { StandingsTable } from '../../components/StandingsTable';
import { TeamCrest } from '../../components/TeamCrest';
import { getLeague, getTeam } from '../../data';
import { countryOf } from '../../data/countries';
import { eventDef } from '../../data/events';
import { editionLabel } from '../../domain/event';
import { seasonLabel } from '../../domain/season';
import type { EventSummary, SeasonSummary } from '../../domain/types';

function Winner({ title, teamId }: { title: string; teamId: string | null }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-1 rounded-xl bg-slate-800/60 p-2 text-center">
      <span className="text-[11px] text-slate-400">{title}</span>
      {teamId ? <TeamCrest team={getTeam(teamId)} size={36} /> : <span className="h-9 content-center text-slate-600">—</span>}
      <span className="w-full truncate text-xs font-semibold">{teamId ? getTeam(teamId).name : 'не визначено'}</span>
    </div>
  );
}

export function HistoryScreen({ history, events }: { history: SeasonSummary[]; events: EventSummary[] }) {
  if (history.length === 0 && events.length === 0) {
    return (
      <p className="card mx-auto max-w-md p-6 text-center text-slate-400">
        Архів порожній. Коли почнете новий сезон (⚙ → «Новий сезон»), підсумки поточного з'являться тут.
      </p>
    );
  }

  return (
    <ul className="mx-auto max-w-2xl space-y-3">
      {[...events].reverse().map((e, i) => {
        const def = eventDef(e.eventId);
        return (
          <li key={`${e.eventId}-${e.edition}-${i}`} className="card space-y-3 p-3">
            <h2 className="font-bold">
              {def.icon} {def.name} {editionLabel(def, e.edition)}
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
            <details>
              <summary className="min-h-11 cursor-pointer content-center text-sm text-emerald-400">Фінальна таблиця</summary>
              <StandingsTable rows={s.table} zones={getLeague(s.leagueId).zones} />
            </details>
          </li>
        );
      })}
    </ul>
  );
}
