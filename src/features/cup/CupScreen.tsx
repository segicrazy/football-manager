import { useState, type Dispatch } from 'react';
import type { Ask } from '../../components/ask';
import { TeamCrest } from '../../components/TeamCrest';
import { getLeague, getTeam } from '../../data';
import { canClearRound, canDraw,cupWinner, hasScore, isLocked, ROUND_NAMES, ROUND_SIZES, winnerOf } from '../../domain/cup';
import { isLeagueComplete, superCupTie } from '../../domain/season';
import type { StandingRow } from '../../domain/standings';
import type { Season } from '../../domain/types';
import type { Action } from '../../state/reducer';
import { SuperCupEditor } from './SuperCupEditor';
import { TieCard } from './TieCard';
import { TieEditor } from './TieEditor';

interface Props {
  season: Season;
  rows: StandingRow[];
  dispatch: Dispatch<Action>;
  ask: Ask;
}

export type CupView = 'cup' | 'super';

interface ScreenProps extends Props {
  view: CupView;
  onView: (view: CupView) => void;
}

export function CupScreen({ view, onView, season, rows, dispatch, ask }: ScreenProps) {
  return (
    <div className="space-y-3">
      <div className="segmented mx-auto max-w-md grid-cols-2">
        <button type="button" aria-pressed={view === 'cup'} onClick={() => onView('cup')}>
          Кубок України
        </button>
        <button type="button" aria-pressed={view === 'super'} onClick={() => onView('super')}>
          Суперкубок
        </button>
      </div>
      {view === 'cup' ? (
        <Bracket season={season} dispatch={dispatch} ask={ask} />
      ) : (
        <SuperCup season={season} rows={rows} dispatch={dispatch} />
      )}
    </div>
  );
}

