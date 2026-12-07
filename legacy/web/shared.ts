import { Engine, workerTransport } from '../../core/engine';
import { browserStore } from '../../core/store';

export const store = browserStore();

export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

let enginePromise: Promise<Engine> | null = null;
export function getEngine(): Promise<Engine> {
  enginePromise ??= (async () => {
    const e = new Engine(workerTransport('engine/stockfish-19-lite-single.js'));
    await e.init(3);
    return e;
  })();
  return enginePromise;
}

export function getApiKey(): string {
  try {
    return (localStorage.getItem('cc_key') ?? '').trim();
  } catch {
    return '';
  }
}

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

export function fmtDate(t: number): string {
  return new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' }) +
    ' ' + new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

/** Wird von Reports und Taktik genutzt, um zwischen den Tabs zu springen. */
export const bus = new EventTarget();
export function goTab(name: string, detail?: unknown): void {
  bus.dispatchEvent(new CustomEvent('tab', { detail: { name, detail } }));
}
