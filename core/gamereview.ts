import { Chess } from 'chess.js';
import { winPercent } from './engine';
import { explainMistake } from './explain';
import { parseClocks, timeSpent } from './gameimport';
import type { InsightGame } from './insights';
import { accuracyOf, parseGame, reviewMoves, type PosEval } from './review';
import type { Phase } from './motifs';
import type { SrsCard } from './srs';

export interface StoredMove {
  ply: number;
  san: string;
  uci: string;
  bestSan?: string;
  bestUci?: string;
  /** Verlust an Gewinnchance in Prozentpunkten. */
  drop: number;
  sev: 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';
  cat?: string;
  phase: Phase;
  notes?: string[];
}

export interface StoredReview {
  at: number;
  depth: number;
  /** Gewinnchance für Weiß in Prozent nach jedem Halbzug (Index 0 = Ausgangsstellung). */
  wins: number[];
  accW: number;
  accB: number;
  moves: StoredMove[];
  /** Verbrauchte Zeit und Restzeit je Halbzug, falls Uhren im PGN stehen. */
  spent?: number[];
  left?: number[];
}

export interface MistakeCard {
  id: string; // gameId:ply
  gameId: string;
  date: number;
  ply: number;
  color: 'w' | 'b';
  fen: string;
  played: string;
  playedUci: string;
  best: string;
  bestUci: string;
  sev: 'inaccuracy' | 'mistake' | 'blunder';
  cat: string;
  phase: Phase;
  drop: number;
  winBefore: number;
  notes: string[];
  srs?: SrsCard;
}

/** Aus PGN und Bewertungen aller Stellungen das gespeicherte Review bauen. */
export function composeReview(pgn: string, evals: PosEval[], depth: number, now = Date.now()): StoredReview {
  const game = parseGame(pgn);
  if (evals.length !== game.fens.length) throw new Error('Bewertungen passen nicht zur Partie.');
  const rev = reviewMoves(game, evals);
  const moves: StoredMove[] = rev.map((m, i) => {
    const bad = m.severity === 'inaccuracy' || m.severity === 'mistake' || m.severity === 'blunder';
    const sign = m.color === 'w' ? 1 : -1;
    const b = evals[i];
    const a = evals[i + 1];
    return {
      ply: m.ply,
      san: m.san,
      uci: m.uci,
      bestSan: m.bestSan,
      bestUci: m.bestUci,
      drop: Math.round(m.drop * 10) / 10,
      sev: m.severity,
      cat: m.category,
      phase: m.phase,
      notes: bad
        ? explainMistake({
            fenBefore: m.fenBefore,
            fenAfter: game.fens[i + 1],
            playedSan: m.san,
            playedUci: m.uci,
            bestSan: m.bestSan,
            bestUci: m.bestUci,
            mover: m.color,
            mateBefore: b.mate !== undefined ? b.mate * sign : undefined,
            mateAfter: a.mate !== undefined ? a.mate * sign : undefined,
          })
        : undefined,
    };
  });
  const review: StoredReview = {
    at: now,
    depth,
    wins: evals.map((e) => Math.round(winPercent(e) * 10) / 10),
    accW: Math.round(accuracyOf(rev, 'w') * 10) / 10,
    accB: Math.round(accuracyOf(rev, 'b') * 10) / 10,
    moves,
  };
  const spent = timeSpent(pgn, game.sans.length);
  if (spent) {
    review.spent = spent;
    review.left = parseClocks(pgn);
  }
  return review;
}

/** Meine Fehler als Karten für das Wiederholen. */
export function mistakesOf(gameId: string, date: number, pgn: string, review: StoredReview, color: 'w' | 'b'): MistakeCard[] {
  const game = parseGame(pgn);
  const out: MistakeCard[] = [];
  for (const m of review.moves) {
    if (m.ply % 2 !== (color === 'w' ? 1 : 0)) continue;
    if (m.sev !== 'inaccuracy' && m.sev !== 'mistake' && m.sev !== 'blunder') continue;
    if (m.sev === 'inaccuracy') continue; // nur echte Fehler zum Üben
    if (!m.bestUci || !m.bestSan) continue;
    const winBefore = review.wins[m.ply - 1];
    out.push({
      id: `${gameId}:${m.ply}`,
      gameId,
      date,
      ply: m.ply,
      color,
      fen: game.fens[m.ply - 1],
      played: m.san,
      playedUci: m.uci,
      best: m.bestSan,
      bestUci: m.bestUci,
      sev: m.sev,
      cat: m.cat ?? 'positional',
      phase: m.phase,
      drop: m.drop,
      winBefore: color === 'w' ? winBefore : 100 - winBefore,
      notes: m.notes ?? [],
    });
  }
  return out;
}

export function toInsightGame(g: { id: string; date: number; color: 'w' | 'b'; result: InsightGame['result']; timeClass?: string; whiteElo?: number; blackElo?: number; opening?: { name: string } }, r: StoredReview): InsightGame {
  const mine = r.moves.filter((m) => m.ply % 2 === (g.color === 'w' ? 1 : 0));
  return {
    id: g.id,
    date: g.date,
    color: g.color,
    result: g.result,
    accuracy: g.color === 'w' ? r.accW : r.accB,
    opening: g.opening?.name,
    timeClass: g.timeClass,
    myElo: g.color === 'w' ? g.whiteElo : g.blackElo,
    moves: mine.map((m) => ({ phase: m.phase, sev: m.sev, spent: r.spent?.[m.ply - 1], left: r.left?.[m.ply - 1] })),
  };
}

/** Prüft, ob ein Zug (UCI) in der Stellung legal ist und liefert die SAN. */
export function sanOfUci(fen: string, uci: string): string | null {
  try {
    const c = new Chess(fen);
    return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
  } catch {
    return null;
  }
}
