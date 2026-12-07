import { describe, expect, it } from 'vitest';
import { dailyProgram, milestones, placementResult, placementStart, placementStep, placementTarget, PLACEMENT_ROUNDS, stageOf, stageProgress, STAGES, winChance } from '../core/path';

const stats = { puzzleRating: 1250, lessonsDone: 20, lessonsTotal: 45, endgamesDone: 5, endgamesTotal: 17, cardsLearned: 10, gamesReviewed: 4, accuracy: 72 };

describe('Stufenpfad', () => {
  it('ordnet Wertungen den Stufen zu', () => {
    expect(stageOf(300).name).toBe('Neuling');
    expect(stageOf(1200).name).toBe('Fortgeschritten');
    expect(stageOf(1399).index).toBe(3);
    expect(stageOf(2600).name).toBe('Meisterkandidat');
    expect(STAGES).toHaveLength(8);
  });

  it('liefert Meilensteine mit Fortschritt', () => {
    const st = stageOf(1250);
    const ms = milestones(st, stats);
    expect(ms.find((m) => m.id === 'rating')).toMatchObject({ need: 1400, done: false });
    expect(ms.find((m) => m.id === 'accuracy')).toBeTruthy();
    const p = stageProgress(ms);
    expect(p).toBeGreaterThan(0.3);
    expect(p).toBeLessThanOrEqual(1);
    // Ohne Partien keine Genauigkeits-Hürde
    expect(milestones(st, { ...stats, gamesReviewed: 0, accuracy: null }).some((m) => m.id === 'accuracy')).toBe(false);
  });
});

describe('Einstufungstest', () => {
  function simulate(skill: number, seed: number): number {
    let s = placementStart();
    let x = seed;
    const rnd = () => ((x = (x * 1664525 + 1013904223) % 4294967296) / 4294967296);
    for (let i = 0; i < PLACEMENT_ROUNDS; i++) {
      const p = placementTarget(s);
      s = placementStep(s, p, rnd() < winChance(skill, p));
    }
    return placementResult(s).rating;
  }

  it('trifft die Spielstärke nach 15 Aufgaben grob', () => {
    for (const skill of [700, 1000, 1400, 1800, 2100]) {
      const est = [1, 2, 3, 4, 5, 6].map((seed) => simulate(skill, seed));
      const mean = est.reduce((a, b) => a + b, 0) / est.length;
      expect(Math.abs(mean - skill)).toBeLessThan(250);
    }
  });

  it('hält die Unsicherheit am Ende nicht zu klein', () => {
    let s = placementStart();
    for (let i = 0; i < 15; i++) s = placementStep(s, placementTarget(s), i % 2 === 0);
    expect(placementResult(s).rd).toBeGreaterThanOrEqual(110);
  });
});

describe('Tagesprogramm', () => {
  const base = { today: { puzzles: 3, lessons: 0, reviews: 0 }, dueCards: 0, dueMistakes: 0, nextLesson: null, weakTheme: null, gamesToReview: 0, stage: stageOf(1250) };
  it('enthält immer Aufgaben und den Bonus', () => {
    const p = dailyProgram(base);
    expect(p[0].id).toBe('puzzles');
    expect(p[0].done).toBe(false);
    expect(p.at(-1)?.bonus).toBe(true);
  });
  it('fügt Wiederholungen nur bei Bedarf hinzu und hakt ab', () => {
    const p = dailyProgram({ ...base, today: { puzzles: 20, lessons: 1, reviews: 0 }, dueCards: 5, dueMistakes: 2, nextLesson: { course: 'taktik', lesson: 'gabel', title: 'Die Gabel' }, weakTheme: { id: 'pin', name: 'Fesselung', rating: 1100 }, gamesToReview: 2 });
    expect(p.map((i) => i.id)).toEqual(['puzzles', 'lesson', 'cards', 'mistakes', 'weak', 'games', 'play']);
    expect(p[0].done).toBe(true);
    expect(p[1].done).toBe(true);
    expect(p[1].path).toBe('lernen/taktik/gabel');
    expect(p.find((i) => i.id === 'weak')?.path).toBe('puzzles/custom?themes=pin');
  });
});
