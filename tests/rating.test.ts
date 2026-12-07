import { describe, expect, it } from 'vitest';
import { MIN_RD, START_RATING, applyResult, decayRd, expectedScore } from '../core/rating';

describe('rating', () => {
  it('erwartet 50 % gegen gleich starken Gegner', () => {
    expect(expectedScore(1500, 1500)).toBeCloseTo(0.5, 5);
    expect(expectedScore(1700, 1500)).toBeGreaterThan(0.6);
  });
  it('steigt bei Erfolg, fällt bei Misserfolg', () => {
    const up = applyResult(START_RATING, 1200, 1);
    const down = applyResult(START_RATING, 1200, 0);
    expect(up.rating).toBeGreaterThan(1200);
    expect(down.rating).toBeLessThan(1200);
    expect(up.games).toBe(1);
  });
  it('bewegt sich anfangs stark und später kaum', () => {
    const first = applyResult(START_RATING, 1200, 1).rating - 1200;
    let r = START_RATING;
    for (let i = 0; i < 80; i++) r = applyResult(r, r.rating, i % 2);
    const late = applyResult(r, r.rating, 1).rating - r.rating;
    expect(first).toBeGreaterThan(60);
    expect(late).toBeLessThan(first / 3);
    expect(r.rd).toBeGreaterThanOrEqual(MIN_RD);
    expect(r.rd).toBeLessThan(100);
  });
  it('findet die wahre Stärke', () => {
    // Spieler mit wahrer Stärke 1800: löst Aufgaben nahe 1800 mit der passenden Wahrscheinlichkeit
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    let r = START_RATING;
    for (let i = 0; i < 400; i++) {
      const opp = r.rating + (rnd() - 0.5) * 200;
      const win = rnd() < expectedScore(1800, opp);
      r = applyResult(r, opp, win ? 1 : 0);
    }
    expect(Math.abs(r.rating - 1800)).toBeLessThan(120);
  });
  it('Unsicherheit wächst ohne Training', () => {
    const r = { rating: 1500, rd: 60, games: 100 };
    expect(decayRd(r, 30).rd).toBeGreaterThan(60);
    expect(decayRd(r, 0)).toEqual(r);
  });
});
