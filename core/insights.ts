import type { GameResult, Severity } from './review';
import type { Phase } from './motifs';

export interface InsightMove {
  phase: Phase;
  sev: Severity;
  /** Verbrauchte Zeit in Sekunden, falls bekannt. */
  spent?: number;
  /** Restzeit nach dem Zug in Sekunden, falls bekannt. */
  left?: number;
}

export interface InsightGame {
  id: string;
  date: number;
  /** Meine Farbe. */
  color: 'w' | 'b';
  result: GameResult | null;
  accuracy: number;
  opening?: string;
  timeClass?: string;
  myElo?: number;
  /** Nur meine Züge. */
  moves: InsightMove[];
}

export interface Bucket {
  key: string;
  label: string;
  games: number;
  /** Punkte in Prozent (Sieg 1, Remis 0,5). */
  score: number;
  accuracy: number;
}

/** 1, 0,5 oder 0 aus meiner Sicht; null, wenn das Ergebnis fehlt. */
export function pointsOf(g: Pick<InsightGame, 'color' | 'result'>): number | null {
  if (g.result === '1/2-1/2') return 0.5;
  if (g.result === '1-0') return g.color === 'w' ? 1 : 0;
  if (g.result === '0-1') return g.color === 'b' ? 1 : 0;
  return null;
}

function bucket(key: string, label: string, games: InsightGame[]): Bucket {
  const pts = games.map(pointsOf).filter((x): x is number => x !== null);
  return {
    key,
    label,
    games: games.length,
    score: pts.length ? (pts.reduce((a, b) => a + b, 0) / pts.length) * 100 : 0,
    accuracy: games.length ? games.reduce((s, g) => s + g.accuracy, 0) / games.length : 0,
  };
}

function groupBy(games: InsightGame[], keyOf: (g: InsightGame) => string | null): Map<string, InsightGame[]> {
  const m = new Map<string, InsightGame[]>();
  for (const g of games) {
    const k = keyOf(g);
    if (k === null) continue;
    m.set(k, [...(m.get(k) ?? []), g]);
  }
  return m;
}

/** Eröffnungsfamilie: Name bis zum Doppelpunkt. */
export function familyOf(name: string): string {
  return name.split(':')[0].trim();
}

export const TIME_CLASS_LABEL: Record<string, string> = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Schnellschach', classical: 'Klassisch', daily: 'Fernschach' };

export interface Insights {
  games: number;
  score: { wins: number; draws: number; losses: number };
  accuracy: number;
  byColor: Bucket[];
  byOpening: { w: Bucket[]; b: Bucket[] };
  byTimeClass: Bucket[];
  byHour: Bucket[];
  /** Fehler (Fehler + Patzer) pro Partie je Phase. */
  phaseErrors: { phase: Phase; label: string; perGame: number }[];
  time: {
    known: number;
    /** Durchschnittliche Zeit pro Zug je Phase in Sekunden. */
    avgSpent: { phase: Phase; label: string; seconds: number }[];
    /** Anteil Fehler/Patzer an Zügen mit wenig Restzeit (unter 10 % der Startzeit ist unbekannt, daher Grenze 30 s). */
    lowTimeRate: number | null;
    normalRate: number | null;
    /** Schnell gespielte Züge (unter 3 s), die Fehler waren. */
    fastMistakeShare: number | null;
  };
  trend: { date: number; elo: number }[];
  best: { hour: string; games: number } | null;
}

const PHASE_NAME: Record<Phase, string> = { opening: 'Eröffnung', middlegame: 'Mittelspiel', endgame: 'Endspiel' };

const HOUR_BUCKETS: { label: string; from: number; to: number }[] = [
  { label: 'Nacht (0–6 Uhr)', from: 0, to: 6 },
  { label: 'Morgen (6–12 Uhr)', from: 6, to: 12 },
  { label: 'Nachmittag (12–18 Uhr)', from: 12, to: 18 },
  { label: 'Abend (18–24 Uhr)', from: 18, to: 24 },
];

export const isError = (s: Severity) => s === 'mistake' || s === 'blunder';

