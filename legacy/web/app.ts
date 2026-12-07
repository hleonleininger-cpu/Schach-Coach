import { formatEval, winPercent, type Line } from '../../core/engine';
import { getEngine } from './shared';
import './game';
import './reports';
import './tactics';
import './tabs';
import { checkGate, type DetectedContext, type UserMode } from '../core/gate';
import { buildFen, guessCastling, pvToSan, sideToMove, type Side } from '../../core/position';
import { readBoard } from '../core/vision';
import { askCoach, type CoachRequest } from '../core/coach';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const els = {
  apiKey: $<HTMLInputElement>('apiKey'),
  mode: $<HTMLSelectElement>('mode'),
  share: $<HTMLButtonElement>('share'),
  snap: $<HTMLButtonElement>('snap'),
  status: $<HTMLParagraphElement>('status'),
  shot: $<HTMLImageElement>('shot'),
  side: $<HTMLSelectElement>('side'),
  castling: $<HTMLInputElement>('castling'),
  flip: $<HTMLInputElement>('flip'),
  placement: $<HTMLInputElement>('placement'),
  analyze: $<HTMLButtonElement>('analyze'),
  board: $<HTMLDivElement>('board'),
  evalbar: $<HTMLDivElement>('evalbar'),
  evalfill: $<HTMLDivElement>('evalfill'),
  evaltext: $<HTMLDivElement>('evaltext'),
  lines: $<HTMLDivElement>('lines'),
  coach: $<HTMLDivElement>('coach'),
  h1: $<HTMLButtonElement>('h1'),
  h2: $<HTMLButtonElement>('h2'),
  h3: $<HTMLButtonElement>('h3'),
  stuck: $<HTMLButtonElement>('stuck'),
};

const GLYPH: Record<string, string> = {
  K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟',
  k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟',
};

let stream: MediaStream | null = null;
let currentFen: string | null = null;
let currentLines: Line[] = [];
let detected: DetectedContext = 'unknown';
let busy = false;

// ---------- Einstellungen ----------
try {
  els.apiKey.value = localStorage.getItem('cc_key') ?? '';
  els.mode.value = localStorage.getItem('cc_mode') ?? 'bot';
} catch { /* localStorage nicht verfügbar */ }
els.apiKey.addEventListener('change', () => {
  try { localStorage.setItem('cc_key', els.apiKey.value.trim()); } catch { /* egal */ }
});
els.mode.addEventListener('change', () => {
  try { localStorage.setItem('cc_mode', els.mode.value); } catch { /* egal */ }
  // Bei Moduswechsel alte Hilfen verwerfen, damit nichts aus einem erlaubten Modus stehen bleibt.
  if (!checkGate(mode(), detected).allowed) clearHelp();
  refreshButtons();
});

const mode = () => els.mode.value as UserMode;

// ---------- Status / Anzeige ----------
function setStatus(msg: string, warn = false) {
  els.status.textContent = msg;
  els.status.classList.toggle('warn', warn);
}

function clearHelp() {
  currentLines = [];
  els.lines.textContent = '';
  els.evaltext.textContent = '';
  els.evalfill.style.height = '50%';
  els.coach.textContent = '';
  els.coach.classList.remove('warn');
  renderBoard(currentFen, null);
}

function showLocked(reason: string) {
  clearHelp();
  els.coach.classList.add('warn');
  els.coach.textContent = reason;
}

function refreshButtons() {
  const gate = checkGate(mode(), detected);
  const haveLines = currentLines.length > 0 && gate.allowed;
  els.snap.disabled = !stream || busy;
  els.analyze.disabled = busy || !gate.allowed;
  for (const b of [els.h1, els.h2, els.h3, els.stuck]) b.disabled = busy || !haveLines;
}

function renderBoard(fen: string | null, best: string | null) {
  els.board.textContent = '';
  const placement = (fen ?? els.placement.value).split(' ')[0];
  const rows = placement.split('/');
  if (rows.length !== 8) return;
  const grid: string[][] = rows.map((r) => {
    const out: string[] = [];
    for (const ch of r) /\d/.test(ch) ? out.push(...Array(Number(ch)).fill('')) : out.push(ch);
    return out;
  });
  const flip = els.flip.checked;
  els.evalbar.classList.toggle('flipped', flip);
  const hl = new Set<string>();
  if (best) { hl.add(best.slice(0, 2)); hl.add(best.slice(2, 4)); }
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const rr = flip ? 7 - r : r;
      const ff = flip ? 7 - f : f;
      const piece = grid[rr]?.[ff] ?? '';
      const sq = document.createElement('div');
      const name = 'abcdefgh'[ff] + (8 - rr);
      sq.className = 'sq ' + ((rr + ff) % 2 === 0 ? 'l' : 'd') + (hl.has(name) ? ' hl' : '');
      if (piece) {
        const span = document.createElement('span');
        span.className = piece === piece.toUpperCase() ? 'w' : 'b';
        span.textContent = GLYPH[piece] ?? '?';
        sq.appendChild(span);
      }
      els.board.appendChild(sq);
    }
  }
}
els.flip.addEventListener('change', () => renderBoard(currentFen, currentLines[0]?.pv[0] ?? null));

