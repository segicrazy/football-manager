import { describe, expect, it } from 'vitest';
import { eventDef } from '../data/events';
import { eventOf } from '../state/events';
import { initialState, reducer } from '../state/reducer';
import { breakdown } from './breakdown';
import { eventGames } from './event';
import { CLUB_BONUS, uefaRanking } from './ratings';
import type { GameEntry } from './stats';

describe('справедливість рейтингів', () => {
  it('вихід в основний етап ЛЧ дорожчий за всі бонуси переможця ЛК', () => {
    expect(CLUB_BONUS.ucl[0]).toBeGreaterThan(CLUB_BONUS.uecl.reduce((sum, v) => sum + v, 0));
  });

  it('верх клубного рейтингу — переважно учасники Ліги чемпіонів', () => {
    let state = initialState();
    for (let i = 0; i < 3; i++) for (const id of ['ucl', 'uel', 'uecl']) state = reducer(state, { type: 'event', id, op: { type: 'autoAll' } });
    const played = new Set(eventGames(eventDef('ucl'), eventOf(state, 'ucl')).filter((g) => g.stage?.includes('Основний етап')).flatMap((g) => [g.homeId, g.awayId]));
    expect(uefaRanking(state).slice(0, 10).filter((r) => played.has(r.teamId)).length).toBeGreaterThanOrEqual(7);
  });

  it('статистика команди розкладається по турнірах', () => {
    const game = (competition: GameEntry['competition'], tournamentId: string, homeGoals: number): GameEntry => ({ competition, tournamentId, startYear: 2026, round: 1, homeId: 'shakhtar', awayId: 'dynamo', homeGoals, awayGoals: 1, homePens: null, awayPens: null });
    const lines = breakdown([game('euro', 'ucl', 2), game('league', 'upl', 1), game('cup', 'upl', 0), game('euro', 'ucl', 3)], 'shakhtar');
    expect(lines.map((l) => [l.played, l.won, l.drawn, l.lost])).toEqual([[1, 0, 1, 0], [1, 0, 0, 1], [2, 2, 0, 0]]);
    expect(lines.at(-1)!.name).toBe('Ліга чемпіонів');
  });
});
