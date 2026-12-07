import { composeReview, mistakesOf, toInsightGame, type MistakeCard } from '../../core/gamereview';
import { CHESSCOM_ARCHIVES, LICHESS_GAMES, fromChessCom, fromLichessPgn, gameFromPgn, latestArchives, myColor, splitPgns, type ImportedGame } from '../../core/gameimport';
import type { InsightGame } from '../../core/insights';
import { nameFor } from '../../core/openings';
import { evaluatePositions, parseGame } from '../../core/review';
import { endOfDay, isDue, isNew, newCard, review, type Grade } from '../../core/srs';
import { addActivity, db, kvGet, kvSet, type GameRow } from './db';
import { getEngine } from './engine';
import { loadOpeningIndex } from './repertoires';

export interface AccountNames {
  chesscom: string;
  lichess: string;
}
const NAMES_KEY = 'gameAccounts';
export const loadNames = () => kvGet<AccountNames>(NAMES_KEY, { chesscom: '', lichess: '' });
export const saveNames = (n: AccountNames) => kvSet(NAMES_KEY, n);

export class ImportError extends Error {}

async function getJson(url: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' } });
  } catch {
    throw new ImportError('Keine Verbindung zum Server. Prüfe dein Netz.');
  }
  if (res.status === 404) throw new ImportError('Diesen Benutzernamen gibt es dort nicht.');
  if (res.status === 429) throw new ImportError('Zu viele Anfragen. Warte eine Minute und versuche es noch einmal.');
  if (!res.ok) throw new ImportError(`Der Server antwortet mit Fehler ${res.status}.`);
  return res.json();
}

export async function fetchChessCom(user: string, months = 2): Promise<ImportedGame[]> {
  const list = (await getJson(CHESSCOM_ARCHIVES(user))) as { archives?: string[] };
  const urls = latestArchives(list.archives ?? [], months);
  const out: ImportedGame[] = [];
  for (const u of urls) out.push(...fromChessCom(await getJson(u)));
  return out;
}

export async function fetchLichess(user: string, max = 40): Promise<ImportedGame[]> {
  let res: Response;
  try {
    res = await fetch(LICHESS_GAMES(user, max), { headers: { Accept: 'application/x-chess-pgn' } });
  } catch {
    throw new ImportError('Keine Verbindung zum Server. Prüfe dein Netz.');
  }
  if (res.status === 404) throw new ImportError('Diesen Benutzernamen gibt es dort nicht.');
  if (res.status === 429) throw new ImportError('Zu viele Anfragen. Warte eine Minute und versuche es noch einmal.');
  if (!res.ok) throw new ImportError(`Der Server antwortet mit Fehler ${res.status}.`);
  return fromLichessPgn(await res.text());
}

export function fromPastedPgn(text: string): ImportedGame[] {
  return splitPgns(text)
    .map((g) => gameFromPgn(g, 'pgn'))
    .filter((g): g is ImportedGame => g !== null);
}

/** Speichert neue Partien (schon vorhandene bleiben unberührt). */
export async function saveGames(list: ImportedGame[], names: string[]): Promise<{ added: number; skipped: number }> {
  const have = new Set((await db.games.bulkGet(list.map((g) => g.id))).filter(Boolean).map((g) => g!.id));
  const rows: GameRow[] = list
    .filter((g) => !have.has(g.id))
    .map((g) => ({ ...g, color: myColor(g, names), status: 'new' as const }));
  if (rows.length) await db.games.bulkAdd(rows);
  return { added: rows.length, skipped: list.length - rows.length };
}

export const listGames = () => db.games.orderBy('date').reverse().toArray();

export async function deleteGame(id: string): Promise<void> {
  await db.games.delete(id);
  await db.mistakes.where('gameId').equals(id).delete();
}

export async function setColor(id: string, color: 'w' | 'b'): Promise<void> {
  const g = await db.games.get(id);
  if (!g) return;
  await db.games.update(id, { color });
  if (g.review) await rebuildMistakes({ ...g, color });
}

async function rebuildMistakes(g: GameRow): Promise<void> {
  const old = await db.mistakes.where('gameId').equals(g.id).toArray();
  const keep = new Map(old.map((m) => [m.id, m.srs]));
  await db.mistakes.where('gameId').equals(g.id).delete();
  if (!g.review || !g.color) return;
  const cards = mistakesOf(g.id, g.date, g.pgn, g.review, g.color).map((c) => ({ ...c, srs: keep.get(c.id) }));
  if (cards.length) await db.mistakes.bulkPut(cards);
}

export interface Progress {
  game: number;
  games: number;
  done: number;
  total: number;
  title: string;
}

/** Wertet Partien nacheinander aus. Bricht ab, sobald `cancel()` wahr ist. */
export async function analyzeGames(ids: string[], depth: number, onProgress: (p: Progress) => void, cancel: () => boolean): Promise<{ ok: number; failed: number }> {
  const engine = await getEngine();
  const index = await loadOpeningIndex();
  let ok = 0;
  let failed = 0;
  for (let i = 0; i < ids.length; i++) {
    if (cancel()) break;
    const g = await db.games.get(ids[i]);
    if (!g) continue;
    const title = `${g.white} – ${g.black}`;
    try {
      const parsed = parseGame(g.pgn);
      const evals = await evaluatePositions(engine, parsed.fens, depth, (done, total) => onProgress({ game: i + 1, games: ids.length, done, total, title }), cancel);
      const rv = composeReview(g.pgn, evals, depth);
      const opening = index ? nameFor(index, parsed.sans.slice(0, 24)) ?? undefined : undefined;
      const row: GameRow = { ...g, review: rv, status: 'done', opening, error: undefined };
      await db.games.put(row);
      await rebuildMistakes(row);
      await addActivity({ reviews: 1, xp: 10 });
      ok++;
    } catch (e) {
      if (cancel()) break;
      failed++;
      await db.games.update(g.id, { status: 'error', error: e instanceof Error ? e.message : String(e) });
    }
  }
  return { ok, failed };
}

export async function insightGames(): Promise<InsightGame[]> {
  const rows = await db.games.where('status').equals('done').toArray();
  return rows.filter((g) => g.review && g.color).map((g) => toInsightGame({ ...g, color: g.color! }, g.review!));
}

// Fehlerwiederholung (Blunder Review)

export async function mistakeStats(now = Date.now()): Promise<{ total: number; due: number; fresh: number }> {
  const all = await db.mistakes.toArray();
  return { total: all.length, due: all.filter((m) => m.srs && !isNew(m.srs) && isDue(m.srs, now)).length, fresh: all.filter((m) => isNew(m.srs)).length };
}

export async function dueMistakes(limit = 10, now = Date.now()): Promise<MistakeCard[]> {
  const all = await db.mistakes.toArray();
  const due = all.filter((m) => m.srs && !isNew(m.srs) && isDue(m.srs, now)).sort((a, b) => a.srs!.due - b.srs!.due);
  const fresh = all.filter((m) => isNew(m.srs)).sort((a, b) => b.drop - a.drop);
  return [...due, ...fresh].slice(0, limit);
}

export async function gradeMistake(id: string, grade: Grade): Promise<void> {
  const m = await db.mistakes.get(id);
  if (!m) return;
  await db.mistakes.update(id, { srs: review(m.srs ?? newCard(), grade) });
  await addActivity({ xp: grade >= 3 ? 5 : 1 });
}

export { endOfDay };
