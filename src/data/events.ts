// Описи турнірів збірних і єврокубків: етапи, жеребкування, шлях до фіналу.
import { createCup, emptyTie, stageName, winnerOf, type CupRoundSpec } from '../domain/cup';
import { assignThirds, drawGroups, drawLeaguePhase, seededPairs } from '../domain/draw';
import { rankPlaced, stageTables, toMatches, type DrawContext, type EventDef, type StageDef } from '../domain/event';
import { shuffle } from '../domain/random';
import { generateSchedule } from '../domain/schedule';
import type { Confederation, Cup, GroupsStage, Stage, Tiebreak, Zone, EventState } from '../domain/types';
import { nationId, nations } from './nations';
import { nationsLeague } from './nationsLeague';
import uefa from './uefa.json';
import { getTeam } from './index';

const LETTERS = 'ABCDEFGHIJKL';
const nat = (...codes: string[]) => codes.map(nationId);
const confOf = (id: string) => getTeam(id).confederation;

// ── Допоміжне: команди ──────────────────────────────────────────────────────

const byRating = (ctx: DrawContext, ids: readonly string[]) => [...ids].sort((a, b) => ctx.rating(b) - ctx.rating(a));

/** Збірні конфедерації від найсильнішої; відсторонені не грають. */
const members = (ctx: DrawContext, conf: Confederation, except: readonly string[] = []) =>
  byRating(
    ctx,
    nations.filter((t) => t.confederation === conf && !except.includes(t.id)).map((t) => t.id),
  );

const groupsOf = (ctx: DrawContext, id: string) => ctx.event.stages[id] as GroupsStage;
const cupOf = (ctx: DrawContext, id: string) => (ctx.event.stages[id] as { cup: Cup }).cup;

const place = (ctx: DrawContext, stageId: string, n: number, tiebreak?: Tiebreak) =>
  stageTables(groupsOf(ctx, stageId), tiebreak).map((t) => t[n - 1].teamId);

const places = (ctx: DrawContext, stageId: string, list: number[], tiebreak?: Tiebreak) =>
  list.flatMap((n) => place(ctx, stageId, n, tiebreak));

const ranked = (ctx: DrawContext, stageId: string, n: number, tiebreak?: Tiebreak) =>
  rankPlaced(groupsOf(ctx, stageId), n, tiebreak).map((r) => r.teamId);

const participants = (stage: Stage | undefined): string[] =>
  !stage ? [] : stage.kind === 'groups' ? stage.groups.flat() : stage.cup.entrants.flat();

/**
 * Збірні конфедерації, які не грали в етапі stageId. Саме так, а не за місцем у рейтингу:
 * між жеребами рейтинг змінюється, і команда могла б потрапити в обидва етапи.
 */
const idle = (ctx: DrawContext, conf: Confederation, stageId: string, except: readonly string[] = []) => {
  const busy = new Set(participants(ctx.event.stages[stageId]));
  return members(ctx, conf, except).filter((id) => !busy.has(id));
};

const winners = (ctx: DrawContext, stageId: string) => cupOf(ctx, stageId).rounds.at(-1)!.map((t) => winnerOf(t)!);

const losers = (ctx: DrawContext, stageId: string, round = -1) =>
  cupOf(ctx, stageId).rounds.at(round)!.map((t) => (winnerOf(t) === t.homeId ? t.awayId! : t.homeId!));

/** Дві путівки з групи; якщо в ній є господар фіналу, він проходить завжди, а з решти — лише краща команда. */
const topTwoWithHosts = (ctx: DrawContext, stageId: string, hosts: readonly string[]) =>
  stageTables(groupsOf(ctx, stageId)).flatMap((table) => {
    const ids = table.map((r) => r.teamId);
    const host = ids.find((id) => hosts.includes(id));
    return host ? [host, ids.find((id) => id !== host)!] : ids.slice(0, 2);
  });

// ── Допоміжне: етапи ────────────────────────────────────────────────────────

type Rule = (group: readonly string[], id: string) => boolean;

/** Не більше limit(конфедерація) команд однієї конфедерації в групі. */
const confLimit =
  (limit: (conf: Confederation | undefined) => number): Rule =>
  (group, id) =>
    group.filter((x) => confOf(x) === confOf(id)).length < limit(confOf(id));

const apart =
  (ids: readonly string[]): Rule =>
  (group, id) =>
    !ids.includes(id) || !group.some((x) => ids.includes(x));

/** Групи «кожен з кожним»; ids — від найсильнішої (кошики за посівом). */
function roundRobin(ctx: DrawContext, ids: readonly string[], count: number, legs: 1 | 2, rule?: Rule): Stage {
  const groups = drawGroups(ids, count, ctx.rng, rule);
  const matches = groups.flatMap((g) => generateSchedule(g, ctx.rng, legs));
  return { kind: 'groups', groups, matches, round: 1 };
}

/** Групи, де грають не всі з усіма: по одному супернику з кожного малого кошика. */
function partialGroups(ctx: DrawContext, ids: readonly string[], count: number, pots: number): Stage {
  const groups = drawGroups(ids, count, ctx.rng);
  const matches = groups.flatMap((g) => toMatches(drawLeaguePhase(g, pots, (id) => id, ctx.rng)));
  return { kind: 'groups', groups, matches, round: 1 };
}

interface TieRound {
  name: string;
  entrants?: string[];
  size: number;
  legs?: 1 | 2;
}

