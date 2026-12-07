import { Chess } from 'chess.js';

/**
 * Lektions-Format. Alle Texte und Stellungen sind eigene Arbeit.
 * Züge stehen in Standardnotation (SAN) mit englischen Figurenbuchstaben, wie chess.js sie liest (z. B. Nf3, exd5, O-O, e8=Q).
 */

export type Sq = string;
export type ArrowDef = [Sq, Sq] | [Sq, Sq, 'g' | 'r' | 'b'];

interface Shapes {
  /** Pfeile, optional mit Farbe: g = grün, r = rot, b = blau. */
  arrows?: ArrowDef[];
  /** Felder, die hervorgehoben werden. */
  marks?: Sq[];
  /** Brett aus Sicht von Schwarz zeigen. */
  flip?: boolean;
}

/** Erklärung mit Brett. Ohne fen steht nur Text da. */
export interface InfoStep extends Shapes {
  t: 'info';
  text: string;
  fen?: string;
  title?: string;
}

/** Ein Zug soll gefunden werden. */
export interface MoveStep extends Shapes {
  t: 'move';
  fen: string;
  text: string;
  /** Alle akzeptierten Züge (SAN). */
  ok: string[];
  /** Hinweistext bei Bedarf. */
  hint?: string;
  /** Rückmeldung bei häufigem Fehler: Zug (SAN) zu Text. */
  wrong?: Record<string, string>;
  /** Text nach dem richtigen Zug. */
  done?: string;
  /** Jeder akzeptierte Zug muss matt setzen (wird beim Prüfen kontrolliert). */
  mate?: boolean;
  /** Stockfish muss den Zug bestätigen (Test mit Engine). */
  verify?: boolean;
}

/** Mehrzügige Folge mit Antworten des Gegners. moves: eigener Zug, Antwort, eigener Zug ... */
export interface LineStep extends Shapes {
  t: 'line';
  fen: string;
  text: string;
  moves: string[];
  hint?: string;
  done?: string;
  /** Letzter Zug der Folge muss matt setzen. */
  mate?: boolean;
  verify?: boolean;
}

export interface QuizStep extends Shapes {
  t: 'quiz';
  q: string;
  options: string[];
  answer: number;
  why: string;
  fen?: string;
}

export type Step = InfoStep | MoveStep | LineStep | QuizStep;

export interface Lesson {
  id: string;
  title: string;
  /** Kurzbeschreibung für die Liste. */
  about: string;
  steps: Step[];
}

export interface Course {
  id: string;
  title: string;
  about: string;
  /** Grobe Spielstärke, ab der der Kurs sinnvoll ist (nur für die Sortierung und den Stufenpfad). */
  level: number;
  lessons: Lesson[];
}

