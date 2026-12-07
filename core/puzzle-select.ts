import type { PuzzleRow } from './puzzle';

export const BUCKET_MIN = 400;
export const BUCKET_MAX = 3000;

export function bucketOf(rating: number): number {
  return Math.min(BUCKET_MAX, Math.max(BUCKET_MIN, Math.floor(rating / 100) * 100));
}

/** Alle Paketnummern, die den Bereich [rating - spread, rating + spread] berühren. */
export function bucketsFor(rating: number, spread: number): number[] {
  const lo = bucketOf(rating - spread);
  const hi = bucketOf(rating + spread);
  const out: number[] = [];
  for (let b = lo; b <= hi; b += 100) out.push(b);
  return out;
}

export interface PickOptions {
  rating: number;
  /** Zulässige Abweichung der Aufgabenwertung vom Ziel. Wird bei Bedarf erweitert. */
  spread?: number;
  /** Gesuchte Themen. Leer: alle. */
  themes?: string[];
  /** 'any': mindestens eines der Themen, 'all': alle. */
  themeMode?: 'any' | 'all';
  exclude?: Set<string>;
  filter?: (row: PuzzleRow) => boolean;
  rng?: () => number;
}

export function themesOf(row: PuzzleRow): string[] {
  return row[4].split(' ');
}

function matchesThemes(row: PuzzleRow, themes: string[], mode: 'any' | 'all'): boolean {
  if (themes.length === 0) return true;
  const have = themesOf(row);
  return mode === 'all' ? themes.every((t) => have.includes(t)) : themes.some((t) => have.includes(t));
}

/**
 * Zufällige Aufgabe nahe an der Zielwertung. Bereits gesehene Aufgaben werden gemieden,
 * solange es andere gibt. Gibt es zu wenige Kandidaten, wird der Bereich schrittweise erweitert.
 */
export function pickPuzzle(pool: PuzzleRow[], opts: PickOptions): PuzzleRow | null {
  const rng = opts.rng ?? Math.random;
  const themes = opts.themes ?? [];
  const mode = opts.themeMode ?? 'any';
  const themed = pool.filter((r) => matchesThemes(r, themes, mode) && (opts.filter?.(r) ?? true));
  if (themed.length === 0) return null;

  let spread = opts.spread ?? 100;
  for (let i = 0; i < 6; i++, spread *= 1.7) {
    const near = themed.filter((r) => Math.abs(r[3] - opts.rating) <= spread);
    const fresh = opts.exclude ? near.filter((r) => !opts.exclude!.has(r[0])) : near;
    if (fresh.length >= 8 || (i === 5 && fresh.length > 0)) return fresh[Math.floor(rng() * fresh.length)];
  }
  // Nichts Frisches in Reichweite: nimm die nächstliegende, auch wenn sie schon einmal dran war
  const sorted = [...themed].sort((a, b) => Math.abs(a[3] - opts.rating) - Math.abs(b[3] - opts.rating));
  const take = sorted.slice(0, Math.min(10, sorted.length));
  return take[Math.floor(rng() * take.length)];
}

/** Tagesrätsel: für jeden Kalendertag dieselbe Aufgabe, bei allen Spielern. */
export function dailyIndex(day: string, poolSize: number): number {
  const [y, m, d] = day.split('-').map(Number);
  const days = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000) - Math.floor(Date.UTC(2026, 0, 1) / 86_400_000);
  return ((days % poolSize) + poolSize) % poolSize;
}

/** Schwierigkeit im Puzzle Rush: startet leicht und steigt mit jeder gelösten Aufgabe. */
export function rushTarget(solved: number): number {
  return Math.min(2400, 600 + solved * 45);
}
