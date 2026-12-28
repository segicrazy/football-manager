import { useMemo, useState, type Dispatch } from 'react';
import type { Ask } from '../../components/ask';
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
}

const ENTRIES = 'entries';

/** Турнір збірних або єврокубок: етапи від відбору до фіналу. */
export function EventScreen({ eventId, state, dispatch, onTeam, ask }: Props) {
  const def = eventDef(eventId);
  const event = eventOf(state, eventId);
  const isEuro = def.kind === 'euro';
  /** null — показуємо етап, який зараз треба грати. */
  const [selected, setSelected] = useState<string | null>(null);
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
  const status = (s: StageDef) => (isStageDone(event.stages[s.id]) ? '✓' : event.stages[s.id] ? '▶' : canDraw(s) ? '○' : '🔒');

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
        <div className="card mx-auto max-w-md space-y-3 p-5 text-center">
          <p className="text-sm text-slate-400">
            {!ready
              ? 'Спершу оберіть усіх учасників.'
              : s.thirdPlaceOf
                ? "Пара з'явиться, щойно будуть зіграні обидва півфінали."
                : source && isStageUsed(event, s)
                  ? `Спершу дограйте: ${source}. Звідти сюди спускаються клуби.`
                  : waiting.length
                  ? `Спершу дограйте: ${waiting.map((x) => x.name).join(', ')}.`
                  : 'Учасники відомі — можна проводити жеребкування.'}
          </p>
          {!s.thirdPlaceOf && (
            <button type="button" className="btn btn-primary w-full" disabled={!canDraw(s)} onClick={() => run({ type: 'draw', stage: s.id })}>
              {s.id === 'ko' ? '🏆 Сформувати сітку' : '🔀 Провести жереб'}
            </button>
          )}
        </div>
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
            className="btn btn-primary mx-auto flex w-full max-w-md"
            onClick={() => {
              setSelected(next.id);
              window.scrollTo({ top: 0 });
            }}
          >
            Далі: {next.name} ›
          </button>
        )}
        {!s.thirdPlaceOf && (
          <button type="button" className="btn mx-auto flex w-full max-w-md !text-rose-300" onClick={() => undraw(s)}>
            ↩ Скасувати жереб етапу
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <div className="mx-auto max-w-md space-y-3">
        <p className="text-center text-xs text-slate-400">{def.format}</p>
        {winner && (
          <button type="button" className="card flex w-full items-center gap-3 p-3 text-left" onClick={() => onTeam(winner)}>
            <span className="text-2xl">🏆</span>
            <TeamCrest team={getTeam(winner)} size={40} />
            <span className="min-w-0">
              <span className="block font-bold">{getTeam(winner).name}</span>
              <span className="block text-xs text-slate-400">
                Переможець {editionLabel(def, event.edition)}
                {runnerUp && ` · фіналіст: ${getTeam(runnerUp).name}`}
              </span>
            </span>
          </button>
        )}

        {!isEuro && !event.field && !qualified && (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-primary" onClick={() => jump({ type: 'autoQualifying' })}>
              ⚡ Провести відбір
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                const fill = () => jump({ type: 'fillByRating' });
                if (started) ask('Взяти учасників за рейтингом? Зіграний відбір буде стерто, а бали за нього — повернуто.', fill);
                else fill();
              }}
            >
              🏅 Швидко заповнити
            </button>
            <p className="col-span-2 text-center text-xs text-slate-400">
              «Провести відбір» автоматично дограє всі відбіркові матчі, «Швидко заповнити» бере учасників за рейтингом ФІФА. Або грайте відбір вручну нижче.
            </p>
          </div>
        )}
        {event.field && <p className="text-center text-xs text-slate-400">Учасників узято за рейтингом ФІФА, відбір пропущено.</p>}

        <select className="field w-full font-semibold" aria-label="Етап" value={currentId} onChange={(e) => setSelected(e.target.value)}>
          {isEuro && <option value={ENTRIES}>Учасники</option>}
          {(['qualifying', 'finals'] as const).map((section) => {
            const list = stages.filter((s) => s.section === section);
            return (
              list.length > 0 && (
                <optgroup key={section} label={section === 'qualifying' ? (isEuro ? 'Кваліфікація' : 'Відбір') : isEuro ? 'Турнір' : 'Фінальний турнір'}>
                  {list.map((s) => (
                    <option key={s.id} value={s.id}>
                      {status(s)} {s.name}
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
          <button type="button" className="btn btn-primary sticky bottom-20 w-full lg:bottom-3" disabled={!ready || !!waitingFor(state, eventId, stages[0].id)} onClick={() => jump({ type: 'draw', stage: stages[0].id })}>
            🔀 Провести жереб
          </button>
          {waitingFor(state, eventId, stages[0].id) && (
            <p className="text-center text-xs text-slate-400">Спершу дограйте: {waitingFor(state, eventId, stages[0].id)} — або натисніть «Дограти весь турнір».</p>
          )}
        </div>
      )}

      <div className="mx-auto grid max-w-md gap-2 border-t border-slate-800 pt-3">
        <button type="button" className="btn" disabled={allDone || !ready} onClick={() => jump({ type: 'autoAll' })}>
          ⏩ Дограти весь турнір
        </button>
        {winner && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              ask(`Завершити розіграш ${editionLabel(def, event.edition)} і почати наступний? Підсумок піде в архів, бали рейтингу збережуться.`, () =>
                jump({ type: 'newEdition' }),
              )
            }
          >
            ★ Новий розіграш · {editionLabel(def, event.edition + def.cycle)}
          </button>
        )}
        {(started || event.field) && (
          <button
            type="button"
            className="btn !text-rose-300"
            onClick={() => ask('Почати турнір заново? Жереб і результати буде стерто, а бали рейтингу за ці матчі — повернуто.', () => jump({ type: 'reset' }))}
          >
            ↻ Почати заново
          </button>
        )}
      </div>
    </div>
  );
}
