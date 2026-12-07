import { describe, expect, it } from 'vitest';
import { bucketOf, bucketsFor, dailyIndex, pickPuzzle, rushTarget } from '../core/puzzle-select';
import type { PuzzleRow } from '../core/puzzle';
import { fromRow } from '../core/puzzle';
import { explainable, themeName } from '../core/themes';

const FEN = 'r7/1pk5/1p2p1Q1/3pP3/2nR1PPp/1PP5/7P/rK5R w - - 1 30';
const mk = (id: string, rating: number, themes: string): PuzzleRow => [id, FEN, 'b1c2 a8a2 c2d3 a2d2', rating, themes, ''];

describe('Auswahl', () => {
  const pool = Array.from({ length: 300 }, (_, i) => mk(`p${i}`, 800 + i * 5, i % 3 === 0 ? 'fork short' : 'pin long'));

  it('wählt nahe der Zielwertung', () => {
    for (let i = 0; i < 30; i++) {
      const r = pickPuzzle(pool, { rating: 1200, spread: 60 })!;
      expect(Math.abs(r[3] - 1200)).toBeLessThanOrEqual(60);
    }
  });
  it('filtert nach Thema', () => {
    for (let i = 0; i < 20; i++) expect(pickPuzzle(pool, { rating: 1200, themes: ['fork'] })![4]).toContain('fork');
    expect(pickPuzzle(pool, { rating: 1200, themes: ['fork', 'pin'], themeMode: 'all' })).toBeNull();
    expect(pickPuzzle(pool, { rating: 1200, themes: ['nichtda'] })).toBeNull();
  });
  it('meidet gesehene Aufgaben', () => {
    const seen = new Set(pool.filter((r) => r[3] > 1100 && r[3] < 1300).map((r) => r[0]));
    for (let i = 0; i < 20; i++) expect(seen.has(pickPuzzle(pool, { rating: 1200, spread: 100, exclude: seen })![0])).toBe(false);
  });
  it('erweitert den Bereich, wenn nichts passt', () => {
    const r = pickPuzzle(pool, { rating: 3000, spread: 50 });
    expect(r).not.toBeNull();
    expect(r![3]).toBeGreaterThan(2000);
  });
  it('nimmt notfalls eine gesehene Aufgabe', () => {
    const small = [mk('a', 1200, 'fork'), mk('b', 1210, 'fork')];
    expect(pickPuzzle(small, { rating: 1200, exclude: new Set(['a', 'b']) })).not.toBeNull();
  });
  it('rechnet Pakete', () => {
    expect(bucketOf(1234)).toBe(1200);
    expect(bucketOf(10)).toBe(400);
    expect(bucketOf(5000)).toBe(3000);
    expect(bucketsFor(1250, 100)).toEqual([1100, 1200, 1300]);
  });
  it('Tagesrätsel ist pro Tag stabil und läuft durch', () => {
    expect(dailyIndex('2026-03-05', 730)).toBe(dailyIndex('2026-03-05', 730));
    expect(dailyIndex('2026-03-06', 730)).toBe((dailyIndex('2026-03-05', 730) + 1) % 730);
    expect(dailyIndex('2025-12-31', 730)).toBe(729);
  });
  it('Rush wird schwerer', () => {
    expect(rushTarget(0)).toBeLessThan(rushTarget(10));
    expect(rushTarget(1000)).toBe(2400);
  });
});

describe('Paketzeile', () => {
  it('spielt den Einleitungszug des Gegners und liefert die Lösung', () => {
    const p = fromRow(['0qHCE', FEN, 'b1c2 a8a2 c2d3 a2d2', 1500, 'endgame hookMate mate mateIn2 short', '']);
    expect(p.prevFen).toBe(FEN);
    expect(p.setupMove).toBe('b1c2');
    expect(p.solution).toEqual(['a8a2', 'c2d3', 'a2d2']);
    expect(p.fen.split(' ')[1]).toBe('b');
    expect(p.themes).toContain('hookMate');
  });
});

describe('Themen', () => {
  it('liefert deutsche Namen', () => {
    expect(themeName('fork')).toBe('Gabel');
    expect(themeName('unbekannt')).toBe('unbekannt');
  });
  it('lässt Meta-Themen bei Erklärungen weg', () => {
    expect(explainable(['fork', 'short', 'crushing', 'middlegame'])).toEqual(['fork']);
  });
});
