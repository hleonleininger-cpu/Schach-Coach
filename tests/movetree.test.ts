import { describe, expect, it } from 'vitest';
import { addMove, deleteBranch, loadText, looksLikeFen, mainLine, newTree, pathTo, promote, toPgn } from '../core/movetree';

function play(sans: string, tree = newTree(), at = 0) {
  const { Chess } = require('chess.js') as typeof import('chess.js');
  let t = tree;
  let id = at;
  for (const s of sans.split(' ')) {
    const c = new Chess(t.nodes[id].fen);
    const m = c.move(s);
    const r = addMove(t, id, m.from, m.to, m.promotion)!;
    t = r.tree;
    id = r.id;
  }
  return { tree: t, id };
}

describe('Variantenbaum', () => {
  it('Hauptlinie und Pfad', () => {
    const { tree, id } = play('e4 e5 Nf3');
    expect(mainLine(tree).map((n) => n.san)).toEqual(['e4', 'e5', 'Nf3']);
    expect(pathTo(tree, id).map((n) => n.san)).toEqual(['e4', 'e5', 'Nf3']);
  });
  it('gleicher Zug legt keinen neuen Knoten an, ein anderer macht eine Variante', () => {
    const a = play('e4 e5');
    const same = addMove(a.tree, 0, 'e2', 'e4')!;
    expect(same.tree).toBe(a.tree);
    const b = play('c5', a.tree, a.tree.nodes[0].children[0]);
    expect(b.tree.nodes[a.tree.nodes[0].children[0]].children).toHaveLength(2);
    expect(addMove(a.tree, 0, 'e2', 'e5')).toBeNull();
  });
  it('PGN mit Varianten und Zugnummern', () => {
    const a = play('e4 e5 Nf3 Nc6');
    const e4 = a.tree.nodes[0].children[0];
    const b = play('c5 Nf3', a.tree, e4);
    const pgn = toPgn(b.tree);
    expect(pgn).toContain('1. e4 e5 (1... c5 2. Nf3) 2. Nf3 Nc6');
    expect(pgn.endsWith('*')).toBe(true);
  });
  it('Variante nach vorn holen und löschen', () => {
    const a = play('e4 e5');
    const e4 = a.tree.nodes[0].children[0];
    const b = play('c5', a.tree, e4);
    const promoted = promote(b.tree, b.id);
    expect(mainLine(promoted).map((n) => n.san)).toEqual(['e4', 'c5']);
    const del = deleteBranch(promoted, b.id);
    expect(mainLine(del).map((n) => n.san)).toEqual(['e4', 'e5']);
    expect(del.nodes[b.id]).toBeUndefined();
    expect(deleteBranch(del, 0)).toBe(del);
  });
  it('PGN und FEN laden, Ausgangsstellung mit Schwarz am Zug', () => {
    const r = loadText('[Result "*"]\n\n1. d4 d5 2. c4 *');
    expect(r.ok && mainLine(r.tree).map((n) => n.san)).toEqual(['d4', 'd5', 'c4']);
    expect(looksLikeFen('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1')).toBe(true);
    const f = loadText('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1');
    expect(f.ok).toBe(true);
    if (f.ok) {
      const a = play('e5 Nf3', f.tree);
      expect(toPgn(a.tree)).toContain('1... e5 2. Nf3');
    }
    expect(loadText('Unsinn').ok).toBe(false);
    expect(loadText('8/8/8/8/8/8/8/8 w - - 0 1').ok).toBe(false);
  });
});