function showLines(fen: string, lines: Line[]) {
  currentLines = lines;
  if (!lines.length) return;
  els.evaltext.textContent = formatEval(lines[0]) + `  (Tiefe ${lines[0].depth})`;
  els.evalfill.style.height = `${winPercent(lines[0])}%`;
  els.lines.textContent = lines.map((l) => `${l.multipv}. ${formatEval(l).padEnd(8)} ${pvToSan(fen, l.pv, 6).join(' ')}`).join('\n');
  renderBoard(fen, lines[0].pv[0] ?? null);
}

// ---------- Bildschirm ----------
els.share.addEventListener('click', async () => {
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    stream.getVideoTracks()[0].addEventListener('ended', () => { stream = null; refreshButtons(); setStatus('Freigabe beendet.'); });
    setStatus('Bildschirm wird geteilt. Klicke auf "Foto machen", wenn du eine Einschätzung willst.');
    refreshButtons();
  } catch {
    setStatus('Bildschirmfreigabe abgebrochen.', true);
  }
});

async function capture(): Promise<string> {
  if (!stream) throw new Error('Kein Bildschirm freigegeben.');
  const video = document.createElement('video');
  video.srcObject = stream;
  video.muted = true;
  await video.play();
  const scale = Math.min(1, 1568 / Math.max(video.videoWidth, video.videoHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
  video.pause();
  video.srcObject = null;
  const url = canvas.toDataURL('image/jpeg', 0.88);
  els.shot.src = url;
  els.shot.hidden = false;
  return url.split(',')[1];
}

function requireKey(): string | null {
  const k = els.apiKey.value.trim();
  if (!k) { setStatus('Bitte zuerst den Anthropic-API-Schlüssel eintragen.', true); return null; }
  return k;
}

els.snap.addEventListener('click', async () => {
  const key = requireKey();
  if (!key) return;
  // Bei "echte Partie" gar nicht erst lesen oder analysieren.
  if (!checkGate(mode(), 'unknown').allowed) {
    showLocked(checkGate(mode(), 'unknown').reason!);
    return;
  }
  busy = true; refreshButtons();
  try {
    setStatus('Foto gemacht, lese das Brett ...');
    const img = await capture();
    const r = await readBoard(key, img);
    detected = r.context;
    els.placement.value = r.placement;
    els.castling.value = r.castling;
    if (r.sideToMove !== 'unknown') els.side.value = r.sideToMove;
    const gate = checkGate(mode(), detected);
    if (!gate.allowed) { showLocked(gate.reason!); setStatus('Gesperrt.', true); return; }
    const note = r.confidence !== 'high'
      ? `Brett gelesen, Sicherheit: ${r.confidence}. Bitte prüfe die Stellung. ${r.notes}`
      : 'Brett gelesen.';
    setStatus(r.sideToMove === 'unknown' ? `${note} Wer am Zug ist, habe ich nicht erkannt. Bitte oben wählen.` : note, r.confidence !== 'high');
    busy = false;
    await analyze();
  } catch (e) {
    setStatus(e instanceof Error ? e.message : String(e), true);
  } finally {
    busy = false; refreshButtons();
  }
});

// ---------- Analyse ----------
async function analyze() {
  const gate = checkGate(mode(), detected);
  if (!gate.allowed) { showLocked(gate.reason!); return; }
  const res = buildFen(els.placement.value, els.side.value as Side, els.castling.value);
  if (!res.ok) { setStatus(`Stellung ungültig: ${res.error}`, true); return; }
  const fen = res.fen!;
  currentFen = fen;
  els.coach.classList.remove('warn');
  els.coach.textContent = '';
  busy = true; refreshButtons();
  try {
    setStatus('Stockfish rechnet ...');
    const eng = await getEngine();
    const lines = await eng.analyze(fen, { depth: 16, multipv: 3, onUpdate: (l) => showLines(fen, l) });
    showLines(fen, lines);
    busy = false; refreshButtons();
    await coach({ kind: 'overview' });
  } catch (e) {
    setStatus(e instanceof Error ? e.message : String(e), true);
  } finally {
    busy = false; refreshButtons();
  }
}
els.analyze.addEventListener('click', analyze);
els.placement.addEventListener('input', () => {
  const p = els.placement.value.trim();
  els.castling.value = guessCastling(p);
});

// ---------- Coach ----------
async function coach(req: CoachRequest) {
  const key = requireKey();
  if (!key || !currentFen || !currentLines.length) return;
  // Letzte Sicherung direkt vor dem Aufruf.
  const gate = checkGate(mode(), detected);
  if (!gate.allowed) { showLocked(gate.reason!); return; }
  els.coach.textContent = 'Der Coach denkt nach ...';
  try {
    els.coach.textContent = await askCoach(key, currentFen, currentLines, req);
    setStatus(`Bereit. ${sideToMove(currentFen) === 'w' ? 'Weiß' : 'Schwarz'} ist am Zug.`);
  } catch (e) {
    els.coach.textContent = e instanceof Error ? e.message : String(e);
  }
}
els.h1.addEventListener('click', () => coach({ kind: 'hint', level: 1 }));
els.h2.addEventListener('click', () => coach({ kind: 'hint', level: 2 }));
els.h3.addEventListener('click', () => coach({ kind: 'hint', level: 3 }));
els.stuck.addEventListener('click', () => coach({ kind: 'stuck' }));

renderBoard('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', null);
refreshButtons();