/** Відбір на виліт: перший раунд — із посівом, далі кожен раунд жеребкується заново. */
function knockoutQualifier(ctx: DrawContext, rounds: TieRound[]): Stage {
  const cup = createCup(rounds satisfies CupRoundSpec[], true);
  cup.rounds[0] = seededPairs(byRating(ctx, cup.entrants[0]), ctx.rng).map(([a, b]) => emptyTie(a, b, rounds[0].legs));
  return { kind: 'cup', cup };
}

/** Готова сітка: пари першого раунду відомі, переможці йдуть до фіналу за схемою. */
function bracketOf(pairs: [string, string][], names?: string[], legs?: 1 | 2): Stage {
  const specs: CupRoundSpec[] = [];
  for (let size = pairs.length; size >= 1; size /= 2) specs.push({ name: names?.[specs.length] ?? stageName(size), size, legs });
  specs[0].entrants = pairs.flat();
  const cup = createCup(specs);
  cup.rounds[0] = pairs.map(([a, b]) => emptyTie(a, b, legs));
  return { kind: 'cup', cup };
}

/**
 * Плей-оф після груп. '1E' — переможець групи E, '3ABC' — третє місце однієї з груп A, B, C:
 * треті команди розподіляються так, щоб усі дозволені варіанти виконались.
 */
function playoff(ctx: DrawContext, stageId: string, schema: [string, string][], tiebreak?: Tiebreak): Stage {
  const slots = schema.map(([, away]) => away).filter((s) => s[0] === '3');
  const thirds = slots.length ? rankPlaced(groupsOf(ctx, stageId), 3, tiebreak).slice(0, slots.length) : [];
  const assigned = assignThirds(
    slots.map((s) => s.slice(1)),
    thirds.map((t) => LETTERS[t.group]),
  );
  const tables = stageTables(groupsOf(ctx, stageId), tiebreak);
  const seat = (s: string) => {
    const letter = s[0] === '3' ? assigned[slots.indexOf(s)] : s[1];
    return tables[LETTERS.indexOf(letter)][Number(s[0]) - 1].teamId;
  };
  return bracketOf(schema.map(([home, away]) => [seat(home), seat(away)]));
}

const TOP_TWO_AND_THIRDS: Zone[] = [
  { id: 'champions', from: 1, to: 2, label: 'Плей-оф' },
  { id: 'playoff', from: 3, to: 3, label: 'Плей-оф для кращих третіх місць' },
];
const zone = (id: Zone['id'], from: number, to: number, label: string): Zone => ({ id, from, to, label });

const QUALIFIER = () => 25;
const FINALS = (ties: number) => (ties > 0 && ties <= 4 ? 40 : 35);

const qualifier = (stage: Omit<StageDef, 'section' | 'importance'>): StageDef => ({ ...stage, section: 'qualifying', importance: QUALIFIER });
const finals = (stage: Omit<StageDef, 'section' | 'importance'>): StageDef => ({
  ...stage,
  section: 'finals',
  importance: FINALS,
  neutral: true,
});
const thirdPlace = finals({ id: 'third', name: 'За 3-тє місце', needs: [], thirdPlaceOf: 'ko', draw: () => bracketOf([]) });

// ── Чемпіонат світу 2030 ────────────────────────────────────────────────────

const WC_HOSTS = nat('ESP', 'POR', 'MAR', 'ARG', 'URU', 'PAR');

/** Офіційна сітка на 48 команд (матчі 73–88) у порядку гілок. */
const WC_BRACKET: [string, string][] = [
  ['1E', '3ABCDF'], ['1I', '3CDFGH'], ['2A', '2B'], ['1F', '2C'],
  ['2K', '2L'], ['1H', '2J'], ['1D', '3BEFIJ'], ['1G', '3AEHIJ'],
  ['1C', '2F'], ['2E', '2I'], ['1A', '3CEFHI'], ['1L', '3EHIJK'],
  ['1J', '2H'], ['2D', '2G'], ['1B', '3EFGIJ'], ['1K', '3DEIJL'],
];

/** Кращі команди Ліги 1 без господарів, які вже у фіналі: [місце серед решти][група]. */
const uefaPlaces = (ctx: DrawContext) =>
  stageTables(groupsOf(ctx, 'uefa1'), 'goals').map((t) => t.map((r) => r.teamId).filter((id) => !WC_HOSTS.includes(id)));

/** Шість переможців стиків: п'ять кращих за місцем в основному раунді — на ЧС, шостий — у міжконтинентальні. */
const uefaPlayoff = (ctx: DrawContext) => {
  const order = [...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].flatMap((n) => ranked(ctx, 'uefa1', n, 'goals')), ...ranked(ctx, 'uefa2', 1)];
  return winners(ctx, 'uefa3').sort((a, b) => order.indexOf(a) - order.indexOf(b));
};

const wcQualified = (ctx: DrawContext): string[] => [
  ...WC_HOSTS,
  ...uefaPlaces(ctx).flatMap((g) => g.slice(0, 3)),
  ...uefaPlayoff(ctx).slice(0, 5),
  ...place(ctx, 'caf2', 1),
  ...places(ctx, 'afc3', [1, 2]),
  ...place(ctx, 'afc4', 1),
  ...places(ctx, 'ccf3', [1, 2]),
  ...places(ctx, 'cbl', [1, 2, 3], 'goals'),
  ...winners(ctx, 'ofc3'),
  ...winners(ctx, 'ic'),
];

