import { createRequire } from 'node:module';
import { Chess } from 'chess.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ENDGAMES } from '../content/endgames';
import { judge, validateEndgames, type Endgame } from '../core/endgame';
import { Engine, type Transport } from '../core/engine';

const require = createRequire(import.meta.url);
function nodeTransport(): Transport {
  let cb: (l: string) => void = () => {};
  const sf = require('stockfish')('lite-single', (line: string) => cb(line));
  return { send: (c) => sf.processCommand(c), onLine: (f) => { cb = f; }, terminate: () => sf.terminate() };
}

describe('Endspiel-Inhalt', () => {
  it('ist formal in Ordnung', () => {
    expect(validateEndgames(ENDGAMES)).toEqual([]);
    expect(ENDGAMES.length).toBeGreaterThanOrEqual(15);
  });
});

describe('Endspiele mit Engine geprüft', () => {
  let eng: Engine;
  beforeAll(async () => {
    eng = new Engine(nodeTransport());
    await eng.init(1);
  }, 30000);
  afterAll(() => eng.terminate());
  it.each(ENDGAMES.map((g) => [g.id, g] as const))('%s: Ziel passt zur Bewertung', async (_id, g) => {
    const ls = await eng.analyze(g.fen, { depth: 14, multipv: 1 });
    const white = g.fen.split(' ')[1] === 'w';
    const l = ls[0];
    const mine = l.mate !== undefined ? (l.mate * (white ? 1 : -1) > 0 ? 100000 : -100000) : (l.cp ?? 0) * (white ? 1 : -1);
    if (g.goal === 'win') expect(mine).toBeGreaterThanOrEqual(250);
    else expect(Math.abs(mine)).toBeLessThanOrEqual(60);
  }, 60000);
});

const win: Endgame = { id: 'x', title: 't', level: 1, goal: 'win', finish: 'promote', fen: '8/8/8/8/8/8/8/8 w', task: 'a', idea: 'b' };
const draw: Endgame = { ...win, goal: 'draw', finish: undefined, hold: 3 };

describe('Urteil', () => {
  const mid = new Chess('4k3/8/4K3/4P3/8/8/8/8 b - - 0 1');
  it('Gewinn verspielt', () => {
    expect(judge({ game: win, color: 'w', chess: mid, myMoves: 1, promoted: false, cp: 20 }).kind).toBe('fail');
    expect(judge({ game: win, color: 'w', chess: mid, myMoves: 1, promoted: false, cp: 400 }).kind).toBe('continue');
  });
  it('Umwandlung mit Gewinnbewertung gilt als Erfolg', () => {
    expect(judge({ game: win, color: 'w', chess: mid, myMoves: 5, promoted: true, cp: 900 }).kind).toBe('success');
    expect(judge({ game: win, color: 'w', chess: mid, myMoves: 5, promoted: true, cp: 50 }).kind).toBe('fail');
  });
  it('Seite wird berücksichtigt', () => {
    expect(judge({ game: win, color: 'b', chess: mid, myMoves: 1, promoted: false, cp: -400 }).kind).toBe('continue');
    expect(judge({ game: win, color: 'b', chess: mid, myMoves: 1, promoted: false, cp: 400 }).kind).toBe('fail');
  });
  it('Matt und Patt', () => {
    const m2 = new Chess('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1');
    expect(m2.isCheckmate()).toBe(true);
    expect(judge({ game: win, color: 'w', chess: m2, myMoves: 1, promoted: false }).kind).toBe('success');
    const st = new Chess('k7/2Q5/1K6/8/8/8/8/8 b - - 0 1');
    expect(st.isStalemate()).toBe(true);
    expect(judge({ game: win, color: 'w', chess: st, myMoves: 1, promoted: false }).kind).toBe('fail');
    expect(judge({ game: draw, color: 'w', chess: st, myMoves: 1, promoted: false }).kind).toBe('success');
  });
  it('Remis halten', () => {
    expect(judge({ game: draw, color: 'b', chess: mid, myMoves: 1, promoted: false, cp: 5 }).kind).toBe('continue');
    expect(judge({ game: draw, color: 'b', chess: mid, myMoves: 3, promoted: false, cp: 5 }).kind).toBe('success');
    expect(judge({ game: draw, color: 'b', chess: mid, myMoves: 1, promoted: false, cp: 400 }).kind).toBe('fail');
    expect(judge({ game: draw, color: 'b', chess: mid, myMoves: 1, promoted: false, mate: 3 }).kind).toBe('fail');
  });
});
