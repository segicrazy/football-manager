// Ліга націй УЄФА у форматі 2024/25 (чинний і в розіграші 2026/27): чотири ліги, плей-оф і «Фінал чотирьох».
import { createCup, emptyTie, winnerOf } from '../domain/cup';
import { drawGroups } from '../domain/draw';
import { rankPlaced, stageTables, type DrawContext, type EventDef, type StageDef } from '../domain/event';
import { shuffle } from '../domain/random';
import { generateSchedule } from '../domain/schedule';
import type { EventState, GroupsStage, Stage, Zone } from '../domain/types';
import { nationId } from './nations';

export const NATIONS_LEAGUE = 'nations';
const LEAGUES = ['a', 'b', 'c', 'd'] as const;

/** Реальний жереб 2026/27: ліги A–D, групи по порядку. */
const DRAW_2026: string[][][] = [
  ['FRA BEL ITA TUR', 'GER NED GRE SRB', 'ENG ESP CRO CZE', 'POR NOR DEN WAL'],
  ['SUI SVN SCO MKD', 'NIR HUN UKR GEO', 'AUT IRL KOS ISR', 'SWE BIH POL ROU'],
  ['ALB BLR FIN SMR', 'MNE CYP ARM LVA', 'SVK FRO MDA KAZ', 'ISL EST BUL LUX'],
  ['MLT AND GIB', 'AZE LTU LIE'],
].map((league) => league.map((group) => group.split(' ').map(nationId)));

/** Склад чотирьох ліг у цьому розіграші. */
export const leaguesOf = (event: EventState): string[][] => event.leagues ?? DRAW_2026.map((groups) => groups.flat());

const groupsOf = (event: EventState, league: number) => event.stages[LEAGUES[league]] as GroupsStage;

/** Команди, що посіли місце place у групах ліги, — від кращої. */
const ranked = (event: EventState, league: number, place: number) => rankPlaced(groupsOf(event, league), place).map((r) => r.teamId);

function leagueStage(ctx: DrawContext, league: number): Stage {
  let groups: string[][];
  if (ctx.event.leagues) {
    const seeded = [...ctx.event.leagues[league]].sort((a, b) => ctx.rating(b) - ctx.rating(a));
    groups = drawGroups(seeded, league === 3 ? 2 : 4, ctx.rng);
  } else groups = DRAW_2026[league];
  return { kind: 'groups', groups, matches: groups.flatMap((g) => generateSchedule(g, ctx.rng, 2)), round: 1 };
}

/** Один раунд двоматчевих пар; другий матч — удома в першої команди пари. */
function singleRound(name: string, pairs: [string, string][]): Stage {
  const cup = createCup([{ name, size: pairs.length, legs: 2, entrants: pairs.flatMap(([strong, weak]) => [weak, strong]) }]);
  cup.rounds[0] = pairs.map(([strong, weak]) => emptyTie(weak, strong, 2));
  return { kind: 'cup', cup };
}

/** Чвертьфінали Ліги A: переможець групи проти другої команди іншої групи. */
function quarterfinals(ctx: DrawContext): Stage {
  const tables = stageTables(groupsOf(ctx.event, 0));
  const winners = tables.map((t) => t[0].teamId);
  let seconds: string[];
  do seconds = shuffle(tables.map((t) => t[1].teamId), ctx.rng);
  while (seconds.some((id, i) => id === tables[i][1].teamId));
  return singleRound('Чвертьфінали', winners.map((w, i) => [w, seconds[i]]));
}

/**
 * Пари переходів за місце в лізі: [команда вищої ліги, команда нижчої].
 * A3–B2, B3–C2 і два кращі четверті місця C проти других місць D.
 */
function playoffPairs(event: EventState, rng: () => number): [string, string][] {
  const pair = (upper: string[], lower: string[]) => shuffle(lower, rng).map((id, i): [string, string] => [upper[i], id]);
  return [...pair(ranked(event, 0, 3), ranked(event, 1, 2)), ...pair(ranked(event, 1, 3), ranked(event, 2, 2)), ...pair(ranked(event, 2, 4).slice(0, 2), ranked(event, 3, 2))];
}

