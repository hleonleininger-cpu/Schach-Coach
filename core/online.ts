import { Chess } from 'chess.js';
import type { Line } from './engine';

/** Anzahl Steine einer Stellung. */
export function pieceCount(fen: string): number {
  return fen.split(' ')[0].replace(/[^a-zA-Z]/g, '').length;
}

export type TbCategory = 'win' | 'loss' | 'draw' | 'cursed-win' | 'blessed-loss' | 'maybe-win' | 'maybe-loss' | 'unknown';

export interface TbMove {
  uci: string;
  san: string;
  /** Ergebnis nach dem Zug, aus Sicht des ziehenden Spielers */
  result: TbCategory;
}
export interface Tablebase {
  /** Ergebnis aus Sicht der Seite am Zug */
  category: TbCategory;
  dtz?: number;
  dtm?: number;
  moves: TbMove[];
}

const KNOWN: TbCategory[] = ['win', 'loss', 'draw', 'cursed-win', 'blessed-loss', 'maybe-win', 'maybe-loss'];
const FLIP: Record<TbCategory, TbCategory> = {
  win: 'loss',
  loss: 'win',
  draw: 'draw',
  'cursed-win': 'blessed-loss',
  'blessed-loss': 'cursed-win',
  'maybe-win': 'maybe-loss',
  'maybe-loss': 'maybe-win',
  unknown: 'unknown',
};
const cat = (x: unknown): TbCategory => (KNOWN.includes(x as TbCategory) ? (x as TbCategory) : 'unknown');

/** Antwort von tablebase.lichess.ovh. Die Kategorie eines Zugs gilt für die Stellung danach (Sicht des Gegners), hier umgedreht. */
export function parseTablebase(json: unknown): Tablebase | null {
  const j = json as { category?: unknown; dtz?: number | null; dtm?: number | null; moves?: { uci?: string; san?: string; category?: unknown }[] };
  if (!j || typeof j !== 'object' || j.category === undefined) return null;
  return {
    category: cat(j.category),
    dtz: j.dtz ?? undefined,
    dtm: j.dtm ?? undefined,
    moves: (j.moves ?? []).filter((m) => m.uci && m.san).map((m) => ({ uci: m.uci as string, san: m.san as string, result: FLIP[cat(m.category)] })),
  };
}

const CATEGORY_TEXT: Record<TbCategory, string> = {
  win: 'gewinnt',
  loss: 'verliert',
  draw: 'Remis',
  'cursed-win': 'gewinnt nur theoretisch (50-Züge-Regel rettet den Gegner)',
  'blessed-loss': 'verliert nur theoretisch (50-Züge-Regel rettet)',
  'maybe-win': 'gewinnt wahrscheinlich',
  'maybe-loss': 'verliert wahrscheinlich',
  unknown: 'unbekannt',
};

export function tablebaseText(fen: string, t: Tablebase): string {
  const side = fen.split(' ')[1] === 'b' ? 'Schwarz' : 'Weiß';
  if (t.category === 'draw') return 'Theoretisch Remis.';
  const text = CATEGORY_TEXT[t.category];
  const dtm = t.dtm !== undefined && t.dtm !== null ? ` Matt in ${Math.ceil(Math.abs(t.dtm) / 2)}.` : '';
  return `${side} ${text}.${dtm}`;
}

export function resultText(r: TbCategory): string {
  return r === 'win' ? 'Gewinn' : r === 'loss' ? 'Verlust' : r === 'draw' ? 'Remis' : r === 'cursed-win' ? 'Gewinn (50-Züge)' : r === 'blessed-loss' ? 'Verlust (50-Züge)' : '?';
}

export type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export async function fetchTablebase(fen: string, fetcher: Fetcher = (u) => fetch(u)): Promise<Tablebase> {
  if (pieceCount(fen) > 7) throw new Error('Die Tablebase kennt höchstens 7 Steine.');
  new Chess(fen);
  const r = await fetcher(`https://tablebase.lichess.ovh/standard?fen=${encodeURIComponent(fen)}`);
  if (!r.ok) throw new Error(r.status === 404 ? 'Keine Daten zu dieser Stellung.' : `Tablebase antwortet mit Fehler ${r.status}.`);
  const t = parseTablebase(await r.json());
  if (!t) throw new Error('Unerwartete Antwort der Tablebase.');
  return t;
}

/** Antwort von lichess.org/api/cloud-eval, Werte aus Sicht von Weiß. */
export function parseCloud(json: unknown): Line[] | null {
  const j = json as { depth?: number; pvs?: { moves?: string; cp?: number; mate?: number }[] };
  if (!j || !Array.isArray(j.pvs) || !j.pvs.length) return null;
  return j.pvs.map((p, i) => ({ multipv: i + 1, depth: j.depth ?? 0, cp: p.cp, mate: p.mate, pv: (p.moves ?? '').split(' ').filter(Boolean) }));
}

export async function fetchCloud(fen: string, fetcher: Fetcher = (u) => fetch(u)): Promise<Line[] | null> {
  const r = await fetcher(`https://lichess.org/api/cloud-eval?fen=${encodeURIComponent(fen)}&multiPv=3`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Cloud-Bewertung antwortet mit Fehler ${r.status}.`);
  return parseCloud(await r.json());
}
