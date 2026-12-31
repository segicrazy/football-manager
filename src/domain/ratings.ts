// Рейтинг ФІФА (формула Ело, чинна з 2018 року) та клубний коефіцієнт УЄФА (система 2024–2027).
import { LAST_REAL_YEAR } from '../data/coefficients';
import { clubs, nations } from '../data';
import { EVENTS, eventDef } from '../data/events';
import { winnerOf } from './cup';
import { isGroupsDone, stageGames, stageTables, type StageDef } from './event';
import type { EventState, GameState, RatedGame } from './types';

const round2 = (x: number) => Math.round(x * 100) / 100;

/** Очікуваний результат: 1 / (10^(−dr/600) + 1), dr — різниця балів. */
export const expectedResult = (own: number, rival: number) => 1 / (10 ** (-(own - rival) / 600) + 1);

/**
 * Зміна балів обох команд: I × (W − We).
 * W: 1 — перемога, 0.5 — нічия, 0 — поразка; серія пенальті в одноматчевій парі: 0.75 переможцю, 0.5 переможеному.
 * noLoss: у плей-оф фінальних турнірів за поразку бали не знімають.
 */
export function fifaDelta(
  home: number,
  away: number,
  importance: number,
  score: { homeGoals: number; awayGoals: number; homePens: number | null; awayPens: number | null },
  noLoss = false,
): [number, number] {
  const result = (own: number, rival: number, ownPens: number | null, rivalPens: number | null) => {
    if (own !== rival) return own > rival ? 1 : 0;
    return ownPens !== null && rivalPens !== null && ownPens > rivalPens ? 0.75 : 0.5;
  };
  const delta = (w: number, we: number) => {
    const change = round2(importance * (w - we));
    return noLoss ? Math.max(0, change) : change;
  };
  const { homeGoals: h, awayGoals: a, homePens: hp, awayPens: ap } = score;
  return [
    delta(result(h, a, hp, ap), expectedResult(home, away)),
    delta(result(a, h, ap, hp), expectedResult(away, home)),
  ];
}

/** Рейтинг починається з нуля й складається лише з матчів, зіграних у застосунку. */
export const fifaPoints = (state: Pick<GameState, 'fifa'>, id: string): number => state.fifa.points[id] ?? 0;

interface CountedGame {
  key: string;
  homeId: string;
  awayId: string;
  sign: string;
  importance: number;
  noLoss: boolean;
  homeGoals: number;
  awayGoals: number;
  homePens: number | null;
  awayPens: number | null;
}

/** Зіграні матчі турніру збірних у порядку етапів і турів. */
function countedGames(event: EventState): CountedGame[] {
  return eventDef(event.id).stages.flatMap((def: StageDef) => {
    const stage = event.stages[def.id];
    if (!stage || !def.importance) return [];
    return stageGames(stage).map((g) => ({
      ...g,
      key: `${def.id}:${g.key}`,
      sign: `${g.homeGoals}-${g.awayGoals}-${g.homePens ?? ''}-${g.awayPens ?? ''}`,
      importance: def.importance!(g.ties),
      noLoss: def.section === 'finals' && stage.kind === 'cup',
    }));
  });
}

/**
 * Узгоджує рейтинг із результатами турніру: бали стертих і змінених матчів повертаються,
 * нові матчі зараховуються за поточними балами команд.
 */
