// Турнір на виліт довільного розміру. Переможець пари i у сітці проходить у пару floor(i/2)
// наступного раунду (пари можна переставити вручну). У кубках із жеребом кожен раунд тягнуть заново.
// У будь-якому раунді можуть приєднуватися нові команди (entrants).
import { shuffle, type Rng } from './random';
import type { Cup, Tie } from './types';

export type ScoreField = 'homeGoals' | 'awayGoals' | 'homePens' | 'awayPens' | 'homeGoals2' | 'awayGoals2';

export function emptyTie(homeId: string | null = null, awayId: string | null = null, legs?: 1 | 2): Tie {
  const tie: Tie = { homeId, awayId, homeGoals: null, awayGoals: null, homePens: null, awayPens: null };
  return legs === 2 ? { ...tie, legs: 2, homeGoals2: null, awayGoals2: null } : tie;
}

export interface CupRoundSpec {
  name: string;
  size: number;
  entrants?: string[];
  legs?: 1 | 2;
}

export function createCup(specs: CupRoundSpec[], redraw = false): Cup {
  return {
    rounds: specs.map((s) => Array.from({ length: s.size }, () => emptyTie(null, null, s.legs))),
    entrants: specs.map((s) => [...(s.entrants ?? [])]),
    names: specs.map((s) => s.name),
    redraw,
  };
}

/** Назва раунду звичайної сітки за кількістю пар. */
export const stageName = (ties: number) => (ties === 1 ? 'Фінал' : `1/${ties} фіналу`);

/**
 * Сітка для будь-якої кількості команд (2..64). Якщо це не степінь двійки, перший раунд —
 * кваліфікаційний, а решта команд проходить далі автоматично. Перші раунди вже жеребковані.
 */
export function createBracket(teamIds: readonly string[], legs: 1 | 2 = 1, rng: Rng = Math.random): Cup {
  const ids = shuffle(teamIds, rng);
  let main = 1;
  while (main * 2 <= ids.length) main *= 2;
  const extra = ids.length - main;

  const specs: CupRoundSpec[] = [];
  if (extra) specs.push({ name: 'Кваліфікація', size: extra, entrants: ids.slice(0, 2 * extra), legs });
  for (let size = main / 2; size >= 1; size /= 2) specs.push({ name: stageName(size), size, legs });
  const first = extra ? 1 : 0;
  specs[first].entrants = ids.slice(2 * extra);

  const cup = createCup(specs);
  const fill = (round: number, list: (string | null)[]) => {
    cup.rounds[round] = cup.rounds[round].map((_, i) => emptyTie(list[2 * i] ?? null, list[2 * i + 1] ?? null, legs));
  };
  fill(0, cup.entrants[0]);
  // Команди з проходом стають після місць, які займуть переможці кваліфікації.
  if (extra) fill(1, [...Array<null>(extra).fill(null), ...cup.entrants[1]]);
  return cup;
}

export const finalRound = (cup: Cup) => cup.rounds.length - 1;

const firstLegDone = (t: Tie) => t.homeGoals !== null && t.awayGoals !== null;

/** Сумарний рахунок; null, доки не введені всі матчі протистояння. */
export function aggregate(t: Tie): [number, number] | null {
  if (!firstLegDone(t)) return null;
  if (t.legs !== 2) return [t.homeGoals!, t.awayGoals!];
  if (t.homeGoals2 == null || t.awayGoals2 == null) return null;
  return [t.homeGoals! + t.homeGoals2, t.awayGoals! + t.awayGoals2];
}

export const isDraw = (t: Tie) => {
  const total = aggregate(t);
  return total !== null && total[0] === total[1];
};

export const hasScore = (t: Tie) => [t.homeGoals, t.awayGoals, t.homeGoals2, t.awayGoals2].some((g) => g != null);

export function winnerOf(t: Tie): string | null {
  const total = aggregate(t);
  if (!t.homeId || !t.awayId || !total) return null;
  if (total[0] !== total[1]) return total[0] > total[1] ? t.homeId : t.awayId;
  if (t.homePens === null || t.awayPens === null || t.homePens === t.awayPens) return null;
  return t.homePens > t.awayPens ? t.homeId : t.awayId;
}

/** null, доки нема переможця, а також для відборів, де останній раунд — це кілька пар. */
export const cupWinner = (cup: Cup) => {
  const last = cup.rounds[finalRound(cup)];
  return last.length === 1 ? winnerOf(last[0]) : null;
};

/** Чи визначено всіх переможців останнього раунду. */
export const isCupDone = (cup: Cup) => cup.rounds[finalRound(cup)].every((t) => winnerOf(t) !== null);

/** Переможений у фіналі; null, доки фінал не зіграний. */
export function cupRunnerUp(cup: Cup): string | null {
  const final = cup.rounds[finalRound(cup)][0];
  const winner = winnerOf(final);
  return winner && (winner === final.homeId ? final.awayId : final.homeId);
}

/** Кількість матчів у парах раунду можна змінити, доки ні в ньому, ні далі немає рахунків. */
export const canSetLegs = (cup: Cup, round: number) => !cup.rounds.slice(round).some((ties) => ties.some(hasScore));