function Bracket({ season, dispatch, ask }: Omit<Props, 'rows'>) {
  const { cup } = season;
  const { teamIds } = getLeague(season.leagueId);
  // Відкриваємо перший раунд, де ще не всі переможці відомі.
  const [round, setRound] = useState(() => {
    const open = cup.rounds.findIndex((ties) => ties.some((t) => !winnerOf(t)));
    return open < 0 ? ROUND_SIZES.length - 1 : open;
  });
  const [editing, setEditing] = useState<{ round: number; slot: number } | null>(null);
  const winner = cupWinner(cup);

  const draw = (r: number) => {
    const doDraw = () => dispatch({ type: 'cupDraw', round: r });
    if (!cup.rounds[r].some(hasScore)) doDraw();
    else ask(`Нове жеребкування ${ROUND_NAMES[r]} зітре рахунки цього раунду. Продовжити?`, doDraw);
  };

  const clear = (r: number) =>
    ask(`Очистити раунд «${ROUND_NAMES[r]}»?`, [
      { label: 'Лише рахунки', run: () => dispatch({ type: 'cupClearRound', round: r, removePairs: false }) },
      {
        label: r === 0 ? 'Пари й рахунки' : 'Рахунки й пари за сіткою',
        run: () => dispatch({ type: 'cupClearRound', round: r, removePairs: true }),
      },
    ]);

  const controls = (r: number) => (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" className="btn" disabled={!canDraw(cup, r, teamIds)} onClick={() => draw(r)}>
        🔀 Жереб
      </button>
      <button
        type="button"
        className="btn btn-primary"
        disabled={!cup.rounds[r].some((t) => t.homeId && t.awayId && !winnerOf(t))}
        onClick={() => dispatch({ type: 'cupAutoRound', round: r })}
      >
        🎲 Авто
      </button>
      <button type="button" className="btn col-span-2 !text-rose-300" disabled={!canClearRound(cup, r)} onClick={() => clear(r)}>
        🧹 Очистити раунд
      </button>
    </div>
  );

  const card = (r: number, slot: number) => (
    <TieCard
      tie={cup.rounds[r][slot]}
      locked={isLocked(cup, r, slot)}
      onScore={(field, value) => dispatch({ type: 'cupSetScore', round: r, slot, field, value })}
      onAuto={() => dispatch({ type: 'cupAutoScore', round: r, slot })}
      onAutoPens={() => dispatch({ type: 'cupAutoPens', round: r, slot })}
      onClear={() => dispatch({ type: 'cupClear', round: r, slot })}
      onEdit={() => setEditing({ round: r, slot })}
    />
  );

  return (
    <section aria-label="Сітка Кубка" className="space-y-3">
      {winner && (
        <div className="card card-played flex items-center justify-center gap-3 p-3">
          <span className="text-2xl">🏆</span>
          <TeamCrest team={getTeam(winner)} size={40} />
          <p className="font-bold">{getTeam(winner).name} — володар Кубка</p>
        </div>
      )}

      {/* Телефон: один раунд на екран */}
      <div className="space-y-3 lg:hidden">
        <div className="segmented grid-cols-4">
          {ROUND_NAMES.map((name, r) => (
            <button key={name} type="button" aria-pressed={round === r} onClick={() => setRound(r)}>
              {name.replace(' фіналу', '')}
            </button>
          ))}
        </div>
        {controls(round)}
        <div key={round} className="fade-in grid gap-2 sm:grid-cols-2">
          {cup.rounds[round].map((_, slot) => (
            <div key={slot}>{card(round, slot)}</div>
          ))}
        </div>
      </div>

      {/* Широкий екран: уся сітка */}
      <div className="hidden overflow-x-auto pb-2 lg:block">
        <div className="bracket">
          {cup.rounds.map((ties, r) => (
            <div key={r} className="bracket-round">
              <h2 className="text-center text-sm font-bold text-slate-300">{ROUND_NAMES[r]}</h2>
              {controls(r)}
              <div className="bracket-ties">
                {ties.map((_, slot) => (
                  <div key={slot} className="bracket-cell">
                    {card(r, slot)}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {editing && (
        <TieEditor
          cup={cup}
          {...editing}
          teamIds={teamIds}
          onClose={() => setEditing(null)}
          onSave={(homeId, awayId) => {
            dispatch({ type: 'cupSetPair', ...editing, homeId, awayId });
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}

function SuperCup({ season, rows, dispatch }: Omit<Props, 'ask'>) {
  const tie = superCupTie(season, rows);
  const complete = isLeagueComplete(getLeague(season.leagueId), season);
  const winner = tie && winnerOf(tie);
  const [editing, setEditing] = useState(false);
  const editButton = (
    <button type="button" className="btn w-full" onClick={() => setEditing(true)}>
      ✎ Змінити пару
    </button>
  );
  const editor = editing && (
    <SuperCupEditor
      tie={tie}
      manual={season.superPair !== null}
      onClose={() => setEditing(false)}
      onSave={(pair) => {
        dispatch({ type: 'superSetPair', pair });
        setEditing(false);
      }}
    />
  );

  if (!tie) {
    return (
      <div className="mx-auto max-w-md space-y-3">
        <p className="card p-6 text-center text-slate-400">
          Суперкубок: чемпіон УПЛ проти володаря Кубка. Учасники з'являться, коли визначиться володар Кубка і буде
          зіграний хоча б один матч УПЛ — або оберіть пару вручну.
        </p>
        {editButton}
        {editor}
      </div>
    );
  }

  return (
    <section aria-label="Суперкубок України" className="mx-auto max-w-md space-y-3">
      {season.superPair && <p className="text-center text-sm text-slate-400">Пару обрано вручну.</p>}
      {!season.superPair && !complete && (
        <p className="rounded-xl bg-amber-950/60 p-3 text-sm text-amber-200">
          УПЛ ще не завершена: першим учасником зараз є лідер. Якщо пара зміниться, цей рахунок не зарахується.
        </p>
      )}
      <TieCard
        tie={tie}
        onScore={(field, value) => dispatch({ type: 'superSetScore', field, value })}
        onAuto={() => dispatch({ type: 'superAutoScore' })}
        onAutoPens={() => dispatch({ type: 'superAutoPens' })}
        onClear={() => dispatch({ type: 'superClear' })}
      />
      {winner && <p className="text-center font-bold">🏆 {getTeam(winner).name} — володар Суперкубка</p>}
      {editButton}
      {editor}
    </section>
  );
}
