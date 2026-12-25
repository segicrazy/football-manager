import { ScoreInput } from '../../components/ScoreInput';
import { TeamCrest } from '../../components/TeamCrest';
import { getTeam } from '../../data';
import { aggregate, hasScore, isDraw, winnerOf, type ScoreField } from '../../domain/cup';
import type { Tie } from '../../domain/types';

interface Props {
  tie: Tie;
  locked?: boolean;
  onScore: (field: ScoreField, value: number | null) => void;
  onAuto: () => void;
  onAutoPens: () => void;
  onClear: () => void;
  /** Без функції пару змінити не можна (Суперкубок). */
  onEdit?: () => void;
}

export function TieCard({ tie, locked, onScore, onAuto, onAutoPens, onClear, onEdit }: Props) {
  const ready = tie.homeId !== null && tie.awayId !== null;
  const winner = winnerOf(tie);
  const draw = isDraw(tie);
  const double = tie.legs === 2;
  const total = double ? aggregate(tie) : null;

  const row = (teamId: string | null, goals: ScoreField, second: ScoreField, pens: ScoreField) => {
    const team = teamId ? getTeam(teamId) : null;
    const name = team?.name ?? 'Ще невідомо';
    const input = (field: ScoreField, label: string) => (
      <ScoreInput compact value={tie[field] ?? null} label={`${label}: ${name}`} disabled={!ready || locked} onChange={(v) => onScore(field, v)} />
    );
    return (
      <div className={`flex items-center gap-1.5 ${winner && winner !== teamId ? 'opacity-50' : ''}`}>
        <button type="button" onClick={onEdit} disabled={!onEdit || locked} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left disabled:cursor-default">
          {team ? <TeamCrest team={team} size={30} /> : <span className="size-[30px] shrink-0 rounded-full border border-dashed border-slate-600" />}
          <span className={`truncate text-sm ${winner === teamId && winner ? 'font-bold text-emerald-300' : team ? 'font-medium' : 'text-slate-500'}`}>
            {name}
          </span>
        </button>
        {draw && input(pens, 'Пенальті')}
        {input(goals, double ? 'Голи, 1-й матч' : 'Голи')}
        {double && input(second, 'Голи, 2-й матч')}
      </div>
    );
  };

  return (
    <div className={`card w-full p-2 ${winner ? 'card-played' : ''}`}>
      {(draw || double) && (
        <div className="flex justify-end gap-1.5 text-center text-[10px] font-semibold text-slate-400 uppercase">
          {draw && <span className="w-10 text-amber-300">пен.</span>}
          {double && (
            <>
              <span className="w-10">1-й</span>
              <span className="w-10">2-й</span>
            </>
          )}
        </div>
      )}
      <div className="space-y-1">
        {row(tie.homeId, 'homeGoals', 'homeGoals2', 'homePens')}
        {row(tie.awayId, 'awayGoals', 'awayGoals2', 'awayPens')}
      </div>
      {total && (
        <p className="mt-1 text-center text-xs text-slate-400">
          За сумою двох матчів: {total[0]} : {total[1]}
        </p>
      )}
      {draw && !winner && (
        <div className="mt-1 flex items-center justify-between gap-2 text-xs text-amber-300">
          <span>Нічия — потрібні пенальті</span>
          <button type="button" className="link-btn !text-emerald-400" onClick={onAutoPens} disabled={locked}>
            🎲 Авто-пенальті
          </button>
        </div>
      )}
      <div className="flex items-center justify-between">
        {locked ? (
          <p className="min-h-10 content-center px-2 text-[11px] text-slate-500">🔒 Далі вже є рахунок</p>
        ) : (
          <>
            {onEdit ? (
              <button type="button" className="link-btn" onClick={onEdit}>
                ✎ Пара
              </button>
            ) : (
              <span />
            )}
            {hasScore(tie) ? (
              <button type="button" className="link-btn" onClick={onClear}>
                ✕ Стерти
              </button>
            ) : (
              <button type="button" className="link-btn !text-emerald-400" onClick={onAuto} disabled={!ready}>
                🎲 Авто
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
