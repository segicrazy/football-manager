import type { GameState } from '../../domain/types';
import { H2HView } from './H2HView';
import { TeamsView } from './TeamsView';

export interface StatsSelection {
  view: 'teams' | 'h2h';
  a: string;
  b: string;
}

interface Props {
  state: GameState;
  selection: StatsSelection;
  onSelect: (selection: StatsSelection) => void;
  onTeam: (teamId: string) => void;
}

export function StatsScreen({ state, selection, onSelect, onTeam }: Props) {
  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <div className="segmented grid-cols-2">
        <button type="button" aria-pressed={selection.view === 'teams'} onClick={() => onSelect({ ...selection, view: 'teams' })}>
          Усі команди
        </button>
        <button type="button" aria-pressed={selection.view === 'h2h'} onClick={() => onSelect({ ...selection, view: 'h2h' })}>
          Протистояння (H2H)
        </button>
      </div>
      {selection.view === 'teams' ? (
        <TeamsView state={state} onTeam={onTeam} />
      ) : (
        <H2HView state={state} a={selection.a} b={selection.b} onChange={(a, b) => onSelect({ view: 'h2h', a, b })} />
      )}
    </div>
  );
}
