import { Chess } from 'chess.js';
import type { Line } from './engine';
import { winPercent } from './engine';

export interface BotLevel {
  id: string;
  name: string;
  elo: number;
  about: string;
  /** 'limit': Stockfish mit UCI_Elo. 'human': Zugwahl aus mehreren Kandidaten mit Fehlerquote. */
  mode: 'limit' | 'human';
  depth: number;
  /** Nur 'human': Temperatur der Zugwahl in Prozentpunkten Gewinnchance (größer = zufälliger). */
  temp: number;
  /** Nur 'human': Wahrscheinlichkeit für einen völlig zufälligen legalen Zug. */
  random: number;
}

const human = (id: string, name: string, elo: number, about: string, temp: number, random: number): BotLevel => ({ id, name, elo, about, mode: 'human', depth: 6, temp, random });
const limit = (id: string, name: string, elo: number, about: string, depth: number): BotLevel => ({ id, name, elo, about, mode: 'limit', depth, temp: 0, random: 0 });

/** 20 Gegner. Die Namen sind frei erfunden. */
export const LEVELS: BotLevel[] = [
  human('pippa', 'Pippa', 250, 'Kennt die Regeln gerade so und stellt oft etwas ein.', 30, 0.4),
  human('toni', 'Toni', 400, 'Zieht schnell und übersieht fast jede Drohung.', 26, 0.3),
  human('lena', 'Lena', 550, 'Schlägt gern, was ungedeckt steht, deckt aber selten selbst.', 22, 0.22),
  human('max', 'Max', 700, 'Spielt die Eröffnung brav, patzt im Mittelspiel.', 18, 0.16),
  human('greta', 'Greta', 850, 'Sieht einfache Taktiken, verpasst die tiefen.', 14, 0.11),
  human('ben', 'Ben', 1000, 'Solider Vereinsanfänger mit gelegentlichen Aussetzern.', 11, 0.07),
  human('clara', 'Clara', 1150, 'Plant ein bis zwei Züge voraus.', 8, 0.04),
  human('otto', 'Otto', 1250, 'Selten ein grober Patzer, aber oft ein stiller Fehler.', 6, 0.02),
  limit('hanna', 'Hanna', 1400, 'Spielt ordentlich und nutzt Geschenke.', 8),
  limit('jonas', 'Jonas', 1500, 'Taktisch wach, strategisch noch unsicher.', 8),
  limit('vera', 'Vera', 1600, 'Gute Technik in einfachen Stellungen.', 9),
  limit('felix', 'Felix', 1700, 'Fehler kommen selten und sind klein.', 9),
  limit('ida', 'Ida', 1800, 'Spielt wie ein starker Vereinsspieler.', 10),
  limit('karl', 'Karl', 1900, 'Rechnet sauber und lässt kaum etwas liegen.', 10),
  limit('nora', 'Nora', 2000, 'Expertenniveau. Jeder Patzer wird bestraft.', 11),
  limit('emil', 'Emil', 2150, 'Sehr sicher in Taktik und Endspiel.', 12),
  limit('sofia', 'Sofia', 2300, 'Meisterstärke.', 12),
  limit('viktor', 'Viktor', 2450, 'Findet fast immer den besten Plan.', 13),
  limit('magda', 'Magda', 2600, 'Großmeisterniveau.', 14),
  { id: 'max-engine', name: 'Die Maschine', elo: 2800, about: 'Stockfish in voller Stärke (flache Suche, damit sie auf dem Handy schnell antwortet).', mode: 'limit', depth: 14, temp: 0, random: 0 },
];

export const levelById = (id: string): BotLevel => LEVELS.find((l) => l.id === id) ?? LEVELS[6];

/** Stärkste Stufe läuft ohne künstliche Begrenzung. */
export const isFullStrength = (l: BotLevel): boolean => l.elo >= 2800;

/**
 * Zugwahl für die menschlichen Stufen. `lines` kommen aus der Engine (Bewertungen aus Sicht von Weiß),
 * `rng` liefert Werte in [0, 1). Gibt einen Zug in UCI-Schreibweise zurück.
 */
export function pickMove(fen: string, lines: Line[], level: BotLevel, rng: () => number = Math.random): string {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (legal.length === 0) throw new Error('Keine legalen Züge.');
  const uci = (m: { from: string; to: string; promotion?: string }) => m.from + m.to + (m.promotion ?? '');
  if (level.random > 0 && rng() < level.random) return uci(legal[Math.floor(rng() * legal.length)]);
  const cands = lines.filter((l) => l.pv[0]);
  if (!cands.length) return uci(legal[Math.floor(rng() * legal.length)]);
  const white = chess.turn() === 'w';
  const win = cands.map((l) => (white ? winPercent(l) : 100 - winPercent(l)));
  const best = Math.max(...win);
  const temp = Math.max(0.5, level.temp);
  const w = win.map((v) => Math.exp((v - best) / temp));
  const total = w.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < cands.length; i++) {
    r -= w[i];
    if (r <= 0) return cands[i].pv[0];
  }
  return cands[0].pv[0];
}

export type Handicap = 'none' | 'n' | 'b' | 'r' | 'q';
export const HANDICAP_LABEL: Record<Handicap, string> = { none: 'Keine', n: 'Springer', b: 'Läufer', r: 'Turm', q: 'Dame' };

/** Ausgangsstellung, bei der dem Bot (Farbe `bot`) eine Figur fehlt. */
export function startFen(handicap: Handicap, bot: 'w' | 'b'): string {
  const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  if (handicap === 'none') return start;
  const [place, turn, castle, ep, half, full] = start.split(' ');
  const rows = place.split('/');
  const idx = bot === 'b' ? 0 : 7;
  const cells = rows[idx].split('');
  const file = { n: 1, b: 2, r: 0, q: 3 }[handicap];
  cells[file] = '1';
  rows[idx] = cells.join('').replace(/1+/g, (m) => String(m.length));
  let rights = castle;
  if (handicap === 'r') rights = rights.replace(bot === 'b' ? 'q' : 'Q', '');
  return [rows.join('/'), turn, rights || '-', ep, half, full].join(' ');
}

export function resultOf(chess: Chess): '1-0' | '0-1' | '1/2-1/2' | null {
  if (chess.isCheckmate()) return chess.turn() === 'w' ? '0-1' : '1-0';
  if (chess.isGameOver()) return '1/2-1/2';
  return null;
}

export function pgnOf(start: string, sans: string[], white: string, black: string, result: string, date = new Date()): string {
  const d = `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
  const heads = [
    ['Event', 'Übungspartie'],
    ['Site', 'Schach-Coach'],
    ['Date', d],
    ['White', white],
    ['Black', black],
    ['Result', result],
  ];
  if (start !== 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1') heads.push(['SetUp', '1'], ['FEN', start]);
  const body = sans.map((s, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${s}` : s)).join(' ');
  return heads.map(([k, v]) => `[${k} "${v}"]`).join('\n') + `\n\n${body} ${result}`;
}
