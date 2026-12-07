import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Engine, winPercent, type Transport } from '../core/engine';

const require = createRequire(import.meta.url);

function nodeTransport(): Transport {
  let cb: (l: string) => void = () => {};
  const sf = require('stockfish')('lite-single', (line: string) => cb(line));
  return {
    send: (c) => sf.processCommand(c),
    onLine: (f) => { cb = f; },
    terminate: () => sf.terminate(),
  };
}

describe('Engine (Stockfish lite)', () => {
  let eng: Engine;
  beforeAll(async () => { eng = new Engine(nodeTransport()); await eng.init(3); }, 30000);
  afterAll(() => eng.terminate());

  it('findet Matt in 1 (Weiß)', async () => {
    const lines = await eng.analyze('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', { depth: 8 });
    expect(lines[0].pv[0]).toBe('a1a8');
    expect(lines[0].mate).toBe(1);
  }, 30000);

  it('wertet aus Sicht von Weiß, auch wenn Schwarz am Zug ist', async () => {
    // Schwarz hat eine Dame mehr und ist am Zug -> negative Bewertung für Weiß
    const lines = await eng.analyze('4k3/3q4/8/8/8/8/8/4K3 b - - 0 1', { depth: 8 });
    expect((lines[0].cp ?? 0) < -500 || (lines[0].mate ?? 0) < 0).toBe(true);
  }, 30000);

  it('liefert bis zu 3 Varianten und Grundstellung ist ausgeglichen', async () => {
    const lines = await eng.analyze('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', { depth: 10 });
    expect(lines.length).toBe(3);
    expect(Math.abs(lines[0].cp ?? 999)).toBeLessThan(80);
  }, 30000);

  it('winPercent', () => {
    expect(winPercent({ cp: 0 })).toBeCloseTo(50, 5);
    expect(winPercent({ mate: -2 })).toBe(0);
  });
});