export function syncFifa(event: EventState, points: Record<string, number>): { event: EventState; points: Record<string, number> } {
  const games = countedGames(event);
  const current = new Map(games.map((g) => [g.key, g]));
  const next = { ...points };
  const rated: Record<string, RatedGame> = {};
  let changed = false;
  const of = (id: string) => next[id] ?? 0;
  /** Нижче нуля бали не опускаються; повертає зміну, яку справді застосовано. */
  const add = (id: string, delta: number) => {
    const before = of(id);
    next[id] = Math.max(0, round2(before + delta));
    return round2(next[id] - before);
  };

  const refunds: RatedGame[] = [];
  for (const [key, old] of Object.entries(event.rated)) {
    const g = current.get(key);
    if (g && g.homeId === old[0] && g.awayId === old[1] && g.sign === old[4]) rated[key] = old;
    else refunds.push(old);
  }
  // Повертаємо у зворотному порядку, щоб обмеження нулем не спотворювало бали.
  for (const old of refunds.reverse()) {
    add(old[0], -old[2]);
    add(old[1], -old[3]);
    changed = true;
  }
  for (const g of games) {
    if (rated[g.key]) continue;
    const [home, away] = fifaDelta(of(g.homeId), of(g.awayId), g.importance, g, g.noLoss);
    rated[g.key] = [g.homeId, g.awayId, add(g.homeId, home), add(g.awayId, away), g.sign];
    changed = true;
  }
  return changed ? { event: { ...event, rated }, points: next } : { event, points };
}

/**
 * Бонуси єврокубків: за вихід в основний етап, за місце в загальній таблиці (25–36 — нуль),
 * за кожен раунд від 1/8. minimum і out — гарантовані бали ЛЄ та ЛК з регламенту.
 */
const UEFA_RULES: Record<string, { entry: number; place: (rank: number) => number; round: number; minimum: number; out: number[] }> = {
  // Місця: 0.5 за кожну сходинку від 24-ї до 1-ї (до 12).
  ucl: { entry: 6, place: (r) => Math.max(0, 25 - r) * 0.5, round: 1.5, minimum: 0, out: [] },
  // 0.25 за сходинку (до 6).
  uel: { entry: 0, place: (r) => Math.max(0, 25 - r) * 0.25, round: 1, minimum: 3, out: [] },
  // 0.125 за місця 24–9 і 0.25 за 8–1 (до 4); вибулі у відборі ЛК мають фіксовані бали.
  uecl: { entry: 0, place: (r) => Math.min(16, Math.max(0, 25 - r)) * 0.125 + Math.max(0, 9 - r) * 0.25, round: 0.5, minimum: 2.5, out: [1, 1.5, 2, 2.5] },
};

/** Бали клубів за один розіграш єврокубка: перемога — 2, нічия — 1, далі бонуси. */
export function euroPoints(event: EventState, forCountry = false): Record<string, number> {
  const rules = UEFA_RULES[event.id];
  const points: Record<string, number> = {};
  if (!rules) return points;
  const add = (id: string, value: number) => {
    points[id] = (points[id] ?? 0) + value;
  };
  const results = (home: string, away: string, h: number, a: number) => {
    add(home, h > a ? 2 : h === a ? 1 : 0);
    add(away, a > h ? 2 : h === a ? 1 : 0);
  };

  const { q: qualifying, l: league, ko } = event.stages;
  // У коефіцієнт країни йдуть і матчі кваліфікації (за половину), а клубні мінімуми — ні.
  if (qualifying?.kind === 'cup' && forCountry) {
    stageGames(qualifying).forEach((g) => {
      add(g.homeId, g.homeGoals > g.awayGoals ? 1 : g.homeGoals === g.awayGoals ? 0.5 : 0);
      add(g.awayId, g.awayGoals > g.homeGoals ? 1 : g.homeGoals === g.awayGoals ? 0.5 : 0);
    });
  } else if (qualifying?.kind === 'cup' && rules.out.length) {
    qualifying.cup.rounds.forEach((ties, r) =>
      ties.forEach((t) => {
        const winner = winnerOf(t);
        if (winner) add(winner === t.homeId ? t.awayId! : t.homeId!, rules.out[r]);
      }),
    );
  }
  if (league?.kind === 'groups') {
    // Бонус за сам вихід нараховується одразу після жеребу.
    if (rules.entry) league.groups.flat().forEach((id) => add(id, rules.entry));
    stageGames(league).forEach((g) => results(g.homeId, g.awayId, g.homeGoals, g.awayGoals));
    if (isGroupsDone(league)) {
      stageTables(league, 'goals')[0].forEach((row, i) => {
        // Мінімум стосується балів за матчі, бонус за участь сюди не входить.
        const earned = (points[row.teamId] ?? 0) - rules.entry;
        points[row.teamId] = rules.entry + Math.max(earned, forCountry ? 0 : rules.minimum) + rules.place(i + 1);
      });
    }
  }
  if (ko?.kind === 'cup') {
    ko.cup.rounds.forEach((ties, r) => {
      // За стикові матчі (раунд 0) бонусу немає — лише за вихід в 1/8 і кожен наступний раунд.
      if (r === 0) return;
      ties.forEach((t) => [t.homeId, t.awayId].forEach((id) => id && add(id, rules.round)));
    });
    // Самі матчі рахуються всі, разом зі стиковими.
    stageGames(ko).forEach((g) => results(g.homeId, g.awayId, g.homeGoals, g.awayGoals));
  }
  return points;
}

