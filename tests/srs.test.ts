import { describe, expect, it } from 'vitest';
import { DAY, endOfDay, isDue, newCard, review } from '../core/srs';

describe('SM-2', () => {
  const t = new Date(2026, 0, 10, 12).getTime();
  it('erste, zweite, dritte Wiederholung: 1, 6, dann Faktor', () => {
    let c = newCard(t);
    c = review(c, 4, t);
    expect(c.interval).toBe(1);
    c = review(c, 4, t + DAY);
    expect(c.interval).toBe(6);
    const ease = c.ease;
    c = review(c, 4, t + 7 * DAY);
    expect(c.interval).toBe(Math.round(6 * ease));
    expect(c.reps).toBe(3);
  });
  it('Vergessen setzt zurück und zählt einen Fehler', () => {
    let c = review(review(newCard(t), 5, t), 5, t);
    c = review(c, 1, t);
    expect(c.reps).toBe(0);
    expect(c.interval).toBe(1);
    expect(c.lapses).toBe(1);
  });
  it('Leichtigkeit sinkt nie unter 1,3 und steigt bei Bestnote', () => {
    let c = newCard(t);
    for (let i = 0; i < 20; i++) c = review(c, 3, t);
    expect(c.ease).toBeGreaterThanOrEqual(1.3);
    const up = review(newCard(t), 5, t);
    expect(up.ease).toBeCloseTo(2.6, 5);
  });
  it('fällig bis heute Abend', () => {
    const c = review(newCard(t), 4, t); // morgen
    expect(isDue(c, t)).toBe(false);
    expect(isDue(c, t + DAY)).toBe(true);
    expect(isDue(newCard(t), t)).toBe(true);
    expect(endOfDay(t)).toBeGreaterThan(t);
  });
});
