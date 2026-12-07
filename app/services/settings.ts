import { Atom } from './store';
import { kvGet, kvSet } from './db';

export interface Settings {
  theme: 'auto' | 'light' | 'dark';
  boardColors: 'holz' | 'gruen' | 'blau' | 'grau';
  sound: boolean;
  animate: boolean;
  coords: boolean;
  dailyGoal: number;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'auto',
  boardColors: 'holz',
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
};

export const settings = new Atom<Settings>(DEFAULT_SETTINGS);

export function applySettings(s: Settings): void {
  const root = document.documentElement;
  if (s.theme === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', s.theme);
  const c = BOARD_COLORS[s.boardColors] ?? BOARD_COLORS.holz;
  root.style.setProperty('--sq-light', c.light);
  root.style.setProperty('--sq-dark', c.dark);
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
