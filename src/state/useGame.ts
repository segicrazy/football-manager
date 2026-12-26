import { useEffect, useReducer, useState } from 'react';
import { reducer } from './reducer';
import { storeState, type Loaded } from './save';

export function useGame(loaded: Loaded) {
  const [state, dispatch] = useReducer(reducer, loaded.state);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let outdated = false;
    void storeState(state, loaded.indexed).then((ok) => {
      if (!outdated) setSaveFailed(!ok);
    });
    return () => {
      outdated = true;
    };
  }, [state, loaded.indexed]);

  return { state, season: state.seasons[state.activeLeagueId], dispatch, saveFailed };
}
