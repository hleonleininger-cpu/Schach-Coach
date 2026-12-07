import { describe, expect, it } from 'vitest';
import { duelIndex, duelLeft, duelOutcome, seeded } from '../core/duel';

describe('Duell', () => {
  it('liefert bei gleichem Startwert dieselbe Folge', () => {
    const a = Array.from({ length: 20 }, (_, n) => duelIndex(12345, n, 500));
    const b = Array.from({ length: 20 }, (_, n) => duelIndex(12345, n, 500));
    expect(a).toEqual(b);
    expect(a.every((i) => i >= 0 && i < 500)).toBe(true);
  });
  it('unterscheidet Startwerte', () => {
    const a = Array.from({ length: 20 }, (_, n) => duelIndex(1, n, 500));
    const b = Array.from({ length: 20 }, (_, n) => duelIndex(2, n, 500));
    expect(a).not.toEqual(b);
  });
  it('wiederholt sich selten', () => {
    const idx = Array.from({ length: 30 }, (_, n) => duelIndex(777, n, 2000));
    expect(new Set(idx).size).toBeGreaterThan(27);
  });
  it('Zufallszahlen liegen in [0,1)', () => {
    const r = seeded(9);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it('wertet aus und zählt die Zeit', () => {
    expect(duelOutcome(5, 3)).toBe('win');
    expect(duelOutcome(2, 3)).toBe('lose');
    expect(duelOutcome(3, 3)).toBe('draw');
    expect(duelLeft(0, 0)).toBe(180);
    expect(duelLeft(0, 60_000)).toBe(120);
    expect(duelLeft(0, 999_000)).toBe(0);
  });
});
