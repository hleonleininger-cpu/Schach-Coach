import type { Category, Phase } from './motifs';
import { CATEGORY_ADVICE, CATEGORY_LABEL, CATEGORY_THEMES, PHASE_IN, PHASE_LABEL } from './knowledge';
import type { GameResult } from './review';

export interface GameRecord {
  id: string;
  date: number;
  color: 'w' | 'b';
  result: GameResult | null;
  accuracy: number;
  moves: number;
  inaccuracies: number;
  mistakes: number;
  blunders: number;
  reported: boolean;
}

export interface MistakeRecord {
  gameId: string;
  date: number;
  ply: number;
  color: 'w' | 'b';
  phase: Phase;
  category: Category;
  severity: 'inaccuracy' | 'mistake' | 'blunder';
  fen: string;
  played: string;
  best: string;
  drop: number;
}

export interface Report {
  createdAt: number;
  games: number;
  avgAccuracy: number;
  score: { wins: number; losses: number; draws: number };
  mistakesPerGame: number;
  blundersPerGame: number;
  categories: { category: Category; label: string; count: number; share: number; advice: string }[];
  phases: { phase: Phase; label: string; count: number; share: number }[];
  themes: string[];
  summary: string;
}

export const GAMES_PER_REPORT = 5;
export const DAY_MS = 24 * 60 * 60 * 1000;

/** Bericht fällig: 5 neue Partien oder mindestens eine neue Partie und ein Tag seit dem letzten Bericht. */
export function reportDue(games: GameRecord[], lastReportAt: number | null, now: number): boolean {
  const fresh = games.filter((g) => !g.reported);
  if (fresh.length === 0) return false;
  if (fresh.length >= GAMES_PER_REPORT) return true;
  const since = lastReportAt ?? Math.min(...fresh.map((g) => g.date));
  return now - since >= DAY_MS;
}

export function buildReport(games: GameRecord[], mistakes: MistakeRecord[], now: number): Report {
  const ids = new Set(games.map((g) => g.id));
  const ms = mistakes.filter((m) => ids.has(m.gameId));
  const n = games.length;
  const avgAccuracy = n ? games.reduce((s, g) => s + g.accuracy, 0) / n : 0;

  const score = { wins: 0, losses: 0, draws: 0 };
  for (const g of games) {
    if (g.result === '1/2-1/2') score.draws++;
    else if (g.result === '1-0') g.color === 'w' ? score.wins++ : score.losses++;
    else if (g.result === '0-1') g.color === 'b' ? score.wins++ : score.losses++;
  }

  const cat = new Map<Category, number>();
  const ph = new Map<Phase, number>();
  for (const m of ms) {
    // Ungenauigkeiten zählen weniger als echte Fehler
    const w = m.severity === 'inaccuracy' ? 0.5 : 1;
    cat.set(m.category, (cat.get(m.category) ?? 0) + w);
    ph.set(m.phase, (ph.get(m.phase) ?? 0) + w);
  }
  const catTotal = [...cat.values()].reduce((a, b) => a + b, 0) || 1;
  const phTotal = [...ph.values()].reduce((a, b) => a + b, 0) || 1;

  const categories = [...cat.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({
      category,
      label: CATEGORY_LABEL[category],
      count: Math.round(count * 10) / 10,
      share: count / catTotal,
      advice: CATEGORY_ADVICE[category],
    }));
  const phases = [...ph.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([phase, count]) => ({ phase, label: PHASE_LABEL[phase], count: Math.round(count * 10) / 10, share: count / phTotal }));

  const themes: string[] = [];
  for (const c of categories.slice(0, 2)) for (const t of CATEGORY_THEMES[c.category].slice(0, 2)) if (!themes.includes(t)) themes.push(t);

  const mistakesPerGame = n ? games.reduce((s, g) => s + g.mistakes + g.blunders, 0) / n : 0;
  const blundersPerGame = n ? games.reduce((s, g) => s + g.blunders, 0) / n : 0;

  const lines: string[] = [];
  lines.push(
    `${n} ${n === 1 ? 'Partie' : 'Partien'} ausgewertet: ${score.wins} Siege, ${score.losses} Niederlagen, ${score.draws} Remis. Durchschnittliche Genauigkeit ${avgAccuracy.toFixed(0)} %.`,
  );
  if (categories[0]) {
    const top = categories[0];
    lines.push(`Dein häufigster Fehler: ${top.label} (${Math.round(top.share * 100)} % deiner Fehler). ${top.advice}`);
  }
  if (categories[1]) lines.push(`Danach folgt: ${categories[1].label}. ${categories[1].advice}`);
  if (phases[0]) lines.push(`Die meisten Fehler passieren ${PHASE_IN[phases[0].phase]} (${Math.round(phases[0].share * 100)} %).`);
  if (blundersPerGame >= 1) lines.push(`Im Schnitt ${blundersPerGame.toFixed(1)} grobe Patzer pro Partie. Hier liegt der schnellste Gewinn: weniger einstellen.`);

  return {
    createdAt: now,
    games: n,
    avgAccuracy,
    score,
    mistakesPerGame,
    blundersPerGame,
    categories,
    phases,
    themes,
    summary: lines.join('\n\n'),
  };
}
