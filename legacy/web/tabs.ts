import { bus, goTab } from './shared';

const buttons = [...document.querySelectorAll<HTMLButtonElement>('#tabs button')];
const panels = [...document.querySelectorAll<HTMLElement>('.tab')];

function show(name: string) {
  for (const b of buttons) b.classList.toggle('active', b.dataset.tab === name);
  for (const p of panels) p.hidden = p.id !== `tab-${name}`;
  try { sessionStorage.setItem('cc_tab', name); } catch { /* egal */ }
}

for (const b of buttons) b.addEventListener('click', () => goTab(b.dataset.tab!));
bus.addEventListener('tab', (e) => show((e as CustomEvent).detail.name));

let initial = 'coach';
try { initial = sessionStorage.getItem('cc_tab') ?? 'coach'; } catch { /* egal */ }
goTab(buttons.some((b) => b.dataset.tab === initial) ? initial : 'coach');
