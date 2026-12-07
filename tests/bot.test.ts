import { createRequire } from 'node:module';
import { Chess } from 'chess.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LEVELS, isFullStrength, levelById, pgnOf, pickMove, resultOf, startFen } from '../core/bot';
import { Engine, type Line, type Transport } from '../core/engine';
import { parseGame } from '../core/review';

const require = createRequire(import.meta.url);
function nodeTransport(): Transport {
  let cb: (l: string) => void = () => {};
  const sf = require('stockfish')('lite-single', (line: string) => cb(line));
  return { send: (c) => sf.processCommand(c), onLine: (f) => { cb = f; }, terminate: () => sf.terminate() };
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const lines: Line[] = [
  { multipv: 1, depth: 6, cp: 50, pv: ['e2e4'] },
  { multipv: 2, depth: 6, cp: 30, pv: ['d2d4'] },
  { multipv: 3, depth: 6, cp: -300, pv: ['f2f3'] },
];

describe('Stufen', () => {
  it('20 Stufen, aufsteigend, eindeutige IDs', () => {
    expect(LEVELS).toHaveLength(20);
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(20);
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i].elo).toBeGreaterThan(LEVELS[i - 1].elo);
    expect(LEVELS.filter((l) => l.mode === 'limit').every((l) => l.elo >= 1320)).toBe(true);
    expect(isFullStrength(LEVELS[19])).toBe(true);
    expect(levelById('gibt-es-nicht').id).toBe('clara');
  });
});

describe('Zugwahl der menschlichen Stufen', () => {
  const weak = levelById('pippa');
  const strong = levelById('otto');
  it('wählt immer einen legalen Zug', () => {
    const legal = new Set(new Chess(START).moves({ verbose: true }).map((m) => m.from + m.to));
    for (let i = 0; i < 200; i++) expect(legal.has(pickMove(START, lines, weak))).toBe(true);
  });
  it('starke Stufe bleibt nah am besten Zug, schwache streut mehr', () => {
    let seed = 7;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const count = (lvl: typeof weak) => {
      let bad = 0;
      for (let i = 0; i < 600; i++) if (pickMove(START, lines, lvl, rng) !== 'e2e4' && pickMove(START, lines, lvl, rng) !== 'd2d4') bad++;
      return bad;
    };
    expect(count(strong)).toBeLessThan(count(weak));
  });
  it('rechnet Schwarz richtig (Bewertung aus Sicht von Weiß umdrehen)', () => {
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const ls: Line[] = [
      { multipv: 1, depth: 6, cp: 40, pv: ['e7e5'] }, // gut für Schwarz? nein: Weiß +40
      { multipv: 2, depth: 6, cp: 400, pv: ['f7f6'] },
    ];
    const lvl = { ...strong, random: 0, temp: 1 };
    let e5 = 0;
    for (let i = 0; i < 100; i++) if (pickMove(fen, ls, lvl) === 'e7e5') e5++;
    expect(e5).toBeGreaterThan(95);
  });
});

describe('Vorgabe', () => {
  it('nimmt dem Bot eine Figur weg und passt Rochaderechte an', () => {
    expect(startFen('none', 'b')).toBe(START);
    expect(startFen('q', 'b')).toBe('rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(startFen('n', 'w')).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/R1BQKBNR w KQkq - 0 1');
    expect(startFen('r', 'b')).toBe('1nbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQk - 0 1');
    expect(startFen('r', 'w')).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/1NBQKBNR w Kkq - 0 1');
    for (const h of ['n', 'b', 'r', 'q'] as const) for (const c of ['w', 'b'] as const) expect(() => new Chess(startFen(h, c))).not.toThrow();
  });
  it('PGN mit Vorgabe lässt sich wieder einlesen', () => {
    const start = startFen('q', 'b');
    const c = new Chess(start);
    const sans: string[] = [];
    for (const m of ['e4', 'e5', 'Nf3', 'Nc6']) sans.push(c.move(m).san);
    const g = parseGame(pgnOf(start, sans, 'Du', 'Pippa', '*'));
    expect(g.sans).toEqual(sans);
    expect(g.fens[0]).toBe(start);
  });
  it('Ergebnis aus der Stellung', () => {
    const mate = new Chess();
    for (const m of ['f3', 'e5', 'g4', 'Qh4#']) mate.move(m);
    expect(resultOf(mate)).toBe('0-1');
    expect(resultOf(new Chess())).toBeNull();
  });
});

describe('Engine mit begrenzter Stärke', () => {
  let eng: Engine;
  beforeAll(async () => {
    eng = new Engine(nodeTransport());
    await eng.init(1);
  }, 30000);
  afterAll(() => eng.terminate());
  it('antwortet mit UCI_Elo und legalem Zug', async () => {
    await eng.setOption('UCI_LimitStrength', true);
    await eng.setOption('UCI_Elo', 1400);
    const ls = await eng.analyze(START, { depth: 6, multipv: 1 });
    const legal = new Set(new Chess(START).moves({ verbose: true }).map((m) => m.from + m.to));
    expect(legal.has(ls[0].pv[0].slice(0, 4))).toBe(true);
    await eng.setOption('UCI_LimitStrength', false);
  }, 30000);
});
