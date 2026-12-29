import { useState, type Dispatch } from 'react';
import type { Ask } from '../../components/ask';
import { weekDates, WEEKS } from '../../domain/calendar';
import { MonthView } from './MonthView';
import { seasonLabel } from '../../domain/season';
import type { GameState } from '../../domain/types';
import { calendarWeek, clubYear, type Action } from '../../state/reducer';

interface Props {
  state: GameState;
  dispatch: Dispatch<Action>;
  ask: Ask;
  onEvent: (eventId: string) => void;
  onLeague: (leagueId: string, round?: number) => void;
}

export function CalendarScreen({ state, dispatch, ask, onEvent, onLeague }: Props) {
  const [busy, setBusy] = useState(false);
  const week = calendarWeek(state);
  const year = clubYear(state);
  const finished = week >= WEEKS;

  // Дає браузеру намалювати стан «граємо», перш ніж рахувати сотні матчів.
  const play = (toEnd: boolean) => {
    setBusy(true);
    setTimeout(() => {
      dispatch({ type: 'advanceWeek', toEnd });
      setBusy(false);
    }, 30);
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

      <MonthView state={state} week={week} year={year} onItem={(item) => (item.eventId ? onEvent(item.eventId) : onLeague(item.leagueId!, item.round))} />

      {!state.career && state.favorites.length === 0 && (
        <p className="card p-3 text-center text-sm text-slate-400">Позначте країну ★ на Головній, щоб бачити тут тури її ліги та кубка.</p>
      )}
    </div>
  );
}
