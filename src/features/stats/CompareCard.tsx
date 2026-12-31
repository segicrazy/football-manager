import { FormBadges } from '../../components/FormBadges';
import { TeamCrest } from '../../components/TeamCrest';
import { getTeam, teams } from '../../data';
import { winChances } from '../../domain/predict';
import { fifaRanking, uefaRanking } from '../../domain/ratings';
import { trophies } from '../../domain/review';
import { recentGames } from '../../domain/stats';
import type { GameState } from '../../domain/types';
import { strengthOf } from '../../state/reducer';

function side(state: GameState, id: string) {
  const isNation = teams.get(id)?.confederation !== undefined;
  const ranked = teams.has(id) ? (isNation ? fifaRanking(state) : uefaRanking(state)).find((r) => r.teamId === id) : undefined;
  return {
    id,
    team: getTeam(id),
    strength: strengthOf(state, id),
    ranking: ranked ? `№ ${ranked.rank} ${isNation ? 'ФІФА' : 'УЄФА'}` : '—',
    trophies: trophies(state, id).reduce((sum, t) => sum + t.count, 0),
    form: recentGames(state, id).map((g) => g.result),
  };
}

/** Картка «лоб у лоб»: сила, рейтинг, трофеї, форма та прогноз. */
export function CompareCard({ state, a, b }: { state: GameState; a: string; b: string }) {
  const left = side(state, a);
  const right = side(state, b);
  const [winA, draw, winB] = winChances(left.strength, left.form, right.strength, right.form);
  const rows: [string, React.ReactNode, React.ReactNode][] = [
    ['Сила', left.strength, right.strength],
    ['Рейтинг', left.ranking, right.ranking],
    ['Трофеї', left.trophies, right.trophies],
    ['Форма', left.form.length ? <FormBadges form={left.form} /> : '—', right.form.length ? <FormBadges form={right.form} /> : '—'],
  ];

  return (
    <div className="card space-y-3 p-3">
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 text-center">
        {[left, right].map((s, i) => (
          <div key={s.id} className={`flex min-w-0 flex-col items-center gap-1 ${i ? 'order-3' : ''}`}>
            <TeamCrest team={s.team} size={56} />
            <span className="w-full text-sm font-bold break-words">{s.team.name}</span>
          </div>
        ))}
        <span className="order-2 self-center text-xs font-bold text-slate-500">VS</span>
      </div>
      <table className="w-full table-fixed text-center text-sm">
        <tbody className="divide-y divide-slate-800">
          {rows.map(([label, x, y]) => (
            <tr key={label} className="h-9">
              <td className="font-bold tabular-nums">
                <span className="inline-flex justify-center">{x}</span>
              </td>
              <th scope="row" className="w-20 text-xs font-normal text-slate-400">
                {label}
              </th>
              <td className="font-bold tabular-nums">
                <span className="inline-flex justify-center">{y}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="space-y-1">
        <p className="text-center text-xs text-slate-400">Прогноз за силою та формою</p>
        <div className="flex h-2 overflow-hidden rounded-full" aria-hidden="true">
          <span className="bg-emerald-500" style={{ width: `${winA}%` }} />
          <span className="bg-amber-400" style={{ width: `${draw}%` }} />
          <span className="bg-sky-500" style={{ width: `${winB}%` }} />
        </div>
        <p className="flex justify-between text-xs font-bold tabular-nums">
          <span className="text-emerald-400">{winA}%</span>
          <span className="text-amber-300">нічия {draw}%</span>
          <span className="text-sky-400">{winB}%</span>
        </p>
      </div>
    </div>
  );
}
