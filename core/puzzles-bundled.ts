import type { Puzzle } from './puzzle';

/** Eigene Starteraufgaben (offline nutzbar). Jede Lösung ist mit Stockfish geprüft (tests/puzzle.test.ts). */
export const BUNDLED_PUZZLES: Puzzle[] = [
  {
    id: 'b-back-rank-1',
    fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    solution: ['a1a8'],
    themes: ['mateIn1', 'backRankMate'],
    rating: 600,
    source: 'bundled',
  },
  {
    id: 'b-scholar',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    solution: ['h5f7'],
    themes: ['mateIn1'],
    rating: 500,
    source: 'bundled',
  },
  {
    id: 'b-fork-queen',
    fen: '4k3/1q6/8/8/2N5/8/8/4K3 w - - 0 1',
    solution: ['c4d6', 'e8d8', 'd6b7'],
    themes: ['fork', 'crushing'],
    rating: 800,
    source: 'bundled',
  },
  {
    id: 'b-hanging-queen',
    fen: '4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1',
    solution: ['d1d5'],
    themes: ['hangingPiece', 'crushing'],
    rating: 500,
    source: 'bundled',
  },
];

export function bundledForThemes(themes: string[]): Puzzle[] {
  if (!themes.length) return BUNDLED_PUZZLES;
  const hit = BUNDLED_PUZZLES.filter((p) => p.themes.some((t) => themes.includes(t)));
  return hit.length ? hit : BUNDLED_PUZZLES;
}
