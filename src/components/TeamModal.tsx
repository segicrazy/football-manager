import { LineChart } from './Charts';
import { percent, type Chance } from '../domain/chances';
import type { Line } from '../domain/breakdown';
import { applyTheme, themeTeam } from '../theme';
import { useState } from 'react';
import type { SeasonStory } from '../state/timeline';
import { SeasonStoryBlock } from './SeasonStory';
import { getTeam } from '../data';
import { aggregate, winnerOf } from '../domain/cup';
import type { Trophy } from '../domain/review';
import type { FormGame, TeamStats } from '../domain/stats';
import type { Result, StandingRow } from '../domain/standings';
import type { Cup, GameRecord, Match, Tie } from '../domain/types';
import { FormBadges, RESULT } from './FormBadges';
import { Modal } from './Modal';
import { Move } from './Move';
import { TeamCrest } from './TeamCrest';

interface Props {
  /** Місце після кожного зіграного туру. */
  positions?: number[];
  /** Місце клубу в кожному дограному сезоні. */
  places: { label: string; value: number }[];
  /** Шанси в поточному чемпіонаті. */
  odds?: () => Chance;
  /** Сила по сезонах, останній — поточний. */
  ratings?: { label: string; value: number }[];
  teamId: string;
  games: Game[];
  /** Підсумок усіх матчів команди. */
  totals: TeamStats;
  /** Той самий підсумок окремо по турнірах. */
  lines: Line[];
  /** Підсумок лише принципових матчів; немає, якщо їх не було. */
  derby?: { played: number; won: number; drawn: number; lost: number; goalsFor: number; goalsAgainst: number };
  /** Назва турніру таблиці rows. */
  tableName: string;
  /** Таблиця, у якій команда грає; порожня — таблиці немає. */
  rows: StandingRow[];
  /** П'ять останніх офіційних матчів у всіх турнірах. */
  recent: FormGame[];
  /** Для ізольованих турнірів конструктора — форма лише в ньому. */
  localForm?: Result[];
  /** Місце й бали в рейтингу ФІФА чи УЄФА. */
  ranking?: { label: string; rank: number; points: string; move: number };
  trophies: Trophy[];
  strength: number;
  onStrength: (value: number | null) => void;
  /** Немає для турнірів конструктора: вони не входять до статистики. */
  onFullStats?: () => void;
  /** Історія клубу по сезонах; рахується, коли блок розгорнуть. */
  story: () => SeasonStory[];
  onClose: () => void;
}

function StrengthEditor({ strength, base, onChange }: { strength: number; base: number; onChange: (v: number | null) => void }) {
  // Чернетка дозволяє стерти поле й набрати нове число.
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <div>
      <div className="flex items-center gap-2 text-sm">
        <span>Сила (1–100)</span>
        <input
          type="text"
          inputMode="numeric"
          aria-label="Сила команди"
          className="field !min-h-10 w-16 !px-1 text-center font-bold"
          value={draft ?? strength}
          onFocus={(e) => e.target.select()}
          onBlur={() => setDraft(null)}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
            setDraft(digits);
            const value = Number(digits);
            if (value >= 1 && value <= 100) onChange(value);
          }}
        />
        {strength !== base && (
          <button type="button" className="link-btn" onClick={() => onChange(null)}>
            ↺ {base}
          </button>
        )}
      </div>
      <input
        type="range"
        min={1}
        max={100}
        value={strength}
        aria-label="Сила команди (повзунок)"
        className="h-10 w-full accent-emerald-500"
        onChange={(e) => {
          setDraft(null);
          onChange(Number(e.target.value));
        }}
      />
    </div>
  );
}

export interface Game {
  key: string;
  stage: string;
  homeId: string;
  awayId: string | null;
  score: string;
}

function tieScore(t: Tie): string {
  const total = aggregate(t);
  if (!total) return '– : –';
  const pens = t.homePens !== null && t.awayPens !== null ? ` (пен. ${t.homePens}:${t.awayPens})` : '';
  return `${total[0]} : ${total[1]}${pens}`;
}

/** Матчі сезону країни або турніру конструктора: зіграні й майбутні. */
export function teamGames(
  teamId: string,
  { matches, cups, superCup }: { matches: Match[]; cups: { name: string; cup: Cup }[]; superCup: Tie | null },
): Game[] {
  const involves = (x: { homeId: string | null; awayId: string | null }) => x.homeId === teamId || x.awayId === teamId;
  const league: Game[] = matches
    .filter(involves)
    .sort((a, b) => a.round - b.round)
    .map((m) => ({
      key: m.id,
      stage: `Ліга · тур ${m.round}`,
      homeId: m.homeId,
      awayId: m.awayId,
      score: m.homeGoals === null || m.awayGoals === null ? '– : –' : `${m.homeGoals} : ${m.awayGoals}`,
    }));
  const cup: Game[] = cups.flatMap(({ name, cup }) =>
    cup.rounds.flatMap((ties, r) =>
      ties
        .filter((t) => involves(t) && t.homeId)
        .map((t) => ({
          key: `${name}-${r}`,
          stage: `${name} · ${cup.names[r]}${t.legs === 2 ? ' · за сумою' : ''}`,
          homeId: t.homeId!,
          awayId: t.awayId,
          score: tieScore(t),
        })),
    ),
  );
  const extra: Game[] =
    superCup && involves(superCup) && winnerOf(superCup)
      ? [{ key: 'super', stage: 'Суперкубок', homeId: superCup.homeId!, awayId: superCup.awayId, score: tieScore(superCup) }]
      : [];
  return [...league, ...cup, ...extra];
}

