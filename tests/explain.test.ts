import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { explainMistake, forkTargets, hangingAfter } from '../core/explain';

const play = (fen: string, san: string) => {
  const c = new Chess(fen);
  const m = c.move(san);
  return { fen: c.fen(), uci: m.from + m.to + (m.promotion ?? '') };
};

describe('Erklärungen', () => {
  it('erkennt eine eingestellte Figur', () => {
    // Weiß zieht den Läufer auf ein vom Springer angegriffenes Feld, ungedeckt.
    const fen = '4k3/8/3n4/8/8/8/8/2B1K3 w - - 0 1';
    const after = play(fen, 'Bg5'); // Bg5 wird von keiner Figur angegriffen: kein Verlust
    expect(hangingAfter(after.fen, 'w')).toBeNull();
    const bad = play(fen, 'Ba3'); // a3 sicher
    expect(hangingAfter(bad.fen, 'w')).toBeNull();
    const hang = play('4k3/8/3n4/8/8/8/8/4KB2 w - - 0 1', 'Bb5'); // b5 vom Springer d6 angegriffen
    const h = hangingAfter(hang.fen, 'w');
    expect(h?.piece).toBe('b');
    expect(h?.square).toBe('b5');
  });
  it('gedeckte Figur gilt nicht als eingestellt', () => {
    const p = play('4k3/8/3n4/8/P7/8/8/4KB2 w - - 0 1', 'Bb5');
    expect(hangingAfter(p.fen, 'w')).toBeNull();
  });
  it('erkennt Gabelziele', () => {
    const fen = '4k3/1r6/8/1N6/8/8/8/4K3 w - - 0 1';
    const p = play(fen, 'Nd6+');
    const t = forkTargets(p.fen, 'd6', 'w');
    expect(t.map((x) => x.piece).sort()).toEqual(['k', 'r']);
  });
  it('Erklärung nennt verpasste Gabel und den besseren Zug', () => {
    const fen = '4k3/1r6/8/1N6/8/8/8/4K3 w - - 0 1';
    const played = play(fen, 'Kd2');
    const best = play(fen, 'Nd6+');
    const lines = explainMistake({ fenBefore: fen, fenAfter: played.fen, playedSan: 'Kd2', playedUci: played.uci, bestSan: 'Nd6+', bestUci: best.uci, mover: 'w' });
    expect(lines.join(' ')).toMatch(/Gabel/);
    expect(lines.at(-1)).toBe('Besser war Nd6+.');
  });
  it('Erklärung nennt freies Schlagen', () => {
    const fen = '4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1';
    const played = play(fen, 'Kf2');
    const best = play(fen, 'Rxd5');
    const lines = explainMistake({ fenBefore: fen, fenAfter: played.fen, playedSan: 'Kf2', playedUci: played.uci, bestSan: 'Rxd5', bestUci: best.uci, mover: 'w' });
    expect(lines.join(' ')).toMatch(/die Dame auf d5/);
  });
  it('Matt wird benannt', () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1';
    const played = play(fen, 'h3');
    const lines = explainMistake({ fenBefore: fen, fenAfter: played.fen, playedSan: 'h3', playedUci: played.uci, bestSan: 'Ra8#', bestUci: 'a1a8', mover: 'w', mateBefore: 1 });
    expect(lines[0]).toMatch(/Matt in 1/);
  });
});