const EURO_IDS = EVENTS.filter((e) => e.kind === 'euro').map((e) => e.id);

/** Сезон, яким закінчується п'ятирічне вікно коефіцієнта. */
export const uefaYear = (state: GameState): number =>
  Math.max(LAST_REAL_YEAR + 1, ...EURO_IDS.flatMap((id) => (state.events[id] ? [state.events[id].edition] : [])));

/** Бали клубу за сезон — лише зароблені в застосунку. */
export function uefaSeasons(state: GameState): Record<string, number>[] {
  const last = uefaYear(state);
  return Array.from({ length: 5 }, (_, i) => {
    const year = last - 4 + i;
    const sum: Record<string, number> = { ...state.uefa.seasons[year] };
    for (const eventId of EURO_IDS) {
      const event = state.events[eventId];
      if (event?.edition !== year) continue;
      for (const [id, value] of Object.entries(euroPoints(event))) sum[id] = (sum[id] ?? 0) + value;
    }
    return sum;
  });
}

/** Коефіцієнт — сума за п'ять останніх сезонів. */
export function uefaTotals(state: GameState): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const season of uefaSeasons(state)) {
    for (const [id, value] of Object.entries(season)) totals[id] = (totals[id] ?? 0) + value;
  }
  return totals;
}

export interface RankingRow {
  teamId: string;
  rank: number;
  points: number;
  /** Додатне — піднялась, від'ємне — опустилась. */
  move: number;
  /** Зміна балів за останній перерахунок. */
  change: number;
}

function ranking(ids: string[], points: (id: string) => number, before: ((id: string) => number) | null, strength: (id: string) => number): RankingRow[] {
  const order = (of: (id: string) => number) =>
    [...ids].sort((a, b) => of(b) - of(a) || strength(b) - strength(a) || a.localeCompare(b));
  const old = before && new Map(order(before).map((id, i) => [id, i + 1]));
  return order(points).map((teamId, i) => ({
    teamId,
    rank: i + 1,
    points: points(teamId),
    move: old ? old.get(teamId)! - (i + 1) : 0,
    change: before ? round2(points(teamId) - before(teamId)) : 0,
  }));
}

const strengthById = new Map([...clubs, ...nations].map((t) => [t.id, t.strength]));
const strengthOf = (id: string) => strengthById.get(id) ?? 0;

export function fifaRanking(state: GameState): RankingRow[] {
  const { before } = state.fifa;
  return ranking(
    nations.map((t) => t.id),
    (id) => fifaPoints(state, id),
    before && ((id) => before[id] ?? 0),
    strengthOf,
  );
}

/** Версія правил у знімку «до»: знімок за старими правилами з новими балами не порівнюється. */
export const SNAPSHOT_RULES = 2;

export function uefaRanking(state: GameState): RankingRow[] {
  const totals = uefaTotals(state);
  const before = state.uefa.rules === SNAPSHOT_RULES ? state.uefa.before : null;
  return ranking(
    clubs.map((t) => t.id),
    (id) => totals[id] ?? 0,
    before && ((id) => before[id] ?? 0),
    strengthOf,
  );
}
