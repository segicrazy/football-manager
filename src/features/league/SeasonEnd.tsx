import type { Dispatch } from 'react';
import type { Ask } from '../../components/ask';
import { TeamCrest } from '../../components/TeamCrest';
import { getTeam } from '../../data';
import { finishRotation } from '../../domain/rotation';
import { isLeagueComplete, seasonLabel, seasonLeague } from '../../domain/season';
import type { GameState, Season } from '../../domain/types';
import type { Action } from '../../state/reducer';
import { Bracket } from '../cup/CupScreen';

interface Props {
  season: Season;
  moves: GameState['moves'];
  dispatch: Dispatch<Action>;
  ask: Ask;
}

function Movers({ title, ids, color }: { title: string; ids: string[]; color: string }) {
  return (
    <div className="min-w-0">
      <h3 className={`mb-1 text-xs font-bold ${color}`}>{title}</h3>
      <ul className="space-y-1">
        {ids.map((id) => (
          <li key={id} className="flex items-center gap-1.5 text-sm">
            <TeamCrest team={getTeam(id)} size={18} />
            <span className="truncate">{getTeam(id).short ?? getTeam(id).name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Кінець сезону ліги: вильоти, підвищення, стики й перехід у наступний сезон. */
export function SeasonEnd({ season, moves, dispatch, ask }: Props) {
  const { rotation } = season;
  if (!rotation) {
    if (!isLeagueComplete(seasonLeague(season), season)) return null;
    return (
      <button type="button" className="btn btn-primary mb-2 w-full" onClick={() => dispatch({ type: 'endSeason' })}>
        🏁 Завершити сезон і оновити склад ліги
      </button>
    );
  }

  const playoff = season.cups.playoff;
  const done = finishRotation(season, moves) !== null;
  const next = seasonLabel(season.startYear + 1);

  return (
    <section className="card mb-3 space-y-3 p-3" aria-label="Підсумки сезону">
      <h2 className="font-bold">Сезон {seasonLabel(season.startYear)} завершено</h2>
      <div className="grid grid-cols-2 gap-3">
        <Movers title="▼ Вилітають" ids={rotation.relegated} color="text-red-400" />
        <Movers title="▲ Підіймаються" ids={rotation.promoted} color="text-emerald-400" />
      </div>
      {playoff && (
        <>
          <p className="text-sm text-slate-400">
            Перехідні матчі: переможець гратиме у вищому дивізіоні. Перший матч приймає команда другого дивізіону.
          </p>
          <Bracket cup={playoff} cupId="playoff" name="Перехідні матчі" stage={{ locked: false }} dispatch={dispatch} ask={ask} />
        </>
      )}
      <button
        type="button"
        className="btn btn-primary w-full"
        disabled={!done}
        onClick={() =>
          ask(`Почати сезон ${next}? Таблиця й кубки підуть в архів, а матчі буде стерто.`, () => dispatch({ type: 'newSeason' }))
        }
      >
        ★ Розпочати сезон {next}
      </button>
      <button
        type="button"
        className="btn w-full"
        onClick={() => ask('Скасувати підсумки сезону? Жереб переходів і результати стиків буде стерто.', () => dispatch({ type: 'cancelRotation' }))}
      >
        Повернутися до редагування сезону
      </button>
    </section>
  );
}
