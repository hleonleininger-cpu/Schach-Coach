import Dexie, { liveQuery, type Table } from 'dexie';
import { useEffect, useState } from 'preact/hooks';
import { dayKey, type DayActivity } from '../../core/progress';
import type { MistakeCard, StoredReview } from '../../core/gamereview';
import type { PuzzleRow } from '../../core/puzzle';

export interface KvRow {
  key: string;
  value: unknown;
  updatedAt: number;
}
export interface ActivityRow extends DayActivity {
  updatedAt: number;
}

export type AttemptMode = 'rated' | 'rush' | 'daily' | 'custom' | 'missed';
export interface AttemptRow {
  id?: number;
  puzzleId: string;
  at: number;
  mode: AttemptMode;
  ok: boolean; // beim ersten Versuch fehlerfrei und ohne Hilfe gelöst
  solved: boolean; // am Ende gelöst (auch nach Fehlern oder mit Hilfe)
  mistakes: number;
  hints: number;
  ms: number;
  rating: number; // Wertung der Aufgabe
  themes: string[];
  before?: number; // eigene Wertung vorher/nachher (nur bei Wertungsaufgaben)
  after?: number;
}
export interface MissedRow {
  id: string;
  row: PuzzleRow;
  at: number;
}
export interface GameRow {
  id: string;
  source: 'chesscom' | 'lichess' | 'pgn';
  date: number;
  pgn: string;
  white: string;
  black: string;
  whiteElo?: number;
  blackElo?: number;
  result: '1-0' | '0-1' | '1/2-1/2' | null;
  timeClass?: string;
  url?: string;
  /** Meine Farbe, wenn bekannt. */
  color: 'w' | 'b' | null;
  opening?: { eco: string; name: string };
  status: 'new' | 'done' | 'error';
  error?: string;
  review?: StoredReview;
}
export interface DailyRow {
  day: string;
  puzzleId: string;
  solved: boolean;
  ok: boolean;
  at: number;
}

class AppDb extends Dexie {
  kv!: Table<KvRow, string>;
  activity!: Table<ActivityRow, string>;
  attempts!: Table<AttemptRow, number>;
  missed!: Table<MissedRow, string>;
  daily!: Table<DailyRow, string>;
  games!: Table<GameRow, string>;
  mistakes!: Table<MistakeCard, string>;

  constructor() {
    super('schach-coach');
    this.version(1).stores({
      kv: 'key',
      activity: 'day',
    });
    this.version(2).stores({
      kv: 'key',
      activity: 'day',
      attempts: '++id, puzzleId, at, mode',
      missed: 'id, at',
      daily: 'day',
    });
    this.version(3).stores({
      kv: 'key',
      activity: 'day',
      attempts: '++id, puzzleId, at, mode',
      missed: 'id, at',
      daily: 'day',
      games: 'id, date, status',
      mistakes: 'id, gameId, date',
    });
  }
}

export const db = new AppDb();

export async function kvGet<T>(key: string, fallback: T): Promise<T> {
  const row = await db.kv.get(key);
  return row ? (row.value as T) : fallback;
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  await db.kv.put({ key, value, updatedAt: Date.now() });
}

/** Zählt Aktivität für heute hoch (XP, gelöste Aufgaben, Lektionen, Reviews). */
export async function addActivity(delta: Partial<Omit<DayActivity, 'day'>>, when = Date.now()): Promise<void> {
  const day = dayKey(when);
  await db.transaction('rw', db.activity, async () => {
    const cur = (await db.activity.get(day)) ?? { day, xp: 0, puzzles: 0, lessons: 0, reviews: 0, updatedAt: 0 };
    await db.activity.put({
      ...cur,
      xp: cur.xp + (delta.xp ?? 0),
      puzzles: cur.puzzles + (delta.puzzles ?? 0),
      lessons: cur.lessons + (delta.lessons ?? 0),
      reviews: cur.reviews + (delta.reviews ?? 0),
      updatedAt: Date.now(),
    });
  });
}

/** Abfrage, die sich automatisch neu berechnet, sobald sich die Daten ändern. */
export function useLive<T>(query: () => Promise<T> | T, deps: unknown[] = [], initial?: T): T | undefined {
  const [value, setValue] = useState<T | undefined>(initial);
  useEffect(() => {
    const sub = liveQuery(query).subscribe({ next: setValue, error: (e) => console.error(e) });
    return () => sub.unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return value;
}

/** Sicherung aller Daten als JSON (hilft, falls iOS den Speicher räumt). */
export async function exportAll(): Promise<string> {
  const tables: Record<string, unknown[]> = {};
  for (const t of db.tables) tables[t.name] = await t.toArray();
  return JSON.stringify({ app: 'schach-coach', version: db.verno, exportedAt: Date.now(), tables });
}

export async function importAll(json: string): Promise<number> {
  const data = JSON.parse(json) as { app?: string; tables?: Record<string, unknown[]> };
  if (data.app !== 'schach-coach' || !data.tables) throw new Error('Das ist keine Sicherung dieser App.');
  let n = 0;
  for (const t of db.tables) {
    const rows = data.tables[t.name];
    if (!Array.isArray(rows)) continue;
    await t.bulkPut(rows);
    n += rows.length;
  }
  return n;
}
