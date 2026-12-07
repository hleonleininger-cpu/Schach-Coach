/** Duell: beide Spieler bekommen dieselbe Aufgabenfolge aus einem gemeinsamen Startwert. */

export const DUEL_SECONDS = 180;

/** Kleiner, schneller Zufallsgenerator (mulberry32). Gleicher Startwert, gleiche Folge. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Index der n-ten Aufgabe im Paket. Wiederholungen innerhalb von 40 Aufgaben sind praktisch ausgeschlossen. */
export function duelIndex(seed: number, n: number, poolSize: number): number {
  if (poolSize <= 0) return 0;
  const rnd = seeded(seed ^ Math.imul(n + 1, 0x9e3779b1));
  return Math.floor(rnd() * poolSize);
}

export type DuelOutcome = 'win' | 'lose' | 'draw';
export function duelOutcome(mine: number, theirs: number): DuelOutcome {
  return mine > theirs ? 'win' : mine < theirs ? 'lose' : 'draw';
}

/** Verbleibende Sekunden seit dem (Server-)Start. */
export function duelLeft(startedAtMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil(DUEL_SECONDS - (nowMs - startedAtMs) / 1000));
}
