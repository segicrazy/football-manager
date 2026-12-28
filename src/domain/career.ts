// Режим «Моя команда»: ціль правління, довіра та пропозиції від інших клубів.
import { clubs, getTeam } from '../data';
import { shuffle, type Rng } from './random';
import type { Career } from './types';

export const START_CONFIDENCE = 60;
const FIRED = 20;

/** Ціль — місце в таблиці, якого чекають від клубу з такою силою серед суперників. */
export function objectiveFor(teamId: string, rivals: readonly string[], strength: (id: string) => number): number {
  const size = rivals.length;
  const rank = [...rivals].sort((a, b) => strength(b) - strength(a)).indexOf(teamId) + 1;
  if (rank <= 1) return 1;
  if (rank <= 4) return rank + 1;
  if (rank <= size / 2) return Math.ceil(size / 2);
  return Math.max(rank, size - 3);
}

export const objectiveText = (target: number, size: number) =>
  target === 1 ? 'Виграти чемпіонат' : target >= size - 3 ? 'Уникнути вильоту' : `Фінішувати не нижче ${target}-го місця`;

/** Пропозиції: після успіху — сильніші клуби, після провалу — слабші. */
export function offersFor(teamId: string, step: 'up' | 'down', rng: Rng = Math.random): string[] {
  const own = getTeam(teamId).strength;
  const pool = clubs.filter((c) => c.id !== teamId && c.tier === 1 && (step === 'up' ? c.strength > own && c.strength <= own + 10 : c.strength < own && c.strength >= own - 15));
  return shuffle(pool.map((c) => c.id), rng).slice(0, 3);
}

export function judge(career: Career, place: number, size: number, champion: boolean, rng: Rng = Math.random): Career {
  const met = place <= career.target;
  const change = met ? 15 + Math.min(10, (career.target - place) * 3) : -Math.min(35, 10 + (place - career.target) * 4);
  const confidence = Math.max(0, Math.min(100, career.confidence + change + (champion ? 10 : 0)));
  const fired = confidence <= FIRED;
  const offers = fired ? offersFor(career.teamId, 'down', rng) : met && (champion || career.target - place >= 3 || confidence >= 90) ? offersFor(career.teamId, 'up', rng) : [];
  return {
    ...career,
    confidence,
    fired,
    offers,
    seasons: [...career.seasons, { year: career.year, teamId: career.teamId, place, size, target: career.target, champion }],
  };
}
