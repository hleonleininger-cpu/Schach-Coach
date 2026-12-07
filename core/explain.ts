import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';

const VAL: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAME: Record<PieceSymbol, string> = { p: 'Bauer', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame', k: 'König' };
const NAME_ACC: Record<PieceSymbol, string> = { p: 'einen Bauern', n: 'einen Springer', b: 'einen Läufer', r: 'einen Turm', q: 'die Dame', k: 'den König' };

export interface ExplainInput {
  fenBefore: string;
  fenAfter: string;
  /** Gespielter Zug (SAN) und bester Zug (SAN, falls bekannt). */
  playedSan: string;
  playedUci: string;
  bestSan?: string;
  bestUci?: string;
  mover: Color;
  /** Mattanzeigen aus Sicht des ziehenden Spielers: >0 er setzt matt, <0 er wird matt gesetzt. */
  mateBefore?: number;
  mateAfter?: number;
}

function sq(uci: string): { from: Square; to: Square } {
  return { from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square };
}

/** Größter Materialverlust, den der Gegner nach dem Zug sofort erzwingen kann (Schlagen ohne Rückholen). */
export function hangingAfter(fenAfter: string, victim: Color): { square: Square; piece: PieceSymbol; net: number; by: PieceSymbol } | null {
  const c = new Chess(fenAfter);
  if (c.turn() === victim) return null; // Gegner muss am Zug sein
  let best: { square: Square; piece: PieceSymbol; net: number; by: PieceSymbol } | null = null;
  for (const m of c.moves({ verbose: true })) {
    if (!m.captured) continue;
    const gain = VAL[m.captured];
    const attackerVal = VAL[m.piece] || 100; // König schlägt nur, wenn ungedeckt
    const copy = new Chess(fenAfter);
    copy.move(m);
    const recapture = copy.moves({ verbose: true }).some((r) => r.to === m.to && r.captured);
    const net = recapture ? gain - attackerVal : gain;
    if (net >= 2 && (!best || net > best.net)) best = { square: m.to, piece: m.captured, net, by: m.piece };
  }
  return best;
}

/** Wie viele ungedeckte oder höherwertige Gegnerfiguren greift die gezogene Figur nach dem Zug an? */
export function forkTargets(fenAfterBest: string, moved: Square, mover: Color): { square: Square; piece: PieceSymbol }[] {
  const c = new Chess(fenAfterBest);
  const piece = c.get(moved);
  if (!piece) return [];
  const out: { square: Square; piece: PieceSymbol }[] = [];
  const board = c.board();
  for (const row of board)
    for (const p of row) {
      if (!p || p.color === mover || p.type === 'p' && piece.type !== 'p') continue;
      const attackers = c.attackers(p.square, mover);
      if (!attackers.includes(moved)) continue;
      const defenders = c.attackers(p.square, p.color).length;
      const worth = p.type === 'k' ? 100 : VAL[p.type];
      if (worth > VAL[piece.type] || defenders === 0 || p.type === 'k') out.push({ square: p.square, piece: p.type });
    }
  return out;
}

/** Deutsche Erklärung eines Fehlers aus Regeln. Immer mit dem besseren Zug am Ende, wenn bekannt. */
export function explainMistake(i: ExplainInput): string[] {
  const out: string[] = [];
  const before = new Chess(i.fenBefore);

  if (i.mateBefore !== undefined && i.mateBefore > 0 && !(i.mateAfter !== undefined && i.mateAfter > 0)) {
    out.push(`Du hattest ein Matt in ${i.mateBefore}${i.bestSan ? `: ${i.bestSan} war der Anfang` : ''}. Das hast du nicht gespielt.`);
  } else if (i.mateAfter !== undefined && i.mateAfter < 0 && !(i.mateBefore !== undefined && i.mateBefore < 0)) {
    out.push(`Nach ${i.playedSan} kann der Gegner in ${-i.mateAfter} ${-i.mateAfter === 1 ? 'Zug' : 'Zügen'} matt setzen.`);
  } else {
    const h = hangingAfter(i.fenAfter, i.mover);
    if (h) {
      out.push(`Nach ${i.playedSan} kann der Gegner ${NAME_ACC[h.piece]} auf ${h.square} mit ${h.by === 'p' ? 'einem Bauern' : `dem ${NAME[h.by]}`} schlagen und du holst es nicht zurück.`);
    }
  }

  if (i.bestUci && out.length < 2) {
    const { from, to } = sq(i.bestUci);
    const piece = before.get(from);
    const target = before.get(to);
    if (target && target.color !== i.mover && piece) {
      const defended = new Chess(i.fenBefore).attackers(to, target.color).length > 0;
      if (!defended || VAL[target.type] > VAL[piece.type]) {
        out.push(`Du hattest ${NAME_ACC[target.type]} auf ${to} frei zum Schlagen.`);
      }
    } else if (piece) {
      try {
        const after = new Chess(i.fenBefore);
        after.move({ from, to, promotion: i.bestUci[4] });
        const targets = forkTargets(after.fen(), to, i.mover);
        if (targets.length >= 2) {
          out.push(`Mit ${i.bestSan ?? 'dem besten Zug'} hättest du ${targets.map((t) => `${NAME[t.piece].toLowerCase() === 'könig' ? 'den König' : `den ${NAME[t.piece]}`} auf ${t.square}`).join(' und ')} gleichzeitig angegriffen: eine Gabel.`);
        } else if (after.inCheck() && out.length === 0) {
          out.push('Der beste Zug gibt Schach und nimmt dem Gegner die Wahl.');
        }
      } catch {
        /* beste Zug nicht ausführbar: keine Zusatzerklärung */
      }
    }
  }

  if (out.length === 0) out.push(`${i.playedSan} lässt etwas aus der Hand, das ${i.bestSan ?? 'der beste Zug'} behalten hätte.`);
  if (i.bestSan) out.push(`Besser war ${i.bestSan}.`);
  return out;
}
