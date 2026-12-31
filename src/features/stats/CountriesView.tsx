import { useMemo, useState } from 'react';
import { TeamCrest } from '../../components/TeamCrest';
import { getTeam, nations } from '../../data';
import { COUNTRIES, countryById } from '../../data/countries';
import { championsSlots } from '../../domain/access';
import { countryTable, latestCountryYear } from '../../domain/countryRanking';
import { honours } from '../../domain/honours';
import { fifaRanking, uefaYear } from '../../domain/ratings';
import { seasonLabel } from '../../domain/season';
import { allGames, headToHead } from '../../domain/stats';
import type { GameState } from '../../domain/types';

const number = (value: number) => value.toLocaleString('uk', { maximumFractionDigits: 3 });

function info(state: GameState, id: string) {
  const country = countryById(id)!;
  const table = countryTable(state, latestCountryYear(state));
  const row = table.find((r) => r.id === id);
  const nation = nations.find((n) => n.name === country.name);
  const clubHonours = honours(state).filter((h) => getTeam(h.teamId).country === id);
  return {
    country,
    row,
    nation,
    euro: clubHonours.filter((h) => h.kind === 'ucl' || h.kind === 'uel' || h.kind === 'uecl' || h.kind === 'usc'),
    fifa: nation ? fifaRanking(state).find((r) => r.teamId === nation.id)?.rank : undefined,
    nationTitles: nation ? honours(state).filter((h) => h.teamId === nation.id).length : 0,
  };
}

/** Клубні матчі між двома країнами: перемоги першої, нічиї, перемоги другої. */
function clubMatches(state: GameState, a: string, b: string) {
  const total = [0, 0, 0];
  for (const g of allGames(state)) {
    const home = getTeam(g.homeId);
    const away = getTeam(g.awayId);
    if (home.confederation || away.confederation) continue;
    const direct = home.country === a && away.country === b;
    if (!direct && !(home.country === b && away.country === a)) continue;
    const diff = (g.homeGoals - g.awayGoals) * (direct ? 1 : -1);
    total[diff > 0 ? 0 : diff === 0 ? 1 : 2]++;
  }
  return total;
}

export function CountriesView({ state }: { state: GameState }) {
  const [a, setA] = useState('ukraine');
  const [b, setB] = useState('england');
  const data = useMemo(() => {
    if (a === b) return null;
    const left = info(state, a);
    const right = info(state, b);
    const h2h = left.nation && right.nation ? headToHead(state, left.nation.id, right.nation.id) : null;
    return { left, right, clubs: clubMatches(state, a, b), h2h };
  }, [state, a, b]);
  const options = [...COUNTRIES].sort((x, y) => x.name.localeCompare(y.name, 'uk'));
  const select = (value: string, set: (id: string) => void, label: string) => (
    <select className="field w-full min-w-0 font-semibold" aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
      {options.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
  const lastYear = latestCountryYear(state);

  const table = (title: string, rows: [string, React.ReactNode, React.ReactNode][]) => (
    <section className="card p-3" aria-label={title}>
      <h3 className="mb-1 text-center text-sm font-bold">{title}</h3>
      <table className="w-full table-fixed text-center text-sm tabular-nums">
        <tbody className="divide-y divide-slate-800">
          {rows.map(([label, x, y]) => (
            <tr key={label} className="h-9">
              <td className="font-bold">{x}</td>
              <th scope="row" className="w-28 text-xs font-normal text-slate-400">
                {label}
              </th>
              <td className="font-bold">{y}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );

  return (
    <div className="fade-in space-y-3">
      <div className="grid grid-cols-2 gap-3">
        {select(a, setA, 'Країна А')}
        {select(b, setB, 'Країна Б')}
      </div>
      {!data ? (
        <p className="card p-6 text-center text-slate-400">Оберіть дві різні країни.</p>
      ) : (
        <>
          {table('Асоціації', [
            ['Місце в УЄФА', data.left.row?.rank ?? '—', data.right.row?.rank ?? '—'],
            ['Коефіцієнт', number(data.left.row?.total ?? 0), number(data.right.row?.total ?? 0)],
            ...Array.from({ length: 5 }, (_, i): [string, React.ReactNode, React.ReactNode] => [
              seasonLabel(lastYear - 4 + i),
              number(data.left.row?.seasons[i] ?? 0),
              number(data.right.row?.seasons[i] ?? 0),
            ]),
            [`Клубів у ЛЧ ${seasonLabel(uefaYear(state) + 1)}`, championsSlots(data.left.row?.rank ?? 99).length, championsSlots(data.right.row?.rank ?? 99).length],
            ['Єврокубки клубів', data.left.euro.length, data.right.euro.length],
          ])}
          {table('Матчі клубів між собою', [['Перемоги', data.clubs[0], data.clubs[2]], ['Нічиї', data.clubs[1], data.clubs[1]]])}
          {data.left.nation && data.right.nation &&
            table('Збірні', [
              ['', <TeamCrest key="a" team={data.left.nation} size={28} />, <TeamCrest key="b" team={data.right.nation} size={28} />],
              ['Рейтинг ФІФА', data.left.fifa ?? '—', data.right.fifa ?? '—'],
              ['Трофеї', data.left.nationTitles, data.right.nationTitles],
              ['Перемоги між собою', data.h2h!.a.won, data.h2h!.b.won],
              ['Нічиї', data.h2h!.a.drawn, data.h2h!.a.drawn],
            ])}
          {(['left', 'right'] as const).map(
            (side) =>
              data[side].euro.length > 0 && (
                <ul key={side} className="card divide-y divide-slate-800 px-3 text-sm">
                  {data[side].euro.map((h, i) => (
                    <li key={i} className="flex min-h-10 items-center gap-2">
                      <TeamCrest team={getTeam(h.teamId)} size={20} />
                      <span className="min-w-0 flex-1 truncate">{getTeam(h.teamId).name}</span>
                      <span className="text-xs text-slate-400">
                        {h.name} {seasonLabel(h.year)}
                      </span>
                    </li>
                  ))}
                </ul>
              ),
          )}
        </>
      )}
    </div>
  );
}
