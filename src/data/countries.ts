// Каталог турнірів: країни з лігою, кубками й суперкубком, а також майбутні турніри збірних.
import { createCup, stageName, type CupRoundSpec } from '../domain/cup';
import type { Cup, SeasonSummary } from '../domain/types';
import { teams } from './index';
import uefa from './uefa.json';

/** Що треба знати, щоб скласти кубок сезону. */
export interface CupContext {
  previous?: SeasonSummary;
  /** Клуби, які в цьому сезоні грають у дивізіоні. */
  squad: (division: string) => string[];
}

export interface CupDef {
  id: string;
  name: string;
  /** Коротка назва для перемикача. */
  tab: string;
  create: (ctx: CupContext) => Cup;
  /** Чи можна обирати 1 або 2 матчі в півфіналах. */
  legsChoice?: boolean;
}

interface SuperCupBase {
  name: string;
}

export type SuperCupDef = SuperCupBase &
  (
    | {
        format: 'match';
        /** end — за підсумками поточного сезону; start — перед стартом, за минулим. */
        timing: 'end' | 'start';
        initialPair?: [string, string];
      }
    | {
        /** Два півфінали та фінал за підсумками минулого сезону. */
        format: 'four';
        id: string;
        /** Учасники першого сезону в порядку пар. */
        initial: [string, string, string, string];
      }
  );

export interface CountryDef {
  id: string;
  name: string;
  leagueId: string;
  /** Дивізіони, між якими клуби переходять після сезону. */
  top: string;
  second: string;
  /** Перший кубок — головний: його володар грає в Суперкубку. */
  cups: CupDef[];
  /** null — Суперкубка в країні немає. */
  superCup: SuperCupDef | null;
}

const byStrength = (a: string, b: string) => teams.get(b)!.strength - teams.get(a)!.strength;

/** Клуби дивізіону за місцем минулого сезону, новачки — за силою: першими йдуть учасники єврокубків. */
function byRank({ previous, squad }: CupContext, division: string): string[] {
  const current = squad(division);
  const placed = previous?.table.map((r) => r.teamId).filter((id) => current.includes(id)) ?? [];
  return [...placed, ...current.filter((id) => !placed.includes(id)).sort(byStrength)];
}

/** Кубок для країн без особливого формату: найслабші починають з попереднього раунду, щоб лишився степінь двійки. */
const nationalCup =
  (top: string, second: string, semiLegs: 1 | 2 = 1) =>
  (ctx: CupContext): Cup => {
    const lower = ctx.squad(second).filter((id) => !teams.get(id)!.reserve).sort(byStrength);
    const all = [...byRank(ctx, top), ...lower];
    let main = 1;
    while (main * 2 <= all.length) main *= 2;
    const extra = all.length - main;
    const specs: CupRoundSpec[] = extra ? [{ name: 'Попередній', size: extra, entrants: all.slice(all.length - 2 * extra) }] : [];
    for (let size = main / 2; size >= 1; size /= 2) specs.push({ name: stageName(size), size, ...(size === 2 && semiLegs === 2 && { legs: 2 as const }) });
    specs[extra ? 1 : 0].entrants = all.slice(0, all.length - 2 * extra);
    return createCup(specs, true);
  };

/** Звичайна сітка без жеребу: усі учасники вступають у першому раунді. */
function plainCup(teamIds: string[]): Cup {
  const specs: CupRoundSpec[] = [];
  for (let size = teamIds.length / 2; size >= 1; size /= 2) specs.push({ name: stageName(size), size });
  specs[0].entrants = teamIds;
  return createCup(specs);
}

const LATE_ROUNDS: CupRoundSpec[] = [
  { name: '1/4 фіналу', size: 4 },
  { name: '1/2 фіналу', size: 2 },
  { name: 'Фінал', size: 1 },
];

function faCup({ squad }: CupContext): Cup {
  return createCup(
    [
      { name: '1-й раунд', size: 40, entrants: [...squad('l1'), ...squad('l2'), ...squad('nl').slice(0, 32)] },
      { name: '2-й раунд', size: 20 },
      { name: '3-й раунд', size: 32, entrants: [...squad('pl'), ...squad('ch')] },
      { name: '4-й раунд', size: 16 },
      { name: '5-й раунд', size: 8 },
      ...LATE_ROUNDS,
    ],
    true,
  );
}

function eflCup(ctx: CupContext): Cup {
  const preliminary = ['york', 'rochdale', 'tranmere', 'crawley'];
  const lower = [...ctx.squad('ch'), ...ctx.squad('l1'), ...ctx.squad('l2')].filter((id) => !preliminary.includes(id));
  const premier = byRank(ctx, 'pl');
  return createCup(
    [
      { name: 'Попередній', size: 2, entrants: preliminary },
      { name: '1-й раунд', size: 35, entrants: lower },
      { name: '2-й раунд', size: 23, entrants: premier.slice(9) },
      { name: '3-й раунд', size: 16, entrants: premier.slice(0, 9) },
      { name: '4-й раунд', size: 8 },
      { name: '1/4 фіналу', size: 4 },
      { name: '1/2 фіналу', size: 2, legs: 2 },
      { name: 'Фінал', size: 1 },
    ],
    true,
  );
}

