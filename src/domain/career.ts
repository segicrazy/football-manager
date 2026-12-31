// Режим «Моя команда»: ціль правління, довіра та пропозиції від інших клубів.
import { clubs, getTeam, nations } from '../data';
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

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

/** Репутація на старті кар'єри: що сильніший перший клуб, то вища. */
export const startReputation = (teamId: string) => clamp(Math.round((getTeam(teamId).strength - 45) / 0.55) - 10, 5, 75);

export const reputationOf = (career: Career) => career.reputation ?? startReputation(career.teamId);

export const reputationTitle = (value: number) =>
  value >= 85 ? 'Легенда' : value >= 65 ? 'Топ-тренер' : value >= 45 ? 'Відомий' : value >= 25 ? 'Перспективний' : 'Новачок';

/** Найсильніша команда, яка готова покликати тренера з такою репутацією. */
export const strengthCap = (reputation: number) => Math.round(45 + reputation * 0.55);

/** Три клуби, що кличуть за репутацією: з найсильніших, яким тренер цікавий. */
export function invitations(teamId: string, reputation: number, rng: Rng = Math.random): string[] {
  const cap = strengthCap(reputation);
  const pool = clubs.filter((c) => c.id !== teamId && c.tier === 1 && c.strength <= cap && c.strength >= cap - 12);
  return shuffle(pool.map((c) => c.id), rng).slice(0, 3);
}

/** Збірні, що пропонують роботу паралельно з клубом. */
export function nationInvitations(reputation: number, year: number): string[] {
  const cap = strengthCap(reputation) + 6;
  const pool = nations.filter((n) => n.strength <= cap).sort((a, b) => b.strength - a.strength);
  if (reputation < 20 || !pool.length) return [];
  // Без випадковості: пропозиції не міняються, доки не минув сезон.
  const near = pool.slice(0, 12);
  return [0, 1, 2].flatMap((i) => near[(year * 5 + i * 4) % near.length]?.id ?? []).filter((id, i, list) => list.indexOf(id) === i);
}

/** Пропозиції: після успіху — сильніші клуби, після провалу — слабші. */
export function offersFor(teamId: string, step: 'up' | 'down', rng: Rng = Math.random): string[] {
  const own = getTeam(teamId).strength;
  const pool = clubs.filter((c) => c.id !== teamId && c.tier === 1 && (step === 'up' ? c.strength > own && c.strength <= own + 10 : c.strength < own && c.strength >= own - 15));
  return shuffle(pool.map((c) => c.id), rng).slice(0, 3);
}

export function judge(career: Career, place: number, size: number, champion: boolean, rng: Rng = Math.random, trophies = 0): Career {
  const met = place <= career.target;
  const change = met ? 15 + Math.min(10, (career.target - place) * 3) : -Math.min(35, 10 + (place - career.target) * 4);
  const confidence = Math.max(0, Math.min(100, career.confidence + change + (champion ? 10 : 0)));
  const fired = confidence <= FIRED;
  const gain = (met ? 6 + Math.min(8, (career.target - place) * 2) : -Math.min(12, 3 + (place - career.target) * 2)) + (champion ? 10 : 0) + trophies * 5;
  const reputation = clamp(reputationOf(career) + gain, 0, 100);
  // Запрошення за репутацією приходять після кожного сезону; успішний сезон додає сильніші клуби.
  const better = met && (champion || career.target - place >= 3 || confidence >= 90) ? offersFor(career.teamId, 'up', rng) : [];
  const offers = fired
    ? offersFor(career.teamId, 'down', rng)
    : [...new Set([...better, ...invitations(career.teamId, reputation, rng).filter((id) => getTeam(id).strength > getTeam(career.teamId).strength)])].slice(0, 3);
  return {
    ...career,
    confidence,
    reputation,
    fired,
    offers,
    seasons: [...career.seasons, { year: career.year, teamId: career.teamId, place, size, target: career.target, champion }],
  };
}
