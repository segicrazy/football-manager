import { getTeam } from '../data';
import type { Result, StandingRow } from '../domain/standings';
import type { Zone, ZoneId } from '../domain/types';
import { FormDots } from './FormDots';
import { TeamCrest } from './TeamCrest';

const ZONE_COLOR: Record<ZoneId, string> = {
  champions: 'bg-sky-400',
  europe: 'bg-violet-400',
  playoff: 'bg-orange-400',
  relegation: 'bg-rose-500',
};

const COLUMNS: { label: string; title: string; value: (r: StandingRow) => string | number }[] = [
  { label: 'І', title: 'Ігри', value: (r) => r.played },
  { label: 'В', title: 'Виграші', value: (r) => r.won },
  { label: 'Н', title: 'Нічиї', value: (r) => r.drawn },
  { label: 'П', title: 'Поразки', value: (r) => r.lost },
  { label: 'З-П', title: 'Забиті-пропущені', value: (r) => `${r.goalsFor}-${r.goalsAgainst}` },
  { label: 'РМ', title: "Різниця м'ячів", value: (r) => (r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff) },
  { label: 'О', title: 'Очки', value: (r) => r.points },
];

interface Props {
  rows: StandingRow[];
  zones?: Zone[];
  /** Без функції форму не показуємо (архівні таблиці). */
  formOf?: (teamId: string) => Result[];
  onTeam?: (teamId: string) => void;
}

export function StandingsTable({ rows, zones = [], formOf, onTeam }: Props) {
  const zoneAt = (position: number) => zones.find((z) => position >= z.from && position <= z.to);

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-xs tabular-nums sm:text-sm">
          <thead className="text-slate-400">
            <tr>
              <th className="py-1.5 pl-3 text-left font-medium">#</th>
              <th className="px-1 text-left font-medium">Команда</th>
              {COLUMNS.map((c) => (
                <th key={c.label} title={c.title} className="px-1 font-medium">
                  {c.label}
                </th>
              ))}
              {/* На телефоні форма стоїть під назвою команди. */}
              {formOf && <th className="hidden px-2 font-medium sm:table-cell">Форма</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const team = getTeam(row.teamId);
              const zone = zoneAt(i + 1);
              const name = (
                <>
                  <TeamCrest team={team} size={20} />
                  <span className="min-w-0 leading-4">
                    <span className="block font-medium whitespace-nowrap">{team.name}</span>
                    {formOf && (
                      <span className="block h-2 sm:hidden">
                        <FormDots form={formOf(row.teamId)} />
                      </span>
                    )}
                  </span>
                </>
              );
              return (
                <tr
                  key={row.teamId}
                  onClick={onTeam && (() => onTeam(row.teamId))}
                  className={`border-t border-slate-800/80 ${onTeam ? 'cursor-pointer hover:bg-slate-800/60' : ''}`}
                >
                  <td className="relative h-8 pl-3 text-slate-400 md:h-[42px]">
                    {zone && <span title={zone.label} className={`absolute inset-y-0.5 left-0 w-1 rounded-r ${ZONE_COLOR[zone.id]}`} />}
                    {i + 1}
                  </td>
                  <td className="px-1">
                    {onTeam ? (
                      <button type="button" className="flex items-center gap-1.5 text-left">
                        {name}
                      </button>
                    ) : (
                      <span className="flex items-center gap-1.5">{name}</span>
                    )}
                  </td>
                  {COLUMNS.map((c) => (
                    <td key={c.label} className={`px-1 text-center whitespace-nowrap ${c.label === 'О' ? 'pr-2 font-bold text-emerald-400' : ''}`}>
                      {c.value(row)}
                    </td>
                  ))}
                  {formOf && (
                    <td className="hidden px-2 whitespace-nowrap sm:table-cell">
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
        <ul className="flex flex-wrap gap-x-3 gap-y-0.5 border-t border-slate-800 px-3 py-1.5 text-[11px] text-slate-400">
          {zones.map((z) => (
            <li key={z.id} className="flex items-center gap-1.5">
              <span className={`h-3 w-1 rounded ${ZONE_COLOR[z.id]}`} />
              {z.from}–{z.to}: {z.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
