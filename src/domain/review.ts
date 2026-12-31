// Зведення по сезону, трофеї клубу та найпринциповіший матч туру.
import { getLeague, getTeam, teams } from '../data';
import { COUNTRIES, type CountryDef } from '../data/countries';
import { eventDef, EVENTS } from '../data/events';
import { cupWinner } from './cup';
import { eventWinner } from './event';
import { euroPoints, uefaTotals } from './ratings';
import { isLeagueComplete, seasonLeague, summarizeSeason } from './season';
import type { GameState, Match, SeasonSummary } from './types';

/** Підсумки дограних ліг: архів і поточні сезони, чиї чемпіонати вже завершені. */
function finishedSeasons(state: GameState): SeasonSummary[] {
  const current = Object.values(state.seasons).flatMap((season) => {
    const league = seasonLeague(season);
    const summary = isLeagueComplete(league, season) ? summarizeSeason(league, season) : null;
    return summary ? [summary] : [];
  });
  return [...state.history.filter((s) => s.leagueComplete), ...current];
}

/** Чи дограні в сезоні year і чемпіонат, і головний кубок країни. */
export function countryDone(state: GameState, country: CountryDef, year: number): boolean {
  const season = state.seasons[country.leagueId];
  if (season?.startYear === year) {
    return isLeagueComplete(seasonLeague(season), season) && cupWinner(season.cups[country.cups[0].id]) !== null;
  }
  return state.history.some((s) => s.leagueId === country.leagueId && s.startYear === year);
}

const EURO = EVENTS.filter((e) => e.kind === 'euro');

/** Володар єврокубка сезону — поточного або вже архівованого. */
function euroWinner(state: GameState, id: string, year: number): string | null {
  const event = state.events[id];
  if (event?.edition === year) return eventWinner(eventDef(id), event);
  return state.eventHistory.find((s) => s.eventId === id && s.edition === year)?.winnerId ?? null;
}

/** Найсвіжіший сезон, у якому є хоч один переможець; null — ще немає чого підсумовувати. */
export function reviewYear(state: GameState): number | null {
  const years = [
    ...finishedSeasons(state).map((s) => s.startYear),
    ...state.eventHistory.filter((s) => s.winnerId && eventDef(s.eventId).kind === 'euro').map((s) => s.edition),
    ...EURO.flatMap((e) => {
      const event = state.events[e.id];
      return event && eventWinner(e, event) ? [event.edition] : [];
    }),
  ];
  return years.length ? Math.max(...years) : null;
}

export interface Mover {
  teamId: string;
  /** Місце серед учасників єврокубків до сезону та за набраним у ньому. */
  from: number;
  to: number;
}

export interface Extreme {
  teamId: string;
  goals: number;
  played: number;
}

export interface CountryWinners {
  id: string;
  name: string;
  winners: { title: string; teamId: string }[];
}

/** Чемпіон і володарі кубків кожної країни; чемпіонат — лише дограний, кубок — щойно зіграно фінал. */
function countryWinners(state: GameState, year: number): CountryWinners[] {
  return COUNTRIES.flatMap((c) => {
    const season = state.seasons[c.leagueId];
    const summary =
      state.history.find((s) => s.leagueId === c.leagueId && s.startYear === year) ??
      (season?.startYear === year ? summarizeSeason(seasonLeague(season), season) : null);
    if (!summary) return [];
    const winners = [
      { title: getLeague(c.leagueId).name, teamId: summary.leagueComplete ? summary.championId : null },
      ...c.cups.map((def, i) => ({ title: def.name, teamId: i === 0 ? summary.cupWinnerId : (summary.otherCups?.[def.id] ?? null) })),
      { title: c.superCup?.name ?? 'Суперкубок', teamId: summary.superCup?.winnerId ?? null },
    ].flatMap((w) => (w.teamId ? [{ title: w.title, teamId: w.teamId }] : []));
    return winners.length ? [{ id: c.id, name: c.name, winners }] : [];
  });
}

