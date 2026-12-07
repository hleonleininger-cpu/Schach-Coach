import { callClaude } from './claude';
import type { DetectedContext } from './gate';
import { guessCastling } from '../../core/position';

export interface BoardReading {
  /** FEN-Figurenstellung aus Sicht von Weiß (Reihe 8 zuerst), unabhängig von der Drehung des Bretts */
  placement: string;
  sideToMove: 'w' | 'b' | 'unknown';
  castling: string;
  context: DetectedContext;
  confidence: 'high' | 'medium' | 'low';
  notes: string;
}

const SYSTEM = `Du liest Schachbretter aus Screenshots. Antworte ausschließlich mit einem JSON-Objekt, ohne Text davor oder danach.

Felder:
- "placement": Figurenstellung als erstes FEN-Feld (z. B. "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR"). Immer aus Sicht von Weiß: Reihe 8 zuerst, Linie a bis h. Ist das Brett gedreht (Schwarz unten), rechne die Stellung um. Großbuchstaben = Weiß, Kleinbuchstaben = Schwarz.
- "side_to_move": "w", "b" oder "unknown". Nimm Hinweise wie den hervorgehobenen letzten Zug (die Seite, die NICHT gezogen hat, ist am Zug), Anzeigen wie "Weiß am Zug", oder die Uhr. Bei Unsicherheit "unknown".
- "context": eine von
  "bot_game" (Partie gegen einen Computergegner/Bot),
  "analysis_or_review" (Analysebrett, Partie-Review, Engine-Auswertung, Zugliste mit Bewertungen),
  "puzzle_or_lesson" (Puzzle, Aufgabe, Lektion),
  "live_game_vs_human" (laufende Partie gegen einen Menschen: zwei Spielernamen mit Uhren, Aufgeben-/Remis-Knöpfe, Chat, Rating des Gegners),
  "unknown".
  Im Zweifel zwischen Bot und Mensch, oder wenn Uhren laufen und kein Bot erkennbar ist, wähle "live_game_vs_human".
- "confidence": "high", "medium" oder "low". Bewerte, wie sicher du bei jeder einzelnen Figur bist.
- "notes": ein kurzer Satz zu Unsicherheiten, sonst leer.

Zähle am Ende nach: jede Reihe muss genau 8 Felder ergeben, beide Könige müssen vorhanden sein.`;

export async function readBoard(apiKey: string, imageBase64: string): Promise<BoardReading> {
  const text = await callClaude({
    apiKey,
    system: SYSTEM,
    maxTokens: 600,
    content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: imageBase64 } },
      { type: 'text', text: 'Lies das Schachbrett in diesem Screenshot.' },
    ],
  });
  return parseReading(text);
}

export function parseReading(text: string): BoardReading {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('Keine Brettdaten in der Antwort gefunden.');
  const j = JSON.parse(m[0]) as Record<string, unknown>;
  const placement = String(j.placement ?? '').split(' ')[0];
  const ctx = String(j.context ?? 'unknown');
  const known = ['bot_game', 'analysis_or_review', 'puzzle_or_lesson', 'live_game_vs_human', 'unknown'];
  const stm = String(j.side_to_move ?? 'unknown');
  const conf = String(j.confidence ?? 'low');
  return {
    placement,
    sideToMove: stm === 'w' || stm === 'b' ? stm : 'unknown',
    castling: guessCastling(placement),
    context: (known.includes(ctx) ? ctx : 'unknown') as DetectedContext,
    confidence: conf === 'high' || conf === 'medium' ? conf : 'low',
    notes: String(j.notes ?? ''),
  };
}

export interface MoveListReading {
  pgn: string;
  result: '1-0' | '0-1' | '1/2-1/2' | null;
  myColor: 'w' | 'b' | 'unknown';
}

const MOVELIST_SYSTEM = `Du liest die Zugliste einer Schachpartie aus einem Screenshot ab. Antworte ausschließlich mit einem JSON-Objekt.

Felder:
- "pgn": alle sichtbaren Züge in Standardnotation (SAN) mit Zugnummern, z. B. "1. e4 e5 2. Nf3 Nc6". Nur Züge, die du eindeutig lesen kannst. Figurenbuchstaben auf Englisch (N, B, R, Q, K), auch wenn die Liste Symbole oder andere Sprache nutzt. Ist keine Zugliste sichtbar oder unleserlich, gib "" zurück. Erfinde keine Züge.
- "result": "1-0", "0-1", "1/2-1/2" oder null, falls das Ergebnis nicht zu sehen ist.
- "my_color": "w" oder "b", wenn klar erkennbar ist, mit welcher Farbe der Spieler unten im Bild spielt (Brett nicht gedreht = Weiß), sonst "unknown".`;

export async function readMoveList(apiKey: string, imageBase64: string): Promise<MoveListReading> {
  const text = await callClaude({
    apiKey,
    system: MOVELIST_SYSTEM,
    maxTokens: 1500,
    content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: imageBase64 } },
      { type: 'text', text: 'Lies die Zugliste in diesem Screenshot.' },
    ],
  });
  return parseMoveList(text);
}

export function parseMoveList(text: string): MoveListReading {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('Keine Zugliste in der Antwort gefunden.');
  const j = JSON.parse(m[0]) as Record<string, unknown>;
  const r = String(j.result ?? '');
  const c = String(j.my_color ?? 'unknown');
  return {
    pgn: String(j.pgn ?? '').trim(),
    result: r === '1-0' || r === '0-1' || r === '1/2-1/2' ? r : null,
    myColor: c === 'w' || c === 'b' ? c : 'unknown',
  };
}
