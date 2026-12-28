import { useState } from 'react';
import { usePaged } from '../../components/ShowMore';
import { TeamCrest } from '../../components/TeamCrest';
import { clubs, getTeam, leagues, nations } from '../../data';
import { COUNTRIES } from '../../data/countries';
import { EVENTS } from '../../data/events';
import { CONFEDERATIONS } from '../../data/nations';
import { seasonLabel } from '../../domain/season';
import { computeTeamStats, seasonYears, statsOwnTeams, summaryOnlySeasons, type StatsFilter, type TeamStats } from '../../domain/stats';
import type { GameState } from '../../domain/types';
import { strengthOf } from '../../state/reducer';

type SortKey = 'name' | 'country' | 'league' | 'strength' | keyof TeamStats;

const COLUMNS: { key: keyof TeamStats; label: string; title: string }[] = [
  { key: 'played', label: 'І', title: 'Зіграні матчі' },
  { key: 'won', label: 'В', title: 'Перемоги' },
  { key: 'drawn', label: 'Н', title: 'Нічиї' },
  { key: 'lost', label: 'П', title: 'Поразки' },
  { key: 'goalsFor', label: 'З', title: 'Забиті голи' },
  { key: 'goalsAgainst', label: 'Пр', title: 'Пропущені голи' },
  { key: 'goalDiff', label: 'РМ', title: "Різниця м'ячів" },
  { key: 'points', label: 'О', title: 'Очки' },
];

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'name', label: 'За алфавітом' },
  { key: 'country', label: 'Країна' },
  { key: 'league', label: 'Ліга' },
  { key: 'strength', label: 'Сила' },
  ...COLUMNS.map((c) => ({ key: c.key, label: c.title })),
];

const COMPETITIONS: { id: StatsFilter['competition']; label: string }[] = [
  { id: 'all', label: 'Усі типи' },
  { id: 'league', label: 'Ліга' },
  { id: 'cup', label: 'Кубки' },
  { id: 'supercup', label: 'Суперкубок' },
  { id: 'euro', label: 'Єврокубки' },
  { id: 'national', label: 'Турніри збірних' },
  { id: 'friendly', label: 'Товариські' },
];

const NATIONS = 'nations';

/** Для тексту зручніше за зростанням, для чисел — за спаданням. */
const isText = (key: SortKey) => key === 'name' || key === 'country' || key === 'league';

/** Ліга клубу з урахуванням вильотів і підвищень. */
const leagueOf = (teamId: string, moves: Record<string, string>) => {
  const team = getTeam(teamId);
  const division = moves[teamId] ?? team.division;
  const country = COUNTRIES.find((c) => c.id === team.country && c.top === division);
  return country && leagues.get(country.leagueId);
};
const countryName = (teamId: string) => COUNTRIES.find((c) => c.id === getTeam(teamId).country)?.name;

