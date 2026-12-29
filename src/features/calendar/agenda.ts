import { getTeam } from '../../data';
import { COUNTRIES, countryOf } from '../../data/countries';
import { eventDef } from '../../data/events';
import { addDays, cupWeek, EURO_KNOCKOUT, EURO_MATCHDAYS, EURO_QUALIFYING, roundDate, weekStart } from '../../domain/calendar';
import { winnerOf } from '../../domain/cup';
import type { GameState, Match } from '../../domain/types';
import { eventOf } from '../../state/events';
import { clubYear, totalRounds } from '../../state/reducer';

export type AgendaKind = 'league' | 'cup' | 'ucl' | 'uel' | 'uecl';

export interface AgendaItem {
  date: Date;
  kind: AgendaKind;
  title: string;
  sub: string;
  done: boolean;
  leagueId?: string;
  round?: number;
  eventId?: string;
}

const played = (m: Match) => m.homeGoals !== null && m.awayGoals !== null;
const KNOCKOUT = ['Стикові матчі', '1/8 фіналу', '1/4 фіналу', '1/2 фіналу', 'Фінал'];

/** Усі ігрові дні клубного сезону: ліги та кубки країн, за якими стежить гравець, і єврокубки. */
export function agenda(state: GameState): AgendaItem[] {
  const year = clubYear(state);
  const mine = state.career ? getTeam(state.career.teamId) : null;
  const items: AgendaItem[] = [];

  for (const country of COUNTRIES.filter((c) => c.id === mine?.country || state.favorites.includes(c.id))) {
    const season = state.seasons[country.leagueId];
    if (!season || season.startYear !== year) continue;
    const total = totalRounds(season);
    for (let round = 1; round <= total; round++) {
      const matches = season.matches.filter((m) => m.round === round);
      const own = mine && matches.find((m) => m.homeId === mine.id || m.awayId === mine.id);
      items.push({
        date: roundDate(year, round, total),
        kind: 'league',
        title: `${country.name} · тур ${round}`,
        sub: own
          ? `${getTeam(own.homeId).name} ${own.homeGoals ?? '–'} : ${own.awayGoals ?? '–'} ${getTeam(own.awayId).name}`
          : matches.length
            ? `Зіграно ${matches.filter(played).length} з ${matches.length}`
            : 'Календар ще не складено',
        done: matches.length > 0 && matches.every(played),
        leagueId: country.leagueId,
        round,
      });
    }
    for (const def of countryOf(country.leagueId).cups) {
      const cup = season.cups[def.id];
      cup.rounds.forEach((ties, i) => {
        items.push({
          date: addDays(weekStart(year, cupWeek(i, cup.rounds.length)), 2),
          kind: 'cup',
          title: `${country.name} · ${def.tab}`,
          sub: cup.names[i],
          done: ties.every((t) => winnerOf(t) !== null),
          leagueId: country.leagueId,
        });
      });
    }
  }

  for (const id of ['ucl', 'uel', 'uecl'] as const) {
    const event = eventOf(state, id);
    if (event.edition !== year) continue;
    const def = eventDef(id);
    // Ліга чемпіонів грає у вівторок, решта — у четвер.
    const day = id === 'ucl' ? 1 : 3;
    const push = (week: number, sub: string, done: boolean) =>
      items.push({ date: addDays(weekStart(year, week), day), kind: id, title: def.name, sub, done, eventId: id });
    const { q, l, ko } = event.stages;
    if (event.entries?.withQualifying) {
      EURO_QUALIFYING.forEach((week, i) =>
        push(week, ['1-й раунд кваліфікації', '2-й раунд кваліфікації', '3-й раунд кваліфікації', 'Раунд плей-оф'][i], q?.kind === 'cup' && q.cup.rounds[i].every((t) => winnerOf(t) !== null)),
      );
    }
    EURO_MATCHDAYS.slice(0, id === 'uecl' ? 6 : 8).forEach((week, i) => {
      const matches = l?.kind === 'groups' ? l.matches.filter((m) => m.round === i + 1) : [];
      push(week, `Основний етап · тур ${i + 1}`, matches.length > 0 && matches.every(played));
    });
    EURO_KNOCKOUT.forEach((week, i) => push(week, KNOCKOUT[i], ko?.kind === 'cup' && !!ko.cup.rounds[i]?.every((t) => winnerOf(t) !== null)));
  }

  return items.sort((a, b) => a.date.getTime() - b.date.getTime());
}
