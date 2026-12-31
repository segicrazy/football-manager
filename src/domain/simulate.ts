import type { Rng } from './random';

// Миттєвий рахунок без симуляції гри: голи кожної сторони — розподіл Пуассона,
// середнє залежить від різниці сил та домашнього поля.
const HOME_BASE = 1.45;
const AWAY_BASE = 1.12;
const STRENGTH_FACTOR = 0.028;
const PENALTY_RATE = 0.75;

/** «Більше сенсацій»: сила важить менше, а голів трохи більше. */
export type SimulationStyle = 'real' | 'wild';
let style: SimulationStyle = 'real';
export const setSimulationStyle = (next: SimulationStyle) => {
  style = next;
};

export function expectedGoals(homeStrength: number, awayStrength: number, neutral = false): [number, number] {
  const diff = homeStrength - awayStrength;
  const clamp = (x: number) => Math.min(4, Math.max(0.2, x));
  const base = (HOME_BASE + AWAY_BASE) / 2;
  const factor = style === 'wild' ? STRENGTH_FACTOR * 0.55 : STRENGTH_FACTOR;
  const pace = style === 'wild' ? 1.2 : 1;
  return [
    clamp(pace * (neutral ? base : HOME_BASE) * Math.exp(factor * diff)),
    clamp(pace * (neutral ? base : AWAY_BASE) * Math.exp(-factor * diff)),
  ];
}

function poisson(mean: number, rng: Rng): number {
  const limit = Math.exp(-mean);
  let p = rng();
  let goals = 0;
  while (p > limit && goals < 9) {
    p *= rng();
    goals++;
  }
  return goals;
}

export function generateScore(
  homeStrength: number,
  awayStrength: number,
  rng: Rng = Math.random,
  neutral = false,
): [number, number] {
  const [home, away] = expectedGoals(homeStrength, awayStrength, neutral);
  return [poisson(home, rng), poisson(away, rng)];
}

/** Серія пенальті за правилами: по 5 ударів із достроковим завершенням, далі до першої різниці. */
export function generatePenalties(rng: Rng = Math.random): [number, number] {
  const score: [number, number] = [0, 0];
  const taken = [0, 0];
  const decided = () =>
    score[0] - score[1] > 5 - taken[1] || score[1] - score[0] > 5 - taken[0];

  for (let kick = 0; kick < 10 && !decided(); kick++) {
    const side = kick % 2;
    taken[side]++;
    if (rng() < PENALTY_RATE) score[side]++;
  }
  for (let extra = 0; score[0] === score[1]; extra++) {
    if (extra >= 20) {
      score[0]++; // запобіжник від нескінченної серії
      break;
    }
    if (rng() < PENALTY_RATE) score[0]++;
    if (rng() < PENALTY_RATE) score[1]++;
  }
  return score;
}
