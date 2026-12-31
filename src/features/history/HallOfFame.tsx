import { useMemo, useState, type Dispatch, type ReactNode } from 'react';
import { TeamCrest } from '../../components/TeamCrest';
import { TrophyIcon } from '../../components/Trophy';
import { getLeague, getTeam } from '../../data';
import { awardYears, candidates, doubles, dynasties, honours, invincibles, mostTitled, streaks, waits, type AwardKind, type Honour, type HonourKind } from '../../domain/honours';
import { seasonLabel } from '../../domain/season';
import type { GameState } from '../../domain/types';
import type { Action } from '../../state/reducer';

const competitionName = (id: string) => (id === 'ucl' ? 'Ліга чемпіонів' : getLeague(id).name);

function Row({ teamId, note, value, onTeam }: { teamId: string; note: string; value: ReactNode; onTeam: (id: string) => void }) {
  return (
    <li>
      <button type="button" className="flex min-h-12 w-full items-center gap-2.5 text-left" onClick={() => onTeam(teamId)}>
        <TeamCrest team={getTeam(teamId)} size={28} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{getTeam(teamId).name}</span>
          <span className="block truncate text-xs text-slate-400">{note}</span>
        </span>
        <span className="shrink-0 text-sm font-bold text-amber-300 tabular-nums">{value}</span>
      </button>
    </li>
  );
}

function Section({ title, hint, empty, children }: { title: string; hint?: string; empty: boolean; children: ReactNode }) {
  return (
    <details className="card px-3 py-1">
      <summary className="min-h-11 cursor-pointer content-center font-bold">{title}</summary>
      {hint && <p className="text-xs text-slate-400">{hint}</p>}
      {empty ? <p className="py-3 text-sm text-slate-500">Поки порожньо.</p> : <ul className="divide-y divide-slate-800">{children}</ul>}
    </details>
  );
}

/** Нагорода року: гра пропонує п'ятірку, переможця обирає користувач. */
export function YearAward({ state, dispatch, kind, year }: { state: GameState; dispatch: Dispatch<Action>; kind: AwardKind; year: number }) {
  const list = useMemo(() => candidates(state, kind, year), [state.history, state.seasons, state.events, state.eventHistory, state.superCups, kind, year]);
  const chosen = state.awards?.[kind][year] ?? null;
  const [editing, setEditing] = useState(false);
  if (!list.length) return null;
  const title = kind === 'clubs' ? `Клуб року ${seasonLabel(year)}` : `Збірна року ${year}`;
  const pick = (teamId: string) => {
    dispatch({ type: 'award', kind, year, teamId });
    setEditing(false);
  };
  return (
    <section className="card space-y-1.5 p-3" aria-label={title}>
      <h3 className="font-bold">🏅 {title}</h3>
      {chosen && !editing ? (
        <button type="button" className="flex min-h-12 w-full items-center gap-3 text-left" onClick={() => setEditing(true)}>
          <span className="ball-in">
            <TeamCrest team={getTeam(chosen)} size={44} />
          </span>
          <span className="min-w-0 flex-1 truncate text-lg font-bold text-amber-300">{getTeam(chosen).name}</span>
          <span className="text-xs text-slate-400">змінити</span>
        </button>
      ) : (
        <>
          {list.map((id) => (
            <button key={id} type="button" className="btn min-h-11 w-full !justify-start" aria-pressed={chosen === id} onClick={() => pick(id)}>
              <TeamCrest team={getTeam(id)} size={22} />
              <span className="min-w-0 flex-1 truncate text-left">{getTeam(id).name}</span>
            </button>
          ))}
          <button type="button" className="btn btn-primary w-full" onClick={() => pick(list[0])}>
            ✨ Авто
          </button>
        </>
      )}
    </section>
  );
}

