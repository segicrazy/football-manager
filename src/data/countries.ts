// Каталог турнірів: країни з лігою, кубками й суперкубком, а також майбутні турніри збірних.
import { createCup, stageName, type CupRoundSpec } from '../domain/cup';
import type { Cup, SeasonSummary } from '../domain/types';
import { getLeague, teams } from './index';

export interface CupDef {
  id: string;
  name: string;
  /** Коротка назва для перемикача. */
  tab: string;
  /** previous — підсумки минулого сезону, потрібні для посіву. */
  create: (previous?: SeasonSummary) => Cup;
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
  /** Смужки прапорця: зверху вниз або зліва направо. */
  flag: string[];
  verticalFlag?: boolean;
  leagueId: string;
  /** Перший кубок — головний: його володар грає в Суперкубку. */
  cups: CupDef[];
  superCup: SuperCupDef;
}

const ids = (division: string) => [...teams.values()].filter((t) => t.division === division).map((t) => t.id);
const leagueIds = (leagueId: string) => getLeague(leagueId).teamIds;

/** Клуби ліги за місцем минулого сезону (спочатку — за силою): першими йдуть учасники єврокубків. */
function byRank(leagueId: string, previous?: SeasonSummary): string[] {
  if (previous) return previous.table.map((r) => r.teamId);
  return [...leagueIds(leagueId)].sort((a, b) => teams.get(b)!.strength - teams.get(a)!.strength);
}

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

function faCup(): Cup {
  return createCup(
    [
      { name: '1-й раунд', size: 40, entrants: [...ids('l1'), ...ids('l2'), ...ids('nl').slice(0, 32)] },
      { name: '2-й раунд', size: 20 },
      { name: '3-й раунд', size: 32, entrants: [...leagueIds('eng-premier'), ...ids('ch')] },
      { name: '4-й раунд', size: 16 },
      { name: '5-й раунд', size: 8 },
      ...LATE_ROUNDS,
    ],
    true,
  );
}

function eflCup(previous?: SeasonSummary): Cup {
  const preliminary = ['york', 'rochdale', 'tranmere', 'crawley'];
  const lower = [...ids('ch'), ...ids('l1'), ...ids('l2')].filter((id) => !preliminary.includes(id));
  const premier = byRank('eng-premier', previous);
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
function copaDelRey(previous?: SeasonSummary): Cup {
  const late: string[] = previous ? superFour(previous) : SPAIN_FOUR;
  const reserves = ['celta-fortuna', 'sociedad-b'];
  const early = [...leagueIds('esp-laliga'), ...ids('es2'), ...ids('es3')].filter(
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

function dfbPokal(): Cup {
  return createCup(
    [
      { name: '1-й раунд', size: 32, entrants: [...leagueIds('ger-bundesliga'), ...ids('de2'), ...ids('de3')] },
      { name: '2-й раунд', size: 16 },
      { name: '1/8 фіналу', size: 8 },
      ...LATE_ROUNDS,
    ],
    true,
  );
}

function coppaItalia(previous?: SeasonSummary): Cup {
  const serieB = [...ids('it2')].sort((a, b) => teams.get(a)!.strength - teams.get(b)!.strength);
  const serieA = byRank('ita-seriea', previous);
  return createCup(
    [
      { name: 'Попередній', size: 4, entrants: [...ids('it3'), ...serieB.slice(0, 4)] },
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

function coupeDeFrance(): Cup {
  return createCup(
    [
      { name: '7-й раунд', size: 10, entrants: ids('fr3') },
      { name: '8-й раунд', size: 14, entrants: ids('fr2') },
      { name: '1/16 фіналу', size: 16, entrants: leagueIds('fra-ligue1') },
      { name: '1/8 фіналу', size: 8 },
      ...LATE_ROUNDS,
    ],
    true,
  );
}

export const COUNTRIES: CountryDef[] = [
  {
    id: 'ukraine',
    name: 'Україна',
    flag: ['#0057b7', '#ffd700'],
    leagueId: 'ukr-premier',
    cups: [{ id: 'ukr-cup', name: 'Кубок України', tab: 'Кубок України', create: () => plainCup(leagueIds('ukr-premier')) }],
    superCup: { name: 'Суперкубок України', format: 'match', timing: 'end' },
  },
  {
    id: 'england',
    name: 'Англія',
    flag: ['#ffffff', '#c8102e', '#ffffff'],
    leagueId: 'eng-premier',
    cups: [
      { id: 'eng-fa-cup', name: 'Кубок Англії (FA Cup)', tab: 'FA Cup', create: faCup },
      { id: 'eng-efl-cup', name: 'Кубок ліги (EFL Cup)', tab: 'EFL Cup', create: eflCup },
    ],
    superCup: { name: 'Суперкубок Англії (Community Shield)', format: 'match', timing: 'start', initialPair: ['arsenal', 'man-city'] },
  },
  {
    id: 'spain',
    name: 'Іспанія',
    flag: ['#c60b1e', '#ffc400', '#c60b1e'],
    leagueId: 'esp-laliga',
    cups: [{ id: 'esp-copa', name: 'Кубок Іспанії (Copa del Rey)', tab: 'Copa del Rey', create: copaDelRey, legsChoice: true }],
    superCup: { name: 'Суперкубок Іспанії (Supercopa)', format: 'four', id: 'esp-super', initial: SPAIN_FOUR },
  },
  {
    id: 'germany',
    name: 'Німеччина',
    flag: ['#111111', '#dd0000', '#ffce00'],
    leagueId: 'ger-bundesliga',
    cups: [{ id: 'ger-pokal', name: 'Кубок Німеччини (DFB-Pokal)', tab: 'DFB-Pokal', create: dfbPokal }],
    superCup: { name: 'Суперкубок Німеччини', format: 'match', timing: 'start', initialPair: ['bayern', 'dortmund'] },
  },
  {
    id: 'italy',
    name: 'Італія',
    flag: ['#009246', '#ffffff', '#ce2b37'],
    verticalFlag: true,
    leagueId: 'ita-seriea',
    cups: [{ id: 'ita-coppa', name: 'Кубок Італії (Coppa Italia)', tab: 'Coppa Italia', create: coppaItalia }],
    superCup: { name: 'Суперкубок Італії (Supercoppa)', format: 'four', id: 'ita-super', initial: ITALY_FOUR },
  },
  {
    id: 'france',
    name: 'Франція',
    flag: ['#0055a4', '#ffffff', '#ef4135'],
    verticalFlag: true,
    leagueId: 'fra-ligue1',
    cups: [{ id: 'fra-coupe', name: 'Кубок Франції (Coupe de France)', tab: 'Coupe de France', create: coupeDeFrance }],
    superCup: { name: 'Суперкубок Франції (Trophée des Champions)', format: 'match', timing: 'start', initialPair: ['psg', 'lens'] },
  },
];

export function countryOf(leagueId: string): CountryDef {
  const country = COUNTRIES.find((c) => c.leagueId === leagueId);
  if (!country) throw new Error(`Невідома країна ліги: ${leagueId}`);
  return country;
}

/** Задел: турніри збірних з'являться пізніше. */
export const NATIONAL_TOURNAMENTS = [
  { id: 'world-cup', icon: '🌍', name: 'Чемпіонат світу' },
  { id: 'euro', icon: '⭐', name: 'Чемпіонат Європи (Євро)' },
  { id: 'nations-league', icon: '🛡', name: 'Ліга націй УЄФА' },
];