const worldCup: EventDef = {
  id: 'world-cup',
  kind: 'national',
  name: 'Чемпіонат світу',
  icon: '🌍',
  format: '48 команд · 12 груп · плей-оф з 1/16',
  firstEdition: 2030,
  cycle: 4,
  finalStage: 'ko',
  fieldByRating: (ctx) => {
    const quota: [Confederation, number][] = [['UEFA', 14], ['CAF', 8], ['AFC', 8], ['CONCACAF', 6], ['CONMEBOL', 3], ['OFC', 1]];
    const direct = quota.flatMap(([conf, n]) => members(ctx, conf, WC_HOSTS).slice(0, n));
    const next = quota.flatMap(([conf, n]) => members(ctx, conf, WC_HOSTS).slice(n, n + 1));
    return [...WC_HOSTS, ...direct, ...byRating(ctx, next).slice(0, 2)];
  },
  stages: [
    qualifier({
      id: 'uefa1',
      name: 'Європа · Ліга 1',
      needs: [],
      tiebreak: 'goals',
      zones: [zone('champions', 1, 3, 'Чемпіонат світу'), zone('playoff', 4, 6, 'Стикові матчі')],
      // 6 малих кошиків по 2 — це по двоє суперників з кожного з трьох кошиків.
      draw: (ctx) => partialGroups(ctx, idle(ctx, 'UEFA', 'uefa2').slice(0, 36), 3, 6),
    }),
    qualifier({
      id: 'uefa2',
      name: 'Європа · Ліга 2',
      needs: [],
      zones: [zone('playoff', 1, 1, 'Стикові матчі')],
      // Решта Європи після 36 команд Ліги 1.
      draw: (ctx) => roundRobin(ctx, idle(ctx, 'UEFA', 'uefa1').slice(-(members(ctx, 'UEFA').length - 36)), 3, 1),
    }),
    qualifier({
      id: 'uefa3',
      name: 'Європа · стики',
      needs: ['uefa1', 'uefa2'],
      draw: (ctx) =>
        knockoutQualifier(ctx, [
          { name: 'Стикові матчі', size: 6, legs: 2, entrants: [...uefaPlaces(ctx).flatMap((g) => g.slice(3, 6)), ...place(ctx, 'uefa2', 1)] },
        ]),
    }),
    qualifier({
      id: 'caf1',
      name: 'Африка · 1-й раунд',
      needs: [],
      draw: (ctx) => knockoutQualifier(ctx, [{ name: '1-й раунд', size: 5, legs: 2, entrants: members(ctx, 'CAF', WC_HOSTS).slice(-10) }]),
    }),
    qualifier({
      id: 'caf2',
      name: 'Африка · групи',
      needs: ['caf1'],
      zones: [zone('champions', 1, 1, 'Чемпіонат світу'), zone('playoff', 2, 2, 'Стики: 4 кращі другі місця')],
      draw: (ctx) => roundRobin(ctx, byRating(ctx, [...idle(ctx, 'CAF', 'caf1', WC_HOSTS), ...winners(ctx, 'caf1')]), 8, 2),
    }),
    qualifier({
      id: 'caf3',
      name: 'Африка · стики',
      needs: ['caf2'],
      draw: (ctx) => knockoutQualifier(ctx, [{ name: 'Стикові матчі', size: 2, legs: 2, entrants: ranked(ctx, 'caf2', 2).slice(0, 4) }]),
    }),
    qualifier({
      id: 'afc1',
      name: 'Азія · 1-й раунд',
      needs: [],
      draw: (ctx) => knockoutQualifier(ctx, [{ name: '1-й раунд', size: 10, legs: 2, entrants: members(ctx, 'AFC').slice(-20) }]),
    }),
    qualifier({
      id: 'afc2',
      name: 'Азія · 2-й раунд',
      needs: ['afc1'],
      zones: [zone('qualification', 1, 2, '3-й раунд')],
      draw: (ctx) => roundRobin(ctx, byRating(ctx, [...idle(ctx, 'AFC', 'afc1'), ...winners(ctx, 'afc1')]), 9, 2),
    }),
    qualifier({
      id: 'afc3',
      name: 'Азія · 3-й раунд',
      needs: ['afc2'],
      zones: [zone('champions', 1, 2, 'Чемпіонат світу'), zone('playoff', 3, 4, '4-й раунд')],
      draw: (ctx) => roundRobin(ctx, byRating(ctx, places(ctx, 'afc2', [1, 2])), 3, 2),
    }),
    qualifier({
      id: 'afc4',
      name: 'Азія · 4-й раунд',
      needs: ['afc3'],
      zones: [zone('champions', 1, 1, 'Чемпіонат світу'), zone('playoff', 2, 2, '5-й раунд')],
      draw: (ctx) => roundRobin(ctx, byRating(ctx, places(ctx, 'afc3', [3, 4])), 2, 1),
    }),
    qualifier({
      id: 'afc5',
      name: 'Азія · 5-й раунд',
      needs: ['afc4'],
      draw: (ctx) => knockoutQualifier(ctx, [{ name: '5-й раунд', size: 1, legs: 2, entrants: place(ctx, 'afc4', 2) }]),
    }),
    qualifier({
      id: 'ccf1',
      name: 'Півн. Америка · 1-й раунд',
      needs: [],
      draw: (ctx) => knockoutQualifier(ctx, [{ name: '1-й раунд', size: 11, legs: 2, entrants: members(ctx, 'CONCACAF').slice(-22) }]),
    }),
    qualifier({
      id: 'ccf2',
      name: 'Півн. Америка · 2-й раунд',
      needs: ['ccf1'],
      zones: [zone('qualification', 1, 2, 'Фінальний раунд')],
      draw: (ctx) => roundRobin(ctx, byRating(ctx, [...idle(ctx, 'CONCACAF', 'ccf1'), ...winners(ctx, 'ccf1')]), 6, 2),
    }),
    qualifier({
      id: 'ccf3',
      name: 'Півн. Америка · фінальний раунд',
      needs: ['ccf2'],
      zones: [zone('champions', 1, 2, 'Чемпіонат світу'), zone('playoff', 3, 3, 'Стики: 2 кращі треті місця')],
      draw: (ctx) => roundRobin(ctx, byRating(ctx, places(ctx, 'ccf2', [1, 2])), 3, 2),
    }),
    qualifier({
      id: 'ccf4',
      name: 'Півн. Америка · стики',
      needs: ['ccf3'],
      draw: (ctx) => knockoutQualifier(ctx, [{ name: 'Стикові матчі', size: 1, legs: 2, entrants: ranked(ctx, 'ccf3', 3).slice(0, 2) }]),
    }),
    qualifier({
      id: 'cbl',
      name: 'Південна Америка',
      needs: [],
      tiebreak: 'goals',
      zones: [zone('champions', 1, 3, 'Чемпіонат світу'), zone('playoff', 4, 5, 'Міжконтинентальні стики')],
      draw: (ctx) => roundRobin(ctx, members(ctx, 'CONMEBOL', WC_HOSTS), 1, 2),
    }),
    qualifier({
      id: 'ofc1',
      name: 'Океанія · 1-й раунд',
      needs: [],
      draw: (ctx) =>
        knockoutQualifier(ctx, [
          { name: 'Півфінали', size: 2, entrants: members(ctx, 'OFC').slice(-4) },
          { name: 'Фінал', size: 1 },
        ]),
    }),
    qualifier({
      id: 'ofc2',
      name: 'Океанія · групи',
      needs: ['ofc1'],
      zones: [zone('qualification', 1, 2, 'Півфінали')],
      draw: (ctx) => roundRobin(ctx, byRating(ctx, [...idle(ctx, 'OFC', 'ofc1'), ...winners(ctx, 'ofc1')]), 2, 1),
    }),
    qualifier({
      id: 'ofc3',
      name: 'Океанія · плей-оф',
      needs: ['ofc2'],
      draw: (ctx) => playoff(ctx, 'ofc2', [['1A', '2B'], ['1B', '2A']]),
    }),
    qualifier({
      id: 'ic',
      name: 'Міжконтинентальні стики',
      needs: ['uefa3', 'caf3', 'afc5', 'ccf4', 'cbl', 'ofc3'],
      neutral: true,
      draw: (ctx) => {
        const ids = byRating(ctx, [
          uefaPlayoff(ctx)[5],
          ...winners(ctx, 'caf3'),
          ...winners(ctx, 'afc5'),
          ...winners(ctx, 'ccf4'),
          ...places(ctx, 'cbl', [4, 5], 'goals'),
          ...losers(ctx, 'ofc3'),
        ]);
        // Два шляхи по чотири команди: двоє кращих — у різних, команди однієї конфедерації — теж.
        const paths = drawGroups(ids, 2, ctx.rng, confLimit(() => 1));
        const stage = bracketOf(paths.flatMap(([a, b, c, d]): [string, string][] => [[a, d], [b, c]]), ['Півфінали', 'Фінали шляхів']) as { kind: 'cup'; cup: Cup };
        // Фінал не один: з кожного шляху на ЧС виходить свій переможець.
        const { rounds, entrants, names, redraw } = stage.cup;
        return { kind: 'cup', cup: { rounds: rounds.slice(0, 2), entrants: entrants.slice(0, 2), names: names.slice(0, 2), redraw } };
      },
    }),
    finals({
      id: 'groups',
      name: 'Груповий етап',
      needs: ['ic'],
      zones: TOP_TWO_AND_THIRDS,
      draw: (ctx) => {
        const ids = ctx.event.field ?? wcQualified(ctx);
        const hosts = byRating(ctx, WC_HOSTS);
        const seeds = [...hosts, ...byRating(ctx, ids.filter((id) => !hosts.includes(id)))];
        return roundRobin(ctx, seeds, 12, 1, confLimit((conf) => (conf === 'UEFA' ? 2 : 1)));
      },
    }),
    finals({ id: 'ko', name: 'Плей-оф', needs: ['groups'], draw: (ctx) => playoff(ctx, 'groups', WC_BRACKET) }),
    thirdPlace,
  ],
};

