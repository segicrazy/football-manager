import { useEffect, useReducer, useRef, useState } from 'react';
import { reducer, type Action } from './reducer';
import type { GameState } from '../domain/types';
import { dailySnapshot, snapshot, storeState, type Loaded } from './save';

/** Окрема дія записується одразу; серія швидких — не частіше, ніж раз на стільки мілісекунд. */
const SAVE_INTERVAL = 400;

const MASS: Partial<Record<Action['type'], string>> = {
  simulateAll: 'Симуляцію проведено',
  advanceWeek: 'Тиждень зіграно',
  newEuropeanSeason: 'Новий сезон почато',
  newSeason: 'Новий сезон почато',
  clearRound: 'Тур очищено',
  clearLeague: 'Сезон ліги скинуто',
  rewindLeague: 'Лігу повернуто назад',
  deleteSeason: 'Сезон видалено',
  generateSchedule: 'Календар складено',
  drawRound: 'Жеребкування проведено',
  cupAutoAll: 'Кубок зіграно',
  cupAutoRound: 'Раунд зіграно',
  cupDraw: 'Жеребкування проведено',
  cupClearRound: 'Раунд очищено',
  cupReset: 'Кубок очищено',
  resetCustom: 'Турнір почато заново',
  deleteCustom: 'Турнір видалено',
};

const EVENT_MASS: Record<string, string> = {
  autoAll: 'Турнір зіграно',
  autoQualifying: 'Відбір зіграно',
  autoStage: 'Етап зіграно',
  autoScore: 'Матчі зіграно',
  clearRound: 'Рахунки стерто',
  clearStage: 'Етап скинуто',
  undraw: 'Жереб скасовано',
  reset: 'Турнір почато заново',
  newEdition: 'Почато новий розіграш',
  enableQualifying: 'Кваліфікацію ввімкнено',
  drawAfter: 'Відбір зіграно, жереб проведено',
};

/** Підпис дії, яку варто вміти скасувати; дрібні правки повертати немає сенсу. */
function undoLabel(action: Action): string | null {
  if (action.type === 'autoScore') return action.ids.length > 1 ? 'Тур зіграно' : null;
  if (action.type !== 'event') return MASS[action.type] ?? null;
  const { op } = action;
  if (op.type === 'autoScore') return op.ids.length > 1 ? 'Тур зіграно' : null;
  if (op.type === 'cup') return undoLabel(op.action);
  return EVENT_MASS[op.type] ?? null;
}

/** Дії, перед якими робиться автокопія. */
const RISKY: Partial<Record<Action['type'], string>> = {
  newSeason: 'Перед новим сезоном',
  newEuropeanSeason: 'Перед новим сезоном єврокубків',
  finishCareerSeason: 'Перед підсумком сезону кар\'єри',
  simulateAll: 'Перед симуляцією',
  clearLeague: 'Перед скиданням ліги',
  rewindLeague: 'Перед поверненням ліги назад',
  deleteSeason: 'Перед видаленням сезону',
  resetCustom: 'Перед скиданням турніру',
  deleteCustom: 'Перед видаленням турніру',
  load: 'Перед імпортом чи відновленням',
};

const riskyLabel = (action: Action): string | null =>
  action.type !== 'event'
    ? (RISKY[action.type] ?? null)
    : action.op.type === 'newEdition' || action.op.type === 'newEuroSeason'
      ? 'Перед новим розіграшем'
      : action.op.type === 'reset'
        ? 'Перед скиданням турніру'
        : null;

export function useGame(loaded: Loaded) {
  const [state, apply] = useReducer(reducer, loaded.state);
  const [saveFailed, setSaveFailed] = useState(false);

  const latest = useRef(state);
  const saved = useRef<typeof state | null>(null);
  const savedAt = useRef(0);
  latest.current = state;

  /** Стан перед масовою дією: поки нічого іншого не змінено, її можна скасувати. */
  const [undo, setUndo] = useState<{ before: GameState; after: GameState | null; label: string } | null>(null);
  const dispatch = useRef((action: Action) => {
    const risky = riskyLabel(action);
    if (risky && loaded.indexed) void snapshot(latest.current, risky);
    const label = undoLabel(action);
    if (label) setUndo((u) => ({ before: u && !u.after ? u.before : latest.current, after: null, label }));
    apply(action);
  }).current;

  useEffect(() => {
    if (loaded.indexed) void dailySnapshot(latest.current).catch(() => {});
  }, [loaded.indexed]);

  useEffect(() => {
    if (!undo) return;
    if (!undo.after) setUndo(state === undo.before ? null : { ...undo, after: state });
    else if (state !== undo.after) setUndo(null);
  }, [state, undo]);

  useEffect(() => {
    if (!undo?.after) return;
    const timer = setTimeout(() => setUndo(null), 3000);
    // Тап деінде теж ховає повідомлення.
    const away = (e: PointerEvent) => {
      if (!(e.target instanceof Element && e.target.closest('[data-undo]'))) setUndo(null);
    };
    document.addEventListener('pointerdown', away);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('pointerdown', away);
    };
  }, [undo]);

  useEffect(() => {
    const timer = setTimeout(() => {
      saved.current = state;
      savedAt.current = Date.now();
      void storeState(state, loaded.indexed).then((ok) => {
        if (saved.current === state) setSaveFailed(!ok);
      });
    }, Math.max(0, savedAt.current + SAVE_INTERVAL - Date.now()));
    return () => clearTimeout(timer);
  }, [state, loaded.indexed]);

  // Застосунок згортають або закривають — незаписане зберігаємо одразу.
  useEffect(() => {
    const flush = (event: Event) => {
      const stillVisible = event.type === 'visibilitychange' && document.visibilityState !== 'hidden';
      if (stillVisible || saved.current === latest.current) return;
      saved.current = latest.current;
      void storeState(latest.current, loaded.indexed);
    };
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('pagehide', flush);
    };
  }, [loaded.indexed]);

  const revert = () => {
    if (undo) apply({ type: 'load', state: undo.before });
    setUndo(null);
  };

  const dismissUndo = () => setUndo(null);

  return { state, season: state.seasons[state.activeLeagueId], dispatch, saveFailed, undoLabel: undo?.after ? undo.label : null, revert, dismissUndo };
}
