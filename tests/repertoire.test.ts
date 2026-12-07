import { describe, expect, it } from 'vitest';
import { buildIndex, nameFor, sanList } from '../core/openings';
import { buildCards, importPgn, positionKey, toPgn, validateRepertoire, type Repertoire } from '../core/repertoire';

const rep: Repertoire = {
  id: 'test',
  name: 'Test',
  color: 'w',
  lines: [
    { id: 'a', name: 'A', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'] },
    { id: 'b', name: 'B', moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'] },
    { id: 'c', name: 'C', moves: ['Nf3', 'Nc6', 'e4', 'e5', 'Bc4'] }, // Zugumstellung zur Stellung von Linie A
  ],
};

describe('Repertoire', () => {
  it('legt Karten nur für Stellungen der eigenen Seite an und fasst Abzweigungen zusammen', () => {
    const cards = buildCards(rep);
    const start = cards.find((c) => c.fen.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP'));
    expect(start?.expected.sort()).toEqual(['Nf3', 'e4']);
    const third = cards.find((c) => c.path.join(' ') === 'e4 e5 Nf3 Nc6');
    expect(third?.expected.sort()).toEqual(['Bb5', 'Bc4']);
    expect(third?.lineNames.sort()).toEqual(['A', 'B', 'C']);
  });
  it('Zugumstellung führt zur selben Karte', () => {
    const cards = buildCards(rep);
    const keys = new Set(cards.map((c) => positionKey(c.fen)));
    expect(keys.size).toBe(cards.length);
  });
  it('Schwarz: Karten entstehen nach den Zügen des Gegners', () => {
    const cards = buildCards({ ...rep, color: 'b', lines: [{ id: 'x', name: 'X', moves: ['e4', 'c6', 'd4', 'd5'] }] });
    expect(cards.map((c) => c.expected[0])).toEqual(['c6', 'd5']);
  });
  it('Prüfer findet illegale Züge und Linien, die mit Gegnerzug enden', () => {
    const p = validateRepertoire({ ...rep, lines: [{ id: 'z', name: 'Z', moves: ['e4', 'e5', 'Qh5', 'Ke7'] }] });
    expect(p.length).toBeGreaterThan(0);
    expect(validateRepertoire({ ...rep, lines: [{ id: 'z', name: 'Z', moves: ['e4', 'Nc6'] }] }).some((x) => x.message.includes('endet'))).toBe(true);
    expect(validateRepertoire({ ...rep, lines: [{ id: 'z', name: 'Z', moves: ['e5'] }] }).some((x) => x.message.includes('nicht legal'))).toBe(true);
  });
  it('PGN-Import und -Export', () => {
    const pgn = `[Event "Spanisch"]\n\n1. e4 e5 2. Nf3 {Kommentar} Nc6 (2... d6 3. d4) 3. Bb5 a6 *\n\n[Event "Italienisch"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 1-0`;
    const r = importPgn(pgn, 'w', 'imp', 'Import');
    expect(r.lines.map((l) => l.name)).toEqual(['Spanisch', 'Italienisch']);
    expect(r.lines[0].moves).toEqual(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6']);
    expect(importPgn(toPgn(r), 'w', 'imp2', 'x').lines.map((l) => l.moves.length)).toEqual([6, 6]);
  });
});

describe('Eröffnungsnamen', () => {
  const idx = buildIndex([
    ['C50', 'Italian Game', '1. e4 e5 2. Nf3 Nc6 3. Bc4'],
    ['C50', 'Italian Game: Giuoco Piano', '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5'],
    ['C20', "King's Pawn Game", '1. e4 e5'],
  ]);
  it('wählt den längsten passenden Namen', () => {
    expect(sanList('1. e4 e5 2. Nf3')).toEqual(['e4', 'e5', 'Nf3']);
    expect(nameFor(idx, ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3'])?.name).toBe('Italian Game: Giuoco Piano');
    expect(nameFor(idx, ['e4', 'e5', 'd4'])?.name).toBe("King's Pawn Game");
    expect(nameFor(idx, ['a3'])).toBeNull();
  });
});
