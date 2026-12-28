// Автоматичні рахунки кубкових пар.
import * as cups from './cup';
import { generatePenalties } from './simulate';
import type { Cup, Tie } from './types';

export type RandomScore = (homeId: string, awayId: string, neutral?: boolean, edge?: number) => [number, number];

/** Авто-рахунок пари (двоматчевої — обох матчів); одноматчевий фінал — на нейтральному полі. */
export function autoScoreTie(cup: Cup, round: number, slot: number, randomScore: RandomScore): Cup {
  const tie = cup.rounds[round][slot];
  const { homeId, awayId } = tie;
  if (!homeId || !awayId) return cup;
  const neutral = tie.legs !== 2 && round === cups.finalRound(cup);
  const [homeGoals, awayGoals] = randomScore(homeId, awayId, neutral);
  const patch: Partial<Tie> = { homeGoals, awayGoals, homePens: null, awayPens: null };
  if (tie.legs === 2) [patch.awayGoals2, patch.homeGoals2] = randomScore(awayId, homeId);
  return cups.setScore(cup, round, slot, patch);
}

/** Дописує лише порожні матчі протистояння. */
function completeTie(cup: Cup, round: number, slot: number, randomScore: RandomScore): Cup {
  const tie = cup.rounds[round][slot];
  if (!tie.homeId || !tie.awayId) return cup;
  if (!cups.hasScore(tie)) return autoScoreTie(cup, round, slot, randomScore);
  const patch: Partial<Tie> = {};
  if (tie.homeGoals === null || tie.awayGoals === null) {
    const [home, away] = randomScore(tie.homeId, tie.awayId);
    patch.homeGoals = tie.homeGoals ?? home;
    patch.awayGoals = tie.awayGoals ?? away;
  }
  if (tie.legs === 2 && (tie.homeGoals2 == null || tie.awayGoals2 == null)) {
    const [away, home] = randomScore(tie.awayId, tie.homeId);
    patch.homeGoals2 = tie.homeGoals2 ?? home;
    patch.awayGoals2 = tie.awayGoals2 ?? away;
  }
  return Object.keys(patch).length ? cups.setScore(cup, round, slot, patch) : cup;
}

export function autoPensTie(cup: Cup, round: number, slot: number): Cup {
  if (!cups.isDraw(cup.rounds[round][slot])) return cup;
  const [homePens, awayPens] = generatePenalties();
  return cups.setScore(cup, round, slot, { homePens, awayPens });
}

/** Дограє раунд: за потреби жеребкує порожній, дописує рахунки й пенальті; введене вручну не чіпає. */
export function autoRound(cup: Cup, round: number, randomScore: RandomScore): Cup {
  const empty = cup.rounds[round].every((t) => t.homeId === null && t.awayId === null);
  let next = empty ? cups.drawCupRound(cup, round) : cup;
  for (let slot = 0; slot < cup.rounds[round].length; slot++) {
    next = completeTie(next, round, slot, randomScore);
    const tie = next.rounds[round][slot];
    if (tie.homePens === null && tie.awayPens === null) next = autoPensTie(next, round, slot);
  }
  return next;
}

export const autoAll = (cup: Cup, randomScore: RandomScore): Cup =>
  cup.rounds.reduce((next, _, round) => autoRound(next, round, randomScore), cup);
