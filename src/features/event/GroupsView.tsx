import { useState } from 'react';
import type { Ask } from '../../components/ask';
import { MatchCard } from '../../components/MatchCard';
import { getTeam } from '../../data';
import { teamForms } from '../../domain/standings';
import { featuredMatch } from '../../domain/review';
import { StandingsTable, ZoneLegend } from '../../components/StandingsTable';
import { isGroupsDone, stageRounds, stageTables, type StageDef } from '../../domain/event';
import type { GroupsStage } from '../../domain/types';
import type { EventOp } from '../../state/events';

interface Props {
  def: StageDef;
  stage: GroupsStage;
  locked: boolean;
  run: (op: EventOp) => void;
  onTeam: (teamId: string) => void;
  ask: Ask;
}

const groupName = (i: number) => `Група ${'ABCDEFGHIJKL'[i]}`;

/** Груповий етап або загальна таблиця: тури, матчі, таблиці. */
export function GroupsView({ def, stage, locked, run, onTeam, ask }: Props) {
  const [view, setView] = useState<'matches' | 'tables'>('matches');
  const [group, setGroup] = useState(-1);
  const many = stage.groups.length > 1;
  const rounds = stageRounds(stage);
  const { round } = stage;
  const tables = stageTables(stage, def.tiebreak);
  const shown = stage.groups.map((ids, i) => ({ ids: new Set(ids), i })).filter(({ i }) => group < 0 || group === i);
  const roundMatches = stage.matches.filter((m) => m.round === round);
  const inRound = shown.map(({ ids, i }) => ({ i, matches: roundMatches.filter((m) => ids.has(m.homeId)) }));
  const unscored = roundMatches.filter((m) => m.homeGoals === null && m.awayGoals === null);
  const featured = featuredMatch(roundMatches, (id) => getTeam(id).strength);
  const go = (value: number) => run({ type: 'setRound', stage: def.id, round: value });

  return (
    <div className="space-y-2">
      {!locked && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn" disabled={!unscored.length} onClick={() => run({ type: 'autoScore', stage: def.id, ids: unscored.map((m) => m.id) })}>
            🎲 Авто-тур
          </button>
          <button type="button" className="btn" disabled={isGroupsDone(stage)} onClick={() => run({ type: 'autoStage', stage: def.id })}>
            ⏩ Дограти етап
          </button>
        </div>
      )}

      <div className="segmented grid-cols-2 lg:hidden">
        <button type="button" aria-pressed={view === 'matches'} onClick={() => setView('matches')}>
          Матчі
        </button>
        <button type="button" aria-pressed={view === 'tables'} onClick={() => setView('tables')}>
          {many ? 'Таблиці' : 'Таблиця'}
        </button>
      </div>

      {many && (
        <div className="flex gap-1 overflow-x-auto [scrollbar-width:none]" aria-label="Група">
          {[-1, ...stage.groups.keys()].map((i) => (
            <button
              key={i}
              type="button"
              aria-pressed={group === i}
              onClick={() => setGroup(i)}
              className={`h-10 min-w-10 shrink-0 rounded-md px-2.5 text-sm font-semibold ${group === i ? 'bg-emerald-700 text-white' : 'bg-slate-800 text-slate-300'}`}
            >
              {i < 0 ? 'Усі' : 'ABCDEFGHIJKL'[i]}
            </button>
          ))}
        </div>
      )}

      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-5">
        <div className={`space-y-2 ${view === 'matches' ? '' : 'hidden lg:block'}`}>
          <div className="flex items-center gap-2">
            <button type="button" className="btn size-11 !p-0 text-xl" onClick={() => go(round - 1)} disabled={round <= 1} aria-label="Попередній тур">
              ‹
            </button>
            <select className="field h-11 min-w-0 flex-1 text-center font-bold" value={round} onChange={(e) => go(Number(e.target.value))} aria-label="Тур">
              {Array.from({ length: rounds }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  Тур {i + 1} з {rounds}
                </option>
              ))}
            </select>
            <button type="button" className="btn size-11 !p-0 text-xl" onClick={() => go(round + 1)} disabled={round >= rounds} aria-label="Наступний тур">
              ›
            </button>
          </div>
          {inRound.map(({ i, matches }) =>
            matches.length ? (
              <section key={i} className="card overflow-hidden" aria-label={many ? groupName(i) : 'Матчі туру'}>
                {many && <h3 className="bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-300">{groupName(i)}</h3>}
                <ul className="divide-y divide-slate-800">
                  {matches.map((m) => (
                    <MatchCard
                      key={m.id}
                      match={m}
                      featured={m.id === featured}
                      locked={locked}
                      onScore={(side, goals) => run({ type: 'score', stage: def.id, id: m.id, side, goals })}
                      onAuto={() => run({ type: 'autoScore', stage: def.id, ids: [m.id] })}
                      onClear={() => run({ type: 'clearScore', stage: def.id, id: m.id })}
                    />
                  ))}
                </ul>
              </section>
            ) : null,
          )}
          {!locked && unscored.length < roundMatches.length && (
            <button
              type="button"
              className="btn w-full !text-rose-300"
              onClick={() => ask(`Стерти всі рахунки туру ${round}?`, () => run({ type: 'clearRound', stage: def.id, round }))}
            >
              🧹 Стерти рахунки туру
            </button>
          )}
        </div>

        <div className={`min-w-0 space-y-2 ${view === 'tables' ? '' : 'hidden lg:block'}`}>
          {shown.map(({ i }) => (
            <StandingsTable
              forms={teamForms(stage.matches)}
              key={i}
              rows={tables[i]}
              zones={def.zones}
              title={many ? groupName(i) : undefined}
              legend={false}
              onTeam={onTeam}
            />
          ))}
          {def.zones && <ZoneLegend zones={def.zones} />}
        </div>
      </div>
    </div>
  );
}