export function setLegs(cup: Cup, round: number, legs: 1 | 2): Cup {
  if (!canSetLegs(cup, round)) return cup;
  const ties = cup.rounds[round].map((t) => emptyTie(t.homeId, t.awayId, legs));
  return { ...cup, rounds: cup.rounds.map((old, r) => (r === round ? ties : old)) };
}

const isId = (id: string | null): id is string => id !== null;

/** Хто може грати в раунді: переможці попереднього та нові учасники. */
export function roundPool(cup: Cup, round: number): string[] {
  const winners = round === 0 ? [] : cup.rounds[round - 1].map(winnerOf).filter(isId);
  return [...winners, ...cup.entrants[round]];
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
    // Обмін місцями в одноматчевій парі розвертає рахунок.
    if (tie.legs !== 2 && homeId && awayId && homeId === tie.awayId && awayId === tie.homeId) {
      return {
        homeId,
        awayId,
        homeGoals: tie.awayGoals,
        awayGoals: tie.homeGoals,
        homePens: tie.awayPens,
        awayPens: tie.homePens,
      };
    }
    return emptyTie(homeId, awayId, tie.legs);
  });
}

/** Переносить зміни переможців у наступні раунди, зберігаючи ручну розстановку. */
function propagate(prev: Cup, next: Cup): Cup {
  const rounds = [...next.rounds];
  const result = { ...next, rounds };
  for (let r = 1; r < rounds.length; r++) {
    const before = prev.rounds[r - 1].map(winnerOf);
    const after = rounds[r - 1].map(winnerOf);
    const pool = new Set(roundPool(result, r));
    const positions = positionsOf(rounds[r]);

    // Новий переможець займає місце попереднього переможця тієї ж пари.
    before.forEach((old, i) => {
      if (old === after[i] || old === null) return;
      const p = positions.indexOf(old);
      if (p >= 0) positions[p] = after[i] && !positions.includes(after[i]) ? after[i] : null;
    });
    for (let p = 0; p < positions.length; p++) {
      if (positions[p] !== null && !pool.has(positions[p]!)) positions[p] = null;
    }
    if (!next.redraw) {
      after.forEach((id, i) => {
        if (id === null || positions.includes(id)) return;
        const target = next.slots?.[r]?.[i] ?? i;
        const seat = positions[target] === null ? target : positions.indexOf(null);
        if (seat >= 0) positions[seat] = id;
      });
    }

    rounds[r] = withPositions(rounds[r], positions);
  }
  return result;
}

const replaceRound = (cup: Cup, round: number, ties: Tie[]): Cup =>
  propagate(cup, { ...cup, rounds: cup.rounds.map((old, r) => (r === round ? ties : old)) });

/** Увесь кубок без результатів: від фіналу до першого раунду. Пари жеребів наступних раундів теж зникають. */
export function resetCup(cup: Cup): Cup {
  let next = cup;
  for (let r = cup.rounds.length - 1; r >= 0; r--) next = clearRound(next, r, r > 0 && next.redraw);
  return next;
}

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

export const canDraw = (cup: Cup, round: number) =>
  roundPool(cup, round).length === 2 * cup.rounds[round].length &&
  !cup.rounds.slice(round + 1).some((ties) => ties.some(hasScore));

/** Випадкове жеребкування раунду; доступне, коли відомі всі учасники. */
export function drawCupRound(cup: Cup, round: number, rng: Rng = Math.random): Cup {
  if (!canDraw(cup, round)) return cup;
  let pool = shuffle(roundPool(cup, round), rng);
  if (cup.paths) {
    const own = new Set(cup.paths);
    const first = pool.filter((id) => id !== null && own.has(id));
    const rest = pool.filter((id) => id === null || !own.has(id));
    // Непарний залишок одного шляху грає з кимось із іншого.
    if (first.length % 2) rest.unshift(first.pop()!);
    pool = [...first, ...rest];
  }
  const ties = cup.rounds[round].map((t, i) => emptyTie(pool[2 * i], pool[2 * i + 1], t.legs));
  return replaceRound(cup, round, ties);
}

/** Чи можна очистити раунд: пізніші раунди не повинні мати рахунків. */
export const canClearRound = (cup: Cup, round: number) =>
  !cup.rounds.slice(round + 1).some((ties) => ties.some(hasScore)) &&
  cup.rounds[round].some((t) => hasScore(t) || t.homeId !== null || t.awayId !== null);

/**
 * Стирає рахунки раунду. З removePairs — ще й пари: у першому раунді та кубках із жеребом вони
 * лишаються порожніми, у сітці повертаються до порядку переможців.
 */
export function clearRound(cup: Cup, round: number, removePairs: boolean): Cup {
  if (!canClearRound(cup, round)) return cup;
  const ties = cup.rounds[round].map((t) =>
    removePairs ? emptyTie(null, null, t.legs) : emptyTie(t.homeId, t.awayId, t.legs),
  );
  return replaceRound(cup, round, ties);
}
