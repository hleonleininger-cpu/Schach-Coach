import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Engine, type Transport } from '../core/engine';
import { accuracyOf, evaluatePositions, moveAccuracy, parseGame, reviewMoves, severityFromDrop } from '../core/review';
import { categorize, materialDiff } from '../core/motifs';

const require = createRequire(import.meta.url);
function nodeTransport(): Transport {
  let cb: (l: string) => void = () => {};
  const sf = require('stockfish')('lite-single', (line: string) => cb(line));
  return { send: (c) => sf.processCommand(c), onLine: (f) => { cb = f; }, terminate: () => sf.terminate() };
}

describe('parseGame', () => {
  it('liest PGN mit Kopf und Uhrzeitkommentaren', () => {
    const g = parseGame('[White "A"]\n[Black "B"]\n[Result "1-0"]\n\n1. e4 {[%clk 0:03:00]} e5 {[%clk 0:03:00]} 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0');
    expect(g.sans.length).toBe(7);
    expect(g.result).toBe('1-0');
    expect(g.finished).toBe(true);
    expect(g.fens.length).toBe(8);
    expect(g.white).toBe('A');
  });
  it('erkennt Matt auf dem Brett als beendet, auch ohne Ergebnis', () => {
    const g = parseGame('1. f3 e5 2. g4 Qh4#');
    expect(g.finished).toBe(true);
    expect(g.result).toBe('0-1');
  });
  it('meldet laufende Partie ohne Ergebnis als nicht beendet', () => {
    const g = parseGame('1. e4 e5 2. Nf3 Nc6');
    expect(g.finished).toBe(false);
  });
  it('wirft bei Unsinn und bei zu kurzen Partien', () => {
    expect(() => parseGame('hallo welt')).toThrow();
    expect(() => parseGame('1. e4')).toThrow();
    expect(() => parseGame('')).toThrow();
  });
});

describe('Bewertung', () => {
  it('Schwellen', () => {
    expect(severityFromDrop(0)).toBe('best');
    expect(severityFromDrop(5)).toBe('good');
    expect(severityFromDrop(12)).toBe('inaccuracy');
    expect(severityFromDrop(25)).toBe('mistake');
    expect(severityFromDrop(45)).toBe('blunder');
    expect(moveAccuracy(0)).toBeGreaterThan(99);
    expect(moveAccuracy(60)).toBeLessThan(10);
  });
  it('Materialdifferenz', () => {
    expect(materialDiff('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')).toBe(0);
    expect(materialDiff('4k3/8/8/8/8/8/8/3QK3 w - - 0 1')).toBe(9);
  });
});

describe('Partie auswerten (echte Engine)', () => {
  let eng: Engine;
  beforeAll(async () => { eng = new Engine(nodeTransport()); await eng.init(1); }, 30000);
  afterAll(() => eng.terminate());

  it('findet den Patzer von Weiß (Dame hängt) und stuft ihn als Material verloren ein', async () => {
    // Weiß schlägt im 3. Zug mit der Dame auf e5 und verliert sie an den Springer
    const g2 = parseGame('1. e4 e5 2. Qh5 Nc6 3. Qxe5+ Nxe5 0-1');
    const evals = await evaluatePositions(eng, g2.fens, 10);
    const moves = reviewMoves(g2, evals);
    const blunder = moves.find((m) => m.ply === 5);
    expect(blunder?.severity).toBe('blunder');
    expect(blunder?.category).toBe('material_loss');
    expect(blunder?.bestSan).toBeTruthy();
    expect(accuracyOf(moves, 'w')).toBeLessThan(accuracyOf(moves, 'b'));
  }, 60000);

  it('erkennt ein verpasstes Matt', async () => {
    // Weiß kann mit Qxf7# gewinnen und spielt stattdessen Nf3
    const g = parseGame('1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Nf3 Nxh5 5. Bxf7+ Kxf7 1-0');
    const evals = await evaluatePositions(eng, g.fens, 10);
    const moves = reviewMoves(g, evals);
    const m = moves.find((x) => x.ply === 7)!;
    expect(m.san).toBe('Nf3');
    expect(['blunder', 'mistake']).toContain(m.severity);
    expect(m.category).toBe('mate_missed');
  }, 60000);

  it('categorize: ruhiger Zug im Mittelspiel ohne Taktik = positionell', () => {
    const fen = 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 1';
    expect(categorize({
      mover: 'w', fenBefore: fen, fenAfter: fen,
      before: { cp: 20, pv: [] }, after: { cp: -60, pv: [] }, phase: 'middlegame',
    })).toBe('positional');
  });
});
