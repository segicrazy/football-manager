// Двоетапні чемпіонати сезону 2026/27 (2026): після першого етапу ліга ділиться на групи.
import type { SplitFormat } from '../domain/types';

const g = (size: number, legs: number, half?: 'up' | 'down') => ({ size, legs, ...(half && { half }) });

/** Ключ — id країни; legs — кола першого етапу. */
export const FORMATS: Record<string, { legs: number; split: SplitFormat }> = {
  scotland: { legs: 3, split: [g(6, 1), g(6, 1)] },
  austria: { legs: 2, split: [g(6, 2), g(6, 2)] },
  switzerland: { legs: 3, split: [g(6, 1), g(6, 1)] },
  denmark: { legs: 2, split: [g(6, 2), g(6, 2)] },
  // Середня група Греції стартує з половиною очок.
  greece: { legs: 2, split: [g(4, 2), g(4, 2, 'up'), g(6, 2)] },
  cyprus: { legs: 2, split: [g(6, 1), g(8, 1)] },
  israel: { legs: 2, split: [g(6, 2), g(8, 1)] },
  bulgaria: { legs: 2, split: [g(4, 2), g(4, 2), g(6, 2)] },
  serbia: { legs: 2, split: [g(6, 1), g(8, 1)] },
  romania: { legs: 2, split: [g(6, 2, 'up'), g(10, 1, 'up')] },
  slovakia: { legs: 2, split: [g(6, 2), g(6, 2)] },
  albania: { legs: 3, split: [g(6, 1), g(4, 1)] },
  wales: { legs: 2, split: [g(6, 1), g(10, 1)] },
  'northern-ireland': { legs: 3, split: [g(6, 1), g(6, 1)] },
  gibraltar: { legs: 2, split: [g(6, 1), g(5, 1)] },
  moldova: { legs: 2, split: [g(6, 2, 'down'), g(2, 0)] },
  finland: { legs: 2, split: [g(6, 1), g(6, 1)] },
  malta: { legs: 1, split: [g(6, 1), g(6, 1)] },
  // Середня група Чехії грає плей-оф, тут вона лишається на місцях першого етапу.
  czechia: { legs: 2, split: [g(6, 1), g(4, 0), g(6, 1)] },
};
