import type { StandingRow } from './standings';

export type CrestShape = 'shield' | 'circle' | 'hexagon' | 'swiss' | 'diamond';
export type CrestPattern = 'halves' | 'stripes' | 'hoops' | 'sash' | 'chief';

export interface Team {
  id: string;
  name: string;
  city: string;
  code: string;
  /** Сила команди 1..100. */
  strength: number;
  colors: [string, string];
  crest?: { shape: CrestShape; pattern: CrestPattern };
  /** Шлях у public/, напр. "logos/shakhtar.png". */
  logo?: string;
}

export type ZoneId = 'champions' | 'europe' | 'playoff' | 'relegation';

export interface Zone {
  id: ZoneId;
  from: number;
  to: number;
  label: string;
}

export interface League {
  id: string;
  name: string;
  country: string;
  startYear: number;
  teamIds: string[];
  zones: Zone[];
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
}

/** rounds[0] — 1/8 (8 пар), [1] — 1/4, [2] — 1/2, [3] — фінал. */
export interface Cup {
  rounds: Tie[][];
}

export interface Season {
  leagueId: string;
  startYear: number;
  currentRound: number;
  matches: Match[];
  cup: Cup;
  /** Учасники зберігаються разом із рахунком: якщо вони змінились, рахунок не застосовується. */
  superCup: Tie | null;
  /** Пара Суперкубка, обрана вручну [господарі, гості]; null — визначається автоматично. */
  superPair: [string, string] | null;
}

/** friendly — задел: товариські матчі ще не створюються. */
export type Competition = 'league' | 'cup' | 'supercup' | 'friendly';

/** Зіграний матч будь-якого турніру. round: тур УПЛ або індекс раунду Кубка. */
export interface GameRecord {
  competition: Competition;
  round: number;
  homeId: string;
  awayId: string;
  homeGoals: number;
  awayGoals: number;
  homePens: number | null;
  awayPens: number | null;
}

export interface SeasonSummary {
  leagueId: string;
  startYear: number;
  /** Чи дограно всі матчі чемпіонату; якщо ні, championId — лідер на момент завершення. */
  leagueComplete: boolean;
  championId: string | null;
  cupWinnerId: string | null;
  superCup: (Tie & { winnerId: string }) | null;
  table: StandingRow[];
  /** Немає в архівах, створених до версії 3: лишилась тільки таблиця. */
  games?: GameRecord[];
}

export interface GameState {
  activeLeagueId: string;
  seasons: Record<string, Season>;
  history: SeasonSummary[];
  /** Змінена вручну сила команд; решта — з бази. */
  strengths: Record<string, number>;
}