/** Склад ліг наступного розіграшу. Незіграна пара переходів лишає команди на місцях. */
export function nextLeagues(event: EventState): string[][] {
  if (LEAGUES.some((id) => event.stages[id]?.kind !== 'groups')) return leaguesOf(event);
  const next = leaguesOf(event).map((ids) => new Set(ids));
  const move = (id: string, from: number, to: number) => {
    next[from].delete(id);
    next[to].add(id);
  };
  ranked(event, 0, 4).forEach((id) => move(id, 0, 1));
  ranked(event, 1, 1).forEach((id) => move(id, 1, 0));
  ranked(event, 1, 4).forEach((id) => move(id, 1, 2));
  ranked(event, 2, 1).forEach((id) => move(id, 2, 1));
  ranked(event, 2, 4).slice(2).forEach((id) => move(id, 2, 3));
  ranked(event, 3, 1).forEach((id) => move(id, 3, 2));
  const po = event.stages.po;
  if (po?.kind === 'cup') {
    po.cup.rounds[0].forEach((tie) => {
      const winner = winnerOf(tie);
      // Команда нижчої ліги приймає перший матч.
      const lower = tie.homeId!;
      if (winner !== lower) return;
      const from = next.findIndex((ids) => ids.has(lower));
      move(lower, from, from - 1);
      move(tie.awayId!, from - 1, from);
    });
  }
  return next.map((ids) => [...ids]);
}

const zone = (id: Zone['id'], from: number, to: number, label: string): Zone => ({ id, from, to, label });

/** Вага матчу групи за лігою: перемоги в нижчих лігах коштують менше. */
const WEIGHT = [15, 10, 6, 3];

const league = (index: number, name: string, zones: Zone[]): StageDef => ({
  id: LEAGUES[index],
  name,
  section: 'finals',
  needs: [],
  zones,
  importance: () => WEIGHT[index],
  draw: (ctx) => leagueStage(ctx, index),
});

const knockout = (stage: Omit<StageDef, 'section'>): StageDef => ({ importance: () => 25, ...stage, section: 'finals', lossCounts: true });

export const nationsLeague: EventDef = {
  id: NATIONS_LEAGUE,
  kind: 'national',
  name: 'Ліга націй',
  icon: '🛡️',
  format: '54 збірні · 4 ліги · «Фінал чотирьох»',
  firstEdition: 2026,
  cycle: 2,
  finalStage: 'finals',
  stages: [
    league(0, 'Ліга A', [zone('champions', 1, 2, 'Чвертьфінали'), zone('playoff', 3, 3, 'Стикові матчі'), zone('relegation', 4, 4, 'Виліт у Лігу B')]),
    league(1, 'Ліга B', [zone('champions', 1, 1, 'Підвищення в Лігу A'), zone('qualification', 2, 2, 'Стики за Лігу A'), zone('playoff', 3, 3, 'Стики за місце в Лізі B'), zone('relegation', 4, 4, 'Виліт у Лігу C')]),
    league(2, 'Ліга C', [zone('champions', 1, 1, 'Підвищення в Лігу B'), zone('qualification', 2, 2, 'Стики за Лігу B'), zone('playoff', 4, 4, 'Два кращі — стики, два гірші — виліт')]),
    league(3, 'Ліга D', [zone('champions', 1, 1, 'Підвищення в Лігу C'), zone('qualification', 2, 2, 'Стики за Лігу C')]),
    knockout({ id: 'qf', name: '1/4', needs: ['a'], draw: quarterfinals }),
    knockout({ id: 'po', name: 'Стики', needs: ['a', 'b', 'c', 'd'], importance: () => 10, draw: (ctx) => singleRound('Стикові матчі', playoffPairs(ctx.event, ctx.rng)) }),
    knockout({
      id: 'finals',
      name: 'Фінал 4',
      needs: ['qf'],
      neutral: true,
      draw: (ctx) => {
        const cup = createCup([{ name: 'Півфінали', size: 2 }, { name: 'Фінал', size: 1 }]);
        const qf = (ctx.event.stages.qf as Extract<Stage, { kind: 'cup' }>).cup.rounds[0];
        const [a, b, c, d] = shuffle(qf.map((t) => winnerOf(t)!), ctx.rng);
        cup.entrants[0] = [a, b, c, d];
        cup.rounds[0] = [emptyTie(a, b), emptyTie(c, d)];
        return { kind: 'cup', cup };
      },
    }),
    knockout({ id: 'third', name: 'За 3-тє місце', needs: [], neutral: true, thirdPlaceOf: 'finals', draw: () => ({ kind: 'cup', cup: createCup([{ name: 'За 3-тє місце', size: 1 }]) }) }),
  ],
};
