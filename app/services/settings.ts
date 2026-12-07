import { Atom } from './store';
import { kvGet, kvSet } from './db';

export interface Settings {
  theme: 'auto' | 'light' | 'dark';
  boardColors: 'holz' | 'gruen' | 'blau' | 'grau' | 'nuss' | 'sand' | 'violett' | 'meer';
  pieceStyle: 'klassisch' | 'kraeftig';
  moveDots: boolean;
  sound: boolean;
  animate: boolean;
  coords: boolean;
  dailyGoal: number;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'auto',
  boardColors: 'holz',
  pieceStyle: 'klassisch',
  moveDots: true,
  sound: true,
  animate: true,
  coords: true,
  dailyGoal: 50,
};

export const BOARD_COLORS: Record<Settings['boardColors'], { name: string; light: string; dark: string }> = {
  holz: { name: 'Holz', light: '#ecd9b6', dark: '#a87b55' },
  gruen: { name: 'Grün', light: '#eeeed2', dark: '#769656' },
  blau: { name: 'Blau', light: '#dee3e6', dark: '#788fa4' },
  grau: { name: 'Grau', light: '#d9d9d9', dark: '#8c8c8c' },
  nuss: { name: 'Nuss', light: '#e3c9a0', dark: '#8b5a3c' },
  sand: { name: 'Sand', light: '#f0e6cf', dark: '#c4a574' },
  violett: { name: 'Violett', light: '#e6dff0', dark: '#8c78b0' },
  meer: { name: 'Meer', light: '#dcecef', dark: '#5b9aa5' },
};

export const settings = new Atom<Settings>(DEFAULT_SETTINGS);

export function applySettings(s: Settings): void {
  const root = document.documentElement;
  if (s.theme === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', s.theme);
  const c = BOARD_COLORS[s.boardColors] ?? BOARD_COLORS.holz;
  root.style.setProperty('--sq-light', c.light);
  root.style.setProperty('--sq-dark', c.dark);
  root.setAttribute('data-pieces', s.pieceStyle ?? 'klassisch');
}

export async function loadSettings(): Promise<void> {
  const stored = await kvGet<Partial<Settings>>('settings', {});
  settings.set({ ...DEFAULT_SETTINGS, ...stored });
}

export function changeSettings(patch: Partial<Settings>): void {
  const next = { ...settings.get(), ...patch };
  settings.set(next);
  void kvSet('settings', next);
}

settings.subscribe(applySettings);
