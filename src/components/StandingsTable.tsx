import { getTeam } from '../data';
import type { Result, StandingRow } from '../domain/standings';
import type { Zone, ZoneId } from '../domain/types';
import { TeamCrest } from './TeamCrest';

/** Квадратний бейдж позиції: колір зони з достатнім контрастом до цифри. */
const ZONE_COLOR: Record<ZoneId, string> = {
  champions: 'bg-[#1D4E89] text-white',
  qualification: 'bg-sky-400 text-slate-950',
  knockout: 'bg-[#0099DB] text-white',
  europe: 'bg-[#7F1734] text-white',
  conference: 'bg-[#C28F14] text-slate-950',
  playoff: 'bg-[#A61C1C] text-white',
  relegation: 'bg-[#E53935] text-white',
};

// Сталі ширини колонок і висота рядка — однакові для будь-якої кількості команд.
const COLUMNS: { label: string; title: string; width: number; value: (r: StandingRow) => string | number }[] = [
  { label: 'І', title: 'Ігри', width: 18, value: (r) => r.played },
  { label: 'В', title: 'Виграші', width: 18, value: (r) => r.won },
  { label: 'Н', title: 'Нічиї', width: 18, value: (r) => r.drawn },
  { label: 'П', title: 'Поразки', width: 18, value: (r) => r.lost },
  { label: 'З-П', title: 'Забиті-пропущені', width: 38, value: (r) => `${r.goalsFor}-${r.goalsAgainst}` },
  { label: 'РМ', title: "Різниця м'ячів", width: 26, value: (r) => (r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff) },
  { label: 'О', title: 'Очки', width: 24, value: (r) => r.points },
];
const RANK_WIDTH = 27;
const TEAM_MIN_WIDTH = 104;
/** Колонка «Форма» лежить за правим краєм: її відкриває горизонтальне гортання. */
const FORM_WIDTH = 76;
const DOT = { W: 'bg-green-500', D: 'bg-amber-400', L: 'bg-red-500' } as const;
const DOT_LABEL = { W: 'перемога', D: 'нічия', L: 'поразка' } as const;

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
  onTeam?: (teamId: string) => void;
  /** Останні результати команд; без них колонки «Форма» немає. */
  forms?: ReadonlyMap<string, Result[]>;
  /** Уже вирішене: достроковий чемпіон і вибулі. */
  marks?: ReadonlyMap<string, 'champion' | 'relegated'>;
}

export function StandingsTable({ rows, zones = [], title, legend = true, onTeam, forms, marks }: Props) {
  const zoneAt = (position: number) => zones.find((z) => position >= z.from && position <= z.to);
  const extra = forms ? FORM_WIDTH : 0;
  const minWidth = RANK_WIDTH + TEAM_MIN_WIDTH + COLUMNS.reduce((sum, c) => sum + c.width, 0) + extra;

  return (
    <div className="card overflow-hidden">
      {title && <h3 className="px-3 pt-2.5 text-sm font-bold">{title}</h3>}
      <div className="overflow-x-auto overscroll-x-contain scroll-smooth">
        {/* Колонка команди забирає всю зайву ширину, решта не змінюються. */}
        <table className="table-fixed border-separate border-spacing-0 text-[13px] leading-none tabular-nums" style={{ width: `calc(100% + ${extra}px)`, minWidth }}>
          <colgroup>
            <col style={{ width: RANK_WIDTH }} />
            <col />
            {COLUMNS.map((c) => (
              <col key={c.label} style={{ width: c.width }} />
            ))}
            {forms && <col style={{ width: FORM_WIDTH }} />}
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
              {forms && <th className="font-medium">Форма</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const team = getTeam(row.teamId);
              const zone = zoneAt(i + 1);
              const name = (
                <>
                  <TeamCrest team={team} size={26} />
                  <span className={`min-w-0 truncate py-1 font-semibold tracking-tight whitespace-nowrap ${(team.short ?? team.name).length > 14 ? 'text-[13px]' : 'text-[15px]'}`}>{team.short ?? team.name}</span>
                  {marks?.get(row.teamId) === 'champion' && (
                    <span className="shrink-0 rounded bg-amber-400 px-1 text-[10px] font-bold text-slate-950" title="Достроковий чемпіон">
                      Ч
                    </span>
                  )}
                  {marks?.get(row.teamId) === 'relegated' && (
                    <span className="shrink-0 rounded bg-red-600 px-1 text-[10px] font-bold text-white" title="Достроково вибув">
                      В
                    </span>
                  )}
                </>
              );
              // У двоетапній лізі групи розділені помітною лінією.
              const divided = i > 0 && row.group !== rows[i - 1].group;
              const cell = `group-hover:bg-slate-800 ${divided ? 'border-t-2 border-slate-500' : 'border-t border-slate-800'}`;
              const form = forms?.get(row.teamId) ?? [];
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
                  <td className={`${cell} sticky z-[1] bg-slate-900 pl-0.5`} style={{ left: RANK_WIDTH }}>
                    {onTeam ? (
                      <button type="button" title={team.name} className="flex w-full items-center gap-1 text-left">
                        {name}
                      </button>
                    ) : (
                      <span title={team.name} className="flex items-center gap-1">
                        {name}
                      </span>
                    )}
                  </td>
                  {COLUMNS.map((c) => (
                    <td key={c.label} className={`${cell} text-center whitespace-nowrap ${c.label === 'О' ? 'text-sm font-bold' : 'text-slate-300'}`}>
                      {c.value(row)}
                    </td>
                  ))}
                  {forms && (
                    <td className={cell}>
                      <span className="flex justify-center gap-1" role="img" aria-label={form.length ? `Форма: ${form.map((r) => DOT_LABEL[r]).join(', ')}` : 'Ще не грали'}>
                        {Array.from({ length: 5 }, (_, k) => (
                          <span key={k} className={`size-2.5 rounded-full ${form[k] ? DOT[form[k]] : 'bg-slate-700'}`} />
                        ))}
                      </span>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {marks && marks.size > 0 && (
        <p className="border-t border-slate-800 px-3 py-2 text-xs text-slate-400">
          <b className="text-amber-300">Ч</b> — достроковий чемпіон, <b className="text-red-400">В</b> — достроково вибув
        </p>
      )}
      {legend && zones.length > 0 && (
        <div className="border-t border-slate-800">
          <ZoneLegend zones={zones} />
        </div>
      )}
    </div>
  );
}