const SPAIN_FOUR: [string, string, string, string] = ['barcelona', 'atletico', 'real-sociedad', 'real-madrid'];
const ITALY_FOUR: [string, string, string, string] = ['inter', 'lazio', 'roma', 'napoli'];

/** Учасники Суперкубка чотирьох у порядку пар: чемпіон — фіналіст Кубка, володар Кубка — віцечемпіон. */
export function superFour(previous: SeasonSummary): [string, string, string, string] {
  const table = previous.table.map((r) => r.teamId);
  const used = new Set<string>();
  const take = (preferred: string | null | undefined): string => {
    const id = preferred && !used.has(preferred) ? preferred : table.find((t) => !used.has(t))!;
    used.add(id);
    return id;
  };
  const champion = take(table[0]);
  const runnerUp = take(table[1]);
  const cupWinner = take(previous.cupWinnerId);
  const finalist = take(previous.cupFinalistId);
  return [champion, finalist, cupWinner, runnerUp];
}

export function createSuperFour(four: readonly string[]): Cup {
  const cup = plainCup([...four]);
  cup.rounds[0] = cup.rounds[0].map((tie, i) => ({ ...tie, homeId: four[2 * i], awayId: four[2 * i + 1] }));
  return cup;
}

/** Кубок Короля: учасники Суперкубка чотирьох вступають з 1/16. */
function copaDelRey({ previous, squad }: CupContext): Cup {
  const late: string[] = previous ? superFour(previous) : SPAIN_FOUR;
  const reserves = ['celta-fortuna', 'sociedad-b'];
  const early = [...squad('es1'), ...squad('es2'), ...squad('es3')].filter(
    (id) => !late.includes(id) && !reserves.includes(id),
  );
  return createCup(
    [
      { name: '1-й раунд', size: 28, entrants: early },
      { name: '1/16 фіналу', size: 16, entrants: late },
      { name: '1/8 фіналу', size: 8 },
      { name: '1/4 фіналу', size: 4 },
      { name: '1/2 фіналу', size: 2, legs: 2 },
      { name: 'Фінал', size: 1 },
    ],
    true,
  );
}

function dfbPokal({ squad }: CupContext): Cup {
  return createCup(
    [
      { name: '1-й раунд', size: 32, entrants: [...squad('de1'), ...squad('de2'), ...squad('de3')] },
      { name: '2-й раунд', size: 16 },
      { name: '1/8 фіналу', size: 8 },
      ...LATE_ROUNDS,
    ],
    true,
  );
}

function coppaItalia(ctx: CupContext): Cup {
  const serieB = [...ctx.squad('it2')].sort((a, b) => byStrength(b, a));
  const serieA = byRank(ctx, 'it1');
  return createCup(
    [
      { name: 'Попередній', size: 4, entrants: [...ctx.squad('it3'), ...serieB.slice(0, 4)] },
      { name: '1-й раунд', size: 16, entrants: [...serieB.slice(4), ...serieA.slice(8)] },
      { name: '2-й раунд', size: 8 },
      { name: '1/8 фіналу', size: 8, entrants: serieA.slice(0, 8) },
      { name: '1/4 фіналу', size: 4 },
      { name: '1/2 фіналу', size: 2, legs: 2 },
      { name: 'Фінал', size: 1 },
    ],
    true,
  );
}

function coupeDeFrance({ squad }: CupContext): Cup {
  return createCup(
    [
      { name: '7-й раунд', size: 10, entrants: squad('fr3') },
      { name: '8-й раунд', size: 14, entrants: squad('fr2') },
      { name: '1/16 фіналу', size: 16, entrants: squad('fr1') },
      { name: '1/8 фіналу', size: 8 },
      ...LATE_ROUNDS,
    ],
    true,
  );
}

