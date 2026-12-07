import { describe, expect, it } from 'vitest';
import { computeInsights, familyOf, insightSentences, pointsOf, type InsightGame, type InsightMove } from '../core/insights';
import { timeSpent } from '../core/gameimport';

const mv = (phase: InsightMove['phase'], sev: InsightMove['sev'], spent?: number, left?: number): InsightMove => ({ phase, sev, spent, left });
function g(over: Partial<InsightGame>): InsightGame {
  return { id: Math.random().toString(36), date: Date.UTC(2025, 0, 1, 20), color: 'w', result: '1-0', accuracy: 80, moves: [], ...over };
}

describe('Insights', () => {
  it('Punkte aus meiner Sicht', () => {
    expect(pointsOf({ color: 'w', result: '1-0' })).toBe(1);
    expect(pointsOf({ color: 'b', result: '1-0' })).toBe(0);
    expect(pointsOf({ color: 'b', result: '1/2-1/2' })).toBe(0.5);
    expect(pointsOf({ color: 'b', result: null })).toBeNull();
  });
  it('Familie vor dem Doppelpunkt', () => {
    expect(familyOf('Sizilianische Verteidigung: Najdorf')).toBe('Sizilianische Verteidigung');
  });
  it('Farben, Eröffnungen, Phasen', () => {
    const games = [
      g({ color: 'w', result: '1-0', opening: 'Italienisch: Giuoco', moves: [mv('opening', 'best'), mv('middlegame', 'blunder')] }),
      g({ color: 'w', result: '1-0', opening: 'Italienisch', moves: [mv('middlegame', 'mistake')] }),
      g({ color: 'b', result: '1-0', opening: 'Caro-Kann', moves: [mv('endgame', 'blunder')] }),
    ];
    const ins = computeInsights(games);
    expect(ins.games).toBe(3);
    expect(ins.score).toEqual({ wins: 2, draws: 0, losses: 1 });
    expect(ins.byColor.find((b) => b.key === 'w')!.score).toBe(100);
    expect(ins.byColor.find((b) => b.key === 'b')!.score).toBe(0);
    expect(ins.byOpening.w[0]).toMatchObject({ label: 'Italienisch', games: 2 });
    const mid = ins.phaseErrors.find((p) => p.phase === 'middlegame')!;
    expect(mid.perGame).toBeCloseTo(2 / 3);
    expect(insightSentences(ins).join(' ')).toContain('Weiß');
  });
  it('Zeitnot und schnelle Züge', () => {
    const slow = Array.from({ length: 10 }, () => mv('middlegame', 'best', 12, 200));
    const hurried = [...Array.from({ length: 5 }, () => mv('middlegame', 'blunder', 1, 20)), ...Array.from({ length: 5 }, () => mv('middlegame', 'best', 2, 20))];
    const ins = computeInsights([g({ moves: [...slow, ...hurried] })]);
    expect(ins.time.normalRate).toBe(0);
    expect(ins.time.lowTimeRate).toBe(0.5);
    expect(ins.time.fastMistakeShare).toBe(1);
    expect(ins.time.avgSpent[1].seconds).toBeGreaterThan(5);
  });
  it('Tageszeit nimmt nur Gruppen mit genug Partien als beste', () => {
    const night = Array.from({ length: 3 }, () => g({ date: new Date(2025, 0, 2, 2).getTime(), accuracy: 90 }));
    const evening = Array.from({ length: 3 }, () => g({ date: new Date(2025, 0, 2, 20).getTime(), accuracy: 70 }));
    const ins = computeInsights([...night, ...evening]);
    expect(ins.best?.hour).toContain('Nacht');
  });
  it('Verbrauchte Zeit aus den Uhren', () => {
    const pgn = '[TimeControl "180+2"]\n\n1. e4 { [%clk 0:03:00] } e5 { [%clk 0:03:00] } 2. Nf3 { [%clk 0:02:58] } Nc6 { [%clk 0:02:55] } 3. Bb5 { [%clk 0:02:50] } a6 { [%clk 0:02:50] } *';
    const t = timeSpent(pgn, 6)!;
    // Weiß: 180 -> 178 mit 2 s Zuschlag: 4 s, danach 178 -> 170 mit Zuschlag: 10 s
    expect(t[2]).toBe(4);
    expect(t[4]).toBe(10);
    expect(t[3]).toBe(7);
    expect(timeSpent('1. e4 e5', 2)).toBeNull();
  });
});
