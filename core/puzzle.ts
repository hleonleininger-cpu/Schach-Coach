import { Chess } from 'chess.js';

export interface Puzzle {
  id: string;
  /** Stellung, aus der die Aufgabe startet (der Löser ist am Zug) */
  fen: string;
  /** Lösung in UCI, beginnt mit dem Zug des Lösers, dann abwechselnd Gegner/Löser */
  solution: string[];
  themes: string[];
  rating: number;
  source: 'lichess' | 'bundled';
  /** Stellung vor dem Zug des Gegners, der die Aufgabe einleitet (nur bei Paketaufgaben). */
  prevFen?: string;
  /** Der einleitende Zug des Gegners in UCI. */
  setupMove?: string;
  /** Eröffnungs-Kennung aus der Lichess-Datenbank, falls vorhanden. */
  opening?: string;
}

/** Zeile aus den Paketen unter public/data: [id, fen, züge, wertung, themen, eröffnung]. */
export type PuzzleRow = [string, string, string, number, string, string?];

/** Baut eine Aufgabe aus einer Paketzeile. Der erste Zug der Liste gehört dem Gegner. */
export function fromRow(row: PuzzleRow): Puzzle {
  const [id, fen, moves, rating, themes, opening] = row;
  const mv = moves.split(' ');
  const c = new Chess(fen);
  c.move({ from: mv[0].slice(0, 2), to: mv[0].slice(2, 4), promotion: mv[0][4] });
  return {
    id,
    fen: c.fen(),
    prevFen: fen,
    setupMove: mv[0],
    solution: mv.slice(1),
    themes: themes.split(' ').filter(Boolean),
    rating,
    opening: opening || undefined,
    source: 'lichess',
  };
}

interface LichessPuzzleJson {
  game: { pgn: string };
  puzzle: { id: string; rating: number; solution: string[]; themes: string[] };
}

function legal(c: Chess, uci: string): boolean {
  try {
    const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    c.undo();
    return !!m;
  } catch {
    return false;
  }
}

/** Wandelt die Antwort von lichess.org/api/puzzle/next in eine Aufgabe um. */
export function fromLichess(json: LichessPuzzleJson): Puzzle {
  const c = new Chess();
  c.loadPgn(json.game.pgn);
  const sol = json.puzzle.solution;
  // Übliche Lage: PGN endet mit dem Zug des Gegners, danach beginnt die Lösung.
  if (!legal(c, sol[0])) {
    c.undo();
    if (!legal(c, sol[0])) throw new Error('Puzzle passt nicht zur Stellung.');
  }
  return {
    id: json.puzzle.id,
    fen: c.fen(),
    solution: sol,
    themes: json.puzzle.themes ?? [],
    rating: json.puzzle.rating ?? 1500,
    source: 'lichess',
  };
}

export type TryResult =
  | { status: 'wrong' }
  | { status: 'correct'; reply?: string; solved: boolean };

export class PuzzleRun {
  private chess: Chess;
  private step = 0;
  mistakes = 0;
  hintsUsed = 0;

  constructor(public puzzle: Puzzle) {
    this.chess = new Chess(puzzle.fen);
  }

  get fen(): string {
    return this.chess.fen();
  }
  get solverColor(): 'w' | 'b' {
    return new Chess(this.puzzle.fen).turn();
  }
  get solved(): boolean {
    return this.step >= this.puzzle.solution.length;
  }

  /** Noch offene Züge der Lösung, beginnend mit dem nächsten Zug des Lösers. */
  remaining(): string[] {
    return this.puzzle.solution.slice(this.step);
  }

  /** Feld der Figur, die als Nächstes ziehen muss (Hinweis 1). */
  hintSquare(): string | null {
    const u = this.puzzle.solution[this.step];
    if (!u) return null;
    this.hintsUsed++;
    return u.slice(0, 2);
  }

  /** Der nächste Lösungszug (Hinweis 2). */
  hintMove(): string | null {
    const u = this.puzzle.solution[this.step];
    if (!u) return null;
    this.hintsUsed += 2;
    return u;
  }

  tryMove(uci: string): TryResult {
    if (this.solved) return { status: 'wrong' };
    const expected = this.puzzle.solution[this.step];
    const probe = new Chess(this.chess.fen());
    let move;
    try {
      move = probe.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    } catch {
      return { status: 'wrong' };
    }
    const isLastSolverMove = this.step >= this.puzzle.solution.length - 1;
    const ok = uci === expected || (isLastSolverMove && probe.isCheckmate()) || (move.san.endsWith('#') && isLastSolverMove);
    if (!ok) {
      this.mistakes++;
      return { status: 'wrong' };
    }
    this.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    this.step++;
    if (this.step >= this.puzzle.solution.length) return { status: 'correct', solved: true };
    const reply = this.puzzle.solution[this.step];
    this.chess.move({ from: reply.slice(0, 2), to: reply.slice(2, 4), promotion: reply[4] });
    this.step++;
    return { status: 'correct', reply, solved: this.step >= this.puzzle.solution.length };
  }
}

/** Einfache Elo-Wertung für Aufgaben. */
export function updateRating(user: number, puzzleRating: number, success: boolean, k = 32): number {
  const expected = 1 / (1 + Math.pow(10, (puzzleRating - user) / 400));
  return user + k * ((success ? 1 : 0) - expected);
}
