import { Chess } from 'chess.js';

export type Side = 'w' | 'b';

/** Rochaderechte raten: nur wenn König und Turm auf ihren Startfeldern stehen. */
export function guessCastling(placement: string): string {
  const rows = placement.split('/');
  if (rows.length !== 8) return '-';
  const r8 = expandRow(rows[0]);
  const r1 = expandRow(rows[7]);
  let c = '';
  if (r1[4] === 'K' && r1[7] === 'R') c += 'K';
  if (r1[4] === 'K' && r1[0] === 'R') c += 'Q';
  if (r8[4] === 'k' && r8[7] === 'r') c += 'k';
  if (r8[4] === 'k' && r8[0] === 'r') c += 'q';
  return c || '-';
}

function expandRow(row: string): string[] {
  const out: string[] = [];
  for (const ch of row) {
    if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) out.push('');
    else out.push(ch);
  }
  return out;
}

export interface FenResult {
  ok: boolean;
  fen?: string;
  error?: string;
}

/** Prüft eine vollständige FEN mit chess.js und gibt die normalisierte FEN zurück. */
export function checkFen(fen: string): FenResult {
  try {
    const c = new Chess(fen.trim());
    return { ok: true, fen: c.fen() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

export function buildFen(placement: string, side: Side, castling: string): FenResult {
  const cast = castling && castling.trim() ? castling.trim() : '-';
  return checkFen(`${placement.trim()} ${side} ${cast} - 0 1`);
}

export function sideToMove(fen: string): Side {
  return fen.split(' ')[1] === 'b' ? 'b' : 'w';
}

/** UCI-Variante (z. B. e2e4) in SAN-Folge umwandeln. Bricht bei ungültigen Zügen ab. */
export function pvToSan(fen: string, pv: string[], max = 6): string[] {
  const c = new Chess(fen);
  const out: string[] = [];
  for (const u of pv.slice(0, max)) {
    try {
      const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      out.push(m.san);
    } catch {
      break;
    }
  }
  return out;
}

/** Spielt bis zu `plies` Halbzüge einer UCI-Variante und gibt die FEN danach zurück (null bei ungültigem ersten Zug). */
export function playPv(fen: string, pv: string[], plies: number): string | null {
  const c = new Chess(fen);
  let n = 0;
  for (const u of pv.slice(0, plies)) {
    try {
      c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      n++;
    } catch {
      break;
    }
  }
  return n === 0 ? null : c.fen();
}