export function TeamsView({ state, onTeam }: { state: GameState; onTeam: (teamId: string) => void }) {
  const [filter, setFilter] = useState<StatsFilter>({ competition: 'all', season: 'all' });
  const [sort, setSort] = useState<{ key: SortKey; reversed: boolean }>({ key: 'name', reversed: false });

  const [lower, setLower] = useState(false);
  const [onlyPlayed, setOnlyPlayed] = useState(false);
  const [country, setCountry] = useState(() => COUNTRIES.find((c) => c.leagueId === state.activeLeagueId)?.id ?? 'all');
  // Власні команди видно разом з «усіма» або в окремій групі.
  // Збірні — окремо від клубів: «Усі країни» лишаються клубними.
  const list =
    country === NATIONS
      ? nations
      : CONFEDERATIONS.some((c) => c.id === country)
        ? nations.filter((t) => t.confederation === country)
        : [...clubs, ...statsOwnTeams(state)].filter(
            (t) => (lower || t.tier !== 3) && (country === 'all' || (t.country ?? 'own') === country),
          );
  const ids = list.map((t) => t.id);
  const stats = computeTeamStats(state, ids, filter);
  const rows = [...stats]
    .filter(([, s]) => !onlyPlayed || s.played > 0)
    .map(([id, s]) => ({ team: getTeam(id), league: leagueOf(id, state.moves), strength: strengthOf(state, id), stats: s }));

  const byName = (a: (typeof rows)[number], b: (typeof rows)[number]) => a.team.name.localeCompare(b.team.name, 'uk');
  // Команди без ліги йдуть у кінець.
  const groupOf = (r: (typeof rows)[number], key: 'country' | 'league') =>
    (key === 'country' ? countryName(r.team.id) : r.league?.name) ?? 'яяя';
  rows.sort((a, b) => {
    const { key, reversed } = sort;
    const main =
      key === 'name'
        ? byName(a, b)
        : key === 'country' || key === 'league'
          ? groupOf(a, key).localeCompare(groupOf(b, key), 'uk')
          : key === 'strength'
            ? b.strength - a.strength
            : b.stats[key] - a.stats[key];
    return (reversed ? -main : main) || byName(a, b);
  });

  const { visible, more } = usePaged(rows, `${country}:${lower}:${onlyPlayed}:${sort.key}:${sort.reversed}`);
  const sortBy = (key: SortKey) => setSort((s) => ({ key, reversed: s.key === key ? !s.reversed : false }));
  const ascending = isText(sort.key) !== sort.reversed;
  const legacy = summaryOnlySeasons(state).length;

  return (
    <div className="fade-in space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <select className="field col-span-2 w-full" aria-label="Країна" value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="all">Усі клуби</option>
          <optgroup label="Клуби">
            {COUNTRIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="Збірні">
            <option value={NATIONS}>Усі збірні</option>
            {CONFEDERATIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.id})
              </option>
            ))}
          </optgroup>
          {statsOwnTeams(state).length > 0 && <option value="own">Власні команди</option>}
        </select>
        <select
          className="field col-span-2 w-full"
          aria-label="Змагання"
          value={filter.tournament ?? 'all'}
          onChange={(e) => setFilter({ ...filter, tournament: e.target.value })}
        >
          <option value="all">Усі змагання</option>
          <optgroup label="Країни">
            {COUNTRIES.map((c) => (
              <option key={c.id} value={c.leagueId}>
                {c.name}: ліга й кубки
              </option>
            ))}
          </optgroup>
          <optgroup label="Збірні та єврокубки">
            {EVENTS.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </optgroup>
          {state.customs.some((c) => c.includeInStats) && (
            <optgroup label="Конструктор">
              {state.customs
                .filter((c) => c.includeInStats)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </optgroup>
          )}
        </select>
        <select
          className="field w-full"
          aria-label="Тип турніру"
          value={filter.competition}
          onChange={(e) => setFilter({ ...filter, competition: e.target.value as StatsFilter['competition'] })}
        >
          {COMPETITIONS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          className="field w-full"
          aria-label="Період"
          value={String(filter.season)}
          onChange={(e) => {
            const v = e.target.value;
            setFilter({ ...filter, season: v === 'all' || v === 'current' ? v : Number(v) });
          }}
        >
          <option value="all">За всю історію</option>
          <option value="current">Поточний сезон</option>
          <optgroup label="Вибрати сезон">
            {seasonYears(state).map((year) => (
              <option key={year} value={year}>
                Сезон {seasonLabel(year)}
              </option>
            ))}
          </optgroup>
        </select>
        <select
          className="field w-full"
          aria-label="Сортування"
          value={sort.key}
          onChange={(e) => setSort({ key: e.target.value as SortKey, reversed: false })}
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </select>
        <button type="button" className="btn" onClick={() => setSort({ ...sort, reversed: !sort.reversed })}>
          {ascending ? '↑ За зростанням' : '↓ За спаданням'}
        </button>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <label className="flex min-h-10 cursor-pointer items-center gap-2">
          <input type="checkbox" className="size-5 accent-emerald-500" checked={lower} onChange={(e) => setLower(e.target.checked)} />
          Показати нижчі ліги
        </label>
        <label className="flex min-h-10 cursor-pointer items-center gap-2">
          <input type="checkbox" className="size-5 accent-emerald-500" checked={onlyPlayed} onChange={(e) => setOnlyPlayed(e.target.checked)} />
          Тільки команди з матчами
        </label>
      </div>

      {legacy > 0 && (
        <p className="rounded-xl bg-amber-950/60 p-3 text-sm text-amber-200">
          Сезонів із архіву без списку матчів: {legacy}. З них враховано лише таблицю ліги й Суперкубок, без кубків.
        </p>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full text-xs tabular-nums sm:text-sm">
          <thead className="text-slate-400">
            <tr>
              <th className="sticky left-0 z-[1] bg-slate-900 pl-2 text-left font-medium">
                <button type="button" className="min-h-10 font-medium" onClick={() => sortBy('name')}>
                  Команда
                </button>
              </th>
              {COLUMNS.map((c) => (
                <th key={c.key} title={c.title} className={`font-medium ${sort.key === c.key ? 'text-emerald-400' : ''}`}>
                  <button type="button" className="min-h-10 w-full min-w-6 px-0.5 font-medium" onClick={() => sortBy(c.key)}>
                    {c.label}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map(({ team, league, strength, stats: s }) => (
              <tr key={team.id} onClick={() => onTeam(team.id)} className="cursor-pointer border-t border-slate-800/80 hover:bg-slate-800/60">
                <td className="sticky left-0 z-[1] bg-slate-900 py-1 pr-1 pl-2">
                  <button type="button" className="flex items-center gap-1.5 text-left">
                    <TeamCrest team={team} size={22} />
                    <span>
                      <span className="block font-medium whitespace-nowrap">{team.name}</span>
                      <span className={`block text-[10px] whitespace-nowrap ${sort.key === 'strength' ? 'text-emerald-400' : 'text-slate-500'}`}>
                        сила {strength}
                        {sort.key === 'country' ? ` · ${countryName(team.id)}` : ''}
                        {sort.key === 'league' && league ? ` · ${league.name}` : ''}
                      </span>
                    </span>
                  </button>
                </td>
                {COLUMNS.map((c) => (
                  <td key={c.key} className={`px-0.5 text-center ${sort.key === c.key ? 'font-bold text-emerald-300' : ''}`}>
                    {c.key === 'goalDiff' && s.goalDiff > 0 ? `+${s.goalDiff}` : s[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {more}
      <p className="text-xs text-slate-500">Матч, вирішений серією пенальті, тут рахується як нічия.</p>
    </div>
  );
}
