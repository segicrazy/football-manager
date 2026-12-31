import { useEffect, useRef, useState, type Dispatch } from 'react';
import type { Ask } from '../../components/ask';
import { Celebration } from '../../components/Celebration';
import { DrawCeremony } from '../../components/DrawCeremony';
import { shareImage } from '../../share';
import { TeamCrest } from '../../components/TeamCrest';
import { getTeam, teams } from '../../data';
import { countryOf } from '../../data/countries';
import { aggregate, canClearRound, canDraw, canSetLegs, cupWinner, hasScore, isCupDone, isLocked, roundPool, winnerOf } from '../../domain/cup';
import { isLeagueComplete, superCupTie } from '../../domain/season';
import type { StandingRow } from '../../domain/standings';
import type { Cup, League, Season } from '../../domain/types';
import type { Action } from '../../state/reducer';
import { SuperCupEditor } from './SuperCupEditor';
import { TieCard } from './TieCard';
import { TieEditor } from './TieEditor';

/** id кубка країни або 'super'. */
export type CupView = string;

interface ScreenProps {
  league: League;
  season: Season;
  rows: StandingRow[];
  dispatch: Dispatch<Action>;
  ask: Ask;
  view: CupView;
  onView: (view: CupView) => void;
}

/** Кубки та Суперкубок однієї країни. */
export function CupScreen({ view, onView, league, season, rows, dispatch, ask }: ScreenProps) {
  const country = countryOf(league.id);
  // Після зміни країни у view може лишитися кубок іншої.
  const def = country.cups.find((c) => c.id === view) ?? (view === 'super' && country.superCup ? undefined : country.cups[0]);
  const { superCup } = country;

  return (
    <div className="space-y-3">
      <div className="segmented mx-auto max-w-md grid-flow-col auto-cols-fr">
        {country.cups.map((c) => (
          <button key={c.id} type="button" aria-pressed={def?.id === c.id} onClick={() => onView(c.id)}>
            {c.tab}
          </button>
        ))}
        {superCup && (
          <button type="button" aria-pressed={!def} onClick={() => onView('super')}>
            Суперкубок
          </button>
        )}
      </div>
      {def ? (
        <Bracket key={def.id} cup={season.cups[def.id]} cupId={def.id} name={def.name} legsChoice={def.legsChoice} dispatch={dispatch} ask={ask} />
      ) : superCup?.format === 'four' ? (
        <div className="space-y-3">
          <h2 className="text-center font-bold">{superCup.name}</h2>
          <p className="text-center text-sm text-slate-400">
            Фінал чотирьох за підсумками минулого сезону: чемпіон, віцечемпіон і фіналісти Кубка (або наступні в таблиці).
          </p>
          <Bracket key={superCup.id} cup={season.cups[superCup.id]} cupId={superCup.id} name={superCup.name} dispatch={dispatch} ask={ask} />
        </div>
      ) : (
        <SuperCup league={league} season={season} rows={rows} dispatch={dispatch} />
      )}
    </div>
  );
}

interface BracketProps {
  cup: Cup;
  cupId: string;
  name: string;
  legsChoice?: boolean;
  /** Етап турніру збірних чи єврокубка: сітку задає регламент, тож пари не перетягують. */
  stage?: { locked: boolean };
  /** Відкрити одразу фінал. */
  startAtFinal?: boolean;
  dispatch: (action: Extract<Action, { cupId: string }>) => void;
  ask: Ask;
}

