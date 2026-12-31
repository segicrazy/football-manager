// Багатоетапний турнір: спільна логіка етапів. Описи самих турнірів — у data/events.ts.
import { getTeam, nameOf } from '../data';
import { cupRunnerUp, cupWinner, emptyTie, isCupDone, winnerOf } from './cup';
import type { Rng } from './random';
import { scheduleId } from './schedule';
import { computeStandings, type StandingRow } from './standings';
import type { Category, Cup, EuroEntries, EventState, GameRecord, GroupsStage, Match, Stage, Tiebreak, Zone } from './types';

export interface DrawContext {
  event: EventState;
  /** Рейтинг для посіву: ФІФА для збірних, коефіцієнт УЄФА для клубів. */
  rating: (id: string) => number;
  rng: Rng;
  /** Вибулі з раунду кваліфікації іншого єврокубка того самого сезону. */
  dropped: (eventId: string, round: number) => string[];
  /** Чемпіони країн цього сезону: вони йдуть окремим шляхом кваліфікації. */
  champions?: () => string[];
}

export interface StageDef {
  id: string;
  name: string;
  section: 'qualifying' | 'finals';
  /** Етапи, які треба дограти до жеребкування цього. */
  needs: string[];
  /** Етапи інших турнірів, з яких сюди приходять клуби: [турнір, етап]. */
  external?: [string, string][];
  draw: (ctx: DrawContext) => Stage;
  /** Зони таблиці — що дає місце в групі. */
  zones?: Zone[];
  tiebreak?: Tiebreak;
  /** Усі матчі на нейтральному полі. */
  neutral?: boolean;
  /** Коефіцієнт важливості I для рейтингу ФІФА; ties — кількість пар у раунді (0 — група). */
  importance?: (ties: number) => number;
  /** Плей-оф фінального розділу, де за поразку бали ФІФА все ж знімаються (Ліга націй). */
  lossCounts?: boolean;
  /** Матч за третє місце: з'являється сам, щойно відомі переможені в півфіналах цього етапу. */
  thirdPlaceOf?: string;
}

export interface EventDef {
  id: string;
  kind: 'national' | 'euro';
  name: string;
  icon: string;
  /** Коротко про формат. */
  format: string;
  /** Рік першого розіграшу в застосунку та крок між розіграшами. */
  firstEdition: number;
  cycle: number;
  /** Етап, у якому визначається переможець. */
  finalStage: string;
  stages: StageDef[];
  /** Збірні: учасники фінального турніру без відбору, за рейтингом. */
  fieldByRating?: (ctx: DrawContext) => string[];
  /** Єврокубки: скільки клубів потрібно в основному етапі та кваліфікації. */
  entrySizes?: { main: number; qualifying: number };
  /** Готовий стан розіграшу з реальним жеребом; null — звичайний порожній. */
  preset?: (edition: number) => Pick<EventState, 'entries' | 'stages'> | null;
}

export const categoryOf = (def: EventDef): Category => (def.kind === 'euro' ? 'clubs' : 'national');

export const emptyEntries = (): EuroEntries => ({ main: [], qualifying: [], withQualifying: true });

export const createEvent = (def: EventDef, edition = def.firstEdition): EventState => ({
  id: def.id,
  edition,
  stages: {},
  field: null,
  entries: def.kind === 'euro' ? emptyEntries() : null,
  rated: {},
  ...def.preset?.(edition),
});

/** Потрібна кількість клубів з урахуванням режиму без кваліфікації. */
export function entrySizes(def: EventDef, entries: EuroEntries) {
  const { main, qualifying } = def.entrySizes!;
  return entries.withQualifying ? { main, qualifying } : { main: 36, qualifying: 0 };
}

const entriesReady = (def: EventDef, event: EventState) => {
  if (!event.entries) return true;
  const sizes = entrySizes(def, event.entries);
  return event.entries.main.length === sizes.main && event.entries.qualifying.length === sizes.qualifying;
};

const played = (m: Match) => m.homeGoals !== null && m.awayGoals !== null;

export const stageRounds = (stage: GroupsStage) => stage.matches.reduce((max, m) => Math.max(max, m.round), 1);

export const isGroupsDone = (stage: GroupsStage) => stage.matches.every(played);

export const isStageDone = (stage: Stage | undefined): boolean =>
  stage !== undefined && (stage.kind === 'groups' ? isGroupsDone(stage) : isCupDone(stage.cup));

