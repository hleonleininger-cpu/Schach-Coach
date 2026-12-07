/** Eröffnungsnamen aus der Lichess-Tabelle: [ECO, Name, Zugfolge als Text]. */
export type OpeningRow = [eco: string, name: string, pgn: string];

export interface OpeningIndex {
  /** Zugfolge (mit Leerzeichen verbunden, ohne Zugnummern) -> Eintrag */
  byMoves: Map<string, { eco: string; name: string; plies: number }>;
  maxPlies: number;
}

export function sanList(pgn: string): string[] {
  return pgn
    .replace(/\d+\.(\.\.)?/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export function buildIndex(rows: OpeningRow[]): OpeningIndex {
  const byMoves = new Map<string, { eco: string; name: string; plies: number }>();
  let maxPlies = 0;
  for (const [eco, name, pgn] of rows) {
    const m = sanList(pgn).map((s) => s.replace(/[+#]/g, ''));
    maxPlies = Math.max(maxPlies, m.length);
    byMoves.set(m.join(' '), { eco, name, plies: m.length });
  }
  return { byMoves, maxPlies };
}

/** Längster passender Eröffnungsname für den Anfang der Zugfolge. */
export function nameFor(index: OpeningIndex, moves: string[]): { eco: string; name: string } | null {
  const clean = moves.map((s) => s.replace(/[+#]/g, ''));
  for (let n = Math.min(clean.length, index.maxPlies); n > 0; n--) {
    const hit = index.byMoves.get(clean.slice(0, n).join(' '));
    if (hit) return { eco: hit.eco, name: hit.name };
  }
  return null;
}
