import { dayKey, XP } from '../../core/progress';
import { fromRow, type Puzzle, type PuzzleRow } from '../../core/puzzle';
import { bucketsFor } from '../../core/puzzle-select';
import { START_RATING, applyResult, decayRd, type Rating } from '../../core/rating';
import { explainable } from '../../core/themes';
import { addActivity, db, kvGet, kvSet, type AttemptMode } from './db';

const base = () => import.meta.env.BASE_URL;

const bucketCache = new Map<number, Promise<PuzzleRow[]>>();
let starterCache: Promise<PuzzleRow[]> | null = null;

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(`${base()}${path}`);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

export function loadBucket(b: number): Promise<PuzzleRow[]> {
  let p = bucketCache.get(b);
  if (!p) {
    p = fetchJson<PuzzleRow[]>(`data/puzzles/r${b}.json`).catch((e) => {
      bucketCache.delete(b);
      throw e;
    });
    bucketCache.set(b, p);
  }
  return p;
}

export function loadStarter(): Promise<PuzzleRow[]> {
  starterCache ??= fetchJson<PuzzleRow[]>('data/starter.json');
  return starterCache;
}

export async function loadDaily(): Promise<PuzzleRow[]> {
  return fetchJson<PuzzleRow[]>('data/daily.json');
}

/** Aufgaben im Wertungsbereich. Fehlt ein Paket (offline, nicht geladen), werden die übrigen genommen, im Notfall das Startpaket. */
export async function loadPool(rating: number, spread: number): Promise<{ rows: PuzzleRow[]; offlineFallback: boolean }> {
  const results = await Promise.allSettled(bucketsFor(rating, spread).map(loadBucket));
  const rows = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  if (rows.length > 0) return { rows, offlineFallback: false };
  return { rows: await loadStarter(), offlineFallback: true };
}

/** Name des Caches, den auch der Service Worker für Daten benutzt (siehe vite.config.ts). */
const DATA_CACHE = 'daten';

/**
 * Lädt Pakete rund um die Wertung und legt sie ausdrücklich im Cache ab, damit das Training auch ohne Netz geht.
 * Das darf nicht vom Service Worker abhängen: Pakete, die schon vor dessen Start geladen wurden, wären sonst nie im Cache.
 */
export async function prefetchAround(rating: number, spread: number, onProgress?: (done: number, total: number) => void): Promise<number> {
  const list = bucketsFor(rating, spread);
  const cache = 'caches' in globalThis ? await caches.open(DATA_CACHE) : null;
  let done = 0;
  let ok = 0;
  for (const b of list) {
    const url = `${base()}data/puzzles/r${b}.json`;
    try {
      if (cache && (await cache.match(url))) {
        ok++;
      } else {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        if (cache) await cache.put(url, res.clone());
        ok++;
      }
    } catch {
      /* offline oder Paket fehlt: weiter mit dem nächsten */
    }
    onProgress?.(++done, list.length);
  }
  return ok;
}

// ---------- Wertung ----------

export interface RatingsDoc {
  overall: Rating;
  themes: Record<string, Rating>;
  lastAt: number;
}

const EMPTY: RatingsDoc = { overall: START_RATING, themes: {}, lastAt: 0 };

export async function getRatings(): Promise<RatingsDoc> {
  const doc = await kvGet<RatingsDoc>('puzzleRatings', EMPTY);
  const days = doc.lastAt ? (Date.now() - doc.lastAt) / 86_400_000 : 0;
  return { ...doc, overall: decayRd(doc.overall, days) };
}

export async function seenIds(limit = 4000): Promise<Set<string>> {
  const ids = new Set<string>();
  await db.attempts.orderBy('at').reverse().limit(limit).each((a) => ids.add(a.puzzleId));
  return ids;
}

export interface PuzzleResult {
  ok: boolean; // erster Anlauf fehlerfrei und ohne Hilfe
  mistakes: number;
  hints: number;
  ms: number;
}

/**
 * Hält einen Aufgabenversuch fest: Protokoll, Wertung (nur bei rated), Merkliste verpasster Aufgaben, XP.
 * Gibt Wertung vor und nach dem Versuch zurück.
 */
export async function recordAttempt(
  row: PuzzleRow,
  puzzle: Puzzle,
  result: PuzzleResult,
  mode: AttemptMode,
  rated: boolean,
): Promise<{ before: number; after: number }> {
  const doc = await getRatings();
  const before = doc.overall.rating;
  let after = before;
  if (rated) {
    const score = result.ok ? 1 : 0;
    const overall = applyResult(doc.overall, puzzle.rating, score);
    after = overall.rating;
    const themes = { ...doc.themes };
    for (const t of explainable(puzzle.themes)) {
      themes[t] = applyResult(themes[t] ?? { ...START_RATING, rating: overall.rating, rd: 200 }, puzzle.rating, score);
    }
    await kvSet('puzzleRatings', { overall, themes, lastAt: Date.now() } satisfies RatingsDoc);
  }
  await db.attempts.add({
    puzzleId: puzzle.id,
    at: Date.now(),
    mode,
    ok: result.ok,
    solved: result.ok,
    mistakes: result.mistakes,
    hints: result.hints,
    ms: result.ms,
    rating: puzzle.rating,
    themes: puzzle.themes,
    before: rated ? before : undefined,
    after: rated ? after : undefined,
  });
  if (result.ok) {
    await db.missed.delete(puzzle.id);
    await addActivity({ xp: XP.puzzleSolvedClean, puzzles: 1 });
  } else {
    await db.missed.put({ id: puzzle.id, row, at: Date.now() });
  }
  return { before, after };
}

/** Aufgabe nach einem Fehler doch noch gelöst: kleine XP-Belohnung. */
export async function recordLateSolve(): Promise<void> {
  await addActivity({ xp: XP.puzzleSolved, puzzles: 1 });
}

export async function recordDaily(day: string, puzzleId: string, solved: boolean, ok: boolean): Promise<void> {
  const prev = await db.daily.get(day);
  if (prev?.solved) return;
  await db.daily.put({ day, puzzleId, solved, ok, at: Date.now() });
  if (solved && day === dayKey()) await addActivity({ xp: 20 });
}
