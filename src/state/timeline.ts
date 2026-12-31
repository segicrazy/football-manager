// Історія по сезонах: як змінювалась сила клубів і чим кожен турнір закінчився для команди.
import { clubs, getLeague, getTeam, nameOf } from '../data';
import { countryOf } from '../data/countries';
import { eventDef } from '../data/events';
import { eventGames, eventWinner } from '../domain/event';
import { cupGames, seasonLeague, summarizeSeason } from '../domain/season';
import { computeStandings } from '../domain/standings';
import type { GameRecord, GameState, SeasonSummary } from '../domain/types';
import { strengthOf } from './reducer';

/** Сила на початку сезону й після нього; to = null, поки сезон триває. */
export interface StrengthSpan {
  from: number;
  to: number | null;
}

export interface StrengthChange {
  teamId: string;
  from: number;
  to: number;
}

const archivedRating = (state: GameState, teamId: string, year: number) =>
  state.history.find((s) => s.startYear === year && s.ratings?.[teamId] !== undefined)?.ratings![teamId];

export function strengthSpan(state: GameState, teamId: string, year: number): StrengthSpan | null {
  const from = archivedRating(state, teamId, year);
  if (from !== undefined) return { from, to: archivedRating(state, teamId, year + 1) ?? strengthOf(state, teamId) };
  const current = Object.values(state.seasons).some((s) => s.startYear === year && s.teamIds.includes(teamId));
  return current ? { from: strengthOf(state, teamId), to: null } : null;
}

/**
 * Зміни сили всіх клубів після останнього заархівованого сезону не пізніше year.
 * null — жоден сезон ще не переведено на наступний, тож сила ніде не мінялась.
 */
export function strengthChanges(state: GameState, year: number): { year: number; list: StrengthChange[] } | null {
  const years = state.history.filter((s) => s.ratings && s.startYear <= year).map((s) => s.startYear);
  if (!years.length) return null;
  const last = Math.max(...years);
  const list = clubs.map(({ id }) => {
    const span = archivedRating(state, id, last) !== undefined ? strengthSpan(state, id, last) : null;
    const now = strengthOf(state, id);
    return { teamId: id, from: span?.from ?? now, to: span?.to ?? now };
  });
  list.sort((a, b) => b.to - b.from - (a.to - a.from) || b.to - a.to || getTeam(a.teamId).name.localeCompare(getTeam(b.teamId).name, 'uk'));
  return { year: last, list };
}

export interface StoryLine {
  tournament: string;
  result: string;
  won?: boolean;
}

export interface SeasonStory {
  year: number;
  strength: StrengthSpan | null;
  lines: StoryLine[];
}

export function ordinal(n: number): string {
  const [ten, hundred] = [n % 10, n % 100];
  if (ten === 1 && hundred !== 11) return `${n}-ше`;
  if (ten === 2 && hundred !== 12) return `${n}-ге`;
  if (ten === 3 && hundred !== 13) return `${n}-тє`;
  if ((ten === 7 || ten === 8) && hundred !== 17 && hundred !== 18) return `${n}-ме`;
  return `${n}-те`;
}

const involves = (teamId: string) => (g: { homeId: string | null; awayId: string | null }) => g.homeId === teamId || g.awayId === teamId;
const roundName = (g: GameRecord) => g.stage?.split(' · ').slice(1).join(' · ') ?? '';

/** Чемпіонат, кубки та Суперкубок однієї країни за сезон. */
function domesticLines(teamId: string, s: SeasonSummary, ongoing: boolean): StoryLine[] {
  const lines: StoryLine[] = [];
  const league = getLeague(s.leagueId).name;
  const place = s.table.findIndex((r) => r.teamId === teamId) + 1;
  if (place) {
    const row = s.table[place - 1];
    const diff = row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff;
    lines.push({
      tournament: league,
      result: row.played ? `${ongoing && !s.leagueComplete ? 'зараз ' : ''}${ordinal(place)} місце, ${row.points} оч., ${row.goalsFor}-${row.goalsAgainst} (${diff})` : 'ще не грали',
      won: s.leagueComplete && place === 1,
    });
  }
  const { cups } = countryOf(s.leagueId);
  // Суперкубок з одного матчу назви не має — його показує s.superCup нижче.
  const own = (s.games ?? []).filter((g) => (g.competition === 'cup' || g.competition === 'supercup') && g.stage && involves(teamId)(g));
  const byCup = new Map(own.map((g) => [g.stage!.split(' · ')[0], g]));
  for (const [tab, last] of byCup) {
    if (tab === 'Суперкубок') continue;
    const index = cups.findIndex((c) => c.tab === tab);
    const winner = index === 0 ? s.cupWinnerId : index > 0 ? s.otherCups?.[cups[index].id] : null;
    const round = roundName(last);
    lines.push({
      tournament: index >= 0 ? cups[index].name : tab,
      result: winner === teamId ? 'Переможець' : round === 'Фінал' && winner ? 'Фіналіст' : index >= 0 ? round : 'зіграні',
      won: winner === teamId,
    });
  }
  if (s.superCup && involves(teamId)(s.superCup)) {
    lines.push({ tournament: 'Суперкубок', result: s.superCup.winnerId === teamId ? 'Переможець' : 'Фіналіст', won: s.superCup.winnerId === teamId });
  } else if (byCup.has('Суперкубок')) {
    lines.push({ tournament: 'Суперкубок', result: roundName(byCup.get('Суперкубок')!) });
  }
  return lines;
}

