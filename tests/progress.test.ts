import { describe, expect, it } from 'vitest';
import { bestStreak, dayKey, levelOf, streakOf, xpForLevel, type DayActivity } from '../core/progress';

const d = (day: string, xp = 10): DayActivity => ({ day, xp, puzzles: 0, lessons: 0, reviews: 0 });

describe('progress', () => {
  it('zählt die Serie bis heute', () => {
    expect(streakOf([d('2026-03-01'), d('2026-03-02'), d('2026-03-03')], '2026-03-03')).toBe(3);
  });
  it('behält die Serie, wenn heute noch nichts gemacht wurde', () => {
    expect(streakOf([d('2026-03-01'), d('2026-03-02')], '2026-03-03')).toBe(2);
  });
  it('bricht bei einer Lücke ab', () => {
    expect(streakOf([d('2026-03-01'), d('2026-03-03')], '2026-03-03')).toBe(1);
    expect(streakOf([d('2026-03-01')], '2026-03-05')).toBe(0);
  });
  it('kommt über Monats- und Jahresgrenzen', () => {
    expect(streakOf([d('2025-12-31'), d('2026-01-01')], '2026-01-01')).toBe(2);
    expect(streakOf([d('2026-02-28'), d('2026-03-01')], '2026-03-01')).toBe(2);
  });
  it('ignoriert Tage ohne XP', () => {
    expect(streakOf([d('2026-03-02', 0), d('2026-03-03')], '2026-03-03')).toBe(1);
  });
  it('findet die beste Serie', () => {
    expect(bestStreak([d('2026-03-01'), d('2026-03-02'), d('2026-03-03'), d('2026-03-10'), d('2026-03-11')])).toBe(3);
  });
  it('rechnet Stufen', () => {
    expect(levelOf(0).level).toBe(1);
    expect(levelOf(xpForLevel(5)).level).toBe(5);
    expect(levelOf(xpForLevel(5) - 1).level).toBe(4);
    const l = levelOf(130);
    expect(l.into).toBe(130 - xpForLevel(l.level));
  });
  it('formatiert Tage lokal', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});