/** Етап потрібен лише тоді, коли його не пропущено: відбір — без обраних учасників, кваліфікація — з клубами в ній. */
export function isStageUsed(event: EventState, stage: StageDef): boolean {
  if (stage.section === 'finals') return true;
  return event.entries ? event.entries.withQualifying : event.field === null;
}

const needsOf = (def: EventDef, event: EventState, stage: StageDef) =>
  stage.needs.filter((id) => isStageUsed(event, def.stages.find((s) => s.id === id)!));

export const canDrawStage = (def: EventDef, event: EventState, stage: StageDef): boolean =>
  !event.stages[stage.id] &&
  !stage.thirdPlaceOf &&
  isStageUsed(event, stage) &&
  entriesReady(def, event) &&
  needsOf(def, event, stage).every((id) => isStageDone(event.stages[id]));

/** Етапи, що спираються на цей (прямо чи через інші). */
export function dependentStages(def: EventDef, stageId: string): string[] {
  const direct = def.stages.filter((s) => s.needs.includes(stageId) || s.thirdPlaceOf === stageId).map((s) => s.id);
  return [...new Set(direct.flatMap((id) => [id, ...dependentStages(def, id)]))];
}

/** Результати етапу не можна міняти, доки проведено жереб наступного: він спирається на них. */
export const isStageLocked = (def: EventDef, event: EventState, stageId: string): boolean =>
  def.stages.some((s) => s.needs.includes(stageId) && event.stages[s.id] !== undefined);

/** Прибирає етап разом з усіма, що від нього залежать. */
export function removeStage(def: EventDef, event: EventState, stageId: string): EventState {
  const gone = new Set([stageId, ...dependentStages(def, stageId)]);
  return { ...event, stages: Object.fromEntries(Object.entries(event.stages).filter(([id]) => !gone.has(id))) };
}

/** Пара за третє місце завжди відповідає переможеним у півфіналах. */
export function syncThirdPlace(def: EventDef, event: EventState): EventState {
  const third = def.stages.find((s) => s.thirdPlaceOf);
  if (!third) return event;
  const source = event.stages[third.thirdPlaceOf!];
  const semis = source?.kind === 'cup' ? source.cup.rounds.at(-2)! : [];
  const losers = semis.map((t) => {
    const winner = winnerOf(t);
    return winner && (winner === t.homeId ? t.awayId : t.homeId);
  });
  const old = event.stages[third.id];
  if (losers.length !== 2 || losers.some((id) => !id)) return old ? removeStage(def, event, third.id) : event;
  if (old?.kind === 'cup' && [old.cup.rounds[0][0].homeId, old.cup.rounds[0][0].awayId].every((id, i) => id === losers[i])) return event;
  const cup: Cup = {
    rounds: [[emptyTie(losers[0], losers[1])]],
    entrants: [losers as string[]],
    names: ['За 3-тє місце'],
    redraw: false,
  };
  return { ...event, stages: { ...event.stages, [third.id]: { kind: 'cup', cup } } };
}

const tableCache = new WeakMap<GroupsStage, Partial<Record<Tiebreak, StandingRow[][]>>>();

/** Таблиці груп; етапи незмінні, тому результат можна запам'ятати. */
export function stageTables(stage: GroupsStage, tiebreak: Tiebreak = 'h2h'): StandingRow[][] {
  const cached = tableCache.get(stage) ?? {};
  tableCache.set(stage, cached);
  return (cached[tiebreak] ??= stage.groups.map((ids) => {
    const own = new Set(ids);
    return computeStandings(ids, stage.matches.filter((m) => own.has(m.homeId)), nameOf, tiebreak);
  }));
}

/**
 * Команди, що посіли в групах місце place, — від кращої. Якщо групи різного розміру,
 * матчі з командами понад найменший розмір не рахуються (правило УЄФА для других місць).
 */
export function rankPlaced(stage: GroupsStage, place: number, tiebreak: Tiebreak = 'h2h') {
  const size = Math.min(...stage.groups.map((g) => g.length));
  return stageTables(stage, tiebreak)
    .map((table, group) => {
      const top = table.slice(0, size).map((r) => r.teamId);
      const { teamId } = table[place - 1];
      const row =
        table.length === size
          ? table[place - 1]
          : computeStandings(top, stage.matches.filter((m) => top.includes(m.homeId) && top.includes(m.awayId)), nameOf, tiebreak).find((r) => r.teamId === teamId)!;
      return { teamId, group, row };
    })
    .sort(
      (a, b) =>
        b.row.points - a.row.points ||
        b.row.goalDiff - a.row.goalDiff ||
        b.row.goalsFor - a.row.goalsFor ||
        // Лише незмінні ознаки: порядок має бути тим самим і після наступних матчів.
        getTeam(b.teamId).strength - getTeam(a.teamId).strength ||
        a.teamId.localeCompare(b.teamId),
    );
}

