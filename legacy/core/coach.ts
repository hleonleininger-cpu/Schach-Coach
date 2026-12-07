import { callClaude } from './claude';
import { formatEval, type Line } from '../../core/engine';
import { pvToSan, sideToMove } from '../../core/position';

export type CoachRequest =
  | { kind: 'overview' }
  | { kind: 'hint'; level: 1 | 2 | 3 }
  | { kind: 'stuck' };

const SYSTEM = `Du bist ein Schachtrainer für einen Spieler, der besser werden will. Du bekommst eine Stellung (FEN) und Stockfish-Daten: Bewertungen und Varianten.

Regeln:
- Nenne nur Züge und Varianten, die in den Engine-Daten stehen. Erfinde keine eigenen Züge und keine eigenen Bewertungen.
- Erkläre, warum etwas gut oder schlecht ist: Figurenaktivität, Königssicherheit, Bauernstruktur, Taktikmotiv, Plan. Gib das Motiv beim Namen (Gabel, Fesselung, Abzug, Mattnetz, offene Linie, schwaches Feld ...).
- Schreibe auf Deutsch, direkt und konkret, ohne Floskeln und ohne Lob-Einleitung. Keine Aufzählung ohne Grund. Kurze Absätze.
- Die Bewertungen sind aus Sicht von Weiß (+ = Weiß besser). Sag dem Nutzer, was für die Seite am Zug gilt.`;

const TASK: Record<string, string> = {
  overview:
    'Gib eine kurze Einschätzung (höchstens 6 Sätze): Wer steht besser und warum, was ist der beste Zug und die Idee dahinter, und worauf muss die Seite am Zug achten.',
  hint1:
    'Hinweisstufe 1 von 3. Verrate weder Zug noch Figur noch Feld. Nenne nur das Thema oder die Idee der Stellung (z. B. "Der König ist unsicher", "Es gibt eine Taktik gegen die Dame") in höchstens 3 Sätzen.',
  hint2:
    'Hinweisstufe 2 von 3. Nenne die Figur oder den Bereich des Bretts, um den es geht, aber nicht den konkreten Zug. Höchstens 3 Sätze.',
  hint3:
    'Hinweisstufe 3 von 3. Nenne den besten Zug aus den Engine-Daten und erkläre den Grund in höchstens 5 Sätzen. Nenne dazu die wichtigste Gegenreaktion.',
  stuck:
    'Der Nutzer steckt fest. Gib (1) eine Stellungsbeurteilung, (2) was der Gegner vorhat, (3) zwei bis drei Pläne oder Kandidatenzüge aus den Engine-Daten mit Begründung, (4) deine Empfehlung. Höchstens 12 Sätze.',
};

export function describeEngineData(fen: string, lines: Line[]): string {
  const side = sideToMove(fen) === 'w' ? 'Weiß' : 'Schwarz';
  const body = lines
    .map((l) => {
      const san = pvToSan(fen, l.pv, 6).join(' ');
      return `${l.multipv}. [${formatEval(l)}, Tiefe ${l.depth}] ${san}`;
    })
    .join('\n');
  return `FEN: ${fen}\nAm Zug: ${side}\nEngine-Varianten (SAN):\n${body}`;
}

export async function askCoach(apiKey: string, fen: string, lines: Line[], req: CoachRequest): Promise<string> {
  const key = req.kind === 'hint' ? `hint${req.level}` : req.kind;
  return callClaude({
    apiKey,
    system: SYSTEM,
    maxTokens: req.kind === 'stuck' ? 900 : 500,
    content: [{ type: 'text', text: `${describeEngineData(fen, lines)}\n\nAufgabe: ${TASK[key]}` }],
  });
}