export function computeInsights(games: InsightGame[], minGamesForBest = 3): Insights {
  const sorted = [...games].sort((a, b) => a.date - b.date);
  const score = { wins: 0, draws: 0, losses: 0 };
  for (const g of sorted) {
    const p = pointsOf(g);
    if (p === 1) score.wins++;
    else if (p === 0.5) score.draws++;
    else if (p === 0) score.losses++;
  }

  const colorGroups = groupBy(sorted, (g) => g.color);
  const byColor = (['w', 'b'] as const).filter((c) => colorGroups.has(c)).map((c) => bucket(c, c === 'w' ? 'Weiß' : 'Schwarz', colorGroups.get(c)!));

  const opening = (color: 'w' | 'b'): Bucket[] => {
    const grp = groupBy(sorted.filter((g) => g.color === color), (g) => (g.opening ? familyOf(g.opening) : null));
    return [...grp.entries()]
      .map(([k, v]) => bucket(k, k, v))
      .sort((a, b) => b.games - a.games || b.score - a.score)
      .slice(0, 8);
  };

  const tcGroups = groupBy(sorted, (g) => g.timeClass ?? null);
  const byTimeClass = [...tcGroups.entries()].map(([k, v]) => bucket(k, TIME_CLASS_LABEL[k] ?? k, v)).sort((a, b) => b.games - a.games);

  const hourGroups = groupBy(sorted, (g) => {
    const h = new Date(g.date).getHours();
    return String(HOUR_BUCKETS.findIndex((b) => h >= b.from && h < b.to));
  });
  const byHour = HOUR_BUCKETS.map((b, i) => (hourGroups.has(String(i)) ? bucket(String(i), b.label, hourGroups.get(String(i))!) : null)).filter((x): x is Bucket => x !== null);

  const phaseErrors = (['opening', 'middlegame', 'endgame'] as Phase[]).map((phase) => ({
    phase,
    label: PHASE_NAME[phase],
    perGame: sorted.length ? sorted.reduce((s, g) => s + g.moves.filter((m) => m.phase === phase && isError(m.sev)).length, 0) / sorted.length : 0,
  }));

  // Zeit
  const withTime = sorted.filter((g) => g.moves.some((m) => m.spent !== undefined));
  const timed = withTime.flatMap((g) => g.moves.filter((m) => m.spent !== undefined));
  const avgSpent = (['opening', 'middlegame', 'endgame'] as Phase[]).map((phase) => {
    const xs = timed.filter((m) => m.phase === phase).map((m) => m.spent!);
    return { phase, label: PHASE_NAME[phase], seconds: xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0 };
  });
  const low = timed.filter((m) => m.left !== undefined && m.left < 30);
  const normal = timed.filter((m) => m.left !== undefined && m.left >= 30);
  const rate = (xs: InsightMove[]) => (xs.length >= 5 ? xs.filter((m) => isError(m.sev)).length / xs.length : null);
  const fast = timed.filter((m) => isError(m.sev));
  const fastShare = fast.length >= 5 ? fast.filter((m) => m.spent! < 3).length / fast.length : null;

  const trend = sorted.filter((g) => g.myElo).map((g) => ({ date: g.date, elo: g.myElo! }));

  const bestBucket = byHour.filter((b) => b.games >= minGamesForBest).sort((a, b) => b.accuracy - a.accuracy)[0];

  return {
    games: sorted.length,
    score,
    accuracy: sorted.length ? sorted.reduce((s, g) => s + g.accuracy, 0) / sorted.length : 0,
    byColor,
    byOpening: { w: opening('w'), b: opening('b') },
    byTimeClass,
    byHour,
    phaseErrors,
    time: { known: withTime.length, avgSpent, lowTimeRate: rate(low), normalRate: rate(normal), fastMistakeShare: fastShare },
    trend,
    best: bestBucket ? { hour: bestBucket.label, games: bestBucket.games } : null,
  };
}

/** Kurzer deutscher Befund aus den Zahlen. */
export function insightSentences(ins: Insights): string[] {
  const out: string[] = [];
  if (ins.byColor.length === 2) {
    const [w, b] = ins.byColor;
    if (Math.abs(w.score - b.score) >= 15) out.push(`Mit ${w.score > b.score ? 'Weiß' : 'Schwarz'} läuft es deutlich besser (${Math.round(Math.max(w.score, b.score))} % gegen ${Math.round(Math.min(w.score, b.score))} % der Punkte).`);
  }
  const worst = [...ins.phaseErrors].sort((a, b) => b.perGame - a.perGame)[0];
  if (worst && worst.perGame >= 0.5) out.push(`Die meisten Fehler passieren im ${worst.label} (${worst.perGame.toFixed(1)} pro Partie).`);
  if (ins.time.lowTimeRate !== null && ins.time.normalRate !== null && ins.time.lowTimeRate > ins.time.normalRate * 1.5) {
    out.push(`Bei weniger als 30 Sekunden Restzeit machst du ${(ins.time.lowTimeRate / Math.max(0.01, ins.time.normalRate)).toFixed(1)}-mal so viele Fehler. Plane deine Zeit früher.`);
  }
  if (ins.time.fastMistakeShare !== null && ins.time.fastMistakeShare > 0.4) out.push(`${Math.round(ins.time.fastMistakeShare * 100)} % deiner Fehler passieren bei Zügen unter 3 Sekunden. Nimm dir bei Schach, Schlagzügen und Drohungen einen Atemzug mehr.`);
  if (ins.best) out.push(`Am besten spielst du ${ins.best.hour.split(' ')[0] === 'Nacht' ? 'nachts' : ins.best.hour.split(' ')[0] === 'Morgen' ? 'morgens' : ins.best.hour.split(' ')[0] === 'Nachmittag' ? 'nachmittags' : 'abends'} (${ins.best.games} Partien).`);
  const op = ins.byOpening.w.concat(ins.byOpening.b).filter((o) => o.games >= 3).sort((a, b) => a.score - b.score)[0];
  if (op && op.score < 40) out.push(`Mit ${op.label} holst du nur ${Math.round(op.score)} % der Punkte (${op.games} Partien). Das lohnt sich im Eröffnungstrainer.`);
  return out;
}
