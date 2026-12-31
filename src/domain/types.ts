import type { StandingRow } from './standings';

export type CrestShape = 'shield' | 'circle' | 'hexagon' | 'swiss' | 'diamond';
export type CrestPattern = 'halves' | 'stripes' | 'hoops' | 'sash' | 'chief';

export type Confederation = 'UEFA' | 'CONMEBOL' | 'CONCACAF' | 'CAF' | 'AFC' | 'OFC';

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
  /** Лише клуби: 1 — вища ліга, 2 — друга, 3 — нижчі (грають тільки в кубках). Без урахування ротації сезонів. */
  tier?: 1 | 2 | 3;
  /** Дубль або молодіжна команда: не підвищується. */
  reserve?: boolean;
  /** Лише збірні: прапор 4:3 у public/ та конфедерація. */
  flag?: string;
  confederation?: Confederation;
}

export type ZoneId = 'champions' | 'qualification' | 'europe' | 'conference' | 'playoff' | 'relegation' | 'knockout';

export interface Zone {
  id: ZoneId;
  from: number;
  to: number;
  label: string;
}

/** 'h2h' — спершу очні зустрічі (УПЛ); 'goals' — спершу різниця та забиті (АПЛ). */
export type Tiebreak = 'h2h' | 'goals';

export type SplitFormat = { size: number; legs: number; half?: 'up' | 'down' }[];

export interface League {
  id: string;
  name: string;
  country: string;
  startYear: number;
  teamIds: string[];
  zones: Zone[];
  tiebreak?: Tiebreak;
  /** Кількість кіл; без поля — два. */
  legs?: number;
  /** Групи другого етапу згори донизу; legs 0 — група більше не грає. */
  split?: SplitFormat;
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
  /** Куди в раунді r стає переможець пари i попереднього раунду (slots[r][i]); типово — на місце i. */
  slots?: (number[] | null)[];
  /** Ці команди жеребкуються між собою, решта — між собою. */
  paths?: string[];
}

export interface Rotation {
  relegated: string[];
  promoted: string[];
}

export interface Season {
  leagueId: string;
  startYear: number;
  currentRound: number;
  /** Склад вищої ліги в цьому сезоні. */
  teamIds: string[];
  /** Сезон завершено: хто вже напевно міняє дивізіон (стики лежать у cups.playoff). */
  rotation: Rotation | null;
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
export type Competition = 'league' | 'cup' | 'supercup' | 'friendly' | 'euro' | 'national';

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
  /** Хто змінив дивізіон після сезону. */
  moved?: Rotation;
  /** Сила команд у тому сезоні — для графіка. */
  ratings?: Record<string, number>;
  /** Немає в архівах, створених до версії 3: лишилась тільки таблиця. */
  games?: GameRecord[];
}

/** Етап із групами або загальною таблицею (одна група). */
export interface GroupsStage {
  kind: 'groups';
  groups: string[][];
  matches: Match[];
  /** Відкритий тур. */
  round: number;
}

export interface CupStage {
  kind: 'cup';
  cup: Cup;
}

export type Stage = GroupsStage | CupStage;

/** Матч, уже врахований у рейтингу ФІФА: [господарі, гості, зміна господарів, зміна гостей, рахунок]. */
export type RatedGame = [string, string, number, number, string];

/** Учасники єврокубка, обрані користувачем. */
export interface EuroEntries {
  main: string[];
  qualifying: string[];
  /** false — усі 36 команд одразу в основному етапі. */
  withQualifying: boolean;
  /** true — порядок кваліфікації задано за регламентом (спочатку учасники 1-го раунду), а не за рейтингом. */
  ordered?: boolean;
  /** Ліга чемпіонів: чемпіони країн — окремий «шлях чемпіонів» у кваліфікації. */
  champions?: string[];
}

/** Багатоетапний турнір: збірні або єврокубок. */
export interface EventState {
  id: string;
  /** Рік фіналу (збірні) або початку сезону (єврокубки). */
  edition: number;
  /** Проведені жеребкування за id етапу. */
  stages: Record<string, Stage>;
  /** Учасники фінального турніру, обрані без відбору. */
  field: string[] | null;
  /** Ліга націй: склад ліг A–D; без нього — реальний розклад 2026/27. */
  leagues?: string[][];
  entries: EuroEntries | null;
  rated: Record<string, RatedGame>;
}

export interface EventSummary {
  eventId: string;
  edition: number;
  winnerId: string | null;
  runnerUpId: string | null;
  games: GameRecord[];
}

/** Зміни рейтингу ФІФА відносно стартових балів. */
export interface FifaRating {
  /** Лише збірні, чиї бали змінились. */
  points: Record<string, number>;
  /** Бали до останнього перерахунку — для стрілок. */
  before: Record<string, number> | null;
  /** Тур, результати якого входять в останній перерахунок. */
  mark: string;
}

/** Суперкубок УЄФА за сезонами; ключ — рік сезону, переможці якого грають. */
export type SuperCups = Record<string, Tie>;

export interface UefaRating {
  /** Бали завершених у застосунку єврокубків: рік → клуб → бали. */
  seasons: Record<string, Record<string, number>>;
  /** Для коефіцієнтів країн: рік → країна → [сума балів клубів, кількість клубів]. */
  countries: Record<string, Record<string, [number, number]>>;
  /** Коефіцієнти клубів до останнього перерахунку. */
  before: Record<string, number> | null;
  /** Місця країн на той самий момент. */
  countryRanks?: Record<string, number>;
  /** За якими правилами очок зроблено знімок. */
  rules?: number;
  mark: string;
}

export interface Career {
  teamId: string;
  /** Сезон, на який поставлено ціль. */
  year: number;
  target: number;
  confidence: number;
  fired: boolean;
  offers: string[];
  /** Репутація тренера 0–100; у старих сейвах рахується з клубу. */
  reputation?: number;
  /** Збірна, яку тренують паралельно з клубом. */
  nationId?: string;
  seasons: { year: number; teamId: string; place: number; size: number; target: number; champion: boolean }[];
}

export interface GameState {
  /** Країни, закріплені зірочкою на Головній. */
  favorites: string[];
  activeLeagueId: string;
  /** Відкритий турнір конструктора; null — реальна країна activeLeagueId. */
  activeCustomId: string | null;
  seasons: Record<string, Season>;
  customs: CustomTournament[];
  history: SeasonSummary[];
  /** Змінена вручну сила команд; решта — з бази. */
  strengths: Record<string, number>;
  /** Поступова зміна сили клубу від стартової за зіграні сезони. */
  drift: Record<string, number>;
  /** Позиція в єдиному календарі клубного сезону. */
  calendar: { year: number; week: number };
  career: Career | null;
  /** Клуби, що змінили дивізіон: клуб → новий дивізіон. */
  moves: Record<string, string>;
  /** Турніри збірних та єврокубки за id. */
  events: Record<string, EventState>;
  eventHistory: EventSummary[];
  fifa: FifaRating;
  uefa: UefaRating;
  superCups?: SuperCups;
  /** Клуб і збірна року: рік → команда. */
  awards?: { clubs: Record<string, string>; nations: Record<string, string> };
}
