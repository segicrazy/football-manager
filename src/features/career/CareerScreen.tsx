import { useState, type Dispatch } from 'react';
import type { Ask } from '../../components/ask';
import { Celebration } from '../../components/Celebration';
import { FormBadges } from '../../components/FormBadges';
import { MatchCard } from '../../components/MatchCard';
import { TeamCrest } from '../../components/TeamCrest';
import { clubs, getTeam } from '../../data';
import { countryById } from '../../data/countries';
import { WEEKS } from '../../domain/calendar';
import { objectiveText, reputationOf, reputationTitle } from '../../domain/career';
import { NationPanel } from './NationPanel';
import { isLeagueComplete, seasonLabel, seasonLeague, seasonTable } from '../../domain/season';
import { teamForm } from '../../domain/standings';
import { cupStatus } from '../../domain/status';
import type { GameState } from '../../domain/types';
import { calendarWeek, careerLeague, clubYear, strengthOf, type Action } from '../../state/reducer';

interface Props {
  state: GameState;
  dispatch: Dispatch<Action>;
  ask: Ask;
  onTeam: (teamId: string) => void;
  onLeague: (leagueId: string) => void;
  onEvent: (eventId: string) => void;
}

function ClubRow({ id, note, onClick }: { id: string; note: string; onClick: () => void }) {
  const team = getTeam(id);
  return (
    <button type="button" className="btn min-h-12 w-full !justify-start text-left" onClick={onClick}>
      <TeamCrest team={team} size={24} />
      <span className="min-w-0 flex-1 truncate">{team.name}</span>
      <span className="text-xs font-normal text-slate-400">{note}</span>
    </button>
  );
}

function Picker({ onPick }: { onPick: (teamId: string) => void }) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const list = clubs
    .filter((c) => c.tier === 1 && (needle.length < 2 || c.name.toLowerCase().includes(needle) || countryById(c.country)!.name.toLowerCase().includes(needle)))
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 40);
  return (
    <div className="space-y-2">
      <p className="text-center text-sm text-slate-400">Оберіть клуб, яким керуватимете.</p>
      <input className="field w-full" placeholder="Клуб або країна" aria-label="Пошук клубу" value={query} onChange={(e) => setQuery(e.target.value)} />
      {list.map((c) => (
        <ClubRow key={c.id} id={c.id} note={`${countryById(c.country)!.name} · ${c.strength}`} onClick={() => onPick(c.id)} />
      ))}
    </div>
  );
}

