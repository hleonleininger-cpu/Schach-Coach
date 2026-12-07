import { COURSES } from '../../content';
import { ENDGAMES } from '../../content/endgames';
import { dayKey } from '../../core/progress';
import { stageOf, type DayInputs, type Stats } from '../../core/path';
import { themeName } from '../../core/themes';
import { db, kvGet, kvSet } from './db';
import { mistakeStats } from './games';
import { getRatings, type RatingsDoc } from './puzzles';
import { cardsOf, loadRepertoires, loadSrs, statsFor } from './repertoires';

export interface Placement {
  at: number;
  rating: number;
}
export const getPlacement = () => kvGet<Placement | null>('placement', null);
export const savePlacement = (p: Placement) => kvSet('placement', p);

/** Wertung aus dem Einstufungstest übernehmen. Themenwertungen bleiben erhalten. */
export async function applyPlacement(rating: number, rd: number, games: number): Promise<void> {
  const cur = await getRatings();
  const doc: RatingsDoc = { overall: { rating, rd, games: Math.max(games, cur.overall.games) }, themes: cur.themes, lastAt: Date.now() };
  await kvSet('puzzleRatings', doc);
  await savePlacement({ at: Date.now(), rating });
}

type Progress = Record<string, { stars: number }>;

export async function loadStats(): Promise<Stats> {
  const [ratings, lessons, endgames, reps, srs, games] = await Promise.all([
    getRatings(),
    kvGet<Progress>('lessons', {}),
    kvGet<Record<string, unknown>>('endgames', {}),
    loadRepertoires(),
    loadSrs(),
    db.games.where('status').equals('done').toArray(),
  ]);
  const accs: number[] = [];
  for (const g of games) {
    if (!g.review || !g.color) continue;
    accs.push(g.color === 'w' ? g.review.accW : g.review.accB);
  }
  return {
    puzzleRating: Math.round(ratings.overall.rating),
    lessonsDone: Object.values(lessons).filter((l) => l.stars >= 1).length,
    lessonsTotal: COURSES.reduce((a, c) => a + c.lessons.length, 0),
    endgamesDone: Object.keys(endgames).length,
    endgamesTotal: ENDGAMES.length,
    cardsLearned: statsFor(cardsOf(reps), srs).learned,
    gamesReviewed: games.length,
    accuracy: accs.length ? accs.reduce((a, b) => a + b, 0) / accs.length : null,
  };
}

export async function loadProgramInputs(stats: Stats): Promise<DayInputs> {
  const [ratings, lessons, act, reps, srs, mist, fresh] = await Promise.all([
    getRatings(),
    kvGet<Progress>('lessons', {}),
    db.activity.get(dayKey()),
    loadRepertoires(),
    loadSrs(),
    mistakeStats(),
    db.games.where('status').equals('new').count(),
  ]);
  let nextLesson: DayInputs['nextLesson'] = null;
  const courses = [...COURSES].sort((a, b) => a.level - b.level);
  outer: for (const c of courses) {
    for (const l of c.lessons) {
      if (!(lessons[l.id]?.stars >= 1)) {
        nextLesson = { course: c.id, lesson: l.id, title: `${c.title}: ${l.title}` };
        break outer;
      }
    }
  }
  const weak = Object.entries(ratings.themes)
    .filter(([, r]) => r.games >= 3 && r.rating < ratings.overall.rating - 40)
    .sort((a, b) => a[1].rating - b[1].rating)[0];
  return {
    today: { puzzles: act?.puzzles ?? 0, lessons: act?.lessons ?? 0, reviews: act?.reviews ?? 0 },
    dueCards: statsFor(cardsOf(reps), srs).due,
    dueMistakes: mist.due,
    nextLesson,
    weakTheme: weak ? { id: weak[0], name: themeName(weak[0]), rating: Math.round(weak[1].rating) } : null,
    gamesToReview: fresh,
    stage: stageOf(stats.puzzleRating),
  };
}