// ── Чемпіонат Європи 2028 ───────────────────────────────────────────────────

const EURO_HOSTS = nat('ENG', 'SCO', 'WAL', 'IRL');

/** Прямі путівки: 12 переможців і 8 кращих других місць; ще до двох — кращим у групах господарям, які не пройшли. */
function euroDirect(ctx: DrawContext) {
  const seconds = ranked(ctx, 'q', 2);
  const direct = [...place(ctx, 'q', 1), ...seconds.slice(0, 8)];
  const hosts = [2, 3, 4]
    .flatMap((n) => ranked(ctx, 'q', n))
    .filter((id) => EURO_HOSTS.includes(id) && !direct.includes(id))
    .slice(0, 2);
  return { direct, hosts, seconds: seconds.slice(8).filter((id) => !hosts.includes(id)) };
}

const euro: EventDef = {
  id: 'euro',
  kind: 'national',
  name: 'Чемпіонат Європи',
  icon: '⭐',
  format: '24 команди · 6 груп · плей-оф з 1/8',
  firstEdition: 2028,
  cycle: 4,
  finalStage: 'ko',
  fieldByRating: (ctx) => {
    const hosts = byRating(ctx, EURO_HOSTS).slice(0, 2);
    return [...hosts, ...members(ctx, 'UEFA', hosts).slice(0, 22)];
  },
  stages: [
    qualifier({
      id: 'q',
      name: 'Відбіркові групи',
      needs: [],
      zones: [zone('champions', 1, 1, 'Євро'), zone('qualification', 2, 2, 'Євро: 8 кращих других місць, решта — стики')],
      draw: (ctx) => roundRobin(ctx, members(ctx, 'UEFA'), 12, 2, apart(EURO_HOSTS)),
    }),
    qualifier({
      id: 'po',
      name: 'Стикові матчі',
      needs: ['q'],
      draw: (ctx) => {
        const { direct, hosts, seconds } = euroDirect(ctx);
        const size = hosts.length === 1 ? 12 : 8;
        const taken = [...direct, ...hosts, ...seconds];
        const ids = byRating(ctx, [...seconds, ...members(ctx, 'UEFA', taken).slice(0, size - seconds.length)]);
        // Жодного місця господарям — чотири двоматчеві пари; інакше шляхи з півфіналом і фіналом.
        if (hosts.length === 0) return knockoutQualifier(ctx, [{ name: 'Стикові матчі', size: 4, legs: 2, entrants: ids }]);
        const pairs = drawGroups(ids, size / 4, ctx.rng).flatMap(([a, b, c, d]): [string, string][] => [[a, d], [b, c]]);
        const cup = createCup([
          { name: 'Півфінали шляхів', size: size / 2, entrants: ids },
          { name: 'Фінали шляхів', size: size / 4 },
        ]);
        cup.rounds[0] = pairs.map(([a, b]) => emptyTie(a, b));
        return { kind: 'cup', cup };
      },
    }),
    finals({
      id: 'groups',
      name: 'Груповий етап',
      needs: ['po'],
      zones: TOP_TWO_AND_THIRDS,
      draw: (ctx) => {
        const { field } = ctx.event;
        const qualified = () => {
          const { direct, hosts } = euroDirect(ctx);
          return [...direct, ...hosts, ...winners(ctx, 'po')];
        };
        return roundRobin(ctx, byRating(ctx, field ?? qualified()), 6, 1, apart(EURO_HOSTS));
      },
    }),
    finals({
      id: 'ko',
      name: 'Плей-оф',
      needs: ['groups'],
      draw: (ctx) =>
        playoff(ctx, 'groups', [
          ['1B', '3ADEF'], ['1A', '2C'], ['1F', '3ABC'], ['2D', '2E'],
          ['1E', '3ABCD'], ['1D', '2F'], ['1C', '3DEF'], ['2A', '2B'],
        ]),
    }),
  ],
};

