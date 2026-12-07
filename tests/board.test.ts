import { describe, expect, it } from 'vitest';
import { applyUci, destsOf, isPromotionMove, parseUci, piecesOf, turnOf } from '../core/board';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

describe('board', () => {
  it('liest alle 32 Figuren der Grundstellung', () => {
    const p = piecesOf(START);
    expect(p).toHaveLength(32);
    expect(p.find((x) => x.sq === 'e1')).toEqual({ sq: 'e1', color: 'w', type: 'k' });
    expect(p.find((x) => x.sq === 'd8')).toEqual({ sq: 'd8', color: 'b', type: 'q' });
  });

  it('liefert legale Ziele für die Seite am Zug', () => {
    const d = destsOf(START);
    expect(d.get('e2')?.sort()).toEqual(['e3', 'e4']);
    expect(d.get('g1')?.sort()).toEqual(['f3', 'h3']);
    expect(d.has('e7')).toBe(false);
  });

  it('erkennt Umwandlungszüge', () => {
    const fen = '8/P6k/8/8/8/8/8/K7 w - - 0 1';
    expect(isPromotionMove(fen, 'a7', 'a8')).toBe(true);
    expect(isPromotionMove(fen, 'a1', 'a2')).toBe(false);
  });

  it('wendet UCI-Züge an und lehnt illegale ab', () => {
    const r = applyUci(START, 'e2e4');
    expect(r?.san).toBe('e4');
    expect(turnOf(r!.fen)).toBe('b');
    expect(applyUci(START, 'e2e5')).toBeNull();
    expect(parseUci('e7e8q')).toEqual({ from: 'e7', to: 'e8', promotion: 'q' });
  });

  it('markiert Schach und Schlagzüge', () => {
    const r = applyUci('4k3/8/8/8/8/8/P2R4/4K3 w - - 0 1', 'a2a3');
    expect(r?.check).toBe(false);
    expect(applyUci('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'e4d5')?.capture).toBe(true);
    const c = applyUci('6k1/8/8/8/8/8/4R3/4K3 w - - 0 1', 'e2e8');
    expect(c?.check).toBe(true);
  });
});
