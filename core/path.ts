import { applyResult, expectedScore, type Rating } from './rating';

/** Stufenmodell: acht Stufen nach Aufgabenwertung, jede mit messbaren Meilensteinen. */
export interface Stage {
  index: number;
  name: string;
  from: number;
  /** Untere Grenze der nächsten Stufe (bei der letzten Stufe das Ziel). */
  to: number;
  about: string;
}

const STAGE_DATA: [string, number, string][] = [
  ['Neuling', 0, 'Du lernst die Regeln und die ersten Mattbilder.'],
  ['Einsteiger', 800, 'Einzügige Drohungen sehen und keine Figuren mehr einstellen.'],
  ['Vereinsneuling', 1000, 'Gabeln, Fesselungen und Grundlagen der Eröffnung.'],
  ['Fortgeschritten', 1200, 'Zwei- bis dreizügige Taktik und sauberes Endspielwissen.'],
  ['Stark', 1400, 'Pläne im Mittelspiel, Bauernstrukturen, ein festes Repertoire.'],
  ['Turnierspieler', 1600, 'Genaues Rechnen, Verteidigung und Technik in Endspielen.'],
  ['Experte', 1800, 'Tiefe Eröffnungsvorbereitung und praktische Entscheidungen unter Zeitdruck.'],
  ['Meisterkandidat', 2000, 'Feinheiten in Stellung, Endspiel und Vorbereitung.'],
];

export const STAGES: Stage[] = STAGE_DATA.map(([name, from, about], i) => ({
  index: i,
  name,
  from,
  to: STAGE_DATA[i + 1]?.[1] ?? 2200,
  about,
}));

export function stageOf(rating: number): Stage {
  let s = STAGES[0];
  for (const st of STAGES) if (rating >= st.from) s = st;
  return s;
}

export interface Stats {
  puzzleRating: number;
  lessonsDone: number;
  lessonsTotal: number;
  endgamesDone: number;
  endgamesTotal: number;
  cardsLearned: number;
  gamesReviewed: number;
  /** Mittlere Genauigkeit in eigenen Partien (0 bis 100), null ohne Partien. */
  accuracy: number | null;
}

export interface Milestone {
  id: string;
  label: string;
  have: number;
  need: number;
  done: boolean;
}

/** Meilensteine der aktuellen Stufe. Die Zahlen wachsen mit der Stufe. */
export function milestones(stage: Stage, s: Stats): Milestone[] {
  const k = stage.index + 1;
  const m = (id: string, label: string, have: number, need: number): Milestone => ({ id, label, have: Math.round(have), need: Math.round(need), done: have >= need });
  const out: Milestone[] = [
    m('rating', `Aufgabenwertung ${stage.to}`, s.puzzleRating, stage.to),
    m('lessons', 'Lektionen abgeschlossen', s.lessonsDone, Math.min(s.lessonsTotal, (s.lessonsTotal * k) / 6)),
    m('endgames', 'Endspiele gemeistert', s.endgamesDone, Math.min(s.endgamesTotal, (s.endgamesTotal * k) / 8)),
    m('cards', 'Eröffnungskarten sicher gelernt', s.cardsLearned, 12 * k),
    m('games', 'Eigene Partien ausgewertet', s.gamesReviewed, 3 * k),
  ];
  if (s.gamesReviewed >= 3 && s.accuracy !== null) out.push(m('accuracy', 'Genauigkeit in deinen Partien (%)', s.accuracy, Math.min(90, 55 + 4 * k)));
  return out;
}

export function stageProgress(ms: Milestone[]): number {
  if (!ms.length) return 0;
  return ms.reduce((a, x) => a + Math.min(1, x.have / Math.max(1, x.need)), 0) / ms.length;
}

// ---------- Einstufungstest ----------

export const PLACEMENT_ROUNDS = 15;

export interface PlacementState {
  est: Rating;
  round: number;
}

export function placementStart(): PlacementState {
  return { est: { rating: 1000, rd: 350, games: 0 }, round: 0 };
}