// ── Копа Америка 2028 ───────────────────────────────────────────────────────

const COPA_HOST = nat('USA');

const copa: EventDef = {
  id: 'copa-america',
  kind: 'national',
  name: 'Копа Америка',
  icon: '🏆',
  format: '16 команд · 4 групи · плей-оф з 1/4',
  firstEdition: 2028,
  cycle: 4,
  finalStage: 'ko',
  fieldByRating: (ctx) => [...members(ctx, 'CONMEBOL'), ...COPA_HOST, ...members(ctx, 'CONCACAF', COPA_HOST).slice(0, 5)],
  stages: [
    qualifier({
      id: 'q',
      name: 'Відбір КОНКАКАФ',
      needs: [],
      draw: (ctx) => knockoutQualifier(ctx, [{ name: 'Стикові матчі', size: 5, legs: 2, entrants: members(ctx, 'CONCACAF', COPA_HOST).slice(0, 10) }]),
    }),
    finals({
      id: 'groups',
      name: 'Груповий етап',
      needs: ['q'],
      tiebreak: 'goals',
      zones: [zone('champions', 1, 2, 'Чвертьфінал')],
      draw: (ctx) => {
        const ids = ctx.event.field ?? [...members(ctx, 'CONMEBOL'), ...COPA_HOST, ...winners(ctx, 'q')];
        const seeds = [...COPA_HOST, ...byRating(ctx, ids.filter((id) => !COPA_HOST.includes(id)))];
        return roundRobin(ctx, seeds, 4, 1, confLimit((conf) => (conf === 'CONMEBOL' ? 3 : 2)));
      },
    }),
    finals({
      id: 'ko',
      name: 'Плей-оф',
      needs: ['groups'],
      draw: (ctx) => playoff(ctx, 'groups', [['1A', '2B'], ['1B', '2A'], ['1C', '2D'], ['1D', '2C']], 'goals'),
    }),
    thirdPlace,
  ],
};

// ── Золотий кубок КОНКАКАФ 2027 ─────────────────────────────────────────────

const GOLD_HOSTS = nat('USA', 'CAN');
/** Запрошений учасник розіграшу 2027 року. */
const GOLD_GUEST = nat('KSA');

/** Без відбору: господарі та кращі за рейтингом — разом вісім. */
const goldDirect = (ctx: DrawContext) => [...GOLD_HOSTS, ...members(ctx, 'CONCACAF', GOLD_HOSTS).slice(0, 6)];

