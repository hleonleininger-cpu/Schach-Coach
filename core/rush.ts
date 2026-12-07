export type RushMode = '3' | '5' | 'survival';

export const RUSH_CONFIG: Record<RushMode, { label: string; seconds: number | null; maxStrikes: number }> = {
  '3': { label: '3 Minuten', seconds: 180, maxStrikes: 3 },
  '5': { label: '5 Minuten', seconds: 300, maxStrikes: 3 },
  survival: { label: 'Survival', seconds: null, maxStrikes: 3 },
};

export interface RushState {
  solved: number;
  strikes: number;
  over: boolean;
}

export const rushStart = (): RushState => ({ solved: 0, strikes: 0, over: false });

/** Ergebnis einer Aufgabe verbuchen. Nach dem dritten Fehler ist der Lauf vorbei. */
export function rushStep(state: RushState, mode: RushMode, correct: boolean): RushState {
  if (state.over) return state;
  if (correct) return { ...state, solved: state.solved + 1 };
  const strikes = state.strikes + 1;
  return { ...state, strikes, over: strikes >= RUSH_CONFIG[mode].maxStrikes };
}

export function secondsLeft(mode: RushMode, startedAt: number, now: number): number | null {
  const total = RUSH_CONFIG[mode].seconds;
  if (total === null) return null;
  return Math.max(0, total - Math.floor((now - startedAt) / 1000));
}

export function fmtClock(s: number): string {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
