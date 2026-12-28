// Жеребкування: групи з кошиками, пари з посівом, календар загальної таблиці єврокубків.
import { shuffle, type Rng } from './random';

/**
 * Розподіл по групах. ids впорядковані за посівом; кожні `count` команд — окремий кошик.
 * Неповний останній кошик іде в останні групи (так Євро-2028: A–F по 4, G–L по 5).
 * allowed перевіряє обмеження (напр. конфедерації); якщо виконати їх неможливо, вони відкидаються.
 */
export function drawGroups(
  ids: readonly string[],
  count: number,
  rng: Rng,
  allowed: (group: readonly string[], id: string) => boolean = () => true,
): string[][] {
  const pots: string[][] = [];
  for (let i = 0; i < ids.length; i += count) pots.push(ids.slice(i, i + count));

  const attempt = (rule: typeof allowed): string[][] | null => {
    const groups: string[][] = Array.from({ length: count }, () => []);
    for (const pot of pots) {
      const open = groups.map((_, i) => i).slice(count - pot.length);
      const seat = new Map<number, string>();
      // Паросполучення «команда — група» з випадковим порядком спроб.
      const place = (id: string, seen: Set<number>): boolean => {
        for (const g of shuffle(open, rng)) {
          if (seen.has(g) || !rule(groups[g], id)) continue;
          seen.add(g);
          const other = seat.get(g);
          if (other === undefined || place(other, seen)) {
            seat.set(g, id);
            return true;
          }
        }
        return false;
      };
      if (!shuffle(pot, rng).every((id) => place(id, new Set()))) return null;
      seat.forEach((id, g) => groups[g].push(id));
    }
    return groups;
  };

  for (let i = 0; i < 100; i++) {
    const groups = attempt(allowed);
    if (groups) return groups;
  }
  return attempt(() => true)!;
}

/** Сильніша половина проти слабшої; слабші приймають перший матч. */
export function seededPairs(ids: readonly string[], rng: Rng): [string, string][] {
  const half = ids.length / 2;
  const strong = shuffle(ids.slice(0, half), rng);
  return shuffle(ids.slice(half), rng).map((weak, i) => [weak, strong[i]]);
}

/** Розподіл третіх місць: slots[i] — групи, з яких може прийти суперник i-го матчу. */
export function assignThirds(slots: readonly string[], groups: readonly string[]): string[] {
  const result: string[] = [];
  const solve = (i: number): boolean => {
    if (i === slots.length) return true;
    for (const g of groups) {
      if (result.includes(g) || !slots[i].includes(g)) continue;
      result[i] = g;
      if (solve(i + 1)) return true;
      result.length = i;
    }
    return false;
  };
  if (!solve(0)) return [...groups];
  return result;
}

type Pair = [string, string];

/** Круговий метод: усі пари кошиків, розкладені по турах. */
function potRounds(n: number): [number, number][][] {
  const list = Array.from({ length: n }, (_, i) => i);
  return Array.from({ length: n - 1 }, () => {
    const pairs = Array.from({ length: n / 2 }, (_, i): [number, number] => [list[i], list[n - 1 - i]]);
    list.splice(1, 0, list.pop()!);
    return pairs;
  });
}

/** Орієнтує пари вздовж замкнених маршрутів: у кожної команди порівну домашніх і виїзних матчів. */
function balanceHome(rounds: Pair[][]): Pair[][] {
  const edges = rounds.flat();
  const byTeam = new Map<string, number[]>();
  edges.forEach((e, i) => e.forEach((id) => byTeam.set(id, [...(byTeam.get(id) ?? []), i])));
  const used = new Set<number>();
  const host: string[] = [];
  for (const start of byTeam.keys()) {
    let at = start;
    for (;;) {
      const next = byTeam.get(at)!.find((i) => !used.has(i));
      if (next === undefined) break;
      used.add(next);
      host[next] = at;
      at = edges[next][0] === at ? edges[next][1] : edges[next][0];
    }
  }
  let i = 0;
  return rounds.map((round) => round.map(([a, b]) => (host[i++] === a ? [a, b] : [b, a])));
}