const goldCup: EventDef = {
  id: 'gold-cup',
  kind: 'national',
  name: 'Золотий кубок КОНКАКАФ',
  icon: '🥇',
  format: '16 команд · 2 групи по 8 · плей-оф з 1/4',
  firstEdition: 2027,
  cycle: 2,
  finalStage: 'ko',
  fieldByRating: (ctx) => [...GOLD_GUEST, ...GOLD_HOSTS, ...members(ctx, 'CONCACAF', GOLD_HOSTS).slice(0, 13)],
  stages: [
    qualifier({
      id: 'q',
      name: 'Відбір',
      needs: [],
      draw: (ctx) => {
        const rest = members(ctx, 'CONCACAF', goldDirect(ctx));
        return knockoutQualifier(ctx, [
          { name: '1-й раунд', size: 13, legs: 2, entrants: rest.slice(1) },
          { name: '2-й раунд', size: 7, legs: 2, entrants: rest.slice(0, 1) },
        ]);
      },
    }),
    finals({
      id: 'groups',
      name: 'Груповий етап',
      needs: ['q'],
      tiebreak: 'goals',
      zones: [zone('champions', 1, 4, 'Чвертьфінал')],
      draw: (ctx) => partialGroups(ctx, byRating(ctx, ctx.event.field ?? [...GOLD_GUEST, ...idle(ctx, 'CONCACAF', 'q'), ...winners(ctx, 'q')]), 2, 4),
    }),
    finals({
      id: 'ko',
      name: 'Плей-оф',
      needs: ['groups'],
      draw: (ctx) => playoff(ctx, 'groups', [['1A', '4B'], ['2B', '3A'], ['1B', '4A'], ['2A', '3B']], 'goals'),
    }),
  ],
};

// ── Кубок африканських націй 2027 ───────────────────────────────────────────

const AFCON_HOSTS = nat('KEN', 'TAN', 'UGA');

const afcon: EventDef = {
  id: 'afcon',
  kind: 'national',
  name: 'Кубок африканських націй',
  icon: '🦁',
  format: '24 команди · 6 груп · плей-оф з 1/8',
  firstEdition: 2027,
  cycle: 4,
  finalStage: 'ko',
  fieldByRating: (ctx) => [...AFCON_HOSTS, ...members(ctx, 'CAF', AFCON_HOSTS).slice(0, 21)],
  stages: [
    qualifier({
      id: 'pre',
      name: 'Попередній раунд',
      needs: [],
      draw: (ctx) => knockoutQualifier(ctx, [{ name: 'Попередній раунд', size: 6, legs: 2, entrants: members(ctx, 'CAF', AFCON_HOSTS).slice(-12) }]),
    }),
    qualifier({
      id: 'q',
      name: 'Відбіркові групи',
      needs: ['pre'],
      zones: [zone('champions', 1, 2, 'Фінальний турнір (у групі з господарем — він і краща з решти)')],
      draw: (ctx) => {
        const ids = [...idle(ctx, 'CAF', 'pre'), ...winners(ctx, 'pre')];
        return roundRobin(ctx, byRating(ctx, ids), 12, 2, apart(AFCON_HOSTS));
      },
    }),
    finals({
      id: 'groups',
      name: 'Груповий етап',
      needs: ['q'],
      zones: TOP_TWO_AND_THIRDS,
      draw: (ctx) => roundRobin(ctx, byRating(ctx, ctx.event.field ?? topTwoWithHosts(ctx, 'q', AFCON_HOSTS)), 6, 1, apart(AFCON_HOSTS)),
    }),
    finals({
      id: 'ko',
      name: 'Плей-оф',
      needs: ['groups'],
      draw: (ctx) =>
        playoff(ctx, 'groups', [
          ['1D', '3BEF'], ['2A', '2C'], ['1B', '3ACD'], ['1F', '2E'],
          ['1A', '3CDE'], ['2B', '2F'], ['1C', '3ABF'], ['1E', '2D'],
        ]),
    }),
    thirdPlace,
  ],
};

// ── Кубок Азії 2027 ─────────────────────────────────────────────────────────

const ASIA_HOST = nat('KSA');

const asianCup: EventDef = {
  id: 'asian-cup',
  kind: 'national',
  name: 'Кубок Азії',
  icon: '🐉',
  format: '24 команди · 6 груп · плей-оф з 1/8',
  firstEdition: 2027,
  cycle: 4,
  finalStage: 'ko',
  fieldByRating: (ctx) => [...ASIA_HOST, ...members(ctx, 'AFC', ASIA_HOST).slice(0, 23)],
  stages: [
    qualifier({
      id: 'q1',
      name: '1-й раунд',
      needs: [],
      draw: (ctx) => knockoutQualifier(ctx, [{ name: '1-й раунд', size: 10, legs: 2, entrants: members(ctx, 'AFC', ASIA_HOST).slice(-20) }]),
    }),
    qualifier({
      id: 'q2',
      name: '2-й раунд',
      needs: ['q1'],
      zones: [zone('champions', 1, 2, 'Кубок Азії'), zone('playoff', 3, 4, '3-й раунд')],
      draw: (ctx) => roundRobin(ctx, byRating(ctx, [...idle(ctx, 'AFC', 'q1'), ...winners(ctx, 'q1')]), 9, 2),
    }),
    qualifier({
      id: 'q3',
      name: '3-й раунд',
      needs: ['q2'],
      zones: [zone('champions', 1, 1, 'Кубок Азії')],
      draw: (ctx) => {
        const through = topTwoWithHosts(ctx, 'q2', ASIA_HOST);
        const rest = groupsOf(ctx, 'q2').groups.flat().filter((id) => !through.includes(id));
        return roundRobin(ctx, byRating(ctx, [...rest, ...byRating(ctx, losers(ctx, 'q1')).slice(0, 6)]), 6, 2);
      },
    }),
    finals({
      id: 'groups',
      name: 'Груповий етап',
      needs: ['q3'],
      zones: TOP_TWO_AND_THIRDS,
      draw: (ctx) => {
        const ids = ctx.event.field ?? [...topTwoWithHosts(ctx, 'q2', ASIA_HOST), ...place(ctx, 'q3', 1)];
        return roundRobin(ctx, [...ASIA_HOST, ...byRating(ctx, ids.filter((id) => !ASIA_HOST.includes(id)))], 6, 1);
      },
    }),
    finals({
      id: 'ko',
      name: 'Плей-оф',
      needs: ['groups'],
      draw: (ctx) =>
        playoff(ctx, 'groups', [
          ['2A', '2C'], ['1D', '3BEF'], ['1B', '3ACD'], ['1F', '2E'],
          ['1C', '3ABF'], ['1E', '2D'], ['1A', '3CDE'], ['2B', '2F'],
        ]),
    }),
  ],
};

