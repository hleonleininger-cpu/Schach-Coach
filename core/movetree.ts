import { Chess } from 'chess.js';

export interface TNode {
  id: number;
  parent: number | null;
  san: string;
  uci: string;
  fen: string;
  children: number[];
}
export interface Tree {
  start: string;
  nodes: Record<number, TNode>;
  next: number;
}

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function newTree(fen = START_FEN): Tree {
  return { start: fen, nodes: { 0: { id: 0, parent: null, san: '', uci: '', fen, children: [] } }, next: 1 };
}

/** Zug an Knoten `at` anhängen. Gibt es den Zug schon, wird der vorhandene Knoten geliefert. */
export function addMove(tree: Tree, at: number, from: string, to: string, promotion?: string): { tree: Tree; id: number } | null {
  const parent = tree.nodes[at];
  if (!parent) return null;
  const c = new Chess(parent.fen);
  let m;
  try {
    m = c.move({ from, to, promotion });
  } catch {
    return null;
  }
  const uci = m.from + m.to + (m.promotion ?? '');
  const existing = parent.children.find((k) => tree.nodes[k].uci === uci);
  if (existing !== undefined) return { tree, id: existing };
  const id = tree.next;
  const node: TNode = { id, parent: at, san: m.san, uci, fen: c.fen(), children: [] };
  return { tree: { ...tree, next: id + 1, nodes: { ...tree.nodes, [id]: node, [at]: { ...parent, children: [...parent.children, id] } } }, id };
}

export function pathTo(tree: Tree, id: number): TNode[] {
  const out: TNode[] = [];
  for (let n: TNode | undefined = tree.nodes[id]; n && n.parent !== null; n = tree.nodes[n.parent]) out.unshift(n);
  return out;
}

export function mainLine(tree: Tree): TNode[] {
  const out: TNode[] = [];
  let n = tree.nodes[0];
  while (n.children.length) {
    n = tree.nodes[n.children[0]];
    out.push(n);
  }
  return out;
}

/** Knoten samt Unterbaum löschen. Der Wurzelknoten bleibt. */
export function deleteBranch(tree: Tree, id: number): Tree {
  const node = tree.nodes[id];
  if (!node || node.parent === null) return tree;
  const nodes = { ...tree.nodes };
  const drop = (k: number) => {
    for (const c of nodes[k].children) drop(c);
    delete nodes[k];
  };
  drop(id);
  const p = nodes[node.parent];
  nodes[node.parent] = { ...p, children: p.children.filter((k) => k !== id) };
  return { ...tree, nodes };
}

/** Variante zur Hauptvariante machen (an die erste Stelle der Geschwister), bis hinauf zur Wurzel. */
export function promote(tree: Tree, id: number): Tree {
  const nodes = { ...tree.nodes };
  for (let n = nodes[id]; n && n.parent !== null; n = nodes[n.parent]) {
    const p = nodes[n.parent];
    nodes[p.id] = { ...p, children: [n.id, ...p.children.filter((k) => k !== n.id)] };
  }
  return { ...tree, nodes };
}

/** Halbzug-Index der Wurzel (0 bei Weiß am Zug) und Zugnummer. */
function origin(fen: string): { black: boolean; num: number } {
  const p = fen.split(' ');
  return { black: p[1] === 'b', num: Number(p[5]) || 1 };
}

/** Zugnummer für den Halbzug `ply` (ab Wurzel gezählt); Schwarz-Züge nur mit `force`. */
export function plyLabel(startFen: string, ply: number, force: boolean): string {
  const o = origin(startFen);
  const abs = ply + (o.black ? 1 : 0);
  const no = o.num + Math.floor(abs / 2);
  if (abs % 2 === 0) return `${no}. `;
  return force ? `${no}... ` : '';
}

export function toPgn(tree: Tree, headers: Record<string, string> = {}, result = '*'): string {
  const label = (ply: number, force: boolean): string => plyLabel(tree.start, ply, force);
  const seq = (parent: number, ply: number, force: boolean): string => {
    const kids = tree.nodes[parent].children;
    if (!kids.length) return '';
    const main = tree.nodes[kids[0]];
    let out = label(ply, force) + main.san;
    for (const alt of kids.slice(1)) {
      const a = tree.nodes[alt];
      const rest = seq(alt, ply + 1, false);
      out += ` (${label(ply, true)}${a.san}${rest ? ' ' + rest : ''})`;
    }
    const cont = seq(main.id, ply + 1, kids.length > 1);
    return cont ? `${out} ${cont}` : out;
  };
  const heads: Record<string, string> = { Event: 'Analyse', Site: 'Schach-Coach', Result: result, ...headers };
  if (tree.start !== START_FEN) {
    heads.SetUp = '1';
    heads.FEN = tree.start;
  }
  const head = Object.entries(heads).map(([k, v]) => `[${k} "${v}"]`).join('\n');
  return `${head}\n\n${seq(0, 0, true)} ${result}`.trim();
}

export type LoadResult = { ok: true; tree: Tree } | { ok: false; error: string };

export function looksLikeFen(text: string): boolean {
  return /^\s*[rnbqkpRNBQKP1-8]+(\/[rnbqkpRNBQKP1-8]+){7}\s+[wb]\s/.test(text);
}

/** FEN oder PGN (nur Hauptvariante) laden. */
export function loadText(text: string): LoadResult {
  const t = text.trim();
  if (!t) return { ok: false, error: 'Nichts eingegeben.' };
  if (looksLikeFen(t)) {
    try {
      const fen = new Chess(t.split('\n')[0].trim()).fen();
      return { ok: true, tree: newTree(fen) };
    } catch {
      return { ok: false, error: 'Diese FEN ist ungültig.' };
    }
  }
  const c = new Chess();
  try {
    c.loadPgn(t);
  } catch {
    return { ok: false, error: 'Das PGN lässt sich nicht lesen.' };
  }
  const hist = c.history({ verbose: true });
  let tree = newTree(hist[0]?.before ?? c.fen());
  let at = 0;
  for (const m of hist) {
    const r = addMove(tree, at, m.from, m.to, m.promotion);
    if (!r) return { ok: false, error: 'Ein Zug im PGN ist nicht legal.' };
    tree = r.tree;
    at = r.id;
  }
  return { ok: true, tree };
}
