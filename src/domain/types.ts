import type { StandingRow } from './standings';

export type CrestShape = 'shield' | 'circle' | 'hexagon' | 'swiss' | 'diamond';
export type CrestPattern = 'halves' | 'stripes' | 'hoops' | 'sash' | 'chief';

export interface Team {
  id: string;
  name: string;
  /** Коротка назва для таблиць. */
  short?: string;
  city?: string;
  code: string;
  /** Сила команди 1..100. */
  strength: number;
  colors: [string, string];
  crest?: { shape: CrestShape; pattern: CrestPattern };
  /** Шлях у public/, напр. "logos/shakhtar.png". */
  logo?: string;
  country?: string;
  division?: string;
}

export type ZoneId = 'champions' | 'qualification' | 'europe' | 'conference' | 'playoff' | 'relegation';

export interface Zone {
  id: ZoneId;
  from: number;
  to: number;
  label: string;
}

/** 'h2h' — спершу очні зустрічі (УПЛ); 'goals' — спершу різниця та забиті (АПЛ). */
export type Tiebreak = 'h2h' | 'goals';

export interface League {
  id: string;
  name: string;
  country: string;
  startYear: number;
  teamIds: string[];
  zones: Zone[];
  tiebreak?: Tiebreak;
}

export interface Match {
  id: string;
  round: number;
  homeId: string;
  awayId: string;
  homeGoals: number | null;
  awayGoals: number | null;
}

/** Матч на виліт: учасники можуть бути ще невідомі. */
export interface Tie {
  homeId: string | null;
  awayId: string | null;
  homeGoals: number | null;
  awayGoals: number | null;
  homePens: number | null;
  awayPens: number | null;
  /** 2 — двоматчеве протистояння; homeId приймає перший матч. */
  legs?: 2;
  /** Голи команди homeId та awayId у матчі-відповіді. */
  homeGoals2?: number | null;
  awayGoals2?: number | null;
}

/** Сітка на виліт: від першого раунду до фіналу. */
export interface Cup {
  rounds: Tie[][];
  /** Команди, що вступають у турнір саме в цьому раунді. */
  entrants: string[][];
  names: string[];
  /** true — кожен раунд жеребкується заново; false — переможці йдуть по сітці. */
  redraw: boolean;
}

export interface Season {
  leagueId: string;
  startYear: number;
  currentRound: number;
  matches: Match[];
  /** Кубки країни за id. */
  cups: Record<string, Cup>;
  /** Учасники зберігаються разом із рахунком: якщо вони змінились, рахунок не застосовується. */
  superCup: Tie | null;
  /** Пара Суперкубка, обрана вручну [господарі, гості]; null — визначається автоматично. */
  superPair: [string, string] | null;
  /** Пара за підсумками минулого сезону (Суперкубок перед стартом); null — за поточним. */
  superAuto: [string, string] | null;
}

export type Category = 'clubs' | 'national';

/** Турнір, створений у конструкторі. */
export interface CustomTournament {
  id: string;
  name: string;
  category: Category;
  format: 'league' | 'cup';
  /** Ліга: кількість кіл. Кубок: матчів у протистоянні. */
  legs: 1 | 2;
  teamIds: string[];
  /** Власні команди цього турніру. */
  teams: Team[];
  /** Скільки верхніх і нижніх місць підсвічувати в таблиці. */
  zonesTop: number;
  zonesBottom: number;
  currentRound: number;
  matches: Match[];
  cup: Cup | null;
  /** Чи входять матчі в загальну статистику. */
  includeInStats: boolean;
  /** Сезон, у якому турнір рахується в статистиці. */
  startYear: number;
}

/** friendly — задел: товариські матчі ще не створюються. */
export type Competition = 'league' | 'cup' | 'supercup' | 'friendly';

/** Зіграний матч будь-якого турніру. round: тур ліги або індекс раунду кубка. */
export interface GameRecord {
  competition: Competition;
  round: number;
  homeId: string;
  awayId: string;
  homeGoals: number;
  awayGoals: number;
  homePens: number | null;
  awayPens: number | null;
  /** Назва кубка й раунду (немає у старих архівах). */
  stage?: string;
}

export interface SeasonSummary {
  leagueId: string;
  startYear: number;
  /** Чи дограно всі матчі чемпіонату; якщо ні, championId — лідер на момент завершення. */
  leagueComplete: boolean;
  championId: string | null;
  /** Володар головного кубка країни. */
  cupWinnerId: string | null;
  /** Другий фіналіст головного кубка (для Суперкубка чотирьох). */
  cupFinalistId?: string | null;
  /** Володарі інших кубків за id. */
  otherCups?: Record<string, string | null>;
  superCup: (Tie & { winnerId: string }) | null;
  table: StandingRow[];
  /** Немає в архівах, створених до версії 3: лишилась тільки таблиця. */
  games?: GameRecord[];
}

export interface GameState {
  activeLeagueId: string;
  /** Відкритий турнір конструктора; null — реальна країна activeLeagueId. */
  activeCustomId: string | null;
  seasons: Record<string, Season>;
  customs: CustomTournament[];
  history: SeasonSummary[];
  /** Змінена вручну сила команд; решта — з бази. */
  strengths: Record<string, number>;
}
