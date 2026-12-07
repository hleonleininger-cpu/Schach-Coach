import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { Engine, winPercent, type Transport } from '../core/engine';
import { BUNDLED_PUZZLES } from '../core/puzzles-bundled';
import { PuzzleRun, fromLichess, updateRating } from '../core/puzzle';

const require = createRequire(import.meta.url);
function nodeTransport(): Transport {
  let cb: (l: string) => void = () => {};
  const sf = require('stockfish')('lite-single', (line: string) => cb(line));
  return { send: (c) => sf.processCommand(c), onLine: (f) => { cb = f; }, terminate: () => sf.terminate() };
}

describe('mitgelieferte Aufgaben (mit Stockfish geprüft)', () => {
  let eng: Engine;
  beforeAll(async () => { eng = new Engine(nodeTransport()); await eng.init(2); }, 30000);
  afterAll(() => eng.terminate());

  for (const p of BUNDLED_PUZZLES) {
    it(`${p.id}: Lösung ist der beste Zug und eindeutig`, async () => {
      const c = new Chess(p.fen);
      expect(() => c.move({ from: p.solution[0].slice(0, 2), to: p.solution[0].slice(2, 4) })).not.toThrow();
      const lines = await eng.analyze(p.fen, { depth: 12, multipv: 2 });
      expect(lines[0].pv[0]).toBe(p.solution[0]);
      if (p.themes.includes('mateIn1')) {
        // Matt in 1: der Lösungszug muss wirklich Matt setzen und der Engine-Mattzug sein
        const t = new Chess(p.fen);
        t.move({ from: p.solution[0].slice(0, 2), to: p.solution[0].slice(2, 4) });
        expect(t.isCheckmate()).toBe(true);
      } else if (lines[1]) {
        const side = p.fen.split(' ')[1] === 'w' ? 1 : -1;
        const gap = (side * (winPercent(lines[0]) - 50)) - (side * (winPercent(lines[1]) - 50));
        expect(gap).toBeGreaterThan(15);
      }
    }, 30000);
  }
});

describe('PuzzleRun', () => {
  it('nimmt richtige Züge an, spielt die Antwort und erkennt die Lösung', () => {
    const run = new PuzzleRun(BUNDLED_PUZZLES.find((p) => p.id === 'b-fork-queen')!);
    expect(run.tryMove('c4b6').status).toBe('wrong');
    const r = run.tryMove('c4d6');
    expect(r).toEqual({ status: 'correct', reply: 'e8d8', solved: false });
    const r2 = run.tryMove('d6b7');
    expect(r2).toMatchObject({ status: 'correct', solved: true });
    expect(run.solved).toBe(true);
    expect(run.mistakes).toBe(1);
  });
  it('akzeptiert beim letzten Zug jeden Mattzug', () => {
    const run = new PuzzleRun({ id: 'x', fen: '6k1/5K2/8/8/8/8/8/6Q1 w - - 0 1', solution: ['g1g7'], themes: [], rating: 1000, source: 'bundled' });
    expect(run.tryMove('g1g8')).toMatchObject({ status: 'correct', solved: true });
  });
  it('lehnt ungültige Züge ab', () => {
    const run = new PuzzleRun(BUNDLED_PUZZLES[0]);
    expect(run.tryMove('a1a5').status).toBe('wrong');
    expect(run.tryMove('zz').status).toBe('wrong');
  });
});

describe('fromLichess', () => {
  const sample = (pgn: string, solution: string[]) => ({ game: { pgn }, puzzle: { id: 'abc', rating: 900, solution, themes: ['mateIn1'] } });
  it('Stellung nach dem PGN, wenn der erste Lösungszug dort legal ist', () => {
    const p = fromLichess(sample('1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6', ['h5f7']));
    expect(p.fen.split(' ')[1]).toBe('w');
    expect(p.solution[0]).toBe('h5f7');
  });
  it('geht einen Zug zurück, wenn die Lösung ab dem vorletzten Zug beginnt', () => {
    const p = fromLichess(sample('1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. d3', ['f6h5']));
    expect(p.fen.split(' ')[1]).toBe('b');
  });
  it('wirft bei unpassender Lösung', () => {
    expect(() => fromLichess(sample('1. e4 e5', ['a1a8']))).toThrow();
  });
});

describe('updateRating', () => {
  it('steigt bei Erfolg gegen stärkere Aufgabe stärker', () => {
    expect(updateRating(1200, 1600, true)).toBeGreaterThan(updateRating(1200, 1000, true));
    expect(updateRating(1200, 1200, false)).toBeLessThan(1200);
  });
});