// ── Кубок націй ОФК 2028 ────────────────────────────────────────────────────

const ofcCup: EventDef = {
  id: 'ofc-cup',
  kind: 'national',
  name: 'Кубок націй Океанії',
  icon: '🌊',
  format: '8 команд · 2 групи · плей-оф з 1/2',
  firstEdition: 2028,
  cycle: 4,
  finalStage: 'ko',
  fieldByRating: (ctx) => members(ctx, 'OFC').slice(0, 8),
  stages: [
    qualifier({
      id: 'q',
      name: 'Відбіркова група',
      needs: [],
      zones: [zone('champions', 1, 1, 'Фінальний турнір')],
      draw: (ctx) => roundRobin(ctx, members(ctx, 'OFC').slice(-4), 1, 1),
    }),
    finals({
      id: 'groups',
      name: 'Груповий етап',
      needs: ['q'],
      zones: [zone('champions', 1, 2, 'Півфінал')],
      draw: (ctx) => roundRobin(ctx, byRating(ctx, ctx.event.field ?? [...idle(ctx, 'OFC', 'q'), ...place(ctx, 'q', 1)]), 2, 1),
    }),
    finals({ id: 'ko', name: 'Плей-оф', needs: ['groups'], draw: (ctx) => playoff(ctx, 'groups', [['1A', '2B'], ['1B', '2A']]) }),
    thirdPlace,
  ],
};

// ── Єврокубки ───────────────────────────────────────────────────────────────

/** Порядок пар 1/8 у сітці: перші дві команди таблиці — у різних половинах. */
const R16_PAIRS = [[0, 1], [6, 7], [4, 5], [2, 3]];

/** Стики 9–24 і плей-оф за місцями в загальній таблиці; сильніший за місцем приймає матч-відповідь. */
function euroPlayoff(ctx: DrawContext): Stage {
  const table = stageTables(groupsOf(ctx, 'l'), 'goals')[0].map((r) => r.teamId);
  // Дві сусідні команди (1/2, 3/4…) жеребком розходяться по половинах сітки.
  const halves = R16_PAIRS.map((pair) => {
    const seeds = shuffle(pair, ctx.rng);
    const strong = shuffle(pair.map((i) => 15 - i), ctx.rng);
    const weak = shuffle(pair.map((i) => 16 + i), ctx.rng);
    return [0, 1].map((side) => ({ seed: table[seeds[side]], strong: table[strong[side]], weak: table[weak[side]] }));
  });
  const ties = [...halves.map((h) => h[0]), ...halves.map((h) => h[1]).reverse()];
  const cup = createCup([
    { name: 'Стикові матчі', size: 8, legs: 2, entrants: ties.flatMap((t) => [t.weak, t.strong]) },
    { name: stageName(8), size: 8, legs: 2, entrants: ties.map((t) => t.seed) },
    { name: stageName(4), size: 4, legs: 2 },
    { name: stageName(2), size: 2, legs: 2 },
    { name: stageName(1), size: 1 },
  ]);
  cup.rounds[0] = ties.map((t) => emptyTie(t.weak, t.strong, 2));
  cup.rounds[1] = ties.map((t) => emptyTie(null, t.seed, 2));
  cup.slots = [null, ties.map((_, i) => 2 * i), null, null, null];
  return { kind: 'cup', cup };
}

/** Звідки клуби спускаються: [турнір, раунд від нуля]. Друга частина — скільки найсильніших чи слабших узяти. */
type Source = (ctx: DrawContext) => string[];
const from = (cup: string, round: number): Source => (ctx) => ctx.dropped(cup, round);
/**
 * Невдахи третього раунду ЛЧ: шість зі шляху чемпіонів ідуть у плей-оф ЛЄ, чотири зі шляху ліги — одразу
 * в її основний етап. Якщо чемпіонів не визначено (учасників обрано вручну), у плей-оф ідуть слабші.
 */
const uclThird = (part: 'playoff' | 'league'): Source => (ctx) => {
  const champions = new Set(ctx.champions?.() ?? []);
  const ranked = byRating(ctx, ctx.dropped('ucl', 2));
  const all = [...ranked.filter((id) => !champions.has(id)), ...ranked.filter((id) => champions.has(id))];
  return part === 'playoff' ? all.slice(-6) : all.slice(0, -6);
};

