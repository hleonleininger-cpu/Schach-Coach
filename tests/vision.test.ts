import { describe, expect, it } from 'vitest';
import { BLIND_LINES, blindTask, knightDistance, knightMoves, knightPair, randomSquare, rngFrom, squareColor, trackPiece } from '../core/vision';
import { Chess } from 'chess.js';

describe('Brett-Sicht', () => {
  it('Feldfarben', () => {
    expect(squareColor('a1')).toBe('dark');
    expect(squareColor('h1')).toBe('light');
    expect(squareColor('a8')).toBe('light');
    expect(squareColor('h8')).toBe('dark');
    expect(squareColor('e4')).toBe('light');
    expect(squareColor('d4')).toBe('dark');
  });
  it('Springerzüge und Abstände', () => {
    expect(knightMoves('a1').sort()).toEqual(['b3', 'c2']);
    expect(knightMoves('e4')).toHaveLength(8);
    expect(knightDistance('g1', 'f3')).toBe(1);
    expect(knightDistance('a1', 'h8')).toBe(6);
    expect(knightDistance('a1', 'b2')).toBe(4);
    expect(knightDistance('e4', 'e4')).toBe(0);
  });
  it('Springerpaare liegen im gewünschten Bereich', () => {
    const rng = rngFrom(3);
    for (let i = 0; i < 50; i++) {
      const p = knightPair(rng, 2, 4);
      expect(p.dist).toBeGreaterThanOrEqual(2);
      expect(p.dist).toBeLessThanOrEqual(4);
      expect(knightDistance(p.from, p.to)).toBe(p.dist);
    }
  });
  it('Zufall ist reproduzierbar und gültig', () => {
    const a = rngFrom(5);
    const b = rngFrom(5);
    for (let i = 0; i < 20; i++) {
      const s = randomSquare(a);
      expect(s).toBe(randomSquare(b));
      expect(s).toMatch(/^[a-h][1-8]$/);
    }
  });
  it('Figur durch eine Zugfolge verfolgen', () => {
    expect(trackPiece(['e4', 'e5', 'Nf3', 'Nc6'], 'g1')).toBe('f3');
    expect(trackPiece(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Bxc6'], 'b8')).toBeNull();
    expect(trackPiece(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O', 'Nf6'], 'h1')).toBe('f1');
    expect(trackPiece(['e4', 'e5'], 'a1')).toBe('a1');
  });
  it('alle Blind-Zugfolgen sind legal und jede Frage hat eine Antwort', () => {
    for (const l of BLIND_LINES) {
      const c = new Chess();
      for (const m of l.sans) c.move(m);
      for (const q of l.q) expect(['string', 'object']).toContain(typeof trackPiece(l.sans, q.from));
    }
    const t = blindTask(rngFrom(9));
    expect(t.sans.length).toBeGreaterThan(5);
  });
});
