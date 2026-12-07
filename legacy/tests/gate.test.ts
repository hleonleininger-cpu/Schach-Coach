import { describe, expect, it } from 'vitest';
import { checkGate, type DetectedContext, type UserMode } from '../core/gate';

describe('Fair-Play-Sperre', () => {
  it('erlaubt Bot, Analyse und Puzzle', () => {
    for (const m of ['bot', 'analysis', 'puzzle'] as UserMode[]) {
      expect(checkGate(m, 'unknown').allowed).toBe(true);
    }
  });
  it('sperrt echte Partien immer, egal was erkannt wurde', () => {
    const all: DetectedContext[] = ['bot_game', 'analysis_or_review', 'puzzle_or_lesson', 'live_game_vs_human', 'unknown'];
    for (const d of all) expect(checkGate('live_human', d).allowed).toBe(false);
  });
  it('sperrt, wenn der Screenshot eine Partie gegen Menschen zeigt, auch bei erlaubtem Modus', () => {
    for (const m of ['bot', 'analysis', 'puzzle'] as UserMode[]) {
      const g = checkGate(m, 'live_game_vs_human');
      expect(g.allowed).toBe(false);
      expect(g.reason).toBeTruthy();
    }
  });
});
