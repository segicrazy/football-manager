import { getTeam } from '../data';
import type { Result, StandingRow } from '../domain/standings';
import type { Zone, ZoneId } from '../domain/types';
import { FormDots } from './FormDots';
import { TeamCrest } from './TeamCrest';

const ZONE_COLOR: Record<ZoneId, string> = {
  champions: 'bg-sky-400',
  qualification: 'bg-cyan-200',
  europe: 'bg-violet-400',
  conference: 'bg-emerald-400',
  playoff: 'bg-orange-400',
  relegation: 'bg-rose-500',
};

// Сталі ширини колонок і висота рядка — однакові для будь-якої кількості команд.
const COLUMNS: { label: string; title: string; width: number; value: (r: StandingRow) => string | number }[] = [
  { label: 'І', title: 'Ігри', width: 22, value: (r) => r.played },
  { label: 'В', title: 'Виграші', width: 22, value: (r) => r.won },
  { label: 'Н', title: 'Нічиї', width: 22, value: (r) => r.drawn },
  { label: 'П', title: 'Поразки', width: 22, value: (r) => r.lost },
  { label: 'З-П', title: 'Забиті-пропущені', width: 48, value: (r) => `${r.goalsFor}-${r.goalsAgainst}` },
  { label: 'РМ', title: "Різниця м'ячів", width: 34, value: (r) => (r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff) },
  { label: 'О', title: 'Очки', width: 30, value: (r) => r.points },
];
const RANK_WIDTH = 28;
const TEAM_MIN_WIDTH = 122;
const FORM_WIDTH = 76;

interface Props {
  rows: StandingRow[];
  zones?: Zone[];
  /** Без функції форму не показуємо (архівні таблиці). */
  formOf?: (teamId: string) => Result[];
  onTeam?: (teamId: string) => void;
}

export function StandingsTable({ rows, zones = [], formOf, onTeam }: Props) {
  const zoneAt = (position: number) => zones.find((z) => position >= z.from && position <= z.to);
  const minWidth = RANK_WIDTH + TEAM_MIN_WIDTH + COLUMNS.reduce((sum, c) => sum + c.width, 0) + (formOf ? FORM_WIDTH : 0);

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        {/* Колонка команди забирає всю зайву ширину, решта не змінюються. */}
        <table className="w-full table-fixed border-separate border-spacing-0 text-sm leading-none tabular-nums" style={{ minWidth }}>
          <colgroup>
            <col style={{ width: RANK_WIDTH }} />
            <col />
            {COLUMNS.map((c) => (
              <col key={c.label} style={{ width: c.width }} />
            ))}
            {formOf && <col style={{ width: FORM_WIDTH }} />}
          </colgroup>
          <thead className="text-slate-400">
            <tr className="h-9">
              <th className="sticky left-0 z-[1] bg-slate-900 pl-2 text-left font-medium">#</th>
              <th className="sticky z-[1] bg-slate-900 pl-1 text-left font-medium" style={{ left: RANK_WIDTH }}>
                Команда
              </th>
              {COLUMNS.map((c) => (
                <th key={c.label} title={c.title} className="font-medium">
                  {c.label}
                </th>
              ))}
              {formOf && <th className="font-medium">Форма</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const team = getTeam(row.teamId);
              const zone = zoneAt(i + 1);
              const name = (
                <>
                  <TeamCrest team={team} size={22} />
                  <span className="line-clamp-2 min-w-0 leading-[1.15] font-medium break-words">{team.short ?? team.name}</span>
                </>
              );
              const cell = 'border-t border-slate-800/80 group-hover:bg-slate-800';
              return (
                <tr key={row.teamId} onClick={onTeam && (() => onTeam(row.teamId))} className={`group h-12 ${onTeam ? 'cursor-pointer' : ''}`}>
                  <td className={`${cell} sticky left-0 z-[1] bg-slate-900 pl-2 text-slate-400`}>
                    {zone && <span title={zone.label} className={`absolute inset-y-1 left-0 w-1 rounded-r ${ZONE_COLOR[zone.id]}`} />}
                    {i + 1}
                  </td>
                  <td className={`${cell} sticky z-[1] bg-slate-900 pr-1 pl-1`} style={{ left: RANK_WIDTH }}>
                    {onTeam ? (
                      <button type="button" title={team.name} className="flex w-full items-center gap-1.5 text-left">
                        {name}
                      </button>
                    ) : (
                      <span title={team.name} className="flex items-center gap-1.5">
                        {name}
                      </span>
                    )}
                  </td>
                  {COLUMNS.map((c) => (
                    <td key={c.label} className={`${cell} text-center whitespace-nowrap ${c.label === 'О' ? 'font-bold text-emerald-400' : ''}`}>
                      {c.value(row)}
                    </td>
                  ))}
                  {formOf && (
                    <td className={`${cell} text-center whitespace-nowrap`}>
                      <FormDots form={formOf(row.teamId)} />
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {zones.length > 0 && (
        <ul className="flex flex-wrap gap-x-3 gap-y-1 border-t border-slate-800 px-3 py-2 text-xs text-slate-400">
          {zones.map((z) => (
            <li key={z.id} className="flex items-center gap-1.5">
              <span className={`h-3 w-1 rounded ${ZONE_COLOR[z.id]}`} />
              {z.from === z.to ? z.from : `${z.from}–${z.to}`}: {z.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
