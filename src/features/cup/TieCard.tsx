import { ScoreInput } from '../../components/ScoreInput';
import { TeamCrest } from '../../components/TeamCrest';
import { getTeam } from '../../data';
import { aggregate, hasScore, isDraw, winnerOf, type ScoreField } from '../../domain/cup';
import { isDerby } from '../../domain/review';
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
  /** Підпис над парою, наприклад шлях кваліфікації. */
  note?: string;
}

export function TieCard({ tie, locked, onScore, onAuto, onAutoPens, onClear, onEdit, note }: Props) {
  const ready = tie.homeId !== null && tie.awayId !== null;
  const winner = winnerOf(tie);
  const draw = isDraw(tie);
  const double = tie.legs === 2;
  const total = double ? aggregate(tie) : null;
  const derby = ready && isDerby(tie.homeId!, tie.awayId!);

  // Пара ще не визначена — один приглушений рядок.
  if (!tie.homeId && !tie.awayId) {
    return (
      <button type="button" onClick={onEdit} disabled={!onEdit || locked} className="card flex min-h-9 w-full items-center justify-between px-3 text-xs text-slate-500 opacity-60 disabled:cursor-default">
        <span>Ще невідомо</span>
        {onEdit && !locked && <span aria-hidden="true">✎</span>}
      </button>
    );
  }

  const pens = tie.homePens !== null && tie.awayPens !== null ? `пен. ${tie.homePens}:${tie.awayPens}` : null;

  const row = (teamId: string | null, goals: ScoreField, second: ScoreField, penField: ScoreField) => {
    const team = teamId ? getTeam(teamId) : null;
    const name = team?.name ?? 'Ще невідомо';
    const input = (field: ScoreField, label: string, order: number) => (
      <ScoreInput order={order} compact value={tie[field] ?? null} label={`${label}: ${name}`} disabled={!ready || locked} onChange={(v) => onScore(field, v)} />
    );
    const tone = winner ? (winner === teamId ? 'font-bold text-slate-100' : 'text-slate-500') : team ? 'font-medium' : 'text-slate-500';
    return (
      <div className="flex h-9 items-center gap-1">
        <button type="button" onClick={onEdit} disabled={!onEdit || locked} className="flex h-full min-w-0 flex-1 items-center gap-2 text-left disabled:cursor-default">
          {team ? <TeamCrest team={team} size={20} /> : <span className="size-5 shrink-0 rounded border border-dashed border-slate-600" />}
          <span className={`truncate text-sm ${tone}`}>{name}</span>
        </button>
        {draw && input(penField, 'Пенальті', 3)}
        {input(goals, double ? 'Голи, 1-й матч' : 'Голи', 1)}
        {double && input(second, 'Голи, 2-й матч', 2)}
      </div>
    );
  };

  return (
    <div data-tie="" className={`card flex w-full items-center gap-1 py-1 pr-1 pl-2 ${winner ? 'card-played' : ''} ${derby ? 'ring-1 ring-rose-400/80 ring-inset' : ''}`}>
      <div className="min-w-0 flex-1">
        {(derby || note) && (
          <span className="mt-0.5 flex gap-1">
            {derby && <span className="rounded bg-rose-400/15 px-1.5 text-[11px] font-bold text-rose-300">⚔️ Дербі</span>}
            {note && <span className="rounded bg-slate-700/70 px-1.5 text-[11px] font-semibold text-slate-300">{note}</span>}
          </span>
        )}
        {row(tie.homeId, 'homeGoals', 'homeGoals2', 'homePens')}
        {row(tie.awayId, 'awayGoals', 'awayGoals2', 'awayPens')}
        {(total || draw) && (
          <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
            {total && <span>За сумою {total[0]}:{total[1]}</span>}
            {pens && <span className="rounded bg-amber-400/15 px-1.5 font-bold text-amber-300">{pens}</span>}
            {draw && !winner && (
              <button type="button" className="rounded px-1.5 py-1 font-semibold text-amber-300" onClick={onAutoPens} disabled={locked}>
                Нічия: 🎲 пенальті
              </button>
            )}
          </p>
        )}
      </div>
      <div className="flex w-9 shrink-0 flex-col items-center">
        {locked ? (
          <span aria-label="Далі вже є результат" title="Далі вже є результат" className="text-xs opacity-60">🔒</span>
        ) : (
          <>
            {onEdit && (
              <button type="button" className="icon-btn !h-9 !w-9" onClick={onEdit} aria-label="Змінити пару">
                ✎
              </button>
            )}
            {hasScore(tie) ? (
              <button type="button" className="icon-btn !h-9 !w-9" onClick={onClear} aria-label="Стерти рахунок">
                ↺
              </button>
            ) : (
              <button type="button" className="icon-btn !h-9 !w-9" onClick={onAuto} disabled={!ready} aria-label="Авто-рахунок">
                🎲
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