export interface SeasonReview {
  year: number;
  euro: { id: string; name: string; icon: string; winner: string | null }[];
  champions: { league: string; leagueId: string; teamId: string }[];
  countries: CountryWinners[];
  sensation: Mover | null;
  disappointment: Mover | null;
  /** Найсильніший клуб, що вилетів, — якщо це справді гранд своєї ліги. */
  fallen: string | null;
  attack: Extreme | null;
  defence: Extreme | null;
}

/** Найбільші зміни клубного рейтингу за сезон; вага сили розв'язує нічиї, коли бали ще нульові. */
function movers(state: GameState, year: number): [Mover | null, Mover | null] {
  const stored = state.uefa.seasons[year];
  const current = EURO.flatMap((e) => (state.events[e.id]?.edition === year ? [euroPoints(state.events[e.id])] : []));
  const earned: Record<string, number> = { ...stored };
  for (const points of current) for (const [id, v] of Object.entries(points)) earned[id] = (earned[id] ?? 0) + v;
  const ids = Object.keys(earned);
  if (!ids.length) return [null, null];
  const totals = uefaTotals(state);
  const before = (id: string) => (totals[id] ?? 0) - (earned[id] ?? 0) + getTeam(id).strength / 4;
  const after = (id: string) => before(id) + earned[id];
  const places = (value: (id: string) => number) => new Map([...ids].sort((a, b) => value(b) - value(a)).map((id, i) => [id, i + 1]));
  const old = places(before);
  const now = places(after);
  const list = ids.map((teamId) => ({ teamId, from: old.get(teamId)!, to: now.get(teamId)! })).sort((a, b) => b.from - b.to - (a.from - a.to));
  const best = list[0];
  const worst = list.at(-1)!;
  return [best.from > best.to ? best : null, worst.from < worst.to ? worst : null];
}

export function seasonReview(state: GameState, year: number): SeasonReview {
  const summaries = finishedSeasons(state).filter((s) => s.startYear === year);
  // Спершу найсильніші ліги — за силою чемпіона.
  const champions = summaries
    .flatMap((s) => (s.championId ? [{ league: getLeague(s.leagueId).name, leagueId: s.leagueId, teamId: s.championId }] : []))
    .sort((a, b) => getTeam(b.teamId).strength - getTeam(a.teamId).strength);
  const rows = summaries.flatMap((s) => s.table).filter((r) => r.played >= 10);
  const rate = (goals: number, played: number) => goals / played;
  const attack = [...rows].sort((a, b) => rate(b.goalsFor, b.played) - rate(a.goalsFor, a.played))[0];
  const defence = [...rows].sort((a, b) => rate(a.goalsAgainst, a.played) - rate(b.goalsAgainst, b.played))[0];
  const relegated = summaries.flatMap((s) => s.moved?.relegated ?? []).sort((a, b) => getTeam(b).strength - getTeam(a).strength)[0];
  const [sensation, disappointment] = movers(state, year);
  return {
    year,
    euro: EURO.map((e) => ({ id: e.id, name: e.name, icon: e.icon, winner: euroWinner(state, e.id, year) })),
    champions,
    countries: countryWinners(state, year),
    sensation,
    disappointment,
    fallen: relegated && getTeam(relegated).strength >= 55 ? relegated : null,
    attack: attack ? { teamId: attack.teamId, goals: attack.goalsFor, played: attack.played } : null,
    defence: defence ? { teamId: defence.teamId, goals: defence.goalsAgainst, played: defence.played } : null,
  };
}

export interface Trophy {
  icon: string;
  name: string;
  count: number;
}

const EVENT_TROPHY: Record<string, [string, string]> = {
  ucl: ['⭐', 'Ліга чемпіонів'],
  uel: ['🟠', 'Ліга Європи'],
  uecl: ['🟢', 'Ліга конференцій'],
};

