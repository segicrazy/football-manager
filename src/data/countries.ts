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
}

export interface CountryDef {
  id: string;
  name: string;
  /** Смужки прапорця зверху вниз. */
  flag: string[];
  leagueId: string;
  /** Перший кубок — головний: його володар грає в Суперкубку. */
  cups: CupDef[];
  superCup: {
    name: string;
    /** end — за підсумками поточного сезону; start — перед стартом, за минулим. */
    timing: 'end' | 'start';
    initialPair?: [string, string];
  };
}

const ids = (division: string) => [...teams.values()].filter((t) => t.division === division).map((t) => t.id);

function ukrainianCup(): Cup {
  const sizes = [8, 4, 2, 1];
  return createCup(
    sizes.map((size, i) => ({ name: stageName(size), size, entrants: i === 0 ? getLeague('ukr-premier').teamIds : [] })),
  );
}

/** Клуби АПЛ за місцем минулого сезону (спочатку — за силою): першими йдуть учасники єврокубків. */
function premierByRank(previous?: SeasonSummary): string[] {
  if (previous) return previous.table.map((r) => r.teamId);
  return [...getLeague('eng-premier').teamIds].sort((a, b) => teams.get(b)!.strength - teams.get(a)!.strength);
}

function faCup(): Cup {
  const rounds: CupRoundSpec[] = [
    { name: '1-й раунд', size: 40, entrants: [...ids('l1'), ...ids('l2'), ...ids('nl').slice(0, 32)] },
    { name: '2-й раунд', size: 20 },
    { name: '3-й раунд', size: 32, entrants: [...getLeague('eng-premier').teamIds, ...ids('ch')] },
    { name: '4-й раунд', size: 16 },
    { name: '5-й раунд', size: 8 },
    { name: '1/4 фіналу', size: 4 },
    { name: '1/2 фіналу', size: 2 },
    { name: 'Фінал', size: 1 },
  ];
  return createCup(rounds, true);
}

function eflCup(previous?: SeasonSummary): Cup {
  const preliminary = ['york', 'rochdale', 'tranmere', 'crawley'];
  const lower = [...ids('ch'), ...ids('l1'), ...ids('l2')].filter((id) => !preliminary.includes(id));
  const premier = premierByRank(previous);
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

export const COUNTRIES: CountryDef[] = [
  {
    id: 'ukraine',
    name: 'Україна',
    flag: ['#0057b7', '#ffd700'],
    leagueId: 'ukr-premier',
    cups: [{ id: 'ukr-cup', name: 'Кубок України', tab: 'Кубок України', create: ukrainianCup }],
    superCup: { name: 'Суперкубок України', timing: 'end' },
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
    superCup: { name: 'Суперкубок Англії (Community Shield)', timing: 'start', initialPair: ['arsenal', 'man-city'] },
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
