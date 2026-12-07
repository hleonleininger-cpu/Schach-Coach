import { createRequire } from 'node:module';
import { Chess } from 'chess.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { COURSES } from '../content';
import { Engine, type Line, type Transport } from '../core/engine';
import { sanToMove } from '../core/lesson';

const require = createRequire(import.meta.url);

function nodeTransport(): Transport {
  let cb: (l: string) => void = () => {};
  const sf = require('stockfish')('lite-single', (line: string) => cb(line));
  return { send: (c) => sf.processCommand(c), onLine: (f) => { cb = f; }, terminate: () => sf.terminate() };
}

/** Bewertung aus Sicht des Zugberechtigten, Matt zählt riesig. */
function score(l: Line, white: boolean): number {
  const v = l.mate != null ? (l.mate > 0 ? 100000 - l.mate : -100000 - l.mate) : (l.cp ?? 0);
  return white ? v : -v;
}

describe('Taktik-Schritte mit Engine bestätigt', () => {
  let eng: Engine;
  beforeAll(async () => {
    eng = new Engine(nodeTransport());
    await eng.init(5);
  }, 30000);
  afterAll(() => eng.terminate());

  const steps: { id: string; fen: string; ok: string[] }[] = [];
  for (const c of COURSES)
    for (const l of c.lessons)
      l.steps.forEach((s, i) => {
        if ((s.t === 'move' || s.t === 'line') && s.verify) steps.push({ id: `${l.id} Schritt ${i + 1}`, fen: s.fen, ok: s.t === 'move' ? s.ok : [s.moves[0]] });
      });

  it.each(steps)('$id', async ({ fen, ok }) => {
    const white = new Chess(fen).turn() === 'w';
    const lines = await eng.analyze(fen, { depth: 12, multipv: 5 });
    const best = score(lines[0], white);
    for (const san of ok) {
      const m = sanToMove(fen, san)!;
      const uci = m.from + m.to + (m.promotion ?? '');
      const hit = lines.find((l) => l.pv[0] === uci);
      // Entweder unter den besten fünf und höchstens 0,8 Bauern schlechter als der beste, oder der Zug gewinnt klar.
      expect(hit, `${san} ist nicht unter den besten fünf Zügen`).toBeTruthy();
      expect(score(hit!, white), `${san} ist deutlich schlechter als der beste Zug`).toBeGreaterThanOrEqual(best >= 300 ? 300 : best - 80);
    }
  }, 60000);
});
