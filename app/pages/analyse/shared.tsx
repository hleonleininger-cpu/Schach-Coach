import type { ComponentChildren } from 'preact';
import type { StoredMove } from '../../../core/gamereview';

export const SEV_LABEL: Record<StoredMove['sev'], string> = {
  best: 'Bester Zug',
  good: 'Guter Zug',
  inaccuracy: 'Ungenauigkeit',
  mistake: 'Fehler',
  blunder: 'Patzer',
};

export function Tabs({ active }: { active: string }) {
  const items = [
    ['', 'Partien'],
    ['insights', 'Auswertung'],
    ['training', 'Training'],
    ['brett', 'Analyse-Brett'],
  ];
  return (
    <nav class="subtabs" aria-label="Bereiche">
      {items.map(([k, label]) => (
        <a key={k} href={`#/analyse${k ? '/' + k : ''}`} class={k === active ? 'on' : ''}>
          {label}
        </a>
      ))}
    </nav>
  );
}

export function Bar({ label, value, text, hint, tone }: { label: ComponentChildren; value: number; text?: string; hint?: string; tone?: 'good' | 'bad' }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div class="bar">
      <div class="bar-head">
        <span>{label}</span>
        <span class="muted small">{text ?? `${Math.round(v)} %`}</span>
      </div>
      <div class="bar-track" title={hint}>
        <div class={`bar-fill ${tone ?? ''}`} style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

export const when = (t: number) => new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
