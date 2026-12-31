import { useMemo, type Dispatch } from 'react';
import type { Ask } from '../../components/ask';
import { MatchCard } from '../../components/MatchCard';
import { TeamCrest } from '../../components/TeamCrest';
import { getTeam } from '../../data';
import { EVENTS } from '../../data/events';
import { nationInvitations, reputationOf } from '../../domain/career';
import { editionLabel, eventGames, eventWinner } from '../../domain/event';
import { honours } from '../../domain/honours';
import type { GameState } from '../../domain/types';
import { eventOf } from '../../state/events';
import type { Action } from '../../state/reducer';

interface Props {
  state: GameState;
  dispatch: Dispatch<Action>;
  ask: Ask;
  onTeam: (teamId: string) => void;
  onEvent: (eventId: string) => void;
}

/** Турніри збірних, де грає nation: наступний матч і підсумок. */
function tournaments(state: GameState, nation: string) {
  return EVENTS.filter((e) => e.kind === 'national').map((def) => {
    const event = eventOf(state, def.id);
    const stages = def.stages.flatMap((s) => (event.stages[s.id] ? [{ def: s, stage: event.stages[s.id] }] : []));
    let next = null;
    let inCup = false;
    for (const { def: s, stage } of stages) {
      if (stage.kind === 'groups') {
        const match = stage.matches.filter((m) => (m.homeId === nation || m.awayId === nation) && (m.homeGoals === null || m.awayGoals === null)).sort((a, b) => a.round - b.round)[0];
        next ??= match ? { stage: s.id, name: `${s.name}, тур ${match.round}`, match } : null;
      } else inCup ||= stage.cup.rounds.flat().some((t) => (t.homeId === nation || t.awayId === nation) && t.homeGoals === null);
    }
    const involved = stages.some(({ stage }) => (stage.kind === 'groups' ? stage.groups.flat().includes(nation) : stage.cup.rounds.flat().some((t) => t.homeId === nation || t.awayId === nation)));
    return { def, event, next, inCup, involved, winner: eventWinner(def, event), started: stages.length > 0 };
  });
}

export function NationPanel({ state, dispatch, ask, onTeam, onEvent }: Props) {
  const career = state.career!;
  const nation = career.nationId;
  const record = useMemo(() => {
    if (!nation) return null;
    const games = [...state.eventHistory.filter((s) => eventOf(state, s.eventId) && s.games.some((g) => g.competition === 'national')).flatMap((s) => s.games), ...EVENTS.filter((e) => e.kind === 'national').flatMap((e) => eventGames(e, eventOf(state, e.id)))];
    const total = [0, 0, 0];
    for (const g of games) {
      if (g.homeId !== nation && g.awayId !== nation) continue;
      const diff = (g.homeGoals - g.awayGoals) * (g.homeId === nation ? 1 : -1);
      total[diff > 0 ? 0 : diff === 0 ? 1 : 2]++;
    }
    return { total, titles: honours(state).filter((h) => h.teamId === nation).length };
  }, [state, nation]);

  if (!nation) {
    const offers = nationInvitations(reputationOf(career), career.year);
    return (
      <section className="card space-y-1.5 p-3" aria-label="Збірна">
        <h2 className="text-sm font-bold">Збірна паралельно з клубом</h2>
        {offers.length === 0 && <p className="text-xs text-slate-400">Федерації поки не цікавляться: потрібна репутація від 20.</p>}
        {offers.map((id) => (
          <button key={id} type="button" className="btn min-h-11 w-full !justify-start" onClick={() => ask(`Очолити збірну «${getTeam(id).name}»?`, () => dispatch({ type: 'coachNation', teamId: id }))}>
            <TeamCrest team={getTeam(id)} size={22} />
            <span className="min-w-0 flex-1 truncate text-left">{getTeam(id).name}</span>
            <span className="text-xs font-normal text-slate-400">{getTeam(id).strength}</span>
          </button>
        ))}
      </section>
    );
  }

  const team = getTeam(nation);
  const list = tournaments(state, nation);
  // Спершу турніри, де збірна вже грає, далі — ще не розіграні.
  const shown = [...list.filter((t) => t.involved), ...list.filter((t) => !t.started)];
  return (
    <section className="card space-y-2 p-3" aria-label="Збірна">
      <button type="button" className="flex w-full items-center gap-2 text-left" onClick={() => onTeam(nation)}>
        <TeamCrest team={team} size={32} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{team.name}</span>
          <span className="block text-xs text-slate-400">
            В / Н / П: {record!.total.join(' / ')} · трофеї: {record!.titles}
          </span>
        </span>
      </button>
      {shown.map(({ def, event, next, inCup, winner, started }) => (
        <div key={def.id} className="space-y-1 border-t border-slate-800 pt-1.5">
          <button type="button" className="flex min-h-10 w-full items-center gap-2 text-left text-sm" onClick={() => onEvent(def.id)}>
            <span className="min-w-0 flex-1 truncate font-semibold">
              {def.name} {editionLabel(def, event.edition)}
            </span>
            <span className="text-xs text-slate-400">{winner ? (winner === nation ? '🏆 перемога' : 'завершено') : !started ? 'провести жереб ›' : inCup ? 'плей-оф ›' : 'відкрити ›'}</span>
          </button>
          {next && (
            <>
              <p className="text-xs text-slate-400">{next.name}</p>
              <ul className="card">
                <MatchCard
                  match={next.match}
                  onScore={(side, goals) => dispatch({ type: 'event', id: def.id, op: { type: 'score', stage: next.stage, id: next.match.id, side, goals } })}
                  onAuto={() => dispatch({ type: 'event', id: def.id, op: { type: 'autoScore', stage: next.stage, ids: [next.match.id] } })}
                  onClear={() => dispatch({ type: 'event', id: def.id, op: { type: 'clearScore', stage: next.stage, id: next.match.id } })}
                />
              </ul>
            </>
          )}
        </div>
      ))}
      <button type="button" className="link-btn !text-rose-300" onClick={() => ask(`Залишити збірну «${team.name}»?`, () => dispatch({ type: 'coachNation', teamId: null }))}>
        Залишити збірну
      </button>
    </section>
  );
}