/** Усі трофеї команди за історію збереження. */
export function trophies(state: GameState, teamId: string): Trophy[] {
  const isNation = teams.get(teamId)?.confederation !== undefined;
  const found = new Map<string, Trophy>();
  const add = (icon: string, name: string) => {
    const old = found.get(name);
    found.set(name, { icon, name, count: (old?.count ?? 0) + 1 });
  };
  for (const s of finishedSeasons(state)) if (s.championId === teamId) add('🏆', 'Чемпіонство');
  // Кубки й Суперкубки зараховуються, щойно зіграний фінал, навіть коли ліга ще триває.
  for (const s of state.history) {
    if (s.cupWinnerId === teamId) add('🥇', 'Кубок');
    for (const winner of Object.values(s.otherCups ?? {})) if (winner === teamId) add('🥇', 'Кубок');
    if (s.superCup?.winnerId === teamId) add('🥈', 'Суперкубок');
  }
  for (const season of Object.values(state.seasons)) {
    const country = COUNTRIES.find((c) => c.leagueId === season.leagueId)!;
    for (const def of country.cups) if (cupWinner(season.cups[def.id]) === teamId) add('🥇', 'Кубок');
    const summary = summarizeSeason(seasonLeague(season), season);
    if (summary?.superCup?.winnerId === teamId) add('🥈', 'Суперкубок');
  }
  const wins = [
    ...state.eventHistory.flatMap((s) => (s.winnerId === teamId ? [s.eventId] : [])),
    ...Object.values(state.events).flatMap((e) => (eventWinner(eventDef(e.id), e) === teamId ? [e.id] : [])),
  ];
  for (const id of wins) {
    const [icon, name] = EVENT_TROPHY[id] ?? [isNation ? '🌍' : eventDef(id).icon, eventDef(id).name];
    add(icon, name);
  }
  return [...found.values()];
}

/** Дербі та принципові протистояння: такі пари стають матчем туру частіше. */
const DERBIES = new Set(
  [
    'dynamo shakhtar', 'real-madrid barcelona', 'real-madrid atletico', 'barcelona espanyol', 'arsenal tottenham', 'man-city man-united', 'liverpool everton', 'man-united liverpool',
    'inter milan', 'juventus inter', 'roma lazio', 'bayern dortmund', 'dortmund schalke', 'psg marseille', 'lyon saint-etienne', 'porto benfica', 'benfica sporting', 'ajax feyenoord',
    'ajax psv', 'club-brugge anderlecht', 'galatasaray fenerbahce', 'galatasaray besiktas', 'sparta-praha slavia-praha', 'celtic rangers', 'olympiacos panathinaikos', 'red-star-belgrade fk-partizan',
    'gnk-dinamo-zagreb hnk-hajduk-split', 'legia-warsaw lech-poznan', 'sk-rapid-wien fk-austria-wien', 'basel zurich', 'fcsb dinamo-bucuresti', 'pfc-levski-sofia pfc-cska-sofia',
    'ferencvarosi-tc ujpest', 'maccabi-tel-aviv hapoel-tel-aviv', 'apoel ac-omonia',
    'arsenal chelsea', 'chelsea tottenham', 'newcastle sunderland', 'aston-villa birmingham', 'sevilla betis', 'athletic real-sociedad', 'juventus torino', 'genoa sampdoria', 'roma napoli',
    'gladbach koln', 'werder hamburg', 'monaco nice', 'hibernian heart-of-midlothian', 'aek-athens olympiacos', 'paok aris-thessaloniki', 'dynamo karpaty', 'fk-sarajevo fk-zeljeznicar-sarajevo',
    'dinamo-tbilisi dinamo-batumi', 'malmo-ff helsingborgs-if', 'brondby-if copenhagen',
  ].map((pair) => pair.split(' ').sort().join(' ')),
);

export const isDerby = (a: string, b: string) => DERBIES.has([a, b].sort().join(' '));

/** Найсильніша вивіска туру: сума сил, для дербі — з надбавкою. */
export function featuredMatch(matches: readonly Match[], strength: (id: string) => number): string | null {
  if (matches.length < 2) return null;
  const weight = (m: Match) => strength(m.homeId) + strength(m.awayId) + (isDerby(m.homeId, m.awayId) ? 30 : 0);
  return matches.reduce((best, m) => (weight(m) > weight(best) ? m : best)).id;
}