export function HallOfFame({ state, dispatch, onTeam }: { state: GameState; dispatch: Dispatch<Action>; onTeam: (id: string) => void }) {
  const list = useMemo(() => honours(state), [state.history, state.seasons, state.events, state.eventHistory, state.superCups]);
  if (!list.length) return <p className="card p-6 text-center text-slate-400">Зала слави порожня: ще не здобуто жодного трофея.</p>;
  const run = (from: number, to: number) => (from === to ? seasonLabel(from) : `${seasonLabel(from)} – ${seasonLabel(to)}`);
  const { broken, running } = waits(list);
  const awards = (kind: AwardKind) => Object.entries(state.awards?.[kind] ?? {}).sort((a, b) => Number(b[0]) - Number(a[0]));
  const dynasty = dynasties(list);
  const series = streaks(list);
  const perfect = invincibles(state);
  const best = mostTitled(list).slice(0, 15);
  const combos = doubles(list);
  const clubYear = awardYears(list, 'clubs')[0];
  const nationYear = awardYears(list, 'nations')[0];
  return (
    <div className="space-y-2">
      {clubYear !== undefined && <YearAward state={state} dispatch={dispatch} kind="clubs" year={clubYear} />}
      {nationYear !== undefined && <YearAward state={state} dispatch={dispatch} kind="nations" year={nationYear} />}
      <Section title="👑 Найтитулованіші" empty={!best.length}>
        {best.map((r) => (
          <Row key={r.teamId} teamId={r.teamId} onTeam={onTeam} note={`чемпіонства: ${r.leagues} · єврокубки: ${r.euro}`} value={r.total} />
        ))}
      </Section>
      <Section title="🏰 Династії" hint="Три титули поспіль або чотири за п'ять сезонів (ліга чи Ліга чемпіонів)." empty={!dynasty.length}>
        {dynasty.map((r) => (
          <Row key={`${r.competition}-${r.teamId}-${r.from}`} teamId={r.teamId} onTeam={onTeam} note={`${competitionName(r.competition)} · ${run(r.from, r.to)}`} value={`×${r.titles}`} />
        ))}
      </Section>
      <Section title="🔥 Серії титулів" empty={!series.length}>
        {series.slice(0, 15).map((r) => (
          <Row key={`${r.competition}-${r.teamId}-${r.from}`} teamId={r.teamId} onTeam={onTeam} note={`${competitionName(r.competition)} · ${run(r.from, r.to)}`} value={`${r.titles} поспіль`} />
        ))}
      </Section>
      <Section title="⏳ Найдовше очікування титулу" hint="Рахується від титулів, здобутих у грі." empty={!broken.length && !running.length}>
        {broken.slice(0, 5).map((w) => (
          <Row key={`b-${w.competition}-${w.teamId}-${w.year}`} teamId={w.teamId} onTeam={onTeam} note={`${competitionName(w.competition)} · дочекалися в ${seasonLabel(w.year)}`} value={`сезонів: ${w.seasons}`} />
        ))}
        {running.slice(0, 5).map((w) => (
          <Row key={`r-${w.competition}-${w.teamId}`} teamId={w.teamId} onTeam={onTeam} note={`${competitionName(w.competition)} · чекають з ${seasonLabel(w.year)}`} value={`сезонів: ${w.seasons}`} />
        ))}
      </Section>
      <Section title="✨ Дублі та требли" empty={!combos.length}>
        {combos.map((d) => (
          <Row key={`${d.teamId}-${d.year}`} teamId={d.teamId} onTeam={onTeam} note={seasonLabel(d.year)} value={d.treble ? '🌟 Требл' : '✨ Дубль'} />
        ))}
      </Section>
      <Section title="🛡 Чемпіони без поразок" empty={!perfect.length}>
        {perfect.map((p) => (
          <Row key={`${p.leagueId}-${p.year}`} teamId={p.teamId} onTeam={onTeam} note={`${competitionName(p.leagueId)} · ${seasonLabel(p.year)}`} value={`${p.points} очок`} />
        ))}
      </Section>
      {(['clubs', 'nations'] as const).map((kind) => (
        <Section key={kind} title={kind === 'clubs' ? '🏅 Клуби року' : '🏅 Збірні року'} empty={!awards(kind).length}>
          {awards(kind).map(([year, id]) => (
            <Row key={year} teamId={id} onTeam={onTeam} note={kind === 'clubs' ? seasonLabel(Number(year)) : year} value="🏅" />
          ))}
        </Section>
      ))}
    </div>
  );
}

const ORDER: HonourKind[] = ['ucl', 'world-cup', 'league', 'uel', 'continental', 'uecl', 'nations', 'cup', 'usc', 'supercup'];

/** Полиці з кубками обраної команди. */
export function Museum({ state, initial, onTeam }: { state: GameState; initial: string | null; onTeam: (id: string) => void }) {
  const list = useMemo(() => honours(state), [state.history, state.seasons, state.events, state.eventHistory, state.superCups]);
  const teams = useMemo(() => mostTitled(list).map((r) => r.teamId).sort((a, b) => getTeam(a).name.localeCompare(getTeam(b).name, 'uk')), [list]);
  const [selected, setSelected] = useState(initial);
  if (!teams.length) return <p className="card p-6 text-center text-slate-400">Музей порожній: кубки з'являться після перших перемог.</p>;
  const teamId = selected && teams.includes(selected) ? selected : mostTitled(list)[0].teamId;
  const own = list.filter((h) => h.teamId === teamId);
  const shelves = new Map<string, Honour[]>();
  for (const h of [...own].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || a.year - b.year)) {
    const key = h.name === 'Кубок' || h.name === 'Чемпіонство' ? h.name : h.name;
    shelves.set(key, [...(shelves.get(key) ?? []), h]);
  }
  return (
    <div className="space-y-2">
      <select className="field w-full font-semibold" aria-label="Команда музею" value={teamId} onChange={(e) => setSelected(e.target.value)}>
        {teams.map((id) => (
          <option key={id} value={id}>
            {getTeam(id).name}
          </option>
        ))}
      </select>
      <button type="button" className="card flex w-full items-center gap-3 p-3 text-left" onClick={() => onTeam(teamId)}>
        <TeamCrest team={getTeam(teamId)} size={48} />
        <span className="min-w-0 flex-1 truncate text-lg font-bold">{getTeam(teamId).name}</span>
        <span className="text-sm text-amber-300">трофеїв: {own.length}</span>
      </button>
      {[...shelves].map(([name, items]) => (
        <section key={name} className="card p-2" aria-label={name}>
          <h3 className="text-sm font-bold">
            {name} <span className="text-slate-400">×{items.length}</span>
          </h3>
          <ul className="flex flex-wrap gap-1 border-b-4 border-amber-900/70 pb-0.5">
            {items.map((h, i) => (
              <li key={i} className="flex w-14 flex-col items-center">
                <TrophyIcon kind={h.kind} size={52} label={`${name} ${seasonLabel(h.year)}`} />
                <span className="text-[10px] text-slate-400 tabular-nums">{h.kind === 'world-cup' || h.kind === 'continental' ? h.year : seasonLabel(h.year)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
