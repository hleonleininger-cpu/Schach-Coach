import { createRequire } from 'node:module';
import { Chess } from 'chess.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { STARTER } from '../content/repertoires';
import { Engine, type Line, type Transport } from '../core/engine';
import { buildCards, validateRepertoire } from '../core/repertoire';

const require = createRequire(import.meta.url);
function nodeTransport(): Transport {
  let cb: (l: string) => void = () => {};
  const sf = require('stockfish')('lite-single', (line: string) => cb(line));
  return { send: (c) => sf.processCommand(c), onLine: (f) => { cb = f; }, terminate: () => sf.terminate() };
}
const val = (l: Line, white: boolean) => (white ? 1 : -1) * (l.mate != null ? (l.mate > 0 ? 10000 : -10000) : (l.cp ?? 0));

describe('Starter-Repertoires', () => {
  it('alle Linien sind legal und enden mit einem eigenen Zug', () => {
    for (const r of STARTER) expect(validateRepertoire(r).map((p) => `${p.where}: ${p.message}`)).toEqual([]);
  });
  it('jedes Repertoire hat Karten', () => {
    for (const r of STARTER) expect(buildCards(r).length).toBeGreaterThan(5);
  });

  describe('Engine: keine groben Fehler in den eigenen Zügen', () => {
    let eng: Engine;
    beforeAll(async () => {
      eng = new Engine(nodeTransport());
      await eng.init(1);
    }, 30000);
    afterAll(() => eng.terminate());
    for (const r of STARTER) {
      it(r.name, async () => {
        const bad: string[] = [];
        const seen = new Set<string>();
        for (const card of buildCards(r)) {
          if (seen.has(card.fen)) continue;
          seen.add(card.fen);
          const white = new Chess(card.fen).turn() === 'w';
          const lines = await eng.analyze(card.fen, { depth: 12, multipv: 1 });
          const best = val(lines[0], white);
          for (const san of card.expected) {
            const t = new Chess(card.fen);
            t.move(san);
            const child = await eng.analyze(t.fen(), { depth: 12, multipv: 1 });
            const v = val(child[0], white);
            // Buchzüge und Gambits dürfen etwas kosten, aber nicht mehr als etwa einen Bauern.
            if (v < best - 100) bad.push(`${card.path.join(' ')} -> ${san} (${v - best})`);
          }
        }
        expect(bad).toEqual([]);
      }, 240000);
    }
  });
});