/** Zeichen, die für den Vergleich von Zügen nichts bedeuten. */
export function bareSan(san: string): string {
  return san.replace(/[+#!?]/g, '');
}

export interface MoveCheck {
  legal: boolean;
  correct: boolean;
  san?: string;
  fenAfter?: string;
}

/** Prüft einen Zug (UCI-Teile) gegen die akzeptierten SAN-Züge einer Stellung. */
export function checkMove(fen: string, from: string, to: string, promotion: string | undefined, ok: string[]): MoveCheck {
  const chess = new Chess(fen);
  let m;
  try {
    m = chess.move({ from, to, promotion });
  } catch {
    return { legal: false, correct: false };
  }
  const want = new Set(ok.map(bareSan));
  return { legal: true, correct: want.has(bareSan(m.san)), san: m.san, fenAfter: chess.fen() };
}

/** SAN in UCI-Teile umrechnen (für Pfeile und Vorführung). */
export function sanToMove(fen: string, san: string): { from: string; to: string; promotion?: string; fenAfter: string } | null {
  try {
    const chess = new Chess(fen);
    const m = chess.move(san);
    return { from: m.from, to: m.to, promotion: m.promotion, fenAfter: chess.fen() };
  } catch {
    return null;
  }
}

export interface Problem {
  where: string;
  message: string;
}

const FEN_OK = (fen: string): string | null => {
  try {
    const c = new Chess(fen);
    if (c.isCheckmate() || c.isStalemate()) return 'Stellung ist schon beendet (matt oder patt)';
    return null;
  } catch (e) {
    return `FEN unzulässig (${e instanceof Error ? e.message : String(e)})`;
  }
};

const SQUARE = /^[a-h][1-8]$/;

/** Prüft eine Lektion auf Fehler. Leere Liste heißt: in Ordnung. */
export function validateLesson(lesson: Lesson): Problem[] {
  const out: Problem[] = [];
  const add = (i: number, message: string) => out.push({ where: `${lesson.id} Schritt ${i + 1}`, message });
  if (!lesson.steps.length) out.push({ where: lesson.id, message: 'keine Schritte' });
  lesson.steps.forEach((s, i) => {
    const shapes = (s as Shapes);
    for (const a of shapes.arrows ?? []) if (!SQUARE.test(a[0]) || !SQUARE.test(a[1])) add(i, `Pfeil ${a[0]}-${a[1]} ungültig`);
    for (const m of shapes.marks ?? []) if (!SQUARE.test(m)) add(i, `Markierung ${m} ungültig`);
    switch (s.t) {
      case 'info':
        if (!s.text.trim()) add(i, 'leerer Text');
        if (s.fen) {
          try {
            new Chess(s.fen);
          } catch (e) {
            add(i, `FEN unzulässig (${e instanceof Error ? e.message : String(e)})`);
          }
        } else if (shapes.arrows?.length || shapes.marks?.length) add(i, 'Pfeile oder Markierungen ohne Stellung');
        break;
      case 'move': {
        const bad = FEN_OK(s.fen);
        if (bad) {
          add(i, bad);
          break;
        }
        if (!s.ok.length) add(i, 'keine akzeptierten Züge');
        for (const m of s.ok) {
          const r = sanToMove(s.fen, m);
          if (!r) add(i, `Zug ${m} ist nicht legal`);
          else if (s.mate && !new Chess(r.fenAfter).isCheckmate()) add(i, `Zug ${m} setzt nicht matt`);
        }
        for (const m of Object.keys(s.wrong ?? {})) {
          if (!sanToMove(s.fen, m)) add(i, `Fehlerzug ${m} ist nicht legal`);
          if (s.ok.map(bareSan).includes(bareSan(m))) add(i, `Fehlerzug ${m} steht auch bei den richtigen`);
        }
        break;
      }
      case 'line': {
        const bad = FEN_OK(s.fen);
        if (bad) {
          add(i, bad);
          break;
        }
        if (s.moves.length % 2 === 0) add(i, 'Die Folge muss mit einem eigenen Zug enden (ungerade Länge)');
        const c = new Chess(s.fen);
        let legal = true;
        for (const m of s.moves) {
          try {
            c.move(m);
          } catch {
            add(i, `Zug ${m} in der Folge ist nicht legal`);
            legal = false;
            break;
          }
        }
        if (legal && s.mate && !c.isCheckmate()) add(i, 'Die Folge endet nicht matt');
        break;
      }
      case 'quiz':
        if (s.options.length < 2 || s.options.length > 4) add(i, 'zwei bis vier Antworten');
        if (!Number.isInteger(s.answer) || s.answer < 0 || s.answer >= s.options.length) add(i, 'answer außerhalb');
        if (new Set(s.options).size !== s.options.length) add(i, 'doppelte Antworten');
        if (s.fen) {
          try {
            new Chess(s.fen);
          } catch {
            add(i, 'FEN unzulässig');
          }
        }
        break;
    }
  });
  return out;
}

export function validateCourses(courses: Course[]): Problem[] {
  const out: Problem[] = [];
  const ids = new Set<string>();
  for (const c of courses) {
    if (ids.has(c.id)) out.push({ where: c.id, message: 'doppelte Kurs-ID' });
    ids.add(c.id);
    for (const l of c.lessons) {
      if (ids.has(l.id)) out.push({ where: l.id, message: 'doppelte Lektions-ID' });
      ids.add(l.id);
      out.push(...validateLesson(l));
    }
  }
  return out;
}

/** Sterne: 3 ohne Fehler und Hinweis, 2 bei bis zu zwei Patzern, sonst 1. */
export function starsFor(mistakes: number, hints: number): 1 | 2 | 3 {
  const bad = mistakes + hints;
  return bad === 0 ? 3 : bad <= 2 ? 2 : 1;
}

/** Anzahl der prüfenden Schritte (zählen für die Sterne). */
export function gradedSteps(lesson: Lesson): number {
  return lesson.steps.filter((s) => s.t !== 'info').length;
}