const QUALIFYING = /^(\d-й раунд|Раунд плей-оф)$/;

/** Чим для команди закінчився єврокубок чи турнір збірних. */
function eventLine(teamId: string, eventId: string, games: GameRecord[], winner: string | null): StoryLine | null {
  const own = games.filter(involves(teamId));
  if (!own.length) return null;
  const def = eventDef(eventId);
  const line = (result: string, won = false): StoryLine => ({ tournament: def.name, result, won });
  if (winner === teamId) return line('Переможець', true);
  const round = roundName(own.at(-1)!);
  const group = round.match(/^(.*), тур \d+$/);
  if (group) {
    if (def.kind !== 'euro') return line(`${group[1]}, груповий етап`);
    const table = games.filter((g) => roundName(g).startsWith(`${group[1]}, тур`));
    const ids = [...new Set(table.flatMap((g) => [g.homeId, g.awayId]))];
    const place = computeStandings(ids, table.map((g, i) => ({ ...g, id: String(i) })), nameOf, 'goals').findIndex((r) => r.teamId === teamId) + 1;
    return line(`${ordinal(place)} місце в основному етапі`);
  }
  if (def.kind === 'euro' && QUALIFYING.test(round)) return line(`кваліфікація, ${round.toLowerCase()}`);
  if (round === 'Фінал') return line(winner ? 'Фіналіст' : 'у фіналі');
  return line(round);
}

/** Усі сезони клубу, від новішого: сила та результат у кожному турнірі. */
export function teamStory(state: GameState, teamId: string): SeasonStory[] {
  const years = new Map<number, StoryLine[]>();
  const add = (year: number, ...lines: StoryLine[]) => {
    if (lines.length) years.set(year, [...(years.get(year) ?? []), ...lines]);
  };
  for (const s of state.history) add(s.startYear, ...domesticLines(teamId, s, false));
  for (const season of Object.values(state.seasons)) {
    const summary = summarizeSeason(seasonLeague(season), season);
    if (summary) add(season.startYear, ...domesticLines(teamId, summary, true));
    else if (season.teamIds.includes(teamId)) add(season.startYear, { tournament: getLeague(season.leagueId).name, result: 'ще не грали' });
  }
  const events = [
    ...state.eventHistory.map((s) => ({ id: s.eventId, year: s.edition, games: s.games, winner: s.winnerId })),
    ...Object.values(state.events).map((e) => ({ id: e.id, year: e.edition, games: eventGames(eventDef(e.id), e), winner: eventWinner(eventDef(e.id), e) })),
  ];
  for (const e of events) {
    const line = eventLine(teamId, e.id, e.games, e.winner);
    if (line) add(e.year, line);
  }
  for (const t of state.customs) {
    if (!t.includeInStats) continue;
    if (t.cup) {
      const own = cupGames(t.cup, t.name).filter(involves(teamId));
      if (own.length) add(t.startYear, { tournament: t.name, result: roundName(own.at(-1)!) });
    } else if (t.teamIds.includes(teamId)) {
      const table = computeStandings(t.teamIds, t.matches, nameOf, 'goals');
      const place = table.findIndex((r) => r.teamId === teamId) + 1;
      if (table[place - 1].played) add(t.startYear, { tournament: t.name, result: `${ordinal(place)} місце, ${table[place - 1].points} оч.` });
    }
  }
  return [...years].sort((a, b) => b[0] - a[0]).map(([year, lines]) => ({ year, lines, strength: strengthSpan(state, teamId, year) }));
}

