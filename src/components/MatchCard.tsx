import { getTeam } from '../data';
import type { Match } from '../domain/types';
import { ScoreInput } from './ScoreInput';
import { TeamCrest } from './TeamCrest';

interface Props {
  match: Match;
  onScore: (side: 'home' | 'away', goals: number | null) => void;
  onAuto: () => void;
  onClear: () => void;
  onEdit: () => void;
}

export function MatchCard({ match, onScore, onAuto, onClear, onEdit }: Props) {
  const home = getTeam(match.homeId);
  const away = getTeam(match.awayId);
  const hasScore = match.homeGoals !== null || match.awayGoals !== null;
  const played = match.homeGoals !== null && match.awayGoals !== null;

  const teamButton = (team: typeof home) => (
    <button type="button" onClick={onEdit} className="team-btn">
      <TeamCrest team={team} size={32} />
      <span>{team.name}</span>
    </button>
  );

  return (
    <li className={`card px-1.5 py-1 ${played ? 'card-played' : ''}`}>
      {/* Легка підсвітка кольорами клубів */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl opacity-15"
        style={{
          background: `linear-gradient(90deg, ${home.colors[0]}, transparent 35%, transparent 65%, ${away.colors[0]})`,
        }}
      />
      <div className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-1">
        {teamButton(home)}
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-1">
            <ScoreInput compact value={match.homeGoals} label={`Голи: ${home.name}`} onChange={(v) => onScore('home', v)} />
            <span className="text-slate-500">:</span>
            <ScoreInput compact value={match.awayGoals} label={`Голи: ${away.name}`} onChange={(v) => onScore('away', v)} />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onEdit} className="icon-btn" aria-label="Змінити пару" title="Змінити пару">
              ✎
            </button>
            {hasScore ? (
              <button type="button" onClick={onClear} className="icon-btn" aria-label="Стерти рахунок" title="Стерти рахунок">
                ↺
              </button>
            ) : (
              <button type="button" onClick={onAuto} className="icon-btn" aria-label="Авто-рахунок" title="Авто-рахунок">
                🎲
              </button>
            )}
          </div>
        </div>
        {teamButton(away)}
      </div>
    </li>
  );
}
