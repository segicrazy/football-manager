import { getTeam } from '../data';
import { isDerby } from '../domain/review';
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
  /** Найсильніша вивіска туру. */
  featured?: boolean;
}

/** Рядок списку матчів: команди одна під одною, рахунок праворуч. */
export function MatchCard({ match, locked, onScore, onAuto, onClear, onEdit, featured }: Props) {
  const { homeGoals, awayGoals } = match;
  const derby = isDerby(match.homeId, match.awayId);
  const hasScore = homeGoals !== null || awayGoals !== null;
  const played = homeGoals !== null && awayGoals !== null;

  const side = (key: 'home' | 'away', teamId: string, goals: number | null, rival: number | null) => {
    const team = getTeam(teamId);
    const tone = !played ? 'font-medium' : goals! > rival! ? 'font-bold text-slate-100' : goals! < rival! ? 'text-slate-500' : 'font-medium';
    return (
      <div className="flex h-9 items-center gap-2">
        <button type="button" onClick={onEdit} disabled={!onEdit} className="flex h-full min-w-0 flex-1 items-center gap-2.5 text-left disabled:cursor-default">
          <TeamCrest team={team} size={22} />
          <span className={`truncate text-sm ${tone}`}>{team.name}</span>
        </button>
        <ScoreInput compact value={goals} disabled={locked} label={`Голи: ${team.name}`} onChange={(v) => onScore(key, v)} />
      </div>
    );
  };

  return (
    <li className={`flex items-center gap-1 py-1 pr-1 pl-3 ${featured || derby ? 'rounded-xl ring-1 ring-inset' : ''} ${derby ? 'ring-rose-400/80' : featured ? 'ring-amber-400/80' : ''}`}>
      <div className="min-w-0 flex-1 space-y-0.5">
        {(featured || derby) && (
          <span className="mt-0.5 flex gap-1">
            {derby && <span className="rounded bg-rose-400/15 px-1.5 text-[11px] font-bold text-rose-300">⚔️ Дербі</span>}
            {featured && <span className="rounded bg-amber-400/15 px-1.5 text-[11px] font-bold text-amber-300">🔥 Матч туру</span>}
          </span>
        )}
        {side('home', match.homeId, homeGoals, awayGoals)}
        {side('away', match.awayId, awayGoals, homeGoals)}
      </div>
      {!locked && (
        <div className="flex w-10 flex-col">
          {onEdit && (
            <button type="button" onClick={onEdit} className="icon-btn !h-9" aria-label="Змінити пару" title="Змінити пару">
              ✎
            </button>
          )}
          {hasScore ? (
            <button type="button" onClick={onClear} className="icon-btn !h-9" aria-label="Стерти рахунок" title="Стерти рахунок">
              ↺
            </button>
          ) : (
            <button type="button" onClick={onAuto} className="icon-btn !h-9" aria-label="Авто-рахунок" title="Авто-рахунок">
              🎲
            </button>
          )}
        </div>
      )}
    </li>
  );
}
