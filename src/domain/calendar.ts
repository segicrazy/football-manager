// Єдиний календар клубного сезону: 40 тижнів із серпня до травня.
export const WEEKS = 40;

/** Тиждень, на який припадає тур ліги: тури рівномірно розкладені по сезону. */
export const leagueWeek = (round: number, total: number) => Math.floor(((round - 1) * WEEKS) / total) + 1;

/** Раунди кубка: фінал — на останньому тижні. */
export const cupWeek = (index: number, rounds: number) => Math.ceil(((index + 1) * WEEKS) / rounds);

/** Єврокубки: кваліфікація в серпні, основний етап восени й узимку, плей-оф навесні. */
export const EURO_QUALIFYING = [1, 2, 3, 4];
export const EURO_MATCHDAYS = [6, 9, 12, 15, 18, 21, 24, 27];
export const EURO_KNOCKOUT = [30, 32, 34, 36, 40];

export function weekDates(year: number, week: number): string {
  const day = (offset: number) => addDays(weekStart(year, week), offset);
  const format = new Intl.DateTimeFormat('uk', { day: 'numeric', month: 'long' });
  return `${format.format(day(0))} – ${format.format(day(6))}`;
}

/** Понеділок тижня сезону: перший тиждень починається з першого понеділка серпня. */
export function weekStart(year: number, week: number): Date {
  const first = new Date(year, 7, 1);
  const monday = 1 + ((8 - first.getDay()) % 7);
  return new Date(year, 7, monday + 7 * (week - 1));
}

export const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

/** Тур ліги грають у суботу; другий тур того самого тижня — у середу. */
export function roundDate(year: number, round: number, total: number): Date {
  const week = leagueWeek(round, total);
  const second = round > 1 && leagueWeek(round - 1, total) === week;
  return addDays(weekStart(year, week), second ? 2 : 5);
}

export const shortDate = (date: Date) => new Intl.DateTimeFormat('uk', { day: 'numeric', month: 'short' }).format(date);