export function Bracket({ cup, cupId, name, legsChoice, stage, startAtFinal, dispatch, ask }: BracketProps) {
  const fixed = stage !== undefined && !cup.redraw;
  const readOnly = stage?.locked ?? false;
  // Відкриваємо перший раунд, де ще не всі переможці відомі.
  const [round, setRound] = useState(() => {
    if (startAtFinal) return cup.rounds.length - 1;
    const open = cup.rounds.findIndex((ties) => ties.some((t) => !winnerOf(t)));
    return open < 0 ? cup.rounds.length - 1 : open;
  });
  const [editing, setEditing] = useState<{ round: number; slot: number } | null>(null);
  const [ceremony, setCeremony] = useState<number | null>(null);
  const current = Math.min(round, cup.rounds.length - 1);
  const visible = cup.rounds[current];
  // Раундів буває вісім: обраний прокручуємо в межі стрічки.
  const activeTab = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const tab = activeTab.current;
    const strip = tab?.parentElement;
    if (!tab || !strip) return;
    const a = tab.getBoundingClientRect();
    const b = strip.getBoundingClientRect();
    strip.scrollLeft += a.left + a.width / 2 - (b.left + b.width / 2);
  }, [current]);
  const winner = cupWinner(cup);
  // Повне дерево має сенс лише для невеликої сітки без жеребів і нових учасників.
  const tree =
    !cup.redraw && cup.rounds.length <= 4 && cup.rounds[0].length <= 8 && cup.entrants.slice(1).every((e) => e.length === 0);

  const draw = (r: number) => {
    const doDraw = () => {
      dispatch({ type: 'cupDraw', cupId, round: r });
      setCeremony(r);
    };
    if (!cup.rounds[r].some(hasScore)) doDraw();
    else ask(`Нове жеребкування «${cup.names[r]}» зітре рахунки цього раунду. Продовжити?`, doDraw);
  };

  const clear = (r: number) =>
    ask(`Очистити «${cup.names[r]}» чи весь кубок «${name}»? Очищення всього кубка скидає всі раунди.`, [
      ...(canClearRound(cup, r)
        ? [
            { label: 'Очистити цю стадію (лише рахунки)', run: () => dispatch({ type: 'cupClearRound', cupId, round: r, removePairs: false }) },
            ...(fixed ? [] : [{ label: 'Очистити цю стадію (пари й рахунки)', run: () => dispatch({ type: 'cupClearRound', cupId, round: r, removePairs: true }) }]),
          ]
        : []),
      { label: 'Очистити весь кубок', run: () => dispatch({ type: 'cupReset', cupId }) },
    ]);
  const scored = cup.rounds.some((ties) => ties.some(hasScore));

  const canAuto = (r: number) => {
    const ties = cup.rounds[r];
    if (ties.every((t) => !t.homeId && !t.awayId)) return canDraw(cup, r);
    return ties.some((t) => t.homeId && t.awayId && !winnerOf(t));
  };

  const tool = (icon: string, label: string, disabled: boolean, onClick: () => void, extra = '') => (
    <button type="button" className={`btn min-w-0 flex-1 flex-col !gap-0 !px-1 !py-1 ${extra}`} disabled={disabled} onClick={onClick}>
      <span aria-hidden="true">{icon}</span>
      <span className="max-w-full truncate text-[11px]">{label}</span>
    </button>
  );

  const controls = (r: number) =>
    !readOnly && (
      <div className="space-y-1">
        <div className="flex gap-1">
          {!fixed && tool('🔀', 'Жереб', !canDraw(cup, r), () => draw(r))}
          {tool('🎲', 'Авто', !canAuto(r), () => dispatch({ type: 'cupAutoRound', cupId, round: r }), stage ? '' : 'btn-primary')}
          {tool('🧹', 'Очистити', !scored && !canClearRound(cup, r), () => clear(r))}
          {tool('⏩', 'Дограти все', isCupDone(cup), () => dispatch({ type: 'cupAutoAll', cupId }))}
        </div>
        {legsChoice && cup.rounds[r].length === 2 && (
          <div className="segmented grid-cols-2">
            {([1, 2] as const).map((legs) => (
              <button
                key={legs}
                type="button"
                aria-pressed={(cup.rounds[r][0].legs ?? 1) === legs}
                disabled={!canSetLegs(cup, r)}
                onClick={() => dispatch({ type: 'cupSetLegs', cupId, round: r, legs })}
                className="!min-h-8 disabled:opacity-50"
              >
                {legs === 1 ? '1 матч' : '2 матчі'}
              </button>
            ))}
          </div>
        )}
      </div>
    );

  /** Шлях чемпіонів чи ліги — лише там, де кваліфікація на них ділиться. */
  const path = (r: number, slot: number) => {
    if (!cup.paths) return undefined;
    const own = new Set(cup.paths);
    const side = (t: (typeof cup.rounds)[number][number]) => [t.homeId, t.awayId].map((id) => (id ? own.has(id) : null));
    const all = cup.rounds[r].flatMap(side);
    if (!all.includes(true) || !all.includes(false)) return undefined;
    const [a, b] = side(cup.rounds[r][slot]);
    return a === null || a !== b ? undefined : a ? 'Шлях чемпіонів' : 'Шлях ліги';
  };

  const card = (r: number, slot: number) => (
    <TieCard
      note={path(r, slot)}
      tie={cup.rounds[r][slot]}
      locked={readOnly || isLocked(cup, r, slot)}
      onScore={(field, value) => dispatch({ type: 'cupSetScore', cupId, round: r, slot, field, value })}
      onAuto={() => dispatch({ type: 'cupAutoScore', cupId, round: r, slot })}
      onAutoPens={() => dispatch({ type: 'cupAutoPens', cupId, round: r, slot })}
      onClear={() => dispatch({ type: 'cupClear', cupId, round: r, slot })}
      onEdit={fixed ? undefined : () => setEditing({ round: r, slot })}
    />
  );

  const joining = cup.entrants[current].length;
  const waiting = roundPool(cup, current).length < 2 * cup.rounds[current].length;

  return (
    <section aria-label={name} className="space-y-3">
      {winner && !stage && (
        <div className="card card-played mx-auto flex max-w-md items-center justify-center gap-3 p-3">
          <span className="text-2xl">🏆</span>
          <TeamCrest team={getTeam(winner)} size={40} />
          <p className="font-bold">{getTeam(winner).name} — переможець</p>
        </div>
      )}

      <div className={`space-y-2 ${tree ? 'lg:hidden' : ''}`}>
        <div className="flex gap-1 overflow-x-auto rounded-lg border border-slate-800 bg-slate-900 p-1">
          {cup.names.map((label, r) => (
            <button
              key={r}
              ref={current === r ? activeTab : undefined}
              type="button"
              aria-pressed={current === r}
              onClick={() => setRound(r)}
              className={`min-h-10 flex-1 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap ${current === r ? 'bg-emerald-700 text-white' : 'text-slate-400'}`}
            >
              {label.replace(' фіналу', '')}
            </button>
          ))}
        </div>
        <div className="mx-auto max-w-md">{controls(current)}</div>
        <p className="text-center text-xs text-slate-400">
          {cup.names[current]} · пар: {cup.rounds[current].length}
          {joining > 0 && current > 0 ? ` · вступають команд: ${joining}` : ''}
          {cup.redraw && waiting ? ' · спершу дограйте попередні раунди' : ''}
        </p>
        <div key={current} className="fade-in grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((_, slot) => (
            <div key={slot}>{card(current, slot)}</div>
          ))}
        </div>
      </div>

      {tree && (
        <div className="hidden overflow-x-auto pb-2 lg:block">
          <div className="bracket" style={{ minWidth: `${cup.rounds.length * 17}rem` }}>
            {cup.rounds.map((ties, r) => (
              <div key={r} className="bracket-round">
                <h2 className="text-center text-sm font-bold text-slate-300">{cup.names[r]}</h2>
                {controls(r)}
                <div className="bracket-ties">
                  {ties.map((_, slot) => (
                    <div key={slot} className="bracket-cell">
                      {card(r, slot)}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {cup.rounds.some((ties) => ties.some((t) => t.homeId)) && (
        <button
          type="button"
          className="btn mx-auto flex w-full max-w-md"
          onClick={() =>
            void shareImage(
              name,
              cup.rounds.flatMap((ties, r) => {
                const lines = ties.flatMap((t): [string, string][] => {
                  if (!t.homeId || !t.awayId) return [];
                  const total = aggregate(t);
                  const pens = t.homePens !== null && t.awayPens !== null ? ` (пен. ${t.homePens}:${t.awayPens})` : '';
                  return [[`${getTeam(t.homeId).name} — ${getTeam(t.awayId).name}`, total ? `${total[0]}:${total[1]}${pens}` : '–']];
                });
                return lines.length ? [{ heading: cup.names[r], lines }] : [];
              }),
              2,
            )
          }
        >
          📤 Поділитися сіткою
        </button>
      )}

      {!stage && <Celebration id={cupId} winner={winner} title={name} />}
      {ceremony !== null && (
        <DrawCeremony
          title={`Жереб · ${cup.names[ceremony]}`}
          balls={cup.rounds[ceremony].flatMap((t, i) => [t.homeId, t.awayId].flatMap((teamId) => (teamId ? [{ box: `Пара ${i + 1}`, teamId }] : [])))}
          onClose={() => setCeremony(null)}
        />
      )}

      {editing && (
        <TieEditor
          cup={cup}
          {...editing}
          onClose={() => setEditing(null)}
          onSave={(homeId, awayId) => {
            dispatch({ type: 'cupSetPair', cupId, ...editing, homeId, awayId });
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}

function SuperCup({ league, season, rows, dispatch }: Pick<ScreenProps, 'league' | 'season' | 'rows' | 'dispatch'>) {
  const country = countryOf(league.id);
  const superCup = country.superCup!;
  const { name } = superCup;
  const timing = superCup.format === 'match' ? superCup.timing : 'start';
  const tie = superCupTie(season, rows);
  const complete = isLeagueComplete(league, season);
  const winner = tie && winnerOf(tie);
  const [editing, setEditing] = useState(false);
  const editButton = (
    <button type="button" className="btn w-full" onClick={() => setEditing(true)}>
      ✎ Змінити пару
    </button>
  );
  const editor = editing && (
    <SuperCupEditor
      tie={tie}
      options={[...teams.values()].filter((t) => t.country === country.id)}
      manual={season.superPair !== null}
      onClose={() => setEditing(false)}
      onSave={(pair) => {
        dispatch({ type: 'superSetPair', pair });
        setEditing(false);
      }}
    />
  );

  if (!tie) {
    return (
      <div className="mx-auto max-w-md space-y-3">
        <p className="card p-6 text-center text-slate-400">
          {name}: чемпіон проти володаря Кубка. Учасники з'являться, коли визначиться володар Кубка і буде зіграний хоча б
          один матч ліги — або оберіть пару вручну.
        </p>
        {editButton}
        {editor}
      </div>
    );
  }

  return (
    <section aria-label={name} className="mx-auto max-w-md space-y-3">
      <h2 className="text-center font-bold">{name}</h2>
      {season.superPair && <p className="text-center text-sm text-slate-400">Пару обрано вручну.</p>}
      {!season.superPair && timing === 'start' && (
        <p className="text-center text-sm text-slate-400">Матч перед стартом сезону: за підсумками минулого.</p>
      )}
      {!season.superPair && timing === 'end' && !complete && (
        <p className="rounded-xl bg-amber-950/60 p-3 text-sm text-amber-200">
          Лігу ще не завершено: першим учасником зараз є лідер. Якщо пара зміниться, цей рахунок не зарахується.
        </p>
      )}
      <TieCard
        tie={tie}
        onScore={(field, value) => dispatch({ type: 'superSetScore', field, value })}
        onAuto={() => dispatch({ type: 'superAutoScore' })}
        onAutoPens={() => dispatch({ type: 'superAutoPens' })}
        onClear={() => dispatch({ type: 'superClear' })}
      />
      {winner && <p className="text-center font-bold">🏆 {getTeam(winner).name} — володар трофею</p>}
      {editButton}
      {editor}
    </section>
  );
}
