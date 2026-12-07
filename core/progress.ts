/** Tageswerte, Serie, XP und Stufen. Reine Funktionen, damit sie sich testen lassen. */

export interface DayActivity {
  day: string; // YYYY-MM-DD in lokaler Zeit
  xp: number;
  puzzles: number;
  lessons: number;
  reviews: number;
}

export function dayKey(t: number | Date = Date.now()): string {
  const d = typeof t === 'number' ? new Date(t) : t;
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dd}`;
}

function shiftDay(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + delta, 12));
}

/**
 * Serie in Tagen. Ein Tag zählt, wenn mindestens `minXp` verdient wurden.
 * Ist heute noch nichts geschafft, bleibt die Serie von gestern erhalten (der Tag läuft ja noch).
 */
export function streakOf(days: DayActivity[], today: string, minXp = 1): number {
  const ok = new Set(days.filter((d) => d.xp >= minXp).map((d) => d.day));
  let cursor = ok.has(today) ? today : shiftDay(today, -1);
  let n = 0;
  while (ok.has(cursor)) {
    n++;
    cursor = shiftDay(cursor, -1);
  }
  return n;
}

/** Längste Serie überhaupt. */
export function bestStreak(days: DayActivity[], minXp = 1): number {
  const keys = [...new Set(days.filter((d) => d.xp >= minXp).map((d) => d.day))].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const k of keys) {
    run = prev && shiftDay(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

/** XP, die für Stufe n gesamt nötig sind: wächst quadratisch, Stufe 1 startet bei 0. */
export function xpForLevel(level: number): number {
  return Math.round(50 * (level - 1) * level);
}

export function levelOf(totalXp: number): { level: number; into: number; need: number } {
  let level = 1;
  while (xpForLevel(level + 1) <= totalXp) level++;
  return { level, into: totalXp - xpForLevel(level), need: xpForLevel(level + 1) - xpForLevel(level) };
}

export const XP = {
  puzzleSolved: 10,
  puzzleSolvedClean: 15, // ohne Hinweis, ohne Fehlversuch
  lessonDone: 25,
  reviewDone: 20,
  rushPer: 2,
} as const;
