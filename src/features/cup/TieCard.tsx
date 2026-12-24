import { ScoreInput } from '../../components/ScoreInput';
import { TeamCrest } from '../../components/TeamCrest';
import { getTeam } from '../../data';
import { hasScore, isDraw, winnerOf, type ScoreField } from '../../domain/cup';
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

  const row = (teamId: string | null, goals: ScoreField, pens: ScoreField) => {
    const team = teamId ? getTeam(teamId) : null;
    const name = team?.name ?? 'Ще невідомо';
    return (
      <div className={`flex items-center gap-2 ${winner && winner !== teamId ? 'opacity-50' : ''}`}>
        <button type="button" onClick={onEdit} disabled={!onEdit || locked} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left disabled:cursor-default">
          {team ? <TeamCrest team={team} size={30} /> : <span className="size-[30px] shrink-0 rounded-full border border-dashed border-slate-600" />}
          <span className={`truncate text-sm ${winner === teamId && winner ? 'font-bold text-emerald-300' : team ? 'font-medium' : 'text-slate-500'}`}>
            {name}
          </span>
        </button>
        {draw && <ScoreInput compact value={tie[pens]} label={`Пенальті: ${name}`} disabled={locked} onChange={(v) => onScore(pens, v)} />}
        <ScoreInput compact value={tie[goals]} label={`Голи: ${name}`} disabled={!ready || locked} onChange={(v) => onScore(goals, v)} />
      </div>
    );
  };

  return (
    <div className={`card w-full p-2 ${winner ? 'card-played' : ''}`}>
      {draw && <p className="pr-14 text-right text-[10px] font-semibold text-amber-300 uppercase">пен.</p>}
      <div className="space-y-1">
        {row(tie.homeId, 'homeGoals', 'homePens')}
        {row(tie.awayId, 'awayGoals', 'awayPens')}
      </div>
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
