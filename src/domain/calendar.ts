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
  const day = (offset: number) => new Date(year, 7, 3 + 7 * (week - 1) + offset);
  const format = new Intl.DateTimeFormat('uk', { day: 'numeric', month: 'long' });
  return `${format.format(day(0))} – ${format.format(day(6))}`;
}
