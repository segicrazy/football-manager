import { useState, type Dispatch } from 'react';
import type { Ask } from '../../components/ask';
import { TeamCrest } from '../../components/TeamCrest';
import { getTeam } from '../../data';
import { COUNTRIES } from '../../data/countries';
import { EVENTS } from '../../data/events';
import { leagueWeek, weekDates, WEEKS } from '../../domain/calendar';
import { eventStatus } from '../../domain/status';
import { seasonLabel } from '../../domain/season';
import type { GameState, Match } from '../../domain/types';
import { EventIcon } from '../../components/EventIcon';
import { StatusDot } from '../../components/StatusDot';
import { eventOf } from '../../state/events';
import { calendarWeek, clubYear, totalRounds, type Action } from '../../state/reducer';

interface Props {
  state: GameState;
  dispatch: Dispatch<Action>;
  ask: Ask;
  onEvent: (eventId: string) => void;
  onLeague: (leagueId: string) => void;
}

export function CalendarScreen({ state, dispatch, ask, onEvent, onLeague }: Props) {
  const [busy, setBusy] = useState(false);
  const week = calendarWeek(state);
  const year = clubYear(state);
  const finished = week >= WEEKS;
  const mine = state.career ? getTeam(state.career.teamId) : null;
  // Країни, за якими стежить гравець: клуб кар'єри та обрані.
  const watched = COUNTRIES.filter((c) => c.id === mine?.country || state.favorites.includes(c.id));

  // Дає браузеру намалювати стан «граємо», перш ніж рахувати сотні матчів.
  const play = (toEnd: boolean) => {
    setBusy(true);
    setTimeout(() => {
      dispatch({ type: 'advanceWeek', toEnd });
      setBusy(false);
    }, 30);
  };

  const weekMatches = (leagueId: string, of: number): Match[] => {
    const season = state.seasons[leagueId];
    if (!season || season.startYear !== year || of < 1) return [];
    const total = totalRounds(season);
    return season.matches.filter((m) => leagueWeek(m.round, total) === of && (!mine || m.homeId === mine.id || m.awayId === mine.id || state.favorites.includes(mine.country ?? '') || getTeam(m.homeId).country !== mine.country));
  };

  return (
    <div className="mx-auto max-w-md space-y-3">
      <section className="card space-y-2 p-3 text-center">
        <p className="text-xs text-slate-400">Сезон {seasonLabel(year)}</p>
        <p className="text-lg font-bold">{week === 0 ? 'Перед стартом' : `Тиждень ${week} з ${WEEKS}`}</p>
        {week > 0 && <p className="text-xs text-slate-400">{weekDates(year, week)}</p>}
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
          <div className="h-full bg-emerald-500" style={{ width: `${(week / WEEKS) * 100}%` }} />
        </div>
        <button type="button" className="btn btn-primary w-full" disabled={finished || busy} onClick={() => play(false)}>
          {busy ? 'Граємо…' : finished ? 'Сезон зіграно' : '▶ Наступний тиждень'}
        </button>
        {!finished && (
          <button type="button" className="btn w-full" disabled={busy} onClick={() => ask('Зіграти всі тижні до кінця сезону?', () => play(true))}>
            ⏭ До кінця сезону
          </button>
        )}
      </section>

      <section className="grid grid-cols-3 gap-2" aria-label="Єврокубки">
        {EVENTS.filter((e) => e.kind === 'euro').map((def) => (
          <button key={def.id} type="button" className="card flex min-w-0 flex-col items-center gap-0.5 px-1 py-2" onClick={() => onEvent(def.id)}>
            <EventIcon id={def.id} icon={def.icon} size={28} />
            <span className="max-w-full">
              <StatusDot status={eventStatus(def, eventOf(state, def.id))} />
            </span>
          </button>
        ))}
      </section>

      {watched.length === 0 && <p className="card p-4 text-center text-sm text-slate-400">Позначте країну ★ на Головній, щоб бачити тут її матчі й грати їх самому.</p>}
      {watched.map((country) => {
        const own = country.id !== mine?.country && state.favorites.includes(country.id);
        const list = weekMatches(country.leagueId, own ? week : week || 1);
        return (
          <section key={country.id} className="card p-2" aria-label={country.name}>
            <button type="button" className="flex min-h-9 w-full items-center justify-between px-1 text-sm font-bold" onClick={() => onLeague(country.leagueId)}>
              <span>
                {country.name}
                {own && <span className="ml-2 text-[11px] font-normal text-amber-300">граєте самі</span>}
              </span>
              <span className="text-slate-500">›</span>
            </button>
            {list.length === 0 && <p className="px-1 pb-1 text-xs text-slate-500">{state.seasons[country.leagueId] && state.seasons[country.leagueId].startYear !== year
                  ? `Тут уже сезон ${seasonLabel(state.seasons[country.leagueId].startYear)}`
                  : 'На цьому тижні матчів немає.'}</p>}
            <ul className="divide-y divide-slate-800">
              {list.map((m) => (
                <li key={m.id} className="grid min-h-9 grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
                  <span className="flex min-w-0 items-center justify-end gap-1.5">
                    <span className="truncate">{getTeam(m.homeId).name}</span>
                    <TeamCrest team={getTeam(m.homeId)} size={18} />
                  </span>
                  <span className="font-bold tabular-nums">
                    {m.homeGoals ?? '–'} : {m.awayGoals ?? '–'}
                  </span>
                  <span className="flex min-w-0 items-center gap-1.5">
                    <TeamCrest team={getTeam(m.awayId)} size={18} />
                    <span className="truncate">{getTeam(m.awayId).name}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
