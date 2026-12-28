import { useMemo, useState, type Dispatch } from 'react';
import type { Ask } from '../../components/ask';
import { Celebration } from '../../components/Celebration';
import { DrawCeremony } from '../../components/DrawCeremony';
import { TeamCrest } from '../../components/TeamCrest';
import { getTeam } from '../../data';
import { eventDef } from '../../data/events';
import {
  canDrawStage,
  dependentStages,
  editionLabel,
  entrySizes,
  eventRunnerUp,
  eventWinner,
  isStageDone,
  isStageLocked,
  isStageUsed,
  type StageDef,
} from '../../domain/event';
import type { GameState } from '../../domain/types';
import { clubsElsewhere, eventOf, isLockedByOthers, seedRating, waitingFor, type EventOp } from '../../state/events';
import type { Action } from '../../state/reducer';
import { Bracket } from '../cup/CupScreen';
import { winnerOf } from '../../domain/cup';
import { allocate } from '../../domain/access';
import { EuroSetup } from './EuroSetup';
import { GroupsView } from './GroupsView';

interface Props {
  eventId: string;
  state: GameState;
  dispatch: Dispatch<Action>;
  onTeam: (teamId: string) => void;
  ask: Ask;
}

const ENTRIES = 'entries';

/** Турнір збірних або єврокубок: етапи від відбору до фіналу. */
export function EventScreen({ eventId, state, dispatch, onTeam, ask }: Props) {
  const def = eventDef(eventId);
  const event = eventOf(state, eventId);
  const isEuro = def.kind === 'euro';
  /** null — показуємо етап, який зараз треба грати. */
  const [selected, setSelected] = useState<string | null>(null);
  const [ceremony, setCeremony] = useState<string | null>(null);
  /** Після масової дії показуємо етап, на якому турнір зупинився. */
  const jump = (op: EventOp) => {
    dispatch({ type: 'event', id: eventId, op });
    setSelected(null);
  };

  const { uefa, fifa, events } = state;
  // Рейтинг рахується з матчів, тому не перебудовуємо його на кожен рендер.
  const rating = useMemo(() => seedRating({ ...state, uefa, fifa, events }, def), [uefa, fifa, events, def]);

  const stages = def.stages.filter((s) => isStageUsed(event, s));
  const started = Object.keys(event.stages).length > 0;
  const sizes = event.entries && entrySizes(def, event.entries);
  const ready = !sizes || (event.entries!.main.length === sizes.main && event.entries!.qualifying.length === sizes.qualifying);
  const next = stages.find((s) => !isStageDone(event.stages[s.id]) && !s.thirdPlaceOf) ?? stages.find((s) => s.id === def.finalStage)!;
  const currentId = selected ?? (isEuro && !started ? ENTRIES : next.id);
  const current = stages.find((s) => s.id === currentId);
  // Дія всередині етапу лишає на ньому, навіть якщо введено останній рахунок.
  const run = (op: EventOp) => {
    dispatch({ type: 'event', id: eventId, op });
    setSelected(currentId);
  };
  const winner = eventWinner(def, event);
  const runnerUp = eventRunnerUp(def, event);
  const qualifying = stages.filter((s) => s.section === 'qualifying');
  const qualified = qualifying.every((s) => isStageDone(event.stages[s.id]));
  const allDone = stages.every((s) => isStageDone(event.stages[s.id]));

  const canDraw = (s: StageDef) => canDrawStage(def, event, s) && !waitingFor(state, eventId, s.id);
  const dot = (s: StageDef) => (isStageDone(event.stages[s.id]) ? '🟢' : event.stages[s.id] ? '🟡' : '⚪');

  const draw = (stageId: string) => {
    jump({ type: 'draw', stage: stageId });
    setCeremony(stageId);
  };

  const undraw = (s: StageDef) => {
    const later = dependentStages(def, s.id).filter((id) => event.stages[id]);
    const names = later.map((id) => `«${def.stages.find((x) => x.id === id)!.name}»`).join(', ');
    ask(`Скасувати жереб «${s.name}»? Його результати буде стерто${names ? `, а разом із ними — ${names}` : ''}. Бали рейтингу за ці матчі повернуться.`, () =>
      run({ type: 'undraw', stage: s.id }),
    );
  };

  const stageView = (s: StageDef) => {
    const stage = event.stages[s.id];
    if (!stage) {
      const waiting = s.needs
        .map((id) => def.stages.find((x) => x.id === id)!)
        .filter((x) => isStageUsed(event, x) && !isStageDone(event.stages[x.id]));
      const source = waitingFor(state, eventId, s.id);
      return (
        <p className="card mx-auto max-w-md p-4 text-center text-sm text-slate-400">
          {!ready
            ? 'Оберіть учасників'
            : source && isStageUsed(event, s)
              ? `Спершу: ${source}`
              : s.thirdPlaceOf
                ? 'Чекаємо півфінали'
                : waiting.length
                  ? `Спершу: ${waiting.map((x) => x.name).join(', ')}`
                  : 'Жереб ще не проведено'}
        </p>
      );
    }
    const locked = isStageLocked(def, event, s.id) || isLockedByOthers(state, eventId, s.id);
    const key = `${event.edition}:${s.id}`;
    return (
      <div className="space-y-3">
        {locked && <p className="text-center text-xs text-slate-400">🔒 Етап завершено: наступний жереб уже проведено. Щоб змінити рахунок, скасуйте його.</p>}
        {stage.kind === 'groups' ? (
          <GroupsView key={key} def={s} stage={stage} locked={locked} run={run} onTeam={onTeam} ask={ask} />
        ) : (
          <Bracket
            key={key}
            cup={stage.cup}
            cupId={s.id}
            name={s.name}
            stage={{ locked }}
            dispatch={(action) => run({ type: 'cup', stage: s.id, action })}
            ask={ask}
          />
        )}
        {isStageDone(stage) && next.id !== s.id && !isStageDone(event.stages[next.id]) && (
          <button
            type="button"
            className="btn mx-auto flex w-full max-w-md"
            onClick={() => {
              setSelected(next.id);
              window.scrollTo({ top: 0 });
            }}
          >
            Далі: {next.name} ›
          </button>
        )}
      </div>
    );
  };

  const finals = stages.filter((s) => s.section === 'finals');
  const last = event.stages[def.finalStage];
  const inFinal = last?.kind === 'cup' && last.cup.rounds.slice(0, -1).every((r) => r.every((t) => winnerOf(t)));
  const inField = finals.some((s) => event.stages[s.id]);
  const step = winner ? 4 : inFinal ? 3 : inField ? 2 : qualified && ready && (qualifying.length > 0 || !!event.field || !isEuro) ? 1 : ready && isEuro && !started ? 1 : 0;

  const blocked = !next || !!waitingFor(state, eventId, next.id);
  const main: { label: string; run: () => void; disabled?: boolean } = winner
    ? {
        label: `★ Новий розіграш ${editionLabel(def, event.edition + def.cycle)}`,
        run: () => ask(`Завершити розіграш ${editionLabel(def, event.edition)} і почати наступний? Підсумок піде в архів.`, () => jump({ type: 'newEdition' })),
      }
    : !isEuro && !event.field && !qualified
      ? { label: '⚡ Провести відбір', run: () => jump({ type: 'autoQualifying' }) }
      : !ready || blocked
        ? { label: !ready ? 'Оберіть учасників' : '⚡ Симулювати турнір', disabled: !ready, run: () => jump({ type: 'autoAll' }) }
        : !event.stages[next.id]
          ? { label: next.id === 'ko' ? '🏆 Сформувати сітку' : '🔀 Провести жереб', disabled: !canDraw(next), run: () => draw(next.id) }
          : {
              label: '⚡ Симулювати етап',
              run: () =>
                jump(event.stages[next.id].kind === 'cup' ? { type: 'cup', stage: next.id, action: { type: 'cupAutoAll', cupId: next.id } } : { type: 'autoStage', stage: next.id }),
            };

  const drawn = ceremony ? event.stages[ceremony] : undefined;
  const balls = !drawn
    ? []
    : drawn.kind === 'groups'
      ? // Кулі йдуть кошиками: спершу перші сіяні всіх груп, потім другі й далі.
        Array.from({ length: Math.max(...drawn.groups.map((g) => g.length)) }, (_, i) =>
          drawn.groups.flatMap((g, n) => (g[i] ? [{ box: drawn.groups.length > 1 ? `Група ${'ABCDEFGHIJKL'[n] ?? n + 1}` : 'Етап ліги', teamId: g[i] }] : [])),
        ).flat()
      : drawn.cup.rounds[0].flatMap((t, i) => [t.homeId, t.awayId].flatMap((teamId) => (teamId ? [{ box: `Пара ${i + 1}`, teamId }] : [])));

  const fill = () => {
    const apply = () => jump({ type: 'fillByRating' });
    if (started) ask('Взяти учасників за рейтингом? Зіграний відбір буде стерто.', apply);
    else apply();
  };
  const extra = [
    !isEuro && !event.field && !qualified && { icon: '🏅', label: 'За рейтингом', run: fill },
    !winner && !allDone && ready && { icon: '⏩', label: 'Увесь турнір', run: () => jump({ type: 'autoAll' }) },
    current && event.stages[current.id] && !current.thirdPlaceOf && { icon: '↩', label: 'Скасувати жереб', run: () => undraw(current) },
    (started || event.field) && { icon: '↻', label: 'Заново', run: () => ask('Почати турнір заново? Жереб і результати буде стерто.', () => jump({ type: 'reset' })) },
  ].filter((x) => !!x);

  return (
    <div className="space-y-3">
      <Celebration id={`${eventId}:${event.edition}`} winner={winner} title={`${def.name} ${editionLabel(def, event.edition)}`} />
      {ceremony && balls.length > 0 && <DrawCeremony title={`Жереб · ${def.stages.find((s) => s.id === ceremony)!.name}`} balls={balls} onClose={() => setCeremony(null)} />}
      <div className="mx-auto max-w-md space-y-2">
        <ol className="flex gap-1" aria-label="Етапи турніру">
          {['Відбір', 'Жереб', 'Турнір', 'Фінал'].map((label, i) => (
            <li
              key={label}
              aria-current={i === step ? 'step' : undefined}
              className={`flex-1 border-t-4 pt-1 text-center text-[11px] font-semibold ${i < step ? 'border-emerald-700 text-slate-300' : i === step ? 'border-emerald-400 text-emerald-300' : 'border-slate-700 text-slate-500'}`}
            >
              {i + 1}. {label}
            </li>
          ))}
        </ol>
        {winner && (
          <button type="button" className="card flex w-full items-center gap-3 p-3 text-left" onClick={() => onTeam(winner)}>
            <span className="text-2xl">🏆</span>
            <TeamCrest team={getTeam(winner)} size={40} />
            <span className="min-w-0">
              <span className="block font-bold">{getTeam(winner).name}</span>
              <span className="block truncate text-xs text-slate-400">
                {editionLabel(def, event.edition)}
                {runnerUp && ` · фіналіст: ${getTeam(runnerUp).name}`}
              </span>
            </span>
          </button>
        )}
        <button type="button" className="btn btn-primary w-full" disabled={main.disabled} onClick={main.run}>
          {main.label}
        </button>
        {extra.length > 0 && (
          <div className="flex gap-1">
            {extra.map((x) => (
              <button key={x.label} type="button" className="btn min-w-0 flex-1 flex-col !gap-0 !px-1 !py-1 text-center" onClick={x.run}>
                <span aria-hidden="true">{x.icon}</span>
                <span className="max-w-full truncate text-[11px] text-slate-300">{x.label}</span>
              </button>
            ))}
          </div>
        )}

        <select className="field w-full font-semibold" aria-label="Етап" value={currentId} onChange={(e) => setSelected(e.target.value)}>
          {isEuro && <option value={ENTRIES}>Учасники</option>}
          {(['qualifying', 'finals'] as const).map((section) => {
            const list = stages.filter((s) => s.section === section);
            return (
              list.length > 0 && (
                <optgroup key={section} label={section === 'qualifying' ? (isEuro ? 'Кваліфікація' : 'Відбір') : isEuro ? 'Турнір' : 'Фінальний турнір'}>
                  {list.map((s) => (
                    <option key={s.id} value={s.id}>
                      {dot(s)} {s.name}
                    </option>
                  ))}
                </optgroup>
              )
            );
          })}
        </select>
      </div>

      {current ? (
        <div key={current.id} className="fade-in">
          {stageView(current)}
        </div>
      ) : started ? (
        <div className="mx-auto max-w-md space-y-3">
          <p className="text-center text-sm text-slate-400">Склад учасників зафіксовано жеребом. Щоб змінити його, почніть турнір заново.</p>
          {(['main', 'qualifying'] as const).map((part) => (
            <ul key={part} className="card divide-y divide-slate-800 empty:hidden">
              {event.entries![part].map((id) => (
                <li key={id}>
                  <button type="button" className="flex min-h-11 w-full items-center gap-2.5 px-3 text-left text-sm" onClick={() => onTeam(id)}>
                    <TeamCrest team={getTeam(id)} size={22} />
                    <span className="flex-1 truncate">{getTeam(id).name}</span>
                    <span className="text-xs text-slate-400">{part === 'main' ? 'Основний етап' : 'Кваліфікація'}</span>
                  </button>
                </li>
              ))}
            </ul>
          ))}
        </div>
      ) : (
        <div className="mx-auto max-w-md space-y-3">
          <EuroSetup def={def} entries={event.entries!} rating={rating} elsewhere={clubsElsewhere(state, eventId)} onChange={(entries) => run({ type: 'entries', entries })}
            onFromLeagues={() => run({ type: 'fillFromLeagues' })}
            estimated={allocate(state, event.edition).estimated}
          />
        </div>
      )}
    </div>
  );
}
