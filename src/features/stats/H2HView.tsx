import { TeamCrest } from '../../components/TeamCrest';
import { getTeam, teams } from '../../data';
import { COUNTRIES } from '../../data/countries';
import { CONFEDERATIONS } from '../../data/nations';
import { stageName } from '../../domain/cup';
import { seasonLabel } from '../../domain/season';
import { CompareCard } from './CompareCard';
import { headToHead, statsOwnTeams, summaryOnlySeasons, type GameEntry } from '../../domain/stats';
import type { GameState } from '../../domain/types';

function stage(g: GameEntry): string {
  // Кубки, суперкубки чотирьох і турніри конструктора мають власну назву.
  if (g.stage) return g.stage;
  switch (g.competition) {
    case 'league':
      return `Ліга · тур ${g.round}`;
    case 'cup':
      // У старих архівах назви немає: там був лише Кубок України на 16 команд.
      return `Кубок · ${stageName(8 >> g.round)}`;
    case 'supercup':
      return 'Суперкубок';
    case 'friendly':
      return 'Товариський матч';
    // Турніри збірних і єврокубки завжди мають назву етапу.
    case 'euro':
      return 'Єврокубки';
    case 'national':
      return 'Збірні';
  }
}

const score = (g: GameEntry) =>
  `${g.homeGoals} : ${g.awayGoals}${g.homePens !== null && g.awayPens !== null ? ` (пен. ${g.homePens}:${g.awayPens})` : ''}`;

const describe = (g: GameEntry | null) =>
  g ? `${getTeam(g.homeId).name} ${score(g)} ${getTeam(g.awayId).name} · ${seasonLabel(g.startYear)}` : 'ще не було';

interface Props {
  state: GameState;
  a: string;
  b: string;
  onChange: (a: string, b: string) => void;
}

export function H2HView({ state, a: savedA, b: savedB, onChange }: Props) {
  const own = statsOwnTeams(state);
  const options = [...teams.values(), ...own].sort((x, y) => x.name.localeCompare(y.name, 'uk'));
  // Обрана власна команда могла зникнути разом із турніром.
  const known = (id: string) => (options.some((t) => t.id === id) ? id : '');
  const a = known(savedA);
  const b = known(savedB);
  const groups = [
    ...COUNTRIES.map((c) => ({ label: c.name, list: options.filter((t) => t.country === c.id) })),
    ...CONFEDERATIONS.map((c) => ({ label: `Збірні · ${c.name}`, list: options.filter((t) => t.confederation === c.id) })),
    { label: 'Власні команди', list: options.filter((t) => !t.country && !t.confederation) },
  ].filter((g) => g.list.length > 0);

  const select = (label: string, value: string, other: string, set: (id: string) => void) => (
    <label className="flex min-w-0 flex-col items-center gap-2">
      <span className="text-xs text-slate-400">{label}</span>
      {value ? <TeamCrest team={getTeam(value)} size={56} /> : <span className="size-14 rounded-full border border-dashed border-slate-600" />}
      <select className="field w-full min-w-0 !px-2 text-sm" value={value} onChange={(e) => set(e.target.value)}>
        <option value="">— оберіть —</option>
        {groups.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.list.map((t) => (
              <option key={t.id} value={t.id} disabled={t.id === other}>
                {t.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );

  const result = a && b && a !== b ? headToHead(state, a, b) : null;

  return (
    <div className="fade-in space-y-3">
      <div className="card grid grid-cols-2 gap-3 p-3">
        {select('Команда А', a, b, (id) => onChange(id, b))}
        {select('Команда Б', b, a, (id) => onChange(a, id))}
      </div>

      {!result && <p className="card p-6 text-center text-slate-400">Оберіть дві команди, щоб побачити історію зустрічей.</p>}

      {summaryOnlySeasons(state).length > 0 && result && (
        <p className="rounded-xl bg-amber-950/60 p-3 text-sm text-amber-200">
          Для сезонів, заархівованих раніше, матчі ліги та кубків не збереглися — тут є лише Суперкубок.
        </p>
      )}

      {result && (
        <>
          <CompareCard state={state} a={a} b={b} />

          <div className="card space-y-3 p-3 text-center">
            <p className="text-sm text-slate-400">Всього ігор: {result.games.length}</p>
            <div className="grid grid-cols-3 tabular-nums">
              <div>
                <p className="text-3xl font-extrabold text-emerald-400">{result.a.won}</p>
                <p className="text-xs text-slate-400">перемоги {getTeam(a).name}</p>
              </div>
              <div>
                <p className="text-3xl font-extrabold text-yellow-300">{result.a.drawn}</p>
                <p className="text-xs text-slate-400">нічиї</p>
              </div>
              <div>
                <p className="text-3xl font-extrabold text-sky-400">{result.b.won}</p>
                <p className="text-xs text-slate-400">перемоги {getTeam(b).name}</p>
              </div>
            </div>
            <p className="text-sm">
              Голи: <b>{result.a.goalsFor}</b> : <b>{result.b.goalsFor}</b> (різниця {result.a.goalDiff > 0 ? '+' : ''}
              {result.a.goalDiff} на користь А)
            </p>
          </div>

          <dl className="card space-y-2 p-3 text-sm">
            <div>
              <dt className="text-xs text-slate-400">Найбільша перемога {getTeam(a).name}</dt>
              <dd>{describe(result.biggestWinA)}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Найбільша перемога {getTeam(b).name}</dt>
              <dd>{describe(result.biggestWinB)}</dd>
            </div>
          </dl>

          <ul className="card divide-y divide-slate-800 px-3">
            {result.games.length === 0 && <li className="py-4 text-center text-slate-400">Очних матчів ще не було.</li>}
            {result.games.map((g, i) => (
              <li key={i} className="py-2">
                <p className="text-xs text-slate-500">
                  Сезон {seasonLabel(g.startYear)} · {stage(g)}
                </p>
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
                  <span className="text-right font-medium">{getTeam(g.homeId).name}</span>
                  <span className="font-semibold tabular-nums">{score(g)}</span>
                  <span className="font-medium">{getTeam(g.awayId).name}</span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
