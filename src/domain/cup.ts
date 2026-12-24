// Кубок на 16 команд. Переможець пари i проходить у пару floor(i/2) наступного раунду,
// але пари наступних раундів можна переставити вручну.
import { shuffle, type Rng } from './random';
import type { Cup, Tie } from './types';

export const ROUND_SIZES = [8, 4, 2, 1];
export const ROUND_NAMES = ['1/8 фіналу', '1/4 фіналу', '1/2 фіналу', 'Фінал'];
export const FINAL = ROUND_SIZES.length - 1;

export type ScoreField = 'homeGoals' | 'awayGoals' | 'homePens' | 'awayPens';

export function emptyTie(homeId: string | null = null, awayId: string | null = null): Tie {
  return { homeId, awayId, homeGoals: null, awayGoals: null, homePens: null, awayPens: null };
}

export function createCup(): Cup {
  return { rounds: ROUND_SIZES.map((size) => Array.from({ length: size }, () => emptyTie())) };
}

export const isDraw = (t: Tie) => t.homeGoals !== null && t.homeGoals === t.awayGoals;
export const hasScore = (t: Tie) => t.homeGoals !== null || t.awayGoals !== null;

export function winnerOf(t: Tie): string | null {
  if (!t.homeId || !t.awayId || t.homeGoals === null || t.awayGoals === null) return null;
  if (t.homeGoals !== t.awayGoals) return t.homeGoals > t.awayGoals ? t.homeId : t.awayId;
  if (t.homePens === null || t.awayPens === null || t.homePens === t.awayPens) return null;
  return t.homePens > t.awayPens ? t.homeId : t.awayId;
}

export const cupWinner = (cup: Cup) => winnerOf(cup.rounds[FINAL][0]);

/** Хто може грати в раунді: у 1/8 — всі, далі — переможці попереднього. */
export function roundPool(cup: Cup, round: number, teamIds: readonly string[]): string[] {
  if (round === 0) return [...teamIds];
  return cup.rounds[round - 1].map(winnerOf).filter((id): id is string => id !== null);
}

/**
 * Пару заблоковано, якщо хтось із її учасників уже має рахунок у пізнішому раунді:
 * так правка не стирає мовчки наступні результати.
 */
export function isLocked(cup: Cup, round: number, slot: number): boolean {
  const { homeId, awayId } = cup.rounds[round][slot];
  return cup.rounds
    .slice(round + 1)
    .flat()
    .some((t) => hasScore(t) && [t.homeId, t.awayId].some((id) => id !== null && (id === homeId || id === awayId)));
}

const positionsOf = (ties: Tie[]) => ties.flatMap((t) => [t.homeId, t.awayId]);

/** Будує пари з нових позицій; рахунок лишається тільки там, де учасники ті самі. */
function withPositions(ties: Tie[], positions: (string | null)[]): Tie[] {
  return ties.map((tie, i) => {
    const homeId = positions[2 * i];
    const awayId = positions[2 * i + 1];
    if (homeId === tie.homeId && awayId === tie.awayId) return tie;
    if (homeId && awayId && homeId === tie.awayId && awayId === tie.homeId) {
      return {
        homeId,
        awayId,
        homeGoals: tie.awayGoals,
        awayGoals: tie.homeGoals,
        homePens: tie.awayPens,
        awayPens: tie.homePens,
      };
    }
    return emptyTie(homeId, awayId);
  });
}

/** Переносить зміни переможців у наступні раунди, зберігаючи ручну розстановку. */
function propagate(prev: Cup, next: Cup): Cup {
  const rounds = [...next.rounds];
  for (let r = 1; r < rounds.length; r++) {
    const before = prev.rounds[r - 1].map(winnerOf);
    const after = rounds[r - 1].map(winnerOf);
    const positions = positionsOf(rounds[r]);

    // Новий переможець займає місце попереднього переможця тієї ж пари.
    before.forEach((old, i) => {
      if (old === after[i] || old === null) return;
      const p = positions.indexOf(old);
      if (p >= 0) positions[p] = after[i] && !positions.includes(after[i]) ? after[i] : null;
    });
    for (let p = 0; p < positions.length; p++) {
      if (positions[p] !== null && !after.includes(positions[p])) positions[p] = null;
    }
    after.forEach((id, i) => {
      if (id === null || positions.includes(id)) return;
      positions[positions[i] === null ? i : positions.indexOf(null)] = id;
    });

    rounds[r] = withPositions(rounds[r], positions);
  }
  return { rounds };
}

const replaceRound = (cup: Cup, round: number, ties: Tie[]): Cup =>
  propagate(cup, { rounds: cup.rounds.map((old, r) => (r === round ? ties : old)) });

/** Ручна пара. Команда, яка вже стоїть в іншій парі раунду, міняється місцями. */
export function setPair(cup: Cup, round: number, slot: number, homeId: string | null, awayId: string | null): Cup {
  if (homeId !== null && homeId === awayId) return cup;
  const ties = cup.rounds[round];
  const positions = positionsOf(ties);
  [homeId, awayId].forEach((id, side) => {
    const target = 2 * slot + side;
    const current = id === null ? -1 : positions.indexOf(id);
    if (current >= 0 && current !== target) positions[current] = positions[target];
    positions[target] = id;
  });

  const next = withPositions(ties, positions);
  const touchesLocked = next.some((tie, i) => tie !== ties[i] && isLocked(cup, round, i));
  return touchesLocked ? cup : replaceRound(cup, round, next);
}

export function setScore(cup: Cup, round: number, slot: number, patch: Partial<Pick<Tie, ScoreField>>): Cup {
  const tie = cup.rounds[round][slot];
  if (!tie.homeId || !tie.awayId || isLocked(cup, round, slot)) return cup;
  const updated = { ...tie, ...patch };
  if (!isDraw(updated)) {
    updated.homePens = null;
    updated.awayPens = null;
  }
  return replaceRound(
    cup,
    round,
    cup.rounds[round].map((t, i) => (i === slot ? updated : t)),
  );
}

export const canDraw = (cup: Cup, round: number, teamIds: readonly string[]) =>
  roundPool(cup, round, teamIds).length === 2 * ROUND_SIZES[round] &&
  !cup.rounds.slice(round + 1).some((ties) => ties.some(hasScore));

/** Випадкове жеребкування раунду; доступне, коли відомі всі учасники. */
export function drawCupRound(cup: Cup, round: number, teamIds: readonly string[], rng: Rng = Math.random): Cup {
  if (!canDraw(cup, round, teamIds)) return cup;
  const pool = shuffle(roundPool(cup, round, teamIds), rng);
  const ties = Array.from({ length: ROUND_SIZES[round] }, (_, i) => emptyTie(pool[2 * i], pool[2 * i + 1]));
  return replaceRound(cup, round, ties);
}

/** Чи можна очистити раунд: пізніші раунди не повинні мати рахунків. */
export const canClearRound = (cup: Cup, round: number) =>
  !cup.rounds.slice(round + 1).some((ties) => ties.some(hasScore)) &&
  cup.rounds[round].some((t) => hasScore(t) || t.homeId !== null || t.awayId !== null);

/**
 * Стирає рахунки раунду. З removePairs — ще й пари: у 1/8 вони лишаються порожніми,
 * далі повертаються до порядку сітки за переможцями.
 */
export function clearRound(cup: Cup, round: number, removePairs: boolean): Cup {
  if (!canClearRound(cup, round)) return cup;
  const ties = cup.rounds[round].map((t) => (removePairs ? emptyTie() : emptyTie(t.homeId, t.awayId)));
  return replaceRound(cup, round, ties);
}
