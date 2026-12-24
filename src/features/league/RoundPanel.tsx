import { useState, type Dispatch } from 'react';
import type { Ask } from '../../components/ask';
import { MatchCard } from '../../components/MatchCard';
import { PairEditor } from '../../components/PairEditor';
import { getLeague, getTeam } from '../../data';
import type { Match, Season } from '../../domain/types';
import { totalRounds, type Action } from '../../state/reducer';

interface Props {
  season: Season;
  dispatch: Dispatch<Action>;
  ask: Ask;
}

export function RoundPanel({ season, dispatch, ask }: Props) {
  /** undefined — редактор закрито, null — новий матч. */
  const [editing, setEditing] = useState<Match | null | undefined>(undefined);
  const { teamIds } = getLeague(season.leagueId);
  const round = season.currentRound;
  const rounds = totalRounds(season);
  const matches = season.matches.filter((m) => m.round === round);
  const busy = new Set(matches.flatMap((m) => [m.homeId, m.awayId]));
  const free = teamIds.filter((id) => !busy.has(id));
  // Наполовину введений рахунок — теж ручна робота, його не перезаписуємо.
  const unscored = matches.filter((m) => m.homeGoals === null && m.awayGoals === null);

  const go = (value: number) => dispatch({ type: 'setRound', round: value });

  const generate = () => {
    const run = () => dispatch({ type: 'generateSchedule' });
    if (season.matches.length === 0) run();
    else ask('Новий календар замінить усі пари та рахунки цього сезону. Продовжити?', run);
  };

  const clear = () =>
    ask(`Очистити тур ${round}?`, [
      { label: 'Лише рахунки', run: () => dispatch({ type: 'clearRound', removePairs: false }) },
      { label: 'Пари й рахунки', run: () => dispatch({ type: 'clearRound', removePairs: true }) },
    ]);

  return (
    <section className="space-y-2" aria-label="Матчі туру">
      <div className="flex items-center gap-2">
        <button type="button" className="btn size-11 !p-0 text-xl" onClick={() => go(round - 1)} disabled={round <= 1} aria-label="Попередній тур">
          ‹
        </button>
        <select className="field h-11 flex-1 text-center font-bold" value={round} onChange={(e) => go(Number(e.target.value))} aria-label="Тур">
          {Array.from({ length: rounds }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              Тур {i + 1} з {rounds}
            </option>
          ))}
        </select>
        <button type="button" className="btn size-11 !p-0 text-xl" onClick={() => go(round + 1)} disabled={round >= rounds} aria-label="Наступний тур">
          ›
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className="btn btn-primary"
          disabled={unscored.length === 0}
          onClick={() => dispatch({ type: 'autoScore', ids: unscored.map((m) => m.id) })}
        >
          🎲 Авто-тур
        </button>
        <button type="button" className="btn" onClick={generate}>
          🗓 Календар
        </button>
      </div>

      {matches.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-700 p-6 text-center text-slate-400">
          У цьому турі ще немає матчів. Додайте пару вручну, проведіть жеребкування туру або згенеруйте весь календар.
        </p>
      )}

      <ul className="grid gap-1.5 lg:grid-cols-2">
        {matches.map((m) => (
          <MatchCard
            key={m.id}
            match={m}
            onScore={(side, goals) => dispatch({ type: 'setScore', id: m.id, side, goals })}
            onAuto={() => dispatch({ type: 'autoScore', ids: [m.id] })}
            onClear={() => dispatch({ type: 'clearScore', id: m.id })}
            onEdit={() => setEditing(m)}
          />
        ))}
      </ul>

      {free.length >= 2 && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn" onClick={() => setEditing(null)}>
              ＋ Додати матч
            </button>
            <button type="button" className="btn" onClick={() => dispatch({ type: 'drawRound' })}>
              🔀 Жеребкування туру
            </button>
          </div>
          <p className="text-sm text-slate-400">Без пари: {free.map((id) => getTeam(id).name).join(', ')}</p>
        </>
      )}

      {matches.length > 0 && (
        <button type="button" className="btn w-full !text-rose-300" onClick={clear}>
          🧹 Очистити тур
        </button>
      )}

      {editing !== undefined && (
        <PairEditor
          season={season}
          teamIds={teamIds}
          match={editing}
          onClose={() => setEditing(undefined)}
          onSave={(homeId, awayId) => {
            dispatch(editing ? { type: 'updatePair', id: editing.id, homeId, awayId } : { type: 'addMatch', homeId, awayId });
            setEditing(undefined);
          }}
          onDelete={() => {
            if (editing) dispatch({ type: 'removeMatch', id: editing.id });
            setEditing(undefined);
          }}
        />
      )}
    </section>
  );
}
