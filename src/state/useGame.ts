import { useEffect, useReducer, useRef, useState } from 'react';
import { reducer } from './reducer';
import { storeState, type Loaded } from './save';

/** Окрема дія записується одразу; серія швидких — не частіше, ніж раз на стільки мілісекунд. */
const SAVE_INTERVAL = 400;

export function useGame(loaded: Loaded) {
  const [state, dispatch] = useReducer(reducer, loaded.state);
  const [saveFailed, setSaveFailed] = useState(false);

  const latest = useRef(state);
  const saved = useRef<typeof state | null>(null);
  const savedAt = useRef(0);
  latest.current = state;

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

  return { state, season: state.seasons[state.activeLeagueId], dispatch, saveFailed };
}
