import { useEffect, useReducer, useState } from 'react';
import { reducer } from './reducer';
import { loadState, storeState } from './save';

export function useGame() {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    setSaveFailed(!storeState(state));
  }, [state]);

  return { state, season: state.seasons[state.activeLeagueId], dispatch, saveFailed };
}