/** Зіграні матчі турнірів збірних та єврокубків. */
export const recordGames = (teamId: string, records: GameRecord[], prefix: string): Game[] =>
  records
    .filter((g) => g.homeId === teamId || g.awayId === teamId)
    .map((g, i) => ({
      key: `${prefix}-${i}`,
      stage: g.stage ?? '',
      homeId: g.homeId,
      awayId: g.awayId,
      score: `${g.homeGoals} : ${g.awayGoals}${g.homePens !== null ? ` (пен. ${g.homePens}:${g.awayPens})` : ''}`,
    }));

export function TeamModal({ lines, positions, places, odds, ratings, teamId, games, totals, derby, tableName, rows, recent, localForm, ranking, trophies, strength, onStrength, onFullStats, story, onClose }: Props) {
  const [view, setView] = useState<'stats' | 'games'>('stats');
  const [theme, setTheme] = useState(themeTeam);
  const team = getTeam(teamId);
  const [chance] = useState(() => odds?.());
  const position = rows.findIndex((r) => r.teamId === teamId) + 1;
  const row = rows[position - 1];
  const stats: [string, string | number][] = row
    ? [
        ['Місце', position],
        ['Очки', row.points],
        ['Ігри', row.played],
        ['В / Н / П', `${row.won} / ${row.drawn} / ${row.lost}`],
        ["М'ячі", `${row.goalsFor}-${row.goalsAgainst}`],
        ['За гру', row.played ? (row.points / row.played).toFixed(2) : '–'],
      ]
    : [];
  const overall: [string, string | number][] = [
    ['Ігри', totals.played],
    ['В / Н / П', `${totals.won} / ${totals.drawn} / ${totals.lost}`],
    ["М'ячі", `${totals.goalsFor}-${totals.goalsAgainst}`],
    ['Різниця', totals.goalDiff > 0 ? `+${totals.goalDiff}` : totals.goalDiff],
    ['Перемоги', totals.played ? `${Math.round((100 * totals.won) / totals.played)}%` : '–'],
    ['Очки за гру', totals.played ? (totals.points / totals.played).toFixed(2) : '–'],
  ];
  const grid = (list: [string, string | number][]) => (
    <dl className="grid grid-cols-3 gap-2 text-center">
      {list.map(([label, value]) => (
        <div key={label} className="rounded-lg bg-slate-800 p-2">
          <dt className="text-xs text-slate-400">{label}</dt>
          <dd className="text-lg font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <Modal title={team.name} onClose={onClose}>
      <div className="flex items-center gap-4">
        <TeamCrest team={team} size={72} />
        <div className="min-w-0 flex-1">
          {team.city && <p className="text-slate-400">{team.city}</p>}
          <StrengthEditor strength={strength} base={team.strength} onChange={onStrength} />
        </div>
      </div>

      {!team.flag && (
        <button
          type="button"
          className="btn w-full"
          aria-pressed={theme === teamId}
          onClick={() => {
            const next = theme === teamId ? null : teamId;
            applyTheme(next);
            setTheme(next);
          }}
        >
          🎨 {theme === teamId ? 'Прибрати тему клубу' : 'Зробити темою застосунку'}
        </button>
      )}

      {ranking && (
        <p className="flex items-center justify-between rounded-lg bg-slate-800 px-3 py-2 text-sm">
          <span className="text-slate-300">{ranking.label}</span>
          <span className="font-bold tabular-nums">
            № {ranking.rank} <Move value={ranking.move} /> · {ranking.points}
          </span>
        </p>
      )}

      {chance && (
        <p className="rounded-lg bg-slate-800 px-3 py-2 text-sm">
          <span className="text-slate-300">Шанси: </span>
          титул <b>{percent(chance.title)}</b> · єврокубки <b>{percent(chance.europe)}</b> · виліт <b>{percent(chance.relegation)}</b>
        </p>
      )}

      {places.length > 0 && (
        <section aria-label="Місця по сезонах">
          <LineChart invert max={Math.max(rows.length, ...places.map((p) => p.value))} values={places.map((p) => p.value)} labels={places.map((p) => p.label)} label="Місце по сезонах" />
          <ul className="flex flex-wrap gap-1.5 text-xs">
            {places.map((p) => (
              <li key={p.label} className="rounded bg-slate-800 px-2 py-1">
                <span className="text-slate-400">{p.label}</span> <b>{p.value}-е</b>
              </li>
            ))}
          </ul>
        </section>
      )}

      {positions && (
        <LineChart invert max={rows.length} values={positions} labels={positions.map((_, i) => `Тур ${i + 1}`)} label="Місце по турах" />
      )}
      {ratings && <LineChart values={ratings.map((r) => r.value)} labels={ratings.map((r) => r.label)} label="Сила по сезонах" />}

      <section aria-label="Трофеї">
        <h3 className="mb-1 text-sm text-slate-400">Трофеї</h3>
        {trophies.length === 0 ? (
          <p className="text-sm text-slate-500">Поки порожньо.</p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {trophies.map((t) => (
              <li key={t.name} title={t.name} className="flex min-h-9 items-center gap-1.5 rounded-lg border border-amber-500/30 bg-slate-800 px-2 text-xs">
                <span className="text-lg">{t.icon}</span>
                <span className="text-slate-300">{t.name}</span>
                <span className="font-bold tabular-nums">×{t.count}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2" aria-label="Форма">
        <div className="flex min-h-6 items-center gap-2 text-sm text-slate-400">
          <span>{localForm ? 'Форма в турнірі:' : 'Останні 5 матчів:'}</span>
          <FormBadges form={localForm ?? recent.map((r) => r.result)} />
          {(localForm ?? recent).length === 0 && <span>ще не грали</span>}
        </div>
        {!localForm && recent.length > 0 && (
          <ul className="divide-y divide-slate-800 text-sm">
            {[...recent].reverse().map(({ game, result }, i) => {
              const home = game.homeId === teamId;
              return (
                <li key={i} className="flex min-h-9 items-center gap-2">
                  <span className={`grid size-[18px] shrink-0 place-items-center rounded-[3px] text-[11px] leading-none font-bold ${RESULT[result].className}`}>
                    {RESULT[result].letter}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    <span className="text-slate-500">{home ? 'вдома' : 'на виїзді'} · </span>
                    {getTeam(home ? game.awayId : game.homeId).name}
                  </span>
                  <span className="font-semibold tabular-nums">
                    {game.homeGoals} : {game.awayGoals}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <SeasonStoryBlock load={story} />

      {onFullStats && (
        <button type="button" className="btn w-full" onClick={onFullStats}>
          📈 Уся статистика та H2H
        </button>
      )}

      <div className="segmented grid-cols-2">
        <button type="button" aria-pressed={view === 'stats'} onClick={() => setView('stats')}>
          Статистика
        </button>
        <button type="button" aria-pressed={view === 'games'} onClick={() => setView('games')}>
          Матчі ({games.length})
        </button>
      </div>

      {view === 'stats' ? (
        <div className="fade-in space-y-3">
          <h3 className="text-sm text-slate-400">Усі матчі</h3>
          {grid(overall)}
          {lines.length > 0 && (
            <>
              <h3 className="text-sm text-slate-400">По турнірах</h3>
              <table className="w-full table-fixed rounded-lg bg-slate-800 text-sm tabular-nums">
                <thead className="text-xs text-slate-400">
                  <tr className="h-8">
                    <th className="pl-2 text-left font-medium">Турнір</th>
                    <th className="w-8 font-medium">І</th>
                    <th className="w-20 font-medium">В-Н-П</th>
                    <th className="w-16 font-medium">М'ячі</th>
                  </tr>
                </thead>
                <tbody className="text-center">
                  {lines.map((l) => (
                    <tr key={l.name} className="h-10 border-t border-slate-700">
                      <td className="pl-2 text-left leading-tight">{l.name}</td>
                      <td className="font-bold">{l.played}</td>
                      <td>
                        {l.won}-{l.drawn}-{l.lost}
                      </td>
                      <td>
                        {l.goalsFor}-{l.goalsAgainst}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {derby && (
            <>
              <h3 className="text-sm text-rose-300">⚔️ Дербі</h3>
              {grid([
                ['Ігри', derby.played],
                ['В / Н / П', `${derby.won} / ${derby.drawn} / ${derby.lost}`],
                ["М'ячі", `${derby.goalsFor}-${derby.goalsAgainst}`],
              ])}
            </>
          )}
          {stats.length > 0 && (
            <>
              <h3 className="text-sm text-slate-400">{tableName}</h3>
              {grid(stats)}
            </>
          )}
        </div>
      ) : (
        <ul className="fade-in divide-y divide-slate-800">
          {games.length === 0 && <li className="py-4 text-center text-slate-400">Матчів ще немає.</li>}
          {games.map((g) => (
            <li key={g.key} className="py-2">
              <p className="text-xs text-slate-500">{g.stage}</p>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
                <span className={`text-right ${g.homeId === teamId ? 'font-bold' : ''}`}>{getTeam(g.homeId).name}</span>
                <span className="font-semibold tabular-nums">{g.score}</span>
                <span className={g.awayId === teamId ? 'font-bold' : ''}>{g.awayId ? getTeam(g.awayId).name : '?'}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
