import { Chess } from 'chess.js';
import { winPercent, type Engine } from './engine';
import { categorize, phaseOf, type Category, type Phase } from './motifs';
import { pvToSan } from './position';

export type Severity = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';
export type GameResult = '1-0' | '0-1' | '1/2-1/2';

export interface ParsedGame {
  fens: string[];
  sans: string[];
  ucis: string[];
  result: GameResult | null;
  /** Partie ist zu Ende (Ergebnis im PGN oder Matt/Remis auf dem Brett) */
  finished: boolean;
  white?: string;
  black?: string;
}

export function parseGame(text: string): ParsedGame {
  const src = text.trim();
  if (!src) throw new Error('Keine Züge gefunden.');
  const c = new Chess();
  c.loadPgn(src);
  const hist = c.history({ verbose: true });
  if (hist.length < 2) throw new Error('Zu wenige Züge für eine Auswertung.');
  const fens = [hist[0].before, ...hist.map((h) => h.after)];
  const header = c.header();
  const tag = String(header.Result ?? '');
  const found = [...src.matchAll(/(1-0|0-1|1\/2-1\/2)/g)].map((m) => m[1]);
  let result = (['1-0', '0-1', '1/2-1/2'].includes(tag) ? tag : found.at(-1) ?? null) as GameResult | null;
  if (!result && c.isCheckmate()) result = c.turn() === 'w' ? '0-1' : '1-0';
  if (!result && c.isDraw()) result = '1/2-1/2';
  return {
    fens,
    sans: hist.map((h) => h.san),
    ucis: hist.map((h) => h.from + h.to + (h.promotion ?? '')),
    result,
    finished: result !== null,
    white: header.White || undefined,
    black: header.Black || undefined,
  };
}

export interface PosEval {
  cp?: number;
  mate?: number;
  pv: string[];
}

export async function evaluatePositions(
  engine: Engine,
  fens: string[],
  depth: number,
  onProgress?: (done: number, total: number) => void,
  shouldCancel?: () => boolean,
): Promise<PosEval[]> {
  await engine.setMultiPV(1);
  const out: PosEval[] = [];
  for (let i = 0; i < fens.length; i++) {
    if (shouldCancel?.()) throw new Error('Abgebrochen.');
    const c = new Chess(fens[i]);
    if (c.isCheckmate()) {
      out.push({ cp: c.turn() === 'w' ? -10000 : 10000, pv: [] });
    } else if (c.isDraw() || c.isStalemate()) {
      out.push({ cp: 0, pv: [] });
    } else {
      const lines = await engine.analyze(fens[i], { depth, multipv: 1 });
      const l = lines[0];
      out.push(l ? { cp: l.cp, mate: l.mate, pv: l.pv } : { cp: 0, pv: [] });
    }
    onProgress?.(i + 1, fens.length);
  }
  return out;
}

export interface MoveReview {
  ply: number;
  color: 'w' | 'b';
  san: string;
  uci: string;
  fenBefore: string;
  bestUci?: string;
  bestSan?: string;
  winBefore: number;
  winAfter: number;
  drop: number;
  severity: Severity;
  category?: Category;
  phase: Phase;
}

export function severityFromDrop(drop: number): Severity {
  if (drop >= 30) return 'blunder';
  if (drop >= 20) return 'mistake';
  if (drop >= 10) return 'inaccuracy';
  if (drop <= 2) return 'best';
  return 'good';
}

/** Genauigkeit eines Zugs (Lichess-Formel auf Basis des Gewinnchancen-Verlusts). */
export function moveAccuracy(drop: number): number {
  const a = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669;
  return Math.max(0, Math.min(100, a));
}

export function reviewMoves(game: ParsedGame, evals: PosEval[]): MoveReview[] {
  const out: MoveReview[] = [];
  for (let i = 0; i < game.sans.length; i++) {
    const color: 'w' | 'b' = i % 2 === 0 ? 'w' : 'b';
    const before = evals[i];
    const after = evals[i + 1];
    const wb = winPercent(before);
    const wa = winPercent(after);
    const winBefore = color === 'w' ? wb : 100 - wb;
    const winAfter = color === 'w' ? wa : 100 - wa;
    const drop = Math.max(0, winBefore - winAfter);
    const severity = severityFromDrop(drop);
    const fenBefore = game.fens[i];
    const bestUci = before.pv[0];
    const phase = phaseOf(fenBefore, i + 1);
    const r: MoveReview = {
      ply: i + 1,
      color,
      san: game.sans[i],
      uci: game.ucis[i],
      fenBefore,
      bestUci,
      bestSan: bestUci ? pvToSan(fenBefore, [bestUci], 1)[0] : undefined,
      winBefore,
      winAfter,
      drop,
      severity,
      phase,
    };
    if (severity === 'inaccuracy' || severity === 'mistake' || severity === 'blunder') {
      r.category = categorize({ mover: color, fenBefore, fenAfter: game.fens[i + 1], before, after, phase });
    }
    out.push(r);
  }
  return out;
}

export function accuracyOf(moves: MoveReview[], color: 'w' | 'b'): number {
  const mine = moves.filter((m) => m.color === color);
  if (!mine.length) return 0;
  return mine.reduce((s, m) => s + moveAccuracy(m.drop), 0) / mine.length;
}
