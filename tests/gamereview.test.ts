import { describe, expect, it } from 'vitest';
import { composeReview, mistakesOf, toInsightGame } from '../core/gamereview';
import { parseGame } from '../core/review';

const PGN = '[Result "0-1"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';
const PGN2 = '[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 *';

describe('Review zusammensetzen', () => {
  it('stellt Zugliste, Genauigkeit und Fehlerkarten zusammen', () => {
    const g = parseGame(PGN2);
    // Stellungen: Index 0..6. Weiß macht bei Zug 3 (Bc4, Ply 5) einen Patzer: Bewertung fällt von +30 auf -400.
    const evals = [
      { cp: 30, pv: ['e2e4'] },
      { cp: 30, pv: ['e7e5'] },
      { cp: 30, pv: ['g1f3'] },
      { cp: 30, pv: ['b8c6'] },
      { cp: 30, pv: ['f1b5'] },
      { cp: -400, pv: ['g8f6'] },
      { cp: -400, pv: [] },
    ];
    expect(g.fens).toHaveLength(7);
    const r = composeReview(PGN2, evals, 12, 5);
    expect(r.moves).toHaveLength(6);
    expect(r.wins[0]).toBeGreaterThan(50);
    expect(r.wins[5]).toBeLessThan(20);
    const bad = r.moves[4];
    expect(bad.sev).toBe('blunder');
    expect(bad.bestSan).toBe('Bb5');
    expect(bad.notes?.at(-1)).toBe('Besser war Bb5.');
    expect(r.accW).toBeLessThan(r.accB + 100);
    const cards = mistakesOf('g1', 1000, PGN2, r, 'w');
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ id: 'g1:5', best: 'Bb5', played: 'Bc4', color: 'w' });
    expect(cards[0].winBefore).toBeGreaterThan(50);
    expect(mistakesOf('g1', 1000, PGN2, r, 'b')).toHaveLength(0);
    const ig = toInsightGame({ id: 'g1', date: 1000, color: 'w', result: '1-0' }, r);
    expect(ig.moves).toHaveLength(3);
    expect(ig.moves[2].sev).toBe('blunder');
  });
  it('lehnt falsche Anzahl an Bewertungen ab', () => {
    expect(() => composeReview(PGN, [{ pv: [] }], 12)).toThrow();
  });
});
