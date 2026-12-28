import { getTeam } from '../data';
import type { Result, StandingRow } from '../domain/standings';
import type { Zone, ZoneId } from '../domain/types';
import { FormBadges } from './FormBadges';
import { TeamCrest } from './TeamCrest';

/** Квадратний бейдж позиції: колір зони з достатнім контрастом до цифри. */
const ZONE_COLOR: Record<ZoneId, string> = {
  champions: 'bg-blue-600 text-white',
  qualification: 'bg-sky-400 text-slate-950',
  europe: 'bg-violet-600 text-white',
  conference: 'bg-emerald-600 text-white',
  playoff: 'bg-orange-500 text-slate-950',
  relegation: 'bg-red-600 text-white',
};

// Сталі ширини колонок і висота рядка — однакові для будь-якої кількості команд.
const COLUMNS: { label: string; title: string; width: number; value: (r: StandingRow) => string | number }[] = [
  { label: 'І', title: 'Ігри', width: 21, value: (r) => r.played },
  { label: 'В', title: 'Виграші', width: 21, value: (r) => r.won },
  { label: 'Н', title: 'Нічиї', width: 21, value: (r) => r.drawn },
  { label: 'П', title: 'Поразки', width: 21, value: (r) => r.lost },
  { label: 'З-П', title: 'Забиті-пропущені', width: 46, value: (r) => `${r.goalsFor}-${r.goalsAgainst}` },
  { label: 'РМ', title: "Різниця м'ячів", width: 33, value: (r) => (r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff) },
  { label: 'О', title: 'Очки', width: 28, value: (r) => r.points },
];
const RANK_WIDTH = 32;
const TEAM_MIN_WIDTH = 118;
const FORM_WIDTH = 112;

export function ZoneLegend({ zones }: { zones: readonly Zone[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 px-3 py-2 text-xs text-slate-400">
      {zones.map((z) => (
        <li key={`${z.id}-${z.from}`} className="flex items-center gap-1.5">
          <span className={`size-3 shrink-0 rounded-[3px] ${ZONE_COLOR[z.id]}`} />
          {z.from === z.to ? z.from : `${z.from}–${z.to}`}: {z.label}
        </li>
      ))}
    </ul>
  );
}

interface Props {
  rows: StandingRow[];
  zones?: readonly Zone[];
  /** Назва над таблицею (група). */
  title?: string;
  /** Кілька груп поруч мають спільну легенду. */
  legend?: boolean;
  /** Без функції форму не показуємо (архівні таблиці). */
  formOf?: (teamId: string) => Result[];
  onTeam?: (teamId: string) => void;
}

export function StandingsTable({ rows, zones = [], title, legend = true, formOf, onTeam }: Props) {
  const zoneAt = (position: number) => zones.find((z) => position >= z.from && position <= z.to);
  const minWidth = RANK_WIDTH + TEAM_MIN_WIDTH + COLUMNS.reduce((sum, c) => sum + c.width, 0) + (formOf ? FORM_WIDTH : 0);

  return (
    <div className="card overflow-hidden">
      {title && <h3 className="px-3 pt-2.5 text-sm font-bold">{title}</h3>}
      <div className="overflow-x-auto overscroll-x-contain scroll-smooth">
        {/* Колонка команди забирає всю зайву ширину, решта не змінюються. */}
        <table className="w-full table-fixed border-separate border-spacing-0 text-[13px] leading-none tabular-nums" style={{ minWidth }}>
          <colgroup>
            <col style={{ width: RANK_WIDTH }} />
            <col />
            {COLUMNS.map((c) => (
              <col key={c.label} style={{ width: c.width }} />
            ))}
            {formOf && <col style={{ width: FORM_WIDTH }} />}
          </colgroup>
          <thead className="text-xs text-slate-400">
            <tr className="h-9">
              <th className="sticky left-0 z-[1] bg-slate-900 text-center font-medium">#</th>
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
              const cell = 'border-t border-slate-800 group-hover:bg-slate-800';
              return (
                <tr key={row.teamId} onClick={onTeam && (() => onTeam(row.teamId))} className={`group h-11 ${onTeam ? 'cursor-pointer' : ''}`}>
                  <td className={`${cell} sticky left-0 z-[1] bg-slate-900`}>
                    <span
                      title={zone?.label}
                      className={`mx-auto grid size-6 place-items-center rounded-[4px] text-xs font-bold ${zone ? ZONE_COLOR[zone.id] : 'text-slate-300'}`}
                    >
                      {i + 1}
                    </span>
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
                    <td key={c.label} className={`${cell} text-center whitespace-nowrap ${c.label === 'О' ? 'text-sm font-bold' : 'text-slate-300'}`}>
                      {c.value(row)}
                    </td>
                  ))}
                  {formOf && (
                    <td className={`${cell} text-center whitespace-nowrap`}>
                      <FormBadges form={formOf(row.teamId)} />
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {legend && zones.length > 0 && (
        <div className="border-t border-slate-800">
          <ZoneLegend zones={zones} />
        </div>
      )}
    </div>
  );
}
