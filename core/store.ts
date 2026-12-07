import type { GameRecord, MistakeRecord, Report } from './report';

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

const MAX_MISTAKES = 3000;
const MAX_GAMES = 500;

/** Speichert Partien, Fehler, Berichte und Puzzle-Wertung. Fotos gehören nicht hierher. */
export class Store {
  constructor(private kv: KV) {}

  private read<T>(key: string, fallback: T): T {
    try {
      const raw = this.kv.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }
  private write(key: string, value: unknown): void {
    try {
      this.kv.setItem(key, JSON.stringify(value));
    } catch {
      /* Speicher voll oder gesperrt */
    }
  }

  games(): GameRecord[] {
    return this.read<GameRecord[]>('cc_games', []);
  }
  mistakes(): MistakeRecord[] {
    return this.read<MistakeRecord[]>('cc_mistakes', []);
  }

  addGame(game: GameRecord, mistakes: MistakeRecord[]): void {
    this.write('cc_games', [...this.games(), game].slice(-MAX_GAMES));
    this.write('cc_mistakes', [...this.mistakes(), ...mistakes].slice(-MAX_MISTAKES));
  }

  markReported(ids: string[]): void {
    const set = new Set(ids);
    this.write('cc_games', this.games().map((g) => (set.has(g.id) ? { ...g, reported: true } : g)));
  }

  lastReportAt(): number | null {
    return this.read<number | null>('cc_last_report', null);
  }
  reports(): Report[] {
    return this.read<Report[]>('cc_reports', []);
  }
  addReport(r: Report): void {
    this.write('cc_reports', [...this.reports(), r].slice(-30));
    this.write('cc_last_report', r.createdAt);
  }

  puzzleRating(): number {
    return this.read<number>('cc_puzzle_rating', 1200);
  }
  setPuzzleRating(r: number): void {
    this.write('cc_puzzle_rating', Math.round(r));
  }
  puzzleStats(): { solved: number; failed: number } {
    return this.read('cc_puzzle_stats', { solved: 0, failed: 0 });
  }
  setPuzzleStats(s: { solved: number; failed: number }): void {
    this.write('cc_puzzle_stats', s);
  }
}

/** Speicher im Arbeitsspeicher, für Tests und wenn localStorage fehlt. */
export class MemoryKV implements KV {
  private m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

export function browserStore(): Store {
  try {
    const ls = window.localStorage;
    ls.getItem('cc_probe');
    return new Store(ls);
  } catch {
    return new Store(new MemoryKV());
  }
}