/**
 * Тури, де кожна команда грає із суперниками з кожного кошика:
 * 4 кошики по 9 (ЛЧ, ЛЄ) — по двоє з кошика, вдома і в гостях, 8 турів;
 * парні кошики (ЛК: 6 по 6; Золотий кубок: 4 по 2) — по одному з кошика.
 */
export function leaguePhaseRounds(pots: readonly (readonly string[])[], rng: Rng): Pair[][] {
  const size = pots[0].length;
  const rounds: Pair[][] = [];
  if (size % 2 === 0) {
    rounds.push(pots.flatMap((pot) => Array.from({ length: size / 2 }, (_, i): Pair => [pot[2 * i], pot[2 * i + 1]])));
    potRounds(pots.length).forEach((pairs, r) =>
      rounds.push(pairs.flatMap(([p, q]) => pots[p].map((id, i): Pair => [id, pots[q][(i + r) % size]]))),
    );
    return shuffle(balanceHome(rounds), rng);
  }

  // Непарний кошик не ділиться на пари сам: цикли двох кошиків з'єднуємо одним перехресним колом.
  const color = (i: number) => (i === size - 1 ? 2 : i % 2);
  const mixed: Pair[][] = [[], [], []];
  for (const pot of pots) pot.forEach((id, i) => mixed[color(i)].push([id, pot[(i + 1) % size]]));
  for (const [p, q] of [[0, 1], [2, 3]]) {
    pots[p].forEach((id, i) => mixed[3 - color(i) - color((i + size - 1) % size)].push([id, pots[q][i]]));
  }
  rounds.push(...mixed);
  const cross = (pairs: number[][], shift: number, swap: boolean) =>
    rounds.push(
      pairs.flatMap(([p, q]) =>
        pots[p].map((id, i): Pair => (swap ? [pots[q][(i + shift) % size], id] : [id, pots[q][(i + shift) % size]])),
      ),
    );
  cross([[0, 1], [2, 3]], 2, true);
  for (const pairs of [[[0, 2], [1, 3]], [[0, 3], [1, 2]]]) {
    cross(pairs, 0, false);
    cross(pairs, 1, true);
  }
  return shuffle(rounds, rng);
}

/** Жереб загальної таблиці; переставляє команди в кошиках, щоб співвітчизники не зустрічалися (наскільки можливо). */
export function drawLeaguePhase(ids: readonly string[], potCount: number, countryOf: (id: string) => string, rng: Rng): Pair[][] {
  const size = ids.length / potCount;
  const pots = Array.from({ length: potCount }, (_, p) => shuffle(ids.slice(p * size, (p + 1) * size), rng));
  // Шаблон будуємо на номерах місць, а потім шукаємо, хто де сидить.
  const seats = pots.map((pot, p) => pot.map((_, i) => String(p * size + i)));
  const template = leaguePhaseRounds(seats, rng);
  const order = pots.flat();
  const rivals: number[][] = order.map(() => []);
  template.flat().forEach(([a, b]) => {
    rivals[+a].push(+b);
    rivals[+b].push(+a);
  });
  const clashes = (seat: number) => rivals[seat].filter((r) => countryOf(order[r]) === countryOf(order[seat])).length;
  for (let step = 0; step < 6000; step++) {
    const p = Math.floor(rng() * potCount);
    const a = p * size + Math.floor(rng() * size);
    const b = p * size + Math.floor(rng() * size);
    const before = clashes(a) + clashes(b);
    if (a === b || before === 0) continue;
    [order[a], order[b]] = [order[b], order[a]];
    if (clashes(a) + clashes(b) > before) [order[a], order[b]] = [order[b], order[a]];
  }
  return template.map((round) => round.map(([a, b]) => [order[+a], order[+b]]));
}
