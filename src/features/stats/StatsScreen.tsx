import type { GameState } from '../../domain/types';
import { CountriesView } from './CountriesView';
import { H2HView } from './H2HView';
import { TeamsView } from './TeamsView';

export interface StatsSelection {
  view: 'teams' | 'h2h' | 'countries';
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
      <div className="segmented grid-cols-3">
        <button type="button" aria-pressed={selection.view === 'teams'} onClick={() => onSelect({ ...selection, view: 'teams' })}>
          Усі команди
        </button>
        <button type="button" aria-pressed={selection.view === 'h2h'} onClick={() => onSelect({ ...selection, view: 'h2h' })}>
          H2H
        </button>
        <button type="button" aria-pressed={selection.view === 'countries'} onClick={() => onSelect({ ...selection, view: 'countries' })}>
          Країни
        </button>
      </div>
      {selection.view === 'teams' ? (
        <TeamsView state={state} onTeam={onTeam} />
      ) : selection.view === 'countries' ? (
        <CountriesView state={state} />
      ) : (
        <H2HView state={state} a={selection.a} b={selection.b} onChange={(a, b) => onSelect({ view: 'h2h', a, b })} />
      )}
    </div>
  );
}