/** Тури з пар → матчі з календарними ідентифікаторами. */
export const toMatches = (rounds: readonly (readonly (readonly [string, string])[])[]): Match[] =>
  rounds.flatMap((pairs, r) =>
    pairs.map(([homeId, awayId]) => ({
      id: scheduleId(r + 1, homeId, awayId),
      round: r + 1,
      homeId,
      awayId,
      homeGoals: null,
      awayGoals: null,
    })),
  );

export interface StageGame {
  /** Груповий етап: id матчу; плей-оф: «раунд.пара.матч». */
  key: string;
  round: number;
  /** Кількість пар у раунді плей-оф; 0 — груповий матч. */
  ties: number;
  homeId: string;
  awayId: string;
  homeGoals: number;
  awayGoals: number;
  homePens: number | null;
  awayPens: number | null;
}

/** Зіграні матчі етапу за турами. Пенальті двоматчевих пар не вказуються: на рейтинг вони не впливають. */
export function stageGames(stage: Stage): StageGame[] {
  if (stage.kind === 'groups') {
    return stage.matches
      .filter(played)
      .sort((a, b) => a.round - b.round)
      .map((m) => ({
        key: m.id,
        round: m.round,
        ties: 0,
        homeId: m.homeId,
        awayId: m.awayId,
        homeGoals: m.homeGoals!,
        awayGoals: m.awayGoals!,
        homePens: null,
        awayPens: null,
      }));
  }
  return stage.cup.rounds.flatMap((ties, round) => {
    const first: StageGame[] = [];
    const second: StageGame[] = [];
    ties.forEach((t, slot) => {
      if (!t.homeId || !t.awayId) return;
      const base = { round, ties: ties.length, homePens: null, awayPens: null };
      if (t.homeGoals !== null && t.awayGoals !== null) {
        const pens = t.legs === 2 ? {} : { homePens: t.homePens, awayPens: t.awayPens };
        first.push({ ...base, key: `${round}.${slot}.1`, homeId: t.homeId, awayId: t.awayId, homeGoals: t.homeGoals, awayGoals: t.awayGoals, ...pens });
      }
      if (t.legs === 2 && t.homeGoals2 != null && t.awayGoals2 != null) {
        second.push({ ...base, key: `${round}.${slot}.2`, homeId: t.awayId, awayId: t.homeId, homeGoals: t.awayGoals2, awayGoals: t.homeGoals2 });
      }
    });
    return [...first, ...second];
  });
}

/** Усі зіграні матчі турніру — для статистики, форми та архіву. */
export function eventGames(def: EventDef, event: EventState): GameRecord[] {
  return def.stages.flatMap((s) => {
    const stage = event.stages[s.id];
    if (!stage) return [];
    return stageGames(stage).map((g) => ({
      competition: def.kind,
      round: g.round,
      stage: `${def.name} · ${stage.kind === 'cup' ? stage.cup.names[g.round] : `${s.name}, тур ${g.round}`}`,
      homeId: g.homeId,
      awayId: g.awayId,
      homeGoals: g.homeGoals,
      awayGoals: g.awayGoals,
      homePens: g.homePens,
      awayPens: g.awayPens,
    }));
  });
}

const finalCup = (def: EventDef, event: EventState): Cup | null => {
  const stage = event.stages[def.finalStage];
  return stage?.kind === 'cup' ? stage.cup : null;
};

export const eventWinner = (def: EventDef, event: EventState): string | null => {
  const cup = finalCup(def, event);
  return cup && cupWinner(cup);
};

export const eventRunnerUp = (def: EventDef, event: EventState): string | null => {
  const cup = finalCup(def, event);
  return cup && cupRunnerUp(cup);
};

/** Розіграш клубного турніру — це сезон (2026/27), збірних — рік фіналу. */
export const editionLabel = (def: EventDef, edition: number) =>
  def.kind === 'euro' || def.id === 'nations' ? `${edition}/${String((edition + 1) % 100).padStart(2, '0')}` : String(edition);
