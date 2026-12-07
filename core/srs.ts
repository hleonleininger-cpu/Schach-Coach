/** Wiederholsystem nach SM-2. Reine Funktionen, Zeiten in Millisekunden. */

export interface SrsCard {
  /** Leichtigkeitsfaktor, mindestens 1,3. */
  ease: number;
  /** Abstand in Tagen bis zur nächsten Wiederholung. */
  interval: number;
  /** Anzahl erfolgreicher Wiederholungen in Folge. */
  reps: number;
  lapses: number;
  /** Fällig ab diesem Zeitpunkt. */
  due: number;
  last?: number;
}

export const DAY = 24 * 60 * 60 * 1000;

export function newCard(now = Date.now()): SrsCard {
  return { ease: 2.5, interval: 0, reps: 0, lapses: 0, due: now };
}

/** Note 0 bis 5 wie bei SM-2: unter 3 gilt als vergessen. */
export type Grade = 0 | 1 | 2 | 3 | 4 | 5;

export function review(card: SrsCard, grade: Grade, now = Date.now()): SrsCard {
  const q = grade;
  let { ease, interval, reps, lapses } = card;
  if (q < 3) {
    reps = 0;
    interval = 1;
    lapses += 1;
  } else {
    interval = reps === 0 ? 1 : reps === 1 ? 6 : Math.round(interval * ease);
    reps += 1;
  }
  ease = Math.max(1.3, ease + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  return { ease, interval, reps, lapses, due: now + interval * DAY, last: now };
}

/** Ende des Tages, an dem `now` liegt (lokale Zeit). */
export function endOfDay(now = Date.now()): number {
  const d = new Date(now);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

/** Fällig heißt: bis heute Abend. Neue Karten sind sofort fällig. */
export function isDue(card: SrsCard, now = Date.now()): boolean {
  return card.due <= endOfDay(now);
}

export function isNew(card: SrsCard | undefined): boolean {
  return !card || card.reps === 0 && card.lapses === 0 && !card.last;
}
