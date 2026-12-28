// Список доступу УЄФА 2024–2027 (без Росії та Ліхтенштейну): які стадії дає місце країни в таблиці коефіцієнтів.
/** 'main' — основний етап, число — раунд кваліфікації від нуля. */
export type Slot = 'main' | number;

const Q1 = 0;
const Q2 = 1;
const Q3 = 2;
const PO = 3;
const between = (rank: number, from: number, to: number) => rank >= from && rank <= to;

/** Місця чемпіонату в Лізі чемпіонів за рейтингом країни: чемпіон, далі наступні за таблицею. */
export function championsSlots(rank: number): Slot[] {
  const list: Slot[] = [rank <= 10 ? 'main' : rank <= 14 ? PO : rank <= 23 ? Q2 : Q1];
  if (rank <= 6) list.push('main');
  else if (rank <= 9) list.push(Q3);
  else if (rank <= 15) list.push(Q2);
  if (rank <= 5) list.push('main');
  else if (rank === 6) list.push(Q3);
  if (rank <= 4) list.push('main');
  else if (rank === 5) list.push(Q3);
  return list;
}

/** Ліга Європи: місце володаря Кубка та місця з чемпіонату. */
export function europaSlots(rank: number): { cup: Slot | null; league: Slot[] } {
  const cup: Slot | null = rank <= 7 ? 'main' : rank <= 12 ? PO : rank <= 15 ? Q3 : rank <= 33 ? Q1 : null;
  const league: Slot[] = rank <= 5 ? ['main'] : rank <= 12 ? [Q2] : [];
  return { cup, league };
}

export function conferenceSlots(rank: number): { cup: Slot | null; league: Slot[] } {
  const cup: Slot | null = between(rank, 34, 44) ? Q2 : rank >= 45 ? Q1 : null;
  const league: Slot[] = [];
  if (rank <= 5) league.push(PO);
  if (between(rank, 16, 32)) league.push(Q2);
  if (rank >= 33) league.push(Q1);
  if (rank === 6 || between(rank, 7, 15)) league.push(Q2);
  if (between(rank, 13, 28)) league.push(Q2);
  if (between(rank, 29, 50)) league.push(Q1);
  return { cup, league };
}

/** Місця за таблицею ліги в кожному турнірі (без путівок володаря Кубка) — для зон. */
export function leaguePlaces(rank: number) {
  return { ucl: championsSlots(rank).length, uel: europaSlots(rank).league.length, uecl: conferenceSlots(rank).league.length };
}
