import { Chess } from 'chess.js';

export const FILES = 'abcdefgh';

/** Einfacher, wiederholbarer Zufall (mulberry32), damit Tests feste Folgen bekommen. */
export function rngFrom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSquare(rng: () => number, not?: string): string {
  for (;;) {
    const sq = FILES[Math.floor(rng() * 8)] + (1 + Math.floor(rng() * 8));
    if (sq !== not) return sq;
  }
}

/** Dunkle Felder: a1, c1, ... (Summe aus Linie und Reihe gerade). */
export function squareColor(sq: string): 'dark' | 'light' {
  return (FILES.indexOf(sq[0]) + Number(sq[1]) - 1) % 2 === 0 ? 'dark' : 'light';
}

const JUMPS: [number, number][] = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];

export function knightMoves(sq: string): string[] {
  const f = FILES.indexOf(sq[0]);
  const r = Number(sq[1]) - 1;
  const out: string[] = [];
  for (const [df, dr] of JUMPS) {
    const nf = f + df;
    const nr = r + dr;
    if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) out.push(FILES[nf] + (nr + 1));
  }
  return out;
}

/** Kürzeste Zahl an Springerzügen auf dem leeren Brett. */
export function knightDistance(a: string, b: string): number {
  if (a === b) return 0;
  let frontier = [a];
  const seen = new Set([a]);
  for (let d = 1; d < 8; d++) {
    const next: string[] = [];
    for (const s of frontier)
      for (const t of knightMoves(s)) {
        if (t === b) return d;
        if (!seen.has(t)) {
          seen.add(t);
          next.push(t);
        }
      }
    frontier = next;
  }
  return Infinity;
}

export function knightPair(rng: () => number, minD: number, maxD: number): { from: string; to: string; dist: number } {
  for (;;) {
    const from = randomSquare(rng);
    const to = randomSquare(rng, from);
    const dist = knightDistance(from, to);
    if (dist >= minD && dist <= maxD) return { from, to, dist };
  }
}

/** Verfolgt eine Figur, die auf `from` startet, durch eine Zugfolge. Gibt das Endfeld zurück oder null, wenn sie geschlagen wurde. */
export function trackPiece(sans: string[], from: string): string | null {
  const c = new Chess();
  let at: string | null = from;
  for (const san of sans) {
    const m = c.move(san);
    if (at === null) continue;
    const cur: string = at;
    if (m.flags.includes('k') || m.flags.includes('q')) {
      // Rochade: König und Turm bewegen sich
      const rank: string = m.from[1];
      const rookFrom: string = (m.flags.includes('k') ? 'h' : 'a') + rank;
      const rookTo: string = (m.flags.includes('k') ? 'f' : 'd') + rank;
      if (cur === m.from) at = m.to;
      else if (cur === rookFrom) at = rookTo;
      continue;
    }
    const epSquare: string = m.to[0] + m.from[1];
    if (cur === m.from) at = m.to;
    else if (cur === m.to) at = null;
    else if (m.flags.includes('e') && cur === epSquare) at = null;
  }
  return at;
}

export interface BlindTask {
  sans: string[];
  /** Figur, nach der gefragt wird. */
  piece: string;
  from: string;
  answer: string | null;
}

const LINES: { sans: string[]; q: { piece: string; from: string }[] }[] = [
  { sans: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6'], q: [{ piece: 'Springer von g1', from: 'g1' }, { piece: 'Läufer von f1', from: 'f1' }, { piece: 'Springer von b8', from: 'b8' }, { piece: 'Springer von g8', from: 'g8' }] },
  { sans: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7'], q: [{ piece: 'Springer von b1', from: 'b1' }, { piece: 'Läufer von c1', from: 'c1' }, { piece: 'Läufer von f8', from: 'f8' }, { piece: 'Springer von g8', from: 'g8' }] },
  { sans: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'], q: [{ piece: 'Springer von g1', from: 'g1' }, { piece: 'Springer von b1', from: 'b1' }, { piece: 'Springer von g8', from: 'g8' }, { piece: 'Bauer von d2', from: 'd2' }] },
  { sans: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Bb4', 'e5', 'c5', 'a3', 'Bxc3+', 'bxc3', 'Ne7'], q: [{ piece: 'Springer von b1', from: 'b1' }, { piece: 'Läufer von f8', from: 'f8' }, { piece: 'Springer von g8', from: 'g8' }, { piece: 'Bauer von b2', from: 'b2' }] },
];

export function blindTask(rng: () => number): BlindTask {
  const line = LINES[Math.floor(rng() * LINES.length)];
  const q = line.q[Math.floor(rng() * line.q.length)];
  return { sans: line.sans, piece: q.piece, from: q.from, answer: trackPiece(line.sans, q.from) };
}

export const BLIND_LINES = LINES;
