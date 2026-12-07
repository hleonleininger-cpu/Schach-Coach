import { Chess } from 'chess.js';

export interface RepLine {
  id: string;
  name: string;
  /** Züge ab der Grundstellung in SAN, beide Seiten. */
  moves: string[];
  note?: string;
}

export interface Repertoire {
  id: string;
  name: string;
  /** Die Seite, für die das Repertoire gilt. */
  color: 'w' | 'b';
  about?: string;
  lines: RepLine[];
  /** Eigene (importierte) Repertoires sind veränderbar. */
  custom?: boolean;
}

/** Stellung ohne Zugzähler, damit Zugumstellungen zur selben Karte führen. */
export function positionKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}

export interface RepCard {
  /** repertoire-id + Stellung */
  id: string;
  repId: string;
  fen: string;
  /** Alle im Repertoire vorgesehenen Züge (SAN) in dieser Stellung. */
  expected: string[];
  /** Zugfolge, die zu dieser Stellung führt (für Namen und Anzeige). */
  path: string[];
  lineNames: string[];
}

export interface LineStepInfo {
  fen: string;
  san: string;
  /** Ist dieser Zug ein Zug der eigenen Seite? */
  mine: boolean;
}

export function walkLine(line: RepLine): LineStepInfo[] | null {
  const c = new Chess();
  const out: LineStepInfo[] = [];
  for (const san of line.moves) {
    const fen = c.fen();
    let m;
    try {
      m = c.move(san);
    } catch {
      return null;
    }
    out.push({ fen, san: m.san, mine: false });
  }
  return out;
}

/** Karten für alle Stellungen, in denen die eigene Seite am Zug ist. */
export function buildCards(rep: Repertoire): RepCard[] {
  const map = new Map<string, RepCard>();
  for (const line of rep.lines) {
    const c = new Chess();
    const path: string[] = [];
    for (const san of line.moves) {
      const fen = c.fen();
      const mine = c.turn() === rep.color;
      let m;
      try {
        m = c.move(san);
      } catch {
        break;
      }
      if (mine) {
        const key = `${rep.id}|${positionKey(fen)}`;
        const card = map.get(key) ?? { id: key, repId: rep.id, fen, expected: [], path: [...path], lineNames: [] };
        if (!card.expected.includes(m.san)) card.expected.push(m.san);
        if (!card.lineNames.includes(line.name)) card.lineNames.push(line.name);
        map.set(key, card);
      }
      path.push(m.san);
    }
  }
  return [...map.values()];
}

export interface Problem {
  where: string;
  message: string;
}

export function validateRepertoire(rep: Repertoire): Problem[] {
  const out: Problem[] = [];
  const ids = new Set<string>();
  for (const l of rep.lines) {
    if (ids.has(l.id)) out.push({ where: `${rep.id}/${l.id}`, message: 'doppelte Linien-ID' });
    ids.add(l.id);
    const c = new Chess();
    l.moves.forEach((san, i) => {
      try {
        c.move(san);
      } catch {
        out.push({ where: `${rep.id}/${l.id}`, message: `Zug ${i + 1} (${san}) ist nicht legal` });
      }
    });
    // Linie sollte mit einem eigenen Zug enden, sonst gibt es nichts mehr zu üben.
    const lastMine = (l.moves.length % 2 === 1) === (rep.color === 'w');
    if (!lastMine) out.push({ where: `${rep.id}/${l.id}`, message: 'Linie endet mit einem Gegnerzug' });
  }
  return out;
}

/** Einfacher PGN-Import: Hauptlinien der Partien, Kommentare und Varianten werden entfernt. */
export function importPgn(text: string, color: 'w' | 'b', repId: string, name: string): Repertoire {
  const clean = text.replace(/\r/g, '');
  const games = (/^\[Event /m.test(clean) ? clean.split(/(?=^\[Event )/m) : clean.split(/\n\s*\n/)).map((g) => g.trim()).filter(Boolean);
  const lines: RepLine[] = [];
  games.forEach((g, i) => {
    const title = /\[(?:Event|White|Black)\s+"([^"]+)"\]/.exec(g)?.[1];
    // Varianten und Kommentare entfernen (verschachtelt).
    let body = g.replace(/^\[.*\]\s*$/gm, '');
    body = body.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
    for (let k = 0; k < 8; k++) body = body.replace(/\([^()]*\)/g, ' ');
    body = body.replace(/\$\d+/g, ' ').replace(/(1-0|0-1|1\/2-1\/2|\*)\s*$/, ' ');
    const tokens = body
      .replace(/\d+\.(\.\.)?/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    const c = new Chess();
    const moves: string[] = [];
    for (const t of tokens) {
      try {
        moves.push(c.move(t.replace(/[!?]+/g, '')).san);
      } catch {
        break;
      }
    }
    if (moves.length >= 2) lines.push({ id: `l${i + 1}`, name: title && title !== '?' ? title : `Linie ${i + 1}`, moves });
  });
  return { id: repId, name, color, lines, custom: true };
}

export function toPgn(rep: Repertoire): string {
  return rep.lines
    .map((l) => {
      const c = new Chess();
      for (const m of l.moves) c.move(m);
      return `[Event "${l.name.replace(/"/g, "'")}"]\n[White "${rep.name.replace(/"/g, "'")}"]\n[Result "*"]\n\n${c.pgn().replace(/^\[.*\]\s*$/gm, '').trim()} *`;
    })
    .join('\n\n');
}
