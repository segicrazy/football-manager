import { useMemo, useState } from 'react';
import { Modal } from '../../components/Modal';
import { StandingsTable } from '../../components/StandingsTable';
import { TeamCrest } from '../../components/TeamCrest';
import { getTeam, nameOf } from '../../data';
import { chances, marks, percent, type LeagueState } from '../../domain/chances';
import { computeSplit, teamForms, type TableSplit } from '../../domain/standings';

const VIEWS = [['all', 'Усі'], ['home', 'Вдома'], ['away', 'В гостях'], ['last5', 'Останні 5']] as const;

function ChancesModal({ league, strength, onClose }: { league: LeagueState; strength: (id: string) => number; onClose: () => void }) {
  const list = useMemo(() => chances(league, strength), [league, strength]);
  const columns = [['Титул', 'title'], ['Єврокубки', 'europe'], ['Виліт', 'relegation']] as const;
  const shown = columns.filter(([, key]) => list.some((c) => c[key] > 0));
  const unfinished = Math.max(0, ...league.matches.map((m) => m.round)) < league.rounds;
  return (
    <Modal title="Шанси" onClose={onClose}>
      <p className="text-xs text-slate-400">
        Решту матчів зіграно 2000 разів за силою команд.{unfinished && ' Другий етап ще не розписаний, тому цифри приблизні.'}
      </p>
      <table className="w-full table-fixed text-sm tabular-nums">
        <thead className="text-xs text-slate-400">
          <tr className="h-9">
            <th className="text-left font-medium">Команда</th>
            {shown.map(([label]) => (
              <th key={label} className="w-16 text-right font-medium">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.map((c) => (
            <tr key={c.teamId} className="h-10 border-t border-slate-800">
              <td>
                <span className="flex items-center gap-2">
                  <TeamCrest team={getTeam(c.teamId)} size={20} />
                  <span className="truncate">{getTeam(c.teamId).short ?? getTeam(c.teamId).name}</span>
                </span>
              </td>
              {shown.map(([label, key]) => (
                <td key={label} className={`text-right ${c[key] >= 50 ? 'font-bold' : c[key] === 0 ? 'text-slate-600' : ''}`}>
                  {percent(c[key])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Modal>
  );
}

interface Props {
  league: LeagueState;
  strength: (id: string) => number;
  onTeam: (teamId: string) => void;
}

/** Таблиця ліги: розрізи (вдома, в гостях, форма), дострокові підсумки та шанси. */
export function LeagueTable({ league, strength, onTeam }: Props) {
  const [view, setView] = useState<'all' | TableSplit>('all');
  const [open, setOpen] = useState(false);
  const split = useMemo(
    () => (view === 'all' ? null : computeSplit(league.rows.map((r) => r.teamId), league.matches, view, nameOf)),
    [league, view],
  );
  return (
    <div className="space-y-2">
      <div className="flex gap-1.5">
        <div className="segmented min-w-0 flex-1 grid-cols-4">
          {VIEWS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="btn shrink-0" onClick={() => setOpen(true)}>
          Шанси
        </button>
      </div>
      <StandingsTable
        forms={teamForms(league.matches)}
        rows={split ?? [...league.rows]}
        zones={split ? [] : league.zones}
        marks={split ? undefined : marks(league)}
        onTeam={onTeam}
      />
      {open && <ChancesModal league={league} strength={strength} onClose={() => setOpen(false)} />}
    </div>
  );
}
