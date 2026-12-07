/**
 * Fair-Play-Sperre.
 * Live-Zugvorschläge gibt es nur bei Bot-Partien, Analyse, Puzzles und Lektionen.
 * In echten Partien gegen Menschen bleibt der Coach aus (Chess.com wertet Hilfe dort als Betrug).
 */

/** Was der Nutzer als Situation angibt. */
export type UserMode = 'bot' | 'analysis' | 'puzzle' | 'live_human';

/** Was das Vision-Modell im Screenshot erkennt. */
export type DetectedContext =
  | 'bot_game'
  | 'analysis_or_review'
  | 'puzzle_or_lesson'
  | 'live_game_vs_human'
  | 'unknown';

export interface GateResult {
  allowed: boolean;
  reason?: string;
}

const ALLOWED_MODES: UserMode[] = ['bot', 'analysis', 'puzzle'];

export function checkGate(mode: UserMode, detected: DetectedContext): GateResult {
  if (!ALLOWED_MODES.includes(mode)) {
    return {
      allowed: false,
      reason:
        'Echte Partie gegen Menschen: Hier gibt es keine Zugvorschläge. Nach dem Spiel analysiere ich die Partie mit dir (Fehler, Muster, Training).',
    };
  }
  if (detected === 'live_game_vs_human') {
    return {
      allowed: false,
      reason:
        'Der Screenshot sieht nach einer laufenden Partie gegen einen Menschen aus (Uhren, Aufgeben-/Remis-Knöpfe). Dann bleibt der Coach aus. Nach dem Spiel analysiere ich sie gern.',
    };
  }
  return { allowed: true };
}