const BASE: CountryDef[] = [
  {
    id: 'ukraine',
    name: 'Україна',
    leagueId: 'ukr-premier',
    top: 'uk1',
    second: 'uk2',
    cups: [{ id: 'ukr-cup', name: 'Кубок України', tab: 'Кубок України', create: ({ squad }) => plainCup(squad('uk1')) }],
    superCup: { name: 'Суперкубок України', format: 'match', timing: 'end' },
  },
  {
    id: 'england',
    name: 'Англія',
    leagueId: 'eng-premier',
    top: 'pl',
    second: 'ch',
    cups: [
      { id: 'eng-fa-cup', name: 'Кубок Англії (FA Cup)', tab: 'FA Cup', create: faCup },
      { id: 'eng-efl-cup', name: 'Кубок ліги (EFL Cup)', tab: 'EFL Cup', create: eflCup },
    ],
    superCup: { name: 'Суперкубок Англії (Community Shield)', format: 'match', timing: 'start', initialPair: ['arsenal', 'man-city'] },
  },
  {
    id: 'spain',
    name: 'Іспанія',
    leagueId: 'esp-laliga',
    top: 'es1',
    second: 'es2',
    cups: [{ id: 'esp-copa', name: 'Кубок Іспанії (Copa del Rey)', tab: 'Copa del Rey', create: copaDelRey, legsChoice: true }],
    superCup: { name: 'Суперкубок Іспанії (Supercopa)', format: 'four', id: 'esp-super', initial: SPAIN_FOUR },
  },
  {
    id: 'germany',
    name: 'Німеччина',
    leagueId: 'ger-bundesliga',
    top: 'de1',
    second: 'de2',
    cups: [{ id: 'ger-pokal', name: 'Кубок Німеччини (DFB-Pokal)', tab: 'DFB-Pokal', create: dfbPokal }],
    superCup: { name: 'Суперкубок Німеччини', format: 'match', timing: 'start', initialPair: ['bayern', 'dortmund'] },
  },
  {
    id: 'italy',
    name: 'Італія',
    leagueId: 'ita-seriea',
    top: 'it1',
    second: 'it2',
    cups: [{ id: 'ita-coppa', name: 'Кубок Італії (Coppa Italia)', tab: 'Coppa Italia', create: coppaItalia }],
    superCup: { name: 'Суперкубок Італії (Supercoppa)', format: 'four', id: 'ita-super', initial: ITALY_FOUR },
  },
  {
    id: 'france',
    name: 'Франція',
    leagueId: 'fra-ligue1',
    top: 'fr1',
    second: 'fr2',
    cups: [{ id: 'fra-coupe', name: 'Кубок Франції (Coupe de France)', tab: 'Coupe de France', create: coupeDeFrance }],
    superCup: { name: 'Суперкубок Франції (Trophée des Champions)', format: 'match', timing: 'start', initialPair: ['psg', 'lens'] },
  },
  {
    id: 'portugal',
    name: 'Португалія',
    leagueId: 'por-primeira',
    top: 'pt1',
    second: 'pt2',
    cups: [{ id: 'por-taca', name: 'Кубок Португалії (Taça de Portugal)', tab: 'Taça de Portugal', create: nationalCup('pt1', 'pt2') }],
    superCup: { name: 'Суперкубок Португалії (Supertaça)', format: 'match', timing: 'start', initialPair: ['porto', 'torreense'] },
  },
  {
    id: 'netherlands',
    name: 'Нідерланди',
    leagueId: 'ned-eredivisie',
    top: 'ne1',
    second: 'ne2',
    cups: [{ id: 'ned-beker', name: 'Кубок Нідерландів (KNVB Beker)', tab: 'KNVB Beker', create: nationalCup('ne1', 'ne2') }],
    superCup: { name: 'Суперкубок Нідерландів (Johan Cruyff Shield)', format: 'match', timing: 'start', initialPair: ['psv', 'az'] },
  },
  {
    id: 'belgium',
    name: 'Бельгія',
    leagueId: 'bel-pro',
    top: 'be1',
    second: 'be2',
    cups: [{ id: 'bel-cup', name: 'Кубок Бельгії', tab: 'Кубок Бельгії', create: nationalCup('be1', 'be2', 2) }],
    superCup: { name: 'Суперкубок Бельгії', format: 'match', timing: 'start', initialPair: ['club-brugge', 'union-sg'] },
  },
  {
    id: 'turkey',
    name: 'Туреччина',
    leagueId: 'tur-super',
    top: 'tr1',
    second: 'tr2',
    cups: [{ id: 'tur-cup', name: 'Кубок Туреччини', tab: 'Кубок Туреччини', create: nationalCup('tr1', 'tr2') }],
    superCup: { name: 'Суперкубок Туреччини', format: 'four', id: 'tur-super-cup', initial: ['galatasaray', 'konyaspor', 'trabzonspor', 'fenerbahce'] },
  },
  {
    id: 'czechia',
    name: 'Чехія',
    leagueId: 'cze-first',
    top: 'cz1',
    second: 'cz2',
    cups: [{ id: 'cze-cup', name: 'Кубок Чехії (MOL Cup)', tab: 'MOL Cup', create: nationalCup('cz1', 'cz2') }],
    superCup: null,
  },
];

/** Решта асоціацій УЄФА: кубок на виліт і, де він є, Суперкубок за підсумками сезону. */
const added: CountryDef[] = uefa.countries.map(({ id, name, cup, superCup }) => ({
  id,
  name,
  leagueId: `${id}-league`,
  top: `${id}1`,
  second: `${id}2`,
  cups: [{ id: `${id}-cup`, name: cup, tab: 'Кубок', create: nationalCup(`${id}1`, `${id}2`) }],
  superCup: superCup ? { name: superCup, format: 'match', timing: 'end' } : null,
}));

export const COUNTRIES: CountryDef[] = [...BASE, ...added];

export const countryById = (id: string | undefined) => COUNTRIES.find((c) => c.id === id);

export function countryOf(leagueId: string): CountryDef {
  const country = COUNTRIES.find((c) => c.leagueId === leagueId);
  if (!country) throw new Error(`Невідома країна ліги: ${leagueId}`);
  return country;
}
