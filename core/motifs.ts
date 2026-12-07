import { playPv } from './position';

export type Category =
  | 'mate_missed'
  | 'mate_allowed'
  | 'material_loss'
  | 'tactic_missed'
  | 'opening'
  | 'endgame'
  | 'positional';

export type Phase = 'opening' | 'middlegame' | 'endgame';

const VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Materialdifferenz (Weiß minus Schwarz) in Bauerneinheiten. */
export function materialDiff(fen: string): number {
  let d = 0;
  for (const ch of fen.split(' ')[0]) {
    const v = VAL[ch.toLowerCase()];
    if (v === undefined) continue;
    d += ch === ch.toUpperCase() ? v : -v;
  }
  return d;
}

/** Figurenwert ohne Bauern und Könige (beide Seiten). */
function pieceMaterial(fen: string): number {
  let t = 0;
  for (const ch of fen.split(' ')[0]) {
    const l = ch.toLowerCase();
    if (l === 'p' || l === 'k') continue;
    t += VAL[l] ?? 0;
  }
  return t;
}

export function phaseOf(fen: string, ply: number): Phase {
  if (pieceMaterial(fen) <= 14) return 'endgame';
  if (ply <= 20) return 'opening';
  return 'middlegame';
}

/** Materialdifferenz aus Sicht von `mover` nach höchstens `max` Halbzügen der Variante (gerade Anzahl, damit Tauschfolgen abgeschlossen sind). */
function diffAfter(fen: string, pv: string[], max: number, mover: 'w' | 'b'): number {
  const even = Math.min(max, pv.length) - (Math.min(max, pv.length) % 2);
  const f = even > 0 ? playPv(fen, pv, even) : null;
  const d = materialDiff(f ?? fen);
  return mover === 'w' ? d : -d;
}

export interface MistakeInput {
  mover: 'w' | 'b';
  fenBefore: string;
  fenAfter: string;
  /** Bewertung vor dem Zug (Sicht Weiß) und beste Variante */
  before: { cp?: number; mate?: number; pv: string[] };
  /** Bewertung nach dem Zug (Sicht Weiß) und beste Antwort des Gegners */
  after: { cp?: number; mate?: number; pv: string[] };
  phase: Phase;
}

export function categorize(m: MistakeInput): Category {
  const sign = m.mover === 'w' ? 1 : -1;
  const mateBefore = m.before.mate !== undefined ? m.before.mate * sign : undefined;
  const mateAfter = m.after.mate !== undefined ? m.after.mate * sign : undefined;

  if (mateBefore !== undefined && mateBefore > 0 && !(mateAfter !== undefined && mateAfter > 0)) return 'mate_missed';
  if (mateAfter !== undefined && mateAfter < 0 && !(mateBefore !== undefined && mateBefore < 0)) return 'mate_allowed';

  const baseBefore = diffAfter(m.fenBefore, [], 0, m.mover);
  const baseAfter = diffAfter(m.fenAfter, [], 0, m.mover);
  const afterReply = diffAfter(m.fenAfter, m.after.pv, 4, m.mover);
  const loss = baseAfter - afterReply;
  if (loss >= 2) return 'material_loss';

  const bestGain = diffAfter(m.fenBefore, m.before.pv, 4, m.mover) - baseBefore;
  const playedGain = baseAfter - baseBefore;
  if (bestGain - playedGain >= 2) return 'tactic_missed';

  if (m.phase === 'opening') return 'opening';
  if (m.phase === 'endgame') return 'endgame';
  return 'positional';
}
