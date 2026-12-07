import { Chess } from 'chess.js';
import type { GameResult } from './review';

export interface ImportedGame {
  id: string;
  source: 'chesscom' | 'lichess' | 'pgn';
  date: number;
  pgn: string;
  white: string;
  black: string;
  whiteElo?: number;
  blackElo?: number;
  result: GameResult | null;
  timeClass?: string;
  url?: string;
}

/** Kurzer, stabiler Hash für Partien ohne eigene Kennung. */
export function hashText(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/** Mehrere Partien in einem Text trennen. */
export function splitPgns(text: string): string[] {
  const clean = text.replace(/\r/g, '').trim();
  if (!clean) return [];
  if (/^\[/m.test(clean)) return clean.split(/\n\s*\n(?=\[)/).map((g) => g.trim()).filter(Boolean);
  return clean.split(/\n\s*\n(?=\s*1\.)/).map((g) => g.trim()).filter(Boolean);
}

/** Zeiten (Rest-Bedenkzeit in Sekunden) nach jedem Halbzug, aus den Kommentaren [%clk h:mm:ss]. */
export function parseClocks(pgn: string): number[] {
  const out: number[] = [];
  for (const m of pgn.matchAll(/\[%clk\s+(\d+):(\d{2}):(\d{2}(?:\.\d+)?)\]/g)) out.push(Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]));
  return out;
}

function dateOf(h: Record<string, string | null>): number {
  const d = (h.UTCDate ?? h.Date ?? '').replace(/\?/g, '1');
  const t = h.UTCTime ?? h.EndTime ?? '12:00:00';
  const m = /^(\d{4})\.(\d{2})\.(\d{2})$/.exec(d);
  if (!m) return Date.now();
  const tm = /^(\d{1,2}):(\d{2}):(\d{2})/.exec(t) ?? ['', '12', '00', '00'];
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +tm[1], +tm[2], +tm[3]);
}

function resultOf(tag: string | null | undefined, text: string): GameResult | null {
  if (tag === '1-0' || tag === '0-1' || tag === '1/2-1/2') return tag;
  const last = [...text.matchAll(/(1-0|0-1|1\/2-1\/2)/g)].map((m) => m[1]).at(-1);
  return (last as GameResult | undefined) ?? null;
}

export function gameFromPgn(pgn: string, source: ImportedGame['source'], extra: Partial<ImportedGame> = {}): ImportedGame | null {
  const c = new Chess();
  try {
    c.loadPgn(pgn);
  } catch {
    return null;
  }
  if (c.history().length < 2) return null;
  const h = c.header() as Record<string, string | null>;
  const site = h.Site ?? '';
  let id = extra.id;
  if (!id) {
    const lichess = /lichess\.org\/([A-Za-z0-9]{8})/.exec(site)?.[1];
    const chesscom = /chess\.com\/game\/(?:live|daily)\/(\d+)/.exec(site + ' ' + (extra.url ?? ''))?.[1];
    id = lichess ? `li-${lichess}` : chesscom ? `cc-${chesscom}` : `pgn-${hashText(pgn)}`;
  }
  const num = (v: string | null | undefined) => (v && /^\d+$/.test(v) ? Number(v) : undefined);
  return {
    id,
    source,
    date: extra.date ?? dateOf(h),
    pgn,
    white: h.White || '?',
    black: h.Black || '?',
    whiteElo: num(h.WhiteElo),
    blackElo: num(h.BlackElo),
    result: resultOf(h.Result, pgn),
    timeClass: extra.timeClass,
    url: extra.url ?? (site.startsWith('http') ? site : undefined),
  };
}

export function fromChessCom(json: unknown): ImportedGame[] {
  const games = (json as { games?: { pgn?: string; url?: string; end_time?: number; time_class?: string }[] })?.games ?? [];
  const out: ImportedGame[] = [];
  for (const g of games) {
    if (!g.pgn) continue;
    const parsed = gameFromPgn(g.pgn, 'chesscom', { url: g.url, date: g.end_time ? g.end_time * 1000 : undefined, timeClass: g.time_class });
    if (parsed) out.push(parsed);
  }
  return out;
}

/** Die letzten `months` Monatsarchive, neueste zuerst. */
export function latestArchives(archives: string[], months: number): string[] {
  return [...archives].sort().reverse().slice(0, months);
}

export function fromLichessPgn(text: string): ImportedGame[] {
  return splitPgns(text)
    .map((g) => {
      const tc = /\[TimeControl "([^"]+)"\]/.exec(g)?.[1];
      const base = tc ? Number(tc.split('+')[0]) : NaN;
      const timeClass = Number.isFinite(base) ? (base < 180 ? 'bullet' : base < 600 ? 'blitz' : base < 1800 ? 'rapid' : 'classical') : undefined;
      return gameFromPgn(g, 'lichess', { timeClass });
    })
    .filter((g): g is ImportedGame => g !== null);
}

/** Meine Seite anhand der Benutzernamen. */
export function myColor(g: Pick<ImportedGame, 'white' | 'black'>, names: string[]): 'w' | 'b' | null {
  const n = names.map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (n.includes(g.white.toLowerCase())) return 'w';
  if (n.includes(g.black.toLowerCase())) return 'b';
  return null;
}

export const CHESSCOM_ARCHIVES = (user: string) => `https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/games/archives`;
export const LICHESS_GAMES = (user: string, max: number) => `https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${max}&clocks=true&opening=true&moves=true&tags=true`;

/** Zeitzuschlag pro Zug in Sekunden aus dem TimeControl-Tag. */
export function incrementOf(pgn: string): number {
  const tc = /\[TimeControl "([^"]+)"\]/.exec(pgn)?.[1];
  const inc = tc && tc.includes('+') ? Number(tc.split('+')[1]) : 0;
  return Number.isFinite(inc) ? inc : 0;
}

/** Verbrauchte Zeit je Halbzug in Sekunden (null, wenn die Uhren fehlen oder nicht passen). */
export function timeSpent(pgn: string, plies: number): number[] | null {
  const clocks = parseClocks(pgn);
  if (clocks.length !== plies || plies < 4) return null;
  const inc = incrementOf(pgn);
  return clocks.map((c, i) => {
    if (i < 2) return 0; // erster Zug jeder Seite: Startzeit unbekannt
    return Math.max(0, Math.round((clocks[i - 2] + inc - c) * 10) / 10);
  });
}