interface EuroOptions {
  id: string;
  name: string;
  icon: string;
  main: number;
  pots: number;
  /** Нові учасники кожного раунду кваліфікації. */
  newcomers: number[];
  /** Пар у кожному раунді. */
  ties: number[];
  /** Хто спускається з інших турнірів у раунди кваліфікації та в основний етап. */
  joins?: Source[][];
  toLeague?: Source[];
  external?: [string, string][];
}

function euroCup({ main, pots, newcomers, ties, joins = [], toLeague = [], external, ...rest }: EuroOptions): EventDef {
  const games = pots === 4 ? 8 : 6;
  const names = ['1-й раунд', '2-й раунд', '3-й раунд', PLAYOFF_ROUND];
  return {
    ...rest,
    kind: 'euro',
    format: `36 клубів · загальна таблиця, ${games} матчів · плей-оф`,
    firstEdition: 2026,
    cycle: 1,
    finalStage: 'ko',
    entrySizes: { main, qualifying: newcomers.reduce((a, b) => a + b, 0) },
    preset: (edition) => (edition === 2026 ? startingDraw(rest.id as 'ucl') : null),
    stages: [
      {
        id: 'q',
        name: 'Кваліфікація',
        section: 'qualifying',
        needs: [],
        external,
        draw: (ctx) => {
          const { qualifying, ordered } = ctx.event.entries!;
          // Розстановка за регламентом уже впорядкована за раундами; інакше спершу вступають слабші.
          const queue = ordered ? [...qualifying] : byRating(ctx, qualifying).reverse();
          const stage = knockoutQualifier(
            ctx,
            ties.map((size, i) => ({
              name: names[i],
              size,
              legs: 2 as const,
              entrants: [...queue.splice(0, newcomers[i]), ...(joins[i] ?? []).flatMap((source) => source(ctx))],
            })),
          );
          const champions = ctx.event.entries!.champions ?? ctx.champions?.();
          if (champions && stage.kind === 'cup') stage.cup.paths = champions;
          return stage;
        },
      },
      {
        id: 'l',
        name: 'Основний етап',
        section: 'finals',
        needs: ['q'],
        tiebreak: 'goals',
        zones: [
          zone('champions', 1, 8, '1/8 фіналу'),
          zone('knockout', 9, 24, 'Стикові матчі'),
          zone('relegation', 25, 36, 'Виліт'),
        ],
        draw: (ctx) => {
          const { main: direct, withQualifying, ordered } = ctx.event.entries!;
          const all = withQualifying ? [...direct, ...winners(ctx, 'q'), ...toLeague.flatMap((source) => source(ctx))].slice(0, 36) : direct;
          // Реальні кошики першого сезону задано порядком учасників.
          const ids = !withQualifying && ordered ? [...all] : byRating(ctx, all);
          const matches = toMatches(drawLeaguePhase(ids, pots, (id) => getTeam(id).country ?? id, ctx.rng));
          return { kind: 'groups', groups: [ids], matches, round: 1 };
        },
      },
      { id: 'ko', name: 'Плей-оф', section: 'finals', needs: ['l'], draw: euroPlayoff },
    ],
  };
}

/** Реальний жереб основного етапу 2026/27: кошики та всі тури. */
function startingDraw(id: keyof typeof uefa.euro): Pick<EventState, 'entries' | 'stages'> {
  const { teams: ids, games } = uefa.euro[id];
  const rounds: [string, string][][] = [];
  for (const [day, home, away] of games) (rounds[day - 1] ??= []).push([ids[home], ids[away]]);
  return {
    entries: { main: [...ids], qualifying: [], withQualifying: false, ordered: true },
    stages: { l: { kind: 'groups', groups: [[...ids]], matches: toMatches(rounds), round: 1 } },
  };
}

const PLAYOFF_ROUND = 'Раунд плей-оф';

export const EVENTS: readonly EventDef[] = [
  worldCup,
  euro,
  nationsLeague,
  copa,
  goldCup,
  afcon,
  asianCup,
  ofcCup,
  euroCup({ id: 'ucl', name: 'Ліга чемпіонів', icon: '⭐', main: 29, pots: 4, newcomers: [30, 15, 5, 4], ties: [15, 15, 10, 7] }),
  euroCup({
    id: 'uel',
    name: 'Ліга Європи',
    icon: '🟠',
    main: 13,
    pots: 4,
    newcomers: [18, 7, 3, 5],
    ties: [9, 8, 13, 12],
    external: [['ucl', 'q']],
    joins: [[], [], [from('ucl', 1)], [uclThird('playoff')]],
    toLeague: [uclThird('league'), from('ucl', 3)],
  }),
  euroCup({
    id: 'uecl',
    name: 'Ліга конференцій',
    icon: '🟢',
    main: 0,
    pots: 6,
    newcomers: [52, 54, 0, 5],
    ties: [26, 52, 30, 24],
    external: [['ucl', 'q'], ['uel', 'q']],
    joins: [[], [from('ucl', 0), from('uel', 0)], [from('uel', 1)], [from('uel', 2)]],
    toLeague: [from('uel', 3)],
  }),
];

const byId = new Map(EVENTS.map((e) => [e.id, e]));

export const isEventId = (id: string) => byId.has(id);

export function eventDef(id: string): EventDef {
  const def = byId.get(id);
  if (!def) throw new Error(`Невідомий турнір: ${id}`);
  return def;
}
