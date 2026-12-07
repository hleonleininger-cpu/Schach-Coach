/** Glicko-Wertung (Version 1) für einzelne Aufgaben. Die Unsicherheit (RD) sinkt mit jeder gelösten oder verpassten Aufgabe. */

export interface Rating {
  rating: number;
  rd: number;
  games: number;
}

export const START_RATING: Rating = { rating: 1200, rd: 300, games: 0 };
export const MIN_RD = 45;
export const MAX_RD = 300;
const Q = Math.LN10 / 400;

function g(rd: number): number {
  return 1 / Math.sqrt(1 + (3 * Q * Q * rd * rd) / (Math.PI * Math.PI));
}

export function expectedScore(r: number, opp: number, oppRd = 60): number {
  return 1 / (1 + Math.pow(10, (-g(oppRd) * (r - opp)) / 400));
}

/** Eine Partie (hier: eine Aufgabe) gegen einen Gegner mit bekannter Wertung. score: 1 gelöst, 0 nicht gelöst. */
export function applyResult(r: Rating, opp: number, score: number, oppRd = 60): Rating {
  const gv = g(oppRd);
  const e = expectedScore(r.rating, opp, oppRd);
  const d2inv = Q * Q * gv * gv * e * (1 - e);
  const denom = 1 / (r.rd * r.rd) + d2inv;
  const rating = r.rating + (Q / denom) * gv * (score - e);
  const rd = Math.min(MAX_RD, Math.max(MIN_RD, Math.sqrt(1 / denom)));
  return { rating, rd, games: r.games + 1 };
}

/** Unsicherheit wächst mit der Zeit ohne Training wieder an (je Tag ein wenig). */
export function decayRd(r: Rating, days: number): Rating {
  if (days <= 0) return r;
  const rd = Math.min(MAX_RD, Math.sqrt(r.rd * r.rd + 9 * 9 * days));
  return { ...r, rd };
}

export function shown(r: Rating): number {
  return Math.round(r.rating);
}
