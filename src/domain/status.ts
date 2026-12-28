// «Світлофор» турнірів: не розпочато, триває (з коротким прогресом) чи завершено.
import { getLeague, getTeam } from '../data';
import { countryOf } from '../data/countries';
import { cupWinner } from './cup';
import { eventWinner, isStageDone, type EventDef } from './event';
import { firstUnfinishedRound, isLeagueComplete, seasonLeague, superCupTie, seasonTable } from './season';
import { firstStageRounds, leagueRounds } from './split';
import { winnerOf } from './cup';
import type { Cup, EventState, Season } from './types';

export interface Status {
  phase: 'idle' | 'live' | 'done';
  text: string;
}

const idle: Status = { phase: 'idle', text: 'Не розпочато' };
const played = (x: { homeGoals: number | null }) => x.homeGoals !== null;

export function leagueStatus(season: Season | undefined): Status {
  if (!season || !season.matches.some(played)) return idle;
  const league = seasonLeague(season);
  if (isLeagueComplete(league, season)) return { phase: 'done', text: getTeam(seasonTable(league, season)[0].teamId).name };
  const total = Math.max(leagueRounds(league), ...season.matches.map((m) => m.round));
  const round = firstUnfinishedRound(season.teamIds.length, season.matches, total, firstStageRounds(league));
  return { phase: 'live', text: `Тур ${round}/${total}` };
}

export function cupStatus(cup: Cup | undefined): Status {
  if (!cup || !cup.rounds.some((r) => r.some(played))) return idle;
  const winner = cupWinner(cup);
  if (winner) return { phase: 'done', text: getTeam(winner).name };
  const current = cup.rounds.findIndex((r) => r.some((t) => !winnerOf(t)));
  return { phase: 'live', text: cup.names[current] ?? 'Триває' };
}

export function superCupStatus(season: Season | undefined, leagueId: string): Status {
  if (!season) return idle;
  const def = countryOf(leagueId).superCup;
  if (def?.format === 'four') return cupStatus(season.cups[def.id]);
  const tie = superCupTie(season, seasonTable(seasonLeague(season), season));
  const winner = tie && winnerOf(tie);
  return winner ? { phase: 'done', text: getTeam(winner).name } : idle;
}

export function eventStatus(def: EventDef, event: EventState): Status {
  const winner = eventWinner(def, event);
  if (winner) return { phase: 'done', text: getTeam(winner).name };
  const stages = def.stages.filter((s) => event.stages[s.id]);
  const started = stages.some((s) => {
    const stage = event.stages[s.id];
    return stage.kind === 'groups' ? stage.matches.some(played) : stage.cup.rounds.some((r) => r.some(played));
  });
  if (!started) return idle;
  const active = stages.findLast((s) => !isStageDone(event.stages[s.id])) ?? stages.at(-1)!;
  return { phase: 'live', text: active.name };
}

/** Статус країни: завершено, коли дограні і чемпіонат, і головний кубок. */
export function countryStatus(season: Season | undefined, leagueId: string): Status {
  const league = leagueStatus(season);
  const cup = cupStatus(season?.cups[countryOf(leagueId).cups[0].id]);
  if (league.phase === 'done' && cup.phase === 'done') return league;
  if (league.phase === 'idle' && cup.phase === 'idle') return idle;
  return { phase: 'live', text: league.phase === 'live' ? league.text : league.phase === 'done' ? 'Триває кубок' : `${getLeague(leagueId).name}: триває` };
}
