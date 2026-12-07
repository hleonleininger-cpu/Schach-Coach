import { Chess } from 'chess.js';

export type Goal = 'win' | 'draw';

export interface Endgame {
  id: string;
  title: string;
  /** 1 leicht, 2 mittel, 3 schwer. */
  level: 1 | 2 | 3;
  goal: Goal;
  /** Wer gewinnt: matt setzen oder eine Umwandlung durchsetzen. Nur bei goal 'win'. */
  finish?: 'mate' | 'promote';
  /** Der Spieler führt die Seite, die am Zug ist. */
  fen: string;
  task: string;
  /** Erklärung der Idee, wird nach dem Versuch gezeigt. */
  idea: string;
  /** Bei goal 'draw': so viele eigene Züge, dann gilt das Remis als gehalten. */
  hold?: number;
}

export type Verdict = { kind: 'continue' } | { kind: 'success'; text: string } | { kind: 'fail'; text: string };

export interface JudgeInput {
  game: Endgame;
  color: 'w' | 'b';
  /** Stellung nach dem Zug des Spielers. */
  chess: Chess;
  /** Zahl der bisher gespielten eigenen Züge. */
  myMoves: number;
  /** Letzter Zug war eine Umwandlung. */
  promoted: boolean;
  /** Bewertung der Stellung aus Sicht von Weiß, falls bekannt. */
  cp?: number;
  mate?: number;
}

/** Urteil nach dem Zug des Spielers. Reine Funktion, damit sie sich testen lässt. */
export function judge(i: JudgeInput): Verdict {
  const { game, color, chess } = i;
  const sign = color === 'w' ? 1 : -1;
  const mine = i.cp !== undefined ? i.cp * sign : undefined;
  const mateMine = i.mate !== undefined ? i.mate * sign : undefined;

  if (chess.isCheckmate()) {
    // Nach meinem Zug matt: der Gegner ist am Zug und matt, also habe ich gewonnen.
    return game.goal === 'win' ? { kind: 'success', text: 'Matt. Genau so geht es.' } : { kind: 'success', text: 'Matt gesetzt.' };
  }
  if (chess.isGameOver()) {
    if (game.goal === 'draw') return { kind: 'success', text: chess.isStalemate() ? 'Patt. Das Remis ist gehalten.' : 'Remis. Das war das Ziel.' };
    return { kind: 'fail', text: chess.isStalemate() ? 'Patt. Der Gegner hat keinen Zug mehr, aber ein Patt ist nur Remis.' : 'Remis. Der Gewinn ist weg.' };
  }
  if (mateMine !== undefined && mateMine < 0) return { kind: 'fail', text: 'Hier kann der Gegner matt setzen.' };

  if (game.goal === 'win') {
    if (game.finish === 'promote' && i.promoted && (mine === undefined || mine >= 300 || (mateMine !== undefined && mateMine > 0))) {
      return { kind: 'success', text: 'Umwandlung durchgesetzt. Die Stellung ist gewonnen.' };
    }
    if (mateMine === undefined || mateMine < 0) {
      if (mine !== undefined && mine < 100) return { kind: 'fail', text: 'Der Gewinn ist verspielt. Die Stellung ist jetzt höchstens Remis.' };
    }
    return { kind: 'continue' };
  }

  // Remis halten
  if (mine !== undefined && mine < -150) return { kind: 'fail', text: 'Das verliert. Die Stellung ist jetzt nicht mehr zu halten.' };
  const hold = game.hold ?? 12;
  if (i.myMoves >= hold) return { kind: 'success', text: `Du hast ${hold} Züge sicher gehalten. Das Remis steht.` };
  return { kind: 'continue' };
}

export function validateEndgames(list: Endgame[]): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  for (const g of list) {
    if (ids.has(g.id)) out.push(`${g.id}: doppelte ID`);
    ids.add(g.id);
    try {
      const c = new Chess(g.fen);
      if (c.isGameOver()) out.push(`${g.id}: Stellung schon beendet`);
      const parts = g.fen.split(' ');
      const flipped = new Chess(parts.map((p, k) => (k === 1 ? (p === 'w' ? 'b' : 'w') : k === 3 ? '-' : p)).join(' '));
      if (flipped.inCheck()) out.push(`${g.id}: Gegner steht im Schach (unzulässig)`);
    } catch (e) {
      out.push(`${g.id}: FEN ungültig (${e instanceof Error ? e.message : String(e)})`);
    }
    if (g.goal === 'win' && !g.finish) out.push(`${g.id}: Gewinnaufgabe ohne finish`);
    if (!g.task.trim() || !g.idea.trim()) out.push(`${g.id}: Text fehlt`);
  }
  return out;
}
