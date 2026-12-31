import { useEffect, useMemo, useState, type Dispatch } from 'react';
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
import { allocate } from '../../domain/access';
import { EuroSetup } from './EuroSetup';
import { GroupsView } from './GroupsView';

interface Props {
  eventId: string;
  state: GameState;
  dispatch: Dispatch<Action>;
  onTeam: (teamId: string) => void;
  ask: Ask;
  /** Єврокубки: що просить нижня панель — матчі поточного етапу чи загальну таблицю. */
  euroView: { table: boolean; n: number };
  /** Користувач сам обрав етап — панель знову показує «Матчі». */
  onMatches: () => void;
}

const ENTRIES = 'entries';
/** Вкладка фіналу: вирішальний матч і гра за третє місце. */
const FINAL = 'final';

/** Турнір збірних або єврокубок: етапи від відбору до фіналу. */
export function EventScreen({ eventId, state, dispatch, onTeam, ask, euroView, onMatches }: Props) {
  const def = eventDef(eventId);
  const event = eventOf(state, eventId);
  const isEuro = def.kind === 'euro';
  /** null — показуємо етап, який зараз треба грати. */
  const [selected, setSelected] = useState<string | null>(null);
  const [ceremony, setCeremony] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  /** Після масової дії показуємо етап, на якому турнір зупинився. */
  const jump = (op: EventOp) => {
    dispatch({ type: 'event', id: eventId, op });
    setSelected(null);
  };

  useEffect(() => {
    if (euroView.n) setSelected(euroView.table ? 'l' : null);
  }, [euroView.n]);

  const { uefa, fifa, events } = state;
  // Рейтинг рахується з матчів, тому не перебудовуємо його на кожен рендер.
  const rating = useMemo(() => seedRating({ ...state, uefa, fifa, events }, def), [uefa, fifa, events, def]);

  const stages = def.stages.filter((s) => isStageUsed(event, s));
  const started = Object.keys(event.stages).length > 0;
  const sizes = event.entries && entrySizes(def, event.entries);
  const ready = !sizes || (event.entries!.main.length === sizes.main && event.entries!.qualifying.length === sizes.qualifying);
  const next = stages.find((s) => !isStageDone(event.stages[s.id]) && !s.thirdPlaceOf) ?? stages.find((s) => s.id === def.finalStage)!;
  /** Окрема вкладка «Фінал» є лише там, де фінал — останній раунд сітки 'ko'. */
  const finalTab = def.finalStage === 'ko' ? FINAL : def.finalStage;
  const currentId = selected ?? (isEuro && !started ? ENTRIES : next.id === 'third' ? finalTab : next.id);
  const current = stages.find((s) => s.id === (currentId === FINAL ? def.finalStage : currentId));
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
  const stageView = (s: StageDef, atFinal = false) => {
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
    const key = `${event.edition}:${s.id}:${atFinal}`;
    return (
      <div className="space-y-3">
        {locked && <p className="text-center text-xs text-slate-400">🔒 Етап завершено: наступний жереб уже проведено. Щоб змінити рахунок, скасуйте його.</p>}
        {stage.kind === 'groups' ? (
          <GroupsView key={key} view={isEuro ? (euroView.table ? 'tables' : 'matches') : undefined} def={s} stage={stage} locked={locked} run={run} onTeam={onTeam} ask={ask} />
        ) : (
          <Bracket
            key={key}
            startAtFinal={atFinal}
            cup={stage.cup}
            cupId={s.id}
            name={s.name}
            stage={{ locked }}
            dispatch={(action) => run({ type: 'cup', stage: s.id, action })}
            ask={ask}
          />
        )}
      </div>
    );
  };

  // Дії з панелі лишають користувача на етапі, щоб результат було видно.
  const act = (op: EventOp, view: string = currentId) => {
    dispatch({ type: 'event', id: eventId, op });
    setSelected(view);
  };
  const draw = (stageId: string) => {
    act({ type: 'draw', stage: stageId }, stageId === 'third' ? finalTab : stageId);
    setCeremony(stageId);
  };
  // Головна дія стосується відкритого етапу, а якщо його зіграно — наступного.
  const target = current && !isStageDone(event.stages[current.id]) ? current : next;
  const view = target.id === 'third' ? finalTab : currentId === FINAL && target.id === def.finalStage ? FINAL : target.id;
  const source = waitingFor(state, eventId, target.id);
  const blocker = target.needs.map((id) => stages.find((s) => s.id === id)).find((s) => s && !isStageDone(event.stages[s.id]));
  // Коли головна кнопка веде на інший етап, називаємо його, щоб не було сюрпризів.
  const where = current && target.id !== current.id ? `: ${target.name}` : '';
  const main: { label: string; run: () => void; disabled?: boolean } = winner
    ? {
        label: `★ Новий розіграш ${editionLabel(def, event.edition + def.cycle)}`,
        run: () => ask(`Завершити розіграш ${editionLabel(def, event.edition)} і почати наступний? Підсумок піде в архів.`, () => jump({ type: 'newEdition' })),
      }
    : !ready
      ? { label: 'Оберіть учасників', disabled: true, run: () => {} }
      : event.stages[target.id]
        ? {
            label: where ? `⚡ Симулювати${where}` : '⚡ Симулювати етап',
            run: () =>
              act(event.stages[target.id].kind === 'cup' ? { type: 'cup', stage: target.id, action: { type: 'cupAutoAll', cupId: target.id } } : { type: 'autoStage', stage: target.id }, view),
          }
        : source
          ? { label: '⚡ Зіграти відбір і провести жереб', run: () => act({ type: 'drawAfter', stage: target.id }, view) }
          : blocker
            ? { label: `‹ Спершу: ${blocker.name}`, run: () => setSelected(blocker.id) }
            : {
                label: where
                  ? `🔀 Жереб${where}`
                  : target.section === 'qualifying'
                    ? '🔀 Провести жереб відбору'
                    : target.id === 'ko'
                      ? '🏆 Сформувати сітку'
                      : '🔀 Провести жереб',
                disabled: !canDraw(target),
                run: () => draw(target.id),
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

  // Вкладки етапів: відбори з кількома зонами — однією вкладкою зі списком усередині.
  const finalsStages = stages.filter((s) => s.section === 'finals' && !s.thirdPlaceOf);
  const dot = (list: StageDef[]) => (list.every((s) => isStageDone(event.stages[s.id])) ? 'bg-green-500' : list.some((s) => event.stages[s.id]) ? 'bg-amber-400' : 'bg-slate-600');
  const tabs: { id: string; label: string; dot: string; active: boolean }[] = [
    ...(isEuro ? [{ id: ENTRIES, label: 'Учасники', dot: ready ? 'bg-green-500' : 'bg-slate-600', active: currentId === ENTRIES }] : []),
    ...(qualifying.length > 2
      ? [{ id: (qualifying.find((s) => !isStageDone(event.stages[s.id])) ?? qualifying[0]).id, label: 'Відбір', dot: dot(qualifying), active: current?.section === 'qualifying' }]
      : qualifying.map((s) => ({ id: s.id, label: s.name === 'Кваліфікація' ? 'Відбір' : s.name, dot: dot([s]), active: currentId === s.id }))),
    ...finalsStages.map((s) => ({ id: s.id, label: s.name, dot: dot([s]), active: currentId === s.id })),
    ...(def.finalStage === 'ko' ? [{ id: FINAL, label: 'Фінал', dot: winner ? 'bg-green-500' : 'bg-slate-600', active: currentId === FINAL }] : []),
  ];

  const fill = () => {
    const apply = () => jump({ type: 'fillByRating' });
    if (started) ask('Взяти учасників за рейтингом? Зіграний відбір буде стерто.', apply);
    else apply();
  };
  const reset = (s: StageDef) => {
    const later = dependentStages(def, s.id).filter((id) => event.stages[id]);
    const names = later.map((id) => `«${def.stages.find((x) => x.id === id)!.name}»`).join(', ');
    ask(`Скинути етап «${s.name}»?${names ? ` Разом із ним скасуються: ${names}.` : ''}`, [
      { label: 'Лише результати', run: () => act({ type: 'clearStage', stage: s.id }) },
      { label: 'Жереб і результати', run: () => act({ type: 'undraw', stage: s.id }) },
    ]);
  };
  const addQualifying = () =>
    ask(
      'Увімкнути кваліфікацію (1Q–PO) у всіх трьох єврокубках? Їхні жереби й результати поточного сезону зітруться, навіть якщо кубок уже дограно; учасників буде взято за підсумками ліг.',
      () => jump({ type: 'enableQualifying' }),
    );
  const noQualifying = isEuro && event.entries && !event.entries.withQualifying;
  const extra = [
    !qualified && !winner && ready && { icon: '⚡', label: 'Увесь відбір', run: () => act({ type: 'autoQualifying' }) },
    !isEuro && !event.field && !qualified && { icon: '🏅', label: 'За рейтингом', run: fill },
    !winner && !allDone && ready && { icon: '⏩', label: 'Увесь турнір', run: () => act({ type: 'autoAll' }, currentId === ENTRIES ? finalTab : currentId) },
    current && event.stages[current.id] && !current.thirdPlaceOf && { icon: '↩', label: 'Скинути етап', run: () => reset(current) },
    (started || event.field) && { icon: '↻', label: 'Заново', run: () => ask('Почати турнір заново? Жереб і результати буде стерто.', () => jump({ type: 'reset' })) },
    noQualifying && !winner && { icon: '🧩', label: 'Грати з кваліфікацією 1Q–PO', run: addQualifying },
  ].filter((x) => !!x);

  return (
    <div className="space-y-3">
      <Celebration id={`${eventId}:${event.edition}`} winner={winner} title={`${def.name} ${editionLabel(def, event.edition)}`} />
      {ceremony && balls.length > 0 && <DrawCeremony title={`Жереб · ${def.stages.find((s) => s.id === ceremony)!.name}`} balls={balls} onClose={() => setCeremony(null)} />}
      <div className="mx-auto max-w-md space-y-2">
        <div className="flex gap-1" role="tablist" aria-label="Етапи турніру">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={t.active}
              onClick={() => {
                setSelected(t.id);
                onMatches();
              }}
              className={`flex min-h-14 min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-1 rounded-lg border px-0.5 text-[11px] leading-tight font-semibold active:scale-95 ${t.active ? 'border-emerald-400 bg-emerald-700 text-white' : 'border-slate-700 bg-slate-800 text-slate-300'}`}
            >
              <span className={`size-2 rounded-full ${t.dot}`} />
              <span className="line-clamp-2 max-w-full text-center break-words hyphens-auto">{t.label}</span>
            </button>
          ))}
        </div>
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
        <div className="flex gap-1">
          <button type="button" className="btn btn-primary min-w-0 flex-1" disabled={main.disabled} onClick={main.run}>
            {main.label}
          </button>
          {extra.length > 0 && (
            <button type="button" className="btn w-12 !px-0 text-xl" aria-expanded={more} aria-label="Інші дії" onClick={() => setMore(!more)}>
              ⋯
            </button>
          )}
        </div>
        {source && !winner && ready && !event.stages[target.id] && (
          <p className="card p-3 text-xs text-slate-300">
            Спершу треба зіграти: <b>{source}</b>. Клуби, що там вибудуть, переходять сюди. Зіграйте самі або натисніть кнопку вище — решта цього турніру лишиться незіграною.
          </p>
        )}
        {more && (
          <div className="card divide-y divide-slate-800 p-1">
            {extra.map((x) => (
              <button
                key={x.label}
                type="button"
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold active:bg-slate-700"
                onClick={() => {
                  setMore(false);
                  x.run();
                }}
              >
                <span aria-hidden="true">{x.icon}</span>
                {x.label}
              </button>
            ))}
          </div>
        )}

        {current?.section === 'qualifying' && qualifying.length > 2 && (
          <select className="field w-full font-semibold" aria-label="Зона відбору" value={currentId} onChange={(e) => setSelected(e.target.value)}>
            {qualifying.map((s) => (
              <option key={s.id} value={s.id}>
                {isStageDone(event.stages[s.id]) ? '🟢' : event.stages[s.id] ? '🟡' : '⚪'} {s.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {current ? (
        <div key={currentId} className="fade-in space-y-3">
          {stageView(current, currentId === FINAL)}
          {currentId === finalTab && stages.filter((s) => s.thirdPlaceOf && event.stages[s.id]).map((s) => (
            <div key={s.id} className="space-y-2">
              <h2 className="text-center text-sm font-bold text-slate-300">{s.name}</h2>
              {stageView(s)}
            </div>
          ))}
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
