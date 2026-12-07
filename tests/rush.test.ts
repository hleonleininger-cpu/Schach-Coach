import { describe, expect, it } from 'vitest';
import { fmtClock, rushStart, rushStep, secondsLeft } from '../core/rush';

describe('rush', () => {
  it('zählt richtige Aufgaben', () => {
    let s = rushStart();
    for (let i = 0; i < 5; i++) s = rushStep(s, '3', true);
    expect(s).toEqual({ solved: 5, strikes: 0, over: false });
  });
  it('endet nach drei Fehlern', () => {
    let s = rushStart();
    s = rushStep(s, '5', false);
    s = rushStep(s, '5', true);
    s = rushStep(s, '5', false);
    expect(s.over).toBe(false);
    s = rushStep(s, '5', false);
    expect(s.over).toBe(true);
    expect(rushStep(s, '5', true).solved).toBe(1);
  });
  it('rechnet die Restzeit', () => {
    expect(secondsLeft('3', 1000, 1000)).toBe(180);
    expect(secondsLeft('3', 1000, 61_000)).toBe(120);
    expect(secondsLeft('3', 1000, 999_999)).toBe(0);
    expect(secondsLeft('survival', 0, 5000)).toBeNull();
    expect(fmtClock(125)).toBe('2:05');
  });
});