/** Wertung der nächsten Aufgabe: immer dort, wo die aktuelle Schätzung liegt. */
export function placementTarget(s: PlacementState): number {
  return Math.min(2400, Math.max(500, Math.round(s.est.rating)));
}

export function placementStep(s: PlacementState, puzzleRating: number, ok: boolean): PlacementState {
  return { // Die Unsicherheit bleibt im Test hoch, damit die Schätzung auch spät noch weit wandern kann.
    est: applyResult({ ...s.est, rd: Math.max(s.est.rd, 170) }, puzzleRating, ok ? 1 : 0, 30), round: s.round + 1 };
}

/** Startwertung für die Aufgabenwertung. Die Unsicherheit bleibt hoch genug, damit sie sich schnell anpasst. */
export function placementResult(s: PlacementState): Rating {
  return { rating: Math.round(s.est.rating), rd: Math.max(110, Math.round(s.est.rd)), games: s.round };
}

/** Ohne Netz und ohne Spieler: erwarteter Erfolg, nützlich für Tests. */
export function winChance(skill: number, puzzle: number): number {
  return expectedScore(skill, puzzle, 30);
}

// ---------- Tagesprogramm ----------

export interface DayInputs {
  today: { puzzles: number; lessons: number; reviews: number };
  dueCards: number;
  dueMistakes: number;
  nextLesson: { course: string; lesson: string; title: string } | null;
  weakTheme: { id: string; name: string; rating: number } | null;
  gamesToReview: number;
  stage: Stage;
}

export interface ProgramItem {
  id: string;
  title: string;
  text: string;
  path: string;
  done: boolean;
  /** Bonus zählt nicht zum Tagesziel. */
  bonus?: boolean;
}

export function dailyProgram(d: DayInputs): ProgramItem[] {
  const target = 8 + 2 * Math.min(d.stage.index, 5);
  const items: ProgramItem[] = [
    {
      id: 'puzzles',
      title: `${target} Aufgaben mit Wertung`,
      text: `${Math.min(d.today.puzzles, target)} von ${target} gelöst. Rechne jede Aufgabe ganz durch, bevor du ziehst.`,
      path: 'puzzles/rated',
      done: d.today.puzzles >= target,
    },
  ];
  if (d.nextLesson) {
    items.push({
      id: 'lesson',
      title: 'Eine Lektion',
      text: d.nextLesson.title,
      path: `lernen/${d.nextLesson.course}/${d.nextLesson.lesson}`,
      done: d.today.lessons >= 1,
    });
  }
  if (d.dueCards > 0) {
    items.push({ id: 'cards', title: 'Eröffnungskarten wiederholen', text: `${d.dueCards} fällig.`, path: 'eroeffnungen', done: false });
  }
  if (d.dueMistakes > 0) {
    items.push({ id: 'mistakes', title: 'Eigene Fehler wiederholen', text: `${d.dueMistakes} Stellungen aus deinen Partien.`, path: 'analyse/training', done: false });
  }
  if (d.weakTheme) {
    items.push({
      id: 'weak',
      title: `Schwäche trainieren: ${d.weakTheme.name}`,
      text: `Deine Wertung in diesem Thema liegt bei ${d.weakTheme.rating}.`,
      path: `puzzles/custom?themes=${d.weakTheme.id}`,
      done: false,
    });
  }
  if (d.gamesToReview > 0) {
    items.push({ id: 'games', title: 'Partien auswerten', text: `${d.gamesToReview} Partien warten auf die Auswertung.`, path: 'analyse', done: false });
  }
  items.push({
    id: 'play',
    title: 'Eine Partie mit langer Bedenkzeit',
    text: 'Spiele auf Lichess oder Chess.com mindestens 15 Minuten pro Seite und werte sie danach hier aus. Das bringt am meisten Wertungspunkte.',
    path: 'analyse',
    done: false,
    bonus: true,
  });
  return items;
}
