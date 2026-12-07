import { describe, expect, it } from 'vitest';
import { buildFen, guessCastling, pvToSan, sideToMove } from '../core/position';

describe('position', () => {
  it('rät Rochaderechte nur bei Startfeldern', () => {
    expect(guessCastling('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR')).toBe('KQkq');
    expect(guessCastling('4k3/8/8/8/8/8/8/R3K2R')).toBe('KQ');
    expect(guessCastling('4k3/8/8/8/8/8/8/4K3')).toBe('-');
  });
  it('baut gültige FEN und lehnt ungültige ab', () => {
    expect(buildFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', 'w', 'KQkq').ok).toBe(true);
    expect(buildFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBN', 'w', 'KQkq').ok).toBe(false);
    expect(buildFen('8/8/8/8/8/8/8/8', 'w', '-').ok).toBe(false); // keine Könige
  });
  it('liest den Zugrecht-Teil', () => {
    expect(sideToMove('8/8/8/8/8/8/8/K6k b - - 0 1')).toBe('b');
  });
  it('wandelt UCI in SAN um', () => {
    const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(pvToSan(start, ['e2e4', 'e7e5', 'g1f3'])).toEqual(['e4', 'e5', 'Nf3']);
    expect(pvToSan(start, ['e2e4', 'e2e4'])).toEqual(['e4']);
  });
});
