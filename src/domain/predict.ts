import type { Result } from './standings';

/** Форма зсуває силу щонайбільше на 4 пункти в кожен бік; без матчів не впливає. */
const formShift = (form: readonly Result[]) =>
  form.length ? (form.reduce((sum, r) => sum + (r === 'W' ? 3 : r === 'D' ? 1 : 0), 0) / (3 * form.length) - 0.5) * 8 : 0;

/** Шанси у відсотках на нейтральному полі: [перемога А, нічия, перемога Б], разом 100. */
export function winChances(strengthA: number, formA: readonly Result[], strengthB: number, formB: readonly Result[]): [number, number, number] {
  const gap = strengthA + formShift(formA) - strengthB - formShift(formB);
  const expected = 1 / (1 + 10 ** (-gap / 30));
  // Нічия найімовірніша між рівними.
  const draw = 0.08 + 0.2 * (1 - Math.abs(2 * expected - 1));
  const a = Math.round(100 * (1 - draw) * expected);
  const d = Math.round(100 * draw);
  return [a, d, 100 - a - d];
}
