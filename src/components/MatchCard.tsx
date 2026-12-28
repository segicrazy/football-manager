import { getTeam } from '../data';
import type { Match } from '../domain/types';
import { ScoreInput } from './ScoreInput';
import { TeamCrest } from './TeamCrest';

interface Props {
  match: Match;
  /** Лише перегляд: на результат уже спирається наступний етап. */
  locked?: boolean;
  onScore: (side: 'home' | 'away', goals: number | null) => void;
  onAuto: () => void;
  onClear: () => void;
  /** Без функції пару змінити не можна (групи турнірів збірних, єврокубки). */
  onEdit?: () => void;
}

/** Рядок списку матчів: команди одна під одною, рахунок праворуч. */
export function MatchCard({ match, locked, onScore, onAuto, onClear, onEdit }: Props) {
  const { homeGoals, awayGoals } = match;
  const hasScore = homeGoals !== null || awayGoals !== null;
  const played = homeGoals !== null && awayGoals !== null;

  const side = (key: 'home' | 'away', teamId: string, goals: number | null, rival: number | null) => {
    const team = getTeam(teamId);
    const tone = !played ? 'font-medium' : goals! > rival! ? 'font-bold' : goals! < rival! ? 'text-slate-400' : 'font-medium';
    return (
      <div className="flex h-10 items-center gap-2">
        <button type="button" onClick={onEdit} disabled={!onEdit} className="flex h-full min-w-0 flex-1 items-center gap-2.5 text-left disabled:cursor-default">
          <TeamCrest team={team} size={22} />
          <span className={`truncate text-sm ${tone}`}>{team.name}</span>
        </button>
        <ScoreInput compact value={goals} disabled={locked} label={`Голи: ${team.name}`} onChange={(v) => onScore(key, v)} />
      </div>
    );
  };

  return (
    <li className="flex items-center gap-1 py-1.5 pr-1 pl-3">
      <div className="min-w-0 flex-1 space-y-0.5">
        {side('home', match.homeId, homeGoals, awayGoals)}
        {side('away', match.awayId, awayGoals, homeGoals)}
      </div>
      {!locked && (
        <div className="flex w-10 flex-col">
          {onEdit && (
            <button type="button" onClick={onEdit} className="icon-btn !h-10" aria-label="Змінити пару" title="Змінити пару">
              ✎
            </button>
          )}
          {hasScore ? (
            <button type="button" onClick={onClear} className="icon-btn !h-10" aria-label="Стерти рахунок" title="Стерти рахунок">
              ↺
            </button>
          ) : (
            <button type="button" onClick={onAuto} className="icon-btn !h-10" aria-label="Авто-рахунок" title="Авто-рахунок">
              🎲
            </button>
          )}
        </div>
      )}
    </li>
  );
}