export function CareerScreen({ state, dispatch, ask, onTeam, onLeague, onEvent }: Props) {
  const [busy, setBusy] = useState(false);
  const { career } = state;
  const pick = (teamId: string) => dispatch({ type: 'startCareer', teamId });
  if (!career) {
    return (
      <div className="mx-auto max-w-md">
        <Picker onPick={pick} />
      </div>
    );
  }

  const team = getTeam(career.teamId);
  const country = careerLeague(team.id);
  const season = state.seasons[country.leagueId];
  const current = season?.startYear === career.year ? season : null;
  const inLeague = !!current?.teamIds.includes(team.id);
  const table = current ? seasonTable(seasonLeague(current), current) : [];
  const place = table.findIndex((r) => r.teamId === team.id) + 1;
  const next = current?.matches.filter((m) => m.homeId === team.id || m.awayId === team.id).sort((a, b) => a.round - b.round);
  const upcoming = next?.find((m) => m.homeGoals === null || m.awayGoals === null);
  const last = next?.findLast((m) => m.homeGoals !== null && m.awayGoals !== null);
  const over = current
    ? isLeagueComplete(seasonLeague(current), current)
    : state.history.some((s) => s.leagueId === country.leagueId && s.startYear === career.year);
  const size = current?.teamIds.length ?? 18;
  const week = calendarWeek(state);
  // Клуб уже в наступному сезоні, а єврокубки ще в попередньому.
  const ahead = career.year > clubYear(state);

  const play = () => {
    setBusy(true);
    setTimeout(() => {
      dispatch({ type: 'advanceWeek' });
      setBusy(false);
    }, 30);
  };

  return (
    <div className="mx-auto max-w-md space-y-3">
      <Celebration id={`career:${career.year}:${team.id}`} winner={over && place === 1 ? team.id : null} title={country.name} />
      <button type="button" className="card flex w-full items-center gap-3 p-3 text-left" onClick={() => onTeam(team.id)}>
        <TeamCrest team={team} size={48} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-bold">{team.name}</span>
          <span className="block text-xs text-slate-400">
            {country.name} · {seasonLabel(career.year)} · сила {strengthOf(state, team.id)}
          </span>
        </span>
      </button>

      <section className="card space-y-1.5 p-3" aria-label="Правління">
        <p className="text-xs text-slate-400">Ціль правління</p>
        <p className="font-bold">{objectiveText(career.target, size)}</p>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400">Довіра</span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
            <span className={`block h-full ${career.confidence > 50 ? 'bg-emerald-500' : career.confidence > 25 ? 'bg-amber-400' : 'bg-red-500'}`} style={{ width: `${career.confidence}%` }} />
          </span>
          <span className="font-bold tabular-nums">{career.confidence}%</span>
        </div>
        <p className="flex justify-between text-xs">
          <span className="text-slate-400">Репутація тренера</span>
          <span className="font-bold">
            {reputationTitle(reputationOf(career))} · {reputationOf(career)}
          </span>
        </p>
      </section>

      {career.fired ? (
        <p className="rounded-lg bg-rose-950 p-3 text-center text-sm text-rose-200">Правління вас звільнило. Оберіть нову пропозицію.</p>
      ) : (
        <>
          {inLeague && place > 0 && (
            <button type="button" className="card grid w-full grid-cols-3 p-2 text-center" onClick={() => onLeague(country.leagueId)}>
              <span>
                <span className="block text-xs text-slate-400">Місце</span>
                <span className={`text-lg font-bold ${place <= career.target ? 'text-emerald-400' : 'text-amber-300'}`}>{table[place - 1].played ? place : '–'}</span>
              </span>
              <span>
                <span className="block text-xs text-slate-400">Очки</span>
                <span className="text-lg font-bold">{table[place - 1].points}</span>
              </span>
              <span>
                <span className="block text-xs text-slate-400">Кубок</span>
                <span className="block truncate text-xs leading-7 font-semibold">{cupStatus(current!.cups[country.cups[0].id]).text}</span>
              </span>
            </button>
          )}
          {inLeague && (
            <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
              Форма: <FormBadges form={teamForm(team.id, current!.matches)} />
            </div>
          )}
          {!inLeague && current && <p className="card p-3 text-center text-sm text-slate-400">Клуб зараз не у вищій лізі. Перейдіть в інший клуб або пропустіть сезон.</p>}
          {last && (
            <p className="text-center text-xs text-slate-400">
              Останній: {getTeam(last.homeId).name} {last.homeGoals}:{last.awayGoals} {getTeam(last.awayId).name}
            </p>
          )}
          {upcoming && (
            <section aria-label="Наступний матч">
              <p className="mb-1 text-xs text-slate-400">Наступний матч · тур {upcoming.round} (рахунок можна ввести самому)</p>
              <ul className="card">
                <MatchCard
                  match={upcoming}
                  onScore={(side, goals) => {
                    dispatch({ type: 'openCountry', leagueId: country.leagueId });
                    dispatch({ type: 'setScore', id: upcoming.id, side, goals });
                  }}
                  onAuto={() => {
                    dispatch({ type: 'openCountry', leagueId: country.leagueId });
                    dispatch({ type: 'autoScore', ids: [upcoming.id] });
                  }}
                  onClear={() => dispatch({ type: 'clearScore', id: upcoming.id })}
                />
              </ul>
            </section>
          )}
        </>
      )}

      {over ? (
        <button type="button" className="btn btn-primary w-full" onClick={() => dispatch({ type: 'finishCareerSeason' })}>
          🏁 Підсумувати сезон
        </button>
      ) : (
        !career.fired &&
        (ahead ? (
          <button
            type="button"
            className="btn btn-primary w-full"
            onClick={() =>
              ask('Дограти решту поточного сезону й почати наступний?', () => {
                dispatch({ type: 'advanceWeek', toEnd: true });
                dispatch({ type: 'newEuropeanSeason' });
              })
            }
          >
            🔄 Почати новий сезон
          </button>
        ) : (
          <button type="button" className="btn btn-primary w-full" disabled={busy || week >= WEEKS} onClick={play}>
            {busy ? 'Граємо…' : '▶ Зіграти тиждень'}
          </button>
        ))
      )}

      {career.offers.length > 0 && (
        <section className="space-y-1.5" aria-label="Пропозиції">
          <h2 className="text-sm font-bold">Пропозиції</h2>
          {career.offers.map((id) => (
            <ClubRow key={id} id={id} note={countryById(getTeam(id).country)!.name} onClick={() => ask(`Перейти в ${getTeam(id).name}?`, () => pick(id))} />
          ))}
        </section>
      )}

      <NationPanel state={state} dispatch={dispatch} ask={ask} onTeam={onTeam} onEvent={onEvent} />

      {career.seasons.length > 0 && (
        <section className="card p-2" aria-label="Мої сезони">
          <h2 className="px-1 text-sm font-bold">Мої сезони</h2>
          <ul className="divide-y divide-slate-800 text-sm">
            {[...career.seasons].reverse().map((s, i) => (
              <li key={i} className="flex min-h-9 items-center gap-2 px-1">
                <span className="text-xs text-slate-400">{seasonLabel(s.year)}</span>
                <span className="min-w-0 flex-1 truncate">{getTeam(s.teamId).name}</span>
                <span className="font-bold">{s.champion ? '🏆' : `${s.place}-е`}</span>
                <span>{s.place <= s.target ? '✅' : '❌'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <button type="button" className="btn w-full !text-rose-300" onClick={() => ask('Завершити кар\'єру? Турніри та результати залишаться.', () => dispatch({ type: 'quitCareer' }))}>
        Залишити посаду
      </button>
    </div>
  );
}
