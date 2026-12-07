import { Chess } from 'chess.js';

export type Color = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export interface PieceOn {
  sq: string;
  color: Color;
  type: PieceType;
}

export const FILES = 'abcdefgh';

/** Figuren aus dem Figurenteil einer FEN, ohne chess.js (schnell, wirft nicht). */
export function piecesOf(fen: string): PieceOn[] {
  const out: PieceOn[] = [];
  const rows = fen.split(' ')[0].split('/');
  rows.forEach((row, i) => {
    let file = 0;
    for (const ch of row) {
      if (ch >= '1' && ch <= '8') {
        file += Number(ch);
      } else {
        const color: Color = ch === ch.toUpperCase() ? 'w' : 'b';
        out.push({ sq: FILES[file] + (8 - i), color, type: ch.toLowerCase() as PieceType });
        file++;
      }
    }
  });
  return out;
}

/** Alle legalen Zielfelder je Ausgangsfeld für die Seite am Zug. */
export function destsOf(fen: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  let chess: Chess;
  try {
    chess = new Chess(fen);
  } catch {
    return map;
  }
  for (const m of chess.moves({ verbose: true })) {
    const list = map.get(m.from);
    if (list) {
      if (!list.includes(m.to)) list.push(m.to);
    } else map.set(m.from, [m.to]);
  }
  return map;
}

/** Ist der Zug ein Bauernzug auf die letzte Reihe? */
export function isPromotionMove(fen: string, from: string, to: string): boolean {
  const piece = piecesOf(fen).find((p) => p.sq === from);
  if (!piece || piece.type !== 'p') return false;
  return (piece.color === 'w' && to[1] === '8') || (piece.color === 'b' && to[1] === '1');
}

export function turnOf(fen: string): Color {
  return fen.split(' ')[1] === 'b' ? 'b' : 'w';
}

/** Zug in UCI-Schreibweise, z. B. e2e4 oder e7e8q. */
export function uci(from: string, to: string, promotion?: string): string {
  return from + to + (promotion ?? '');
}

export function parseUci(move: string): { from: string; to: string; promotion?: string } {
  return { from: move.slice(0, 2), to: move.slice(2, 4), promotion: move.length > 4 ? move[4] : undefined };
}

/** Führt einen UCI-Zug aus und liefert die neue FEN und den SAN-Text, oder null bei illegalem Zug. */
export function applyUci(fen: string, move: string): { fen: string; san: string; capture: boolean; check: boolean } | null {
  try {
    const chess = new Chess(fen);
    const m = chess.move(parseUci(move));
    return { fen: chess.fen(), san: m.san, capture: m.isCapture(), check: chess.inCheck() };
  } catch {
    return null;
  }
}
