import { describe, expect, it } from 'vitest';
import { COURSES } from '../content';
import { validateCourses } from '../core/lesson';

describe('Kurse', () => {
  it('alle Stellungen, Züge und Quizfragen sind in Ordnung', () => {
    const problems = validateCourses(COURSES);
    expect(problems.map((p) => `${p.where}: ${p.message}`)).toEqual([]);
  });
  it('jede Lektion hat mindestens einen prüfenden Schritt', () => {
    for (const c of COURSES) for (const l of c.lessons) expect(l.steps.some((s) => s.t !== 'info'), l.id).toBe(true);
  });
});
