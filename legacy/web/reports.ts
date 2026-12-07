import { callClaude } from '../core/claude';
import { themeById } from '../../core/knowledge';
import { buildReport, reportDue, type Report } from '../../core/report';
import { $, fmtDate, getApiKey, goTab, h, store } from './shared';

const els = {
  banner: $<HTMLDivElement>('r-banner'),
  create: $<HTMLButtonElement>('r-create'),
  table: $<HTMLDivElement>('r-games'),
  report: $<HTMLDivElement>('r-report'),
  history: $<HTMLDivElement>('r-history'),
};

let shown: Report | null = null;

function bar(label: string, share: number, extra: string): HTMLElement {
  const row = h('div', 'bar-row');
  row.appendChild(h('span', 'bar-label', label));
  const track = h('div', 'bar-track');
  const fill = h('div', 'bar-fill');
  fill.style.width = `${Math.max(3, Math.round(share * 100))}%`;
  track.appendChild(fill);
  row.appendChild(track);
  row.appendChild(h('span', 'bar-extra', extra));
  return row;
}

function renderReport(r: Report) {
  shown = r;
  els.report.hidden = false;
  els.report.textContent = '';
  els.report.appendChild(h('h2', '', `Bericht vom ${fmtDate(r.createdAt)}`));
  for (const para of r.summary.split('\n\n')) els.report.appendChild(h('p', '', para));

  if (r.categories.length) {
    els.report.appendChild(h('h3', '', 'Deine Fehlerarten'));
    for (const c of r.categories) els.report.appendChild(bar(c.label, c.share, `${Math.round(c.share * 100)} %`));
  }
  if (r.phases.length) {
    els.report.appendChild(h('h3', '', 'Wann passieren sie?'));
    for (const p of r.phases) els.report.appendChild(bar(p.label, p.share, `${Math.round(p.share * 100)} %`));
  }

  const row = h('div', 'row');
  if (r.themes.length) {
    const names = r.themes.map((t) => themeById(t)?.name ?? t).join(', ');
    const train = h('button', 'primary', `Training für deine Schwächen (${names})`);
    train.addEventListener('click', () => goTab('tactics', { themes: r.themes }));
    row.appendChild(train);
  }
  const ai = h('button', '', 'Persönlich zusammenfassen (Claude, API)');
  const aiOut = h('div', 'coach');
  aiOut.hidden = true;
  ai.addEventListener('click', async () => {
    const key = getApiKey();
    if (!key) {
      aiOut.hidden = false;
      aiOut.textContent = 'Bitte oben den Anthropic-API-Schlüssel eintragen.';
      return;
    }
    aiOut.hidden = false;
    aiOut.textContent = 'Der Coach schreibt ...';
    try {
      aiOut.textContent = await callClaude({
        apiKey: key,
        maxTokens: 700,
        system:
          'Du bist ein Schachtrainer. Du bekommst die Auswertung der letzten Partien eines Spielers als JSON. Schreibe einen persönlichen Bericht auf Deutsch, höchstens 180 Wörter: was auffällt, was er zuerst ändern soll, und genau drei konkrete Trainingsschritte für die nächsten Tage. Direkt und ohne Floskeln. Erfinde keine Zahlen, die nicht im JSON stehen.',
        content: [{ type: 'text', text: JSON.stringify({ ...r, summary: undefined }) }],
      });
    } catch (e) {
      aiOut.textContent = e instanceof Error ? e.message : String(e);
    }
  });
  row.appendChild(ai);
  els.report.append(row, aiOut);
}

function renderHistory() {
  els.history.textContent = '';
  const reps = store.reports().slice().reverse();
  if (!reps.length) return;
  els.history.appendChild(h('h3', '', 'Frühere Berichte'));
  for (const r of reps) {
    const b = h('button', 'link', `${fmtDate(r.createdAt)} · ${r.games} ${r.games === 1 ? 'Partie' : 'Partien'} · ${r.avgAccuracy.toFixed(0)} % Genauigkeit`);
    b.addEventListener('click', () => renderReport(r));
    els.history.appendChild(b);
  }
}

export function refreshReports(): void {
  const games = store.games();
  const fresh = games.filter((g) => !g.reported);
  const due = reportDue(games, store.lastReportAt(), Date.now());

  document.querySelector('[data-tab="reports"]')?.classList.toggle('due', due);
  els.banner.textContent = '';
  els.banner.classList.toggle('warn', due);
  if (!games.length) {
    els.banner.textContent = 'Noch keine ausgewerteten Partien. Werte eine Partie aus, dann erscheinen hier deine Fehler.';
  } else if (due) {
    els.banner.textContent = `Dein Bericht ist fällig: ${fresh.length} neue ${fresh.length === 1 ? 'Partie' : 'Partien'} seit dem letzten Bericht.`;
  } else if (fresh.length) {
    els.banner.textContent = `${fresh.length} neue ${fresh.length === 1 ? 'Partie' : 'Partien'}. Der nächste Bericht kommt nach 5 Partien oder einem Tag, du kannst ihn auch jetzt erstellen.`;
  } else {
    els.banner.textContent = 'Alle Partien sind in einem Bericht berücksichtigt.';
  }
  els.create.disabled = fresh.length === 0;

  els.table.textContent = '';
  if (games.length) {
    const t = h('table');
    const head = h('tr');
    for (const c of ['Datum', 'Farbe', 'Ergebnis', 'Genauigkeit', 'Patzer', 'Fehler', 'Bericht']) head.appendChild(h('th', '', c));
    t.appendChild(head);
    for (const g of games.slice().reverse().slice(0, 30)) {
      const tr = h('tr');
      const cells = [fmtDate(g.date), g.color === 'w' ? 'Weiß' : 'Schwarz', g.result ?? '–', `${g.accuracy.toFixed(0)} %`, String(g.blunders), String(g.mistakes), g.reported ? 'ja' : 'offen'];
      for (const c of cells) tr.appendChild(h('td', '', c));
      t.appendChild(tr);
    }
    els.table.appendChild(t);
  }
  renderHistory();
  if (!shown) {
    const last = store.reports().at(-1);
    if (last) renderReport(last);
  }
}

els.create.addEventListener('click', () => {
  const fresh = store.games().filter((g) => !g.reported);
  if (!fresh.length) return;
  const r = buildReport(fresh, store.mistakes(), Date.now());
  store.addReport(r);
  store.markReported(fresh.map((g) => g.id));
  renderReport(r);
  refreshReports();
});

refreshReports();
