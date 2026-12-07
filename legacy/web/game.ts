import { CATEGORY_ADVICE, CATEGORY_LABEL, PHASE_LABEL } from '../../core/knowledge';
import type { GameRecord, MistakeRecord } from '../../core/report';
import { accuracyOf, evaluatePositions, parseGame, reviewMoves, type GameResult, type MoveReview, type ParsedGame } from '../../core/review';
import { readMoveList } from '../core/vision';
import { drawBoard } from './boardview';
import { MAX_FRAMES, addFrame, allFrames, clearFrames } from './frames';
import { $, getApiKey, getEngine, goTab, h, store } from './shared';
import { refreshReports } from './reports';

const els = {
  interval: $<HTMLSelectElement>('g-interval'),
  share: $<HTMLButtonElement>('g-share'),
  start: $<HTMLButtonElement>('g-start'),
  stop: $<HTMLButtonElement>('g-stop'),
  status: $<HTMLParagraphElement>('g-status'),
  frames: $<HTMLDivElement>('g-frames'),
  color: $<HTMLSelectElement>('g-color'),
  result: $<HTMLSelectElement>('g-result'),
  pgn: $<HTMLTextAreaElement>('g-pgn'),
  analyze: $<HTMLButtonElement>('g-analyze'),
  read: $<HTMLButtonElement>('g-read'),
  progress: $<HTMLProgressElement>('g-progress'),
  msg: $<HTMLParagraphElement>('g-msg'),
  out: $<HTMLDivElement>('g-out'),
};

let stream: MediaStream | null = null;
let video: HTMLVideoElement | null = null;
let timer: number | null = null;
let recording = false;
let frameCount = 0;
let lastFrameAt = 0;
let analyzing = false;
let tick: number | null = null;

function setMsg(t: string, warn = false) {
  els.msg.textContent = t;
  els.msg.classList.toggle('warn', warn);
}

function refresh() {
  els.share.disabled = recording;
  els.start.disabled = recording || !stream;
  els.stop.disabled = !recording;
  // Solange aufgezeichnet wird, gibt es keine Auswertung.
  const locked = recording || analyzing;
  els.analyze.disabled = locked;
  els.read.disabled = locked;
  els.pgn.disabled = recording;
  if (recording) {
    const ago = Math.max(0, Math.round((Date.now() - lastFrameAt) / 1000));
    els.status.textContent = `Aufzeichnung läuft · ${frameCount} Fotos · letztes vor ${ago} s. Während der Partie zeigt der Coach nichts an. Auswertung gibt es nach "Partie beenden".`;
  }
}

function grab(maxW: number, quality: number): string | null {
  if (!video || !video.videoWidth) return null;
  const scale = Math.min(1, maxW / Math.max(video.videoWidth, video.videoHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(video.videoWidth * scale);
  c.height = Math.round(video.videoHeight * scale);
  c.getContext('2d')!.drawImage(video, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', quality);
}

async function snap(final = false) {
  const data = grab(final ? 1568 : 1100, final ? 0.88 : 0.6);
  if (!data) return;
  await addFrame({ t: Date.now(), data, final });
  frameCount = Math.min(MAX_FRAMES, frameCount + 1);
  lastFrameAt = Date.now();
}

async function showFrames() {
  const frames = await allFrames();
  els.frames.textContent = '';
  for (const f of frames.slice(-12)) {
    const img = h('img', 'thumb');
    img.src = f.data;
    img.alt = '';
    img.title = new Date(f.t).toLocaleTimeString('de-DE');
    els.frames.appendChild(img);
  }
  if (frames.length) {
    const info = h('p', 'muted', `${frames.length} Fotos gespeichert (nur auf diesem Gerät). Sie werden gelöscht, sobald du die Auswertung mit "Fertig" abschließt.`);
    els.frames.appendChild(info);
    const del = h('button', '', 'Fotos jetzt löschen');
    del.addEventListener('click', async () => {
      await clearFrames();
      frameCount = 0;
      await showFrames();
    });
    els.frames.appendChild(del);
  }
}

els.share.addEventListener('click', async () => {
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    video = document.createElement('video');
    video.muted = true;
    video.srcObject = stream;
    await video.play();
    stream.getVideoTracks()[0].addEventListener('ended', () => {
      if (recording) void stopRecording();
      stream = null;
      refresh();
    });
    els.status.textContent = 'Bildschirm wird geteilt. Starte die Aufzeichnung, wenn deine Partie beginnt.';
    refresh();
  } catch {
    els.status.textContent = 'Bildschirmfreigabe abgebrochen.';
  }
});

els.start.addEventListener('click', async () => {
  await clearFrames(); // alte Fotos einer früheren Partie weg
  frameCount = 0;
  recording = true;
  els.out.hidden = true;
  setMsg('');
  await snap();
  const sec = Number(els.interval.value) || 30;
  timer = window.setInterval(() => void snap(), sec * 1000);
  tick = window.setInterval(refresh, 1000);
  await showFrames();
  refresh();
});

async function stopRecording() {
  if (!recording) return;
  if (timer) clearInterval(timer);
  if (tick) clearInterval(tick);
  timer = tick = null;
  await snap(true); // Abschlussfoto in hoher Qualität (für die Zugliste)
  recording = false;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  video = null;
  els.status.textContent = `Aufzeichnung beendet, ${frameCount} Fotos gespeichert.`;
  await showFrames();
  setMsg('Jetzt kannst du die Partie auswerten: PGN einfügen (kostenlos) oder die Zugliste aus dem letzten Foto lesen lassen.');
  refresh();
}
els.stop.addEventListener('click', () => void stopRecording());

// ---------- Zugliste aus Foto ----------
els.read.addEventListener('click', async () => {
  const key = getApiKey();
  if (!key) return setMsg('Bitte oben den Anthropic-API-Schlüssel eintragen.', true);
  const frames = await allFrames();
  const f = frames.find((x) => x.final) ?? frames.at(-1);
  if (!f) return setMsg('Kein Foto vorhanden. Zeichne die Partie auf oder füge das PGN ein.', true);
  analyzing = true;
  refresh();
  try {
    setMsg('Lese die Zugliste aus dem letzten Foto ...');
    const r = await readMoveList(key, f.data.split(',')[1]);
    if (!r.pgn) return setMsg('Im Foto ist keine lesbare Zugliste. Füge das PGN ein (Chess.com: Teilen, PGN kopieren).', true);
    els.pgn.value = r.pgn + (r.result ? ' ' + r.result : '');
    if (r.result) els.result.value = 'auto';
    if (r.myColor !== 'unknown') els.color.value = r.myColor;
    setMsg('Zugliste gelesen. Bitte kurz prüfen, dann "Auswerten" drücken. Lesefehler zeigt dir die Auswertung als ungültigen Zug an.');
  } catch (e) {
    setMsg(e instanceof Error ? e.message : String(e), true);
  } finally {
    analyzing = false;
    refresh();
  }
});

// ---------- Auswertung ----------
function hashId(s: string): string {
  let x = 5381;
  for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0;
  return 'g' + (x >>> 0).toString(36);
}

els.analyze.addEventListener('click', async () => {
  let game: ParsedGame;
  try {
    game = parseGame(els.pgn.value);
  } catch (e) {
    return setMsg(`Die Züge konnten nicht gelesen werden: ${e instanceof Error ? e.message : e}`, true);
  }
  const chosen = els.result.value as 'auto' | GameResult;
  const result: GameResult | null = chosen === 'auto' ? game.result : chosen;
  if (!result) {
    return setMsg('Die Partie scheint nicht beendet zu sein. Ausgewertet wird erst nach dem letzten Zug. Ist sie zu Ende, wähle oben das Ergebnis.', true);
  }
  const color = els.color.value as 'w' | 'b';
  analyzing = true;
  refresh();
  els.progress.hidden = false;
  els.out.hidden = true;
  try {
    setMsg('Stockfish wertet die Partie aus ...');
    const engine = await getEngine();
    const evals = await evaluatePositions(engine, game.fens, 12, (d, t) => {
      els.progress.max = t;
      els.progress.value = d;
    });
    const moves = reviewMoves(game, evals);
    const id = hashId(game.sans.join(' ') + color);
    const mine = moves.filter((m) => m.color === color);
    const bad = mine.filter((m) => m.severity === 'inaccuracy' || m.severity === 'mistake' || m.severity === 'blunder');
    const now = Date.now();
    const record: GameRecord = {
      id,
      date: now,
      color,
      result,
      accuracy: accuracyOf(moves, color),
      moves: mine.length,
      inaccuracies: bad.filter((m) => m.severity === 'inaccuracy').length,
      mistakes: bad.filter((m) => m.severity === 'mistake').length,
      blunders: bad.filter((m) => m.severity === 'blunder').length,
      reported: false,
    };
    const mistakes: MistakeRecord[] = bad.map((m) => ({
      gameId: id,
      date: now,
      ply: m.ply,
      color,
      phase: m.phase,
      category: m.category!,
      severity: m.severity as 'inaccuracy' | 'mistake' | 'blunder',
      fen: m.fenBefore,
      played: m.san,
      best: m.bestSan ?? '',
      drop: m.drop,
    }));
    const isNew = !store.games().some((g) => g.id === id);
    if (isNew) store.addGame(record, mistakes);
    renderResult(game, moves, color, record, isNew);
    setMsg(isNew ? 'Fertig. Deine Fehler sind gespeichert.' : 'Diese Partie ist schon gespeichert und wird nicht doppelt gezählt.');
    refreshReports();
  } catch (e) {
    setMsg(e instanceof Error ? e.message : String(e), true);
  } finally {
    analyzing = false;
    els.progress.hidden = true;
    refresh();
  }
});

function renderResult(game: ParsedGame, moves: MoveReview[], color: 'w' | 'b', rec: GameRecord, isNew: boolean) {
  els.out.hidden = false;
  els.out.textContent = '';

  const head = h('div', 'summary');
  head.appendChild(h('h2', '', `Auswertung: ${rec.accuracy.toFixed(0)} % Genauigkeit`));
  head.appendChild(
    h('p', 'muted', `${rec.blunders} Patzer · ${rec.mistakes} Fehler · ${rec.inaccuracies} Ungenauigkeiten in ${rec.moves} Zügen. Du hast mit ${color === 'w' ? 'Weiß' : 'Schwarz'} gespielt, Ergebnis ${rec.result}.`),
  );
  els.out.appendChild(head);

  const layout = h('div', 'review');
  const left = h('div', 'review-left');
  const boardWrap = h('div', 'review-board');
  const board = h('div', 'board');
  const detail = h('div', 'detail muted', 'Klicke auf einen Zug, um die Stellung davor zu sehen. Blau = bester Zug, rot = dein Zug.');
  boardWrap.append(board, detail);

  const show = (m: MoveReview) => {
    drawBoard(board, m.fenBefore, { flip: color === 'b', best: m.bestUci, played: m.uci });
    detail.textContent = '';
    const title = `Zug ${Math.ceil(m.ply / 2)}${m.color === 'w' ? '.' : '...'} ${m.san}`;
    detail.appendChild(h('strong', '', title));
    if (m.bestSan && m.bestSan !== m.san) detail.appendChild(h('div', '', `Besser: ${m.bestSan} (−${m.drop.toFixed(0)} % Gewinnchance)`));
    if (m.category) {
      detail.appendChild(h('div', '', `${CATEGORY_LABEL[m.category]} · ${PHASE_LABEL[m.phase]}`));
      if (m.color === color) detail.appendChild(h('div', 'muted', CATEGORY_ADVICE[m.category]));
    }
  };

  const list = h('div', 'moves');
  moves.forEach((m) => {
    const chip = h('button', `chip ${m.severity} ${m.color === color ? 'mine' : ''}`, `${m.color === 'w' ? Math.ceil(m.ply / 2) + '. ' : ''}${m.san}`);
    chip.addEventListener('click', () => show(m));
    list.appendChild(chip);
  });
  left.appendChild(h('h3', '', 'Zugverlauf'));
  left.appendChild(list);

  const mistakeMoves = moves.filter((m) => m.color === color && (m.severity === 'blunder' || m.severity === 'mistake'));
  left.appendChild(h('h3', '', `Deine größten Fehler (${mistakeMoves.length})`));
  if (!mistakeMoves.length) left.appendChild(h('p', 'muted', 'Keine groben Fehler. Sauber gespielt.'));
  const worst = [...mistakeMoves].sort((a, b) => b.drop - a.drop).slice(0, 6);
  for (const m of worst) {
    const row = h('button', 'mistake-row');
    row.appendChild(h('span', 'sev ' + m.severity, m.severity === 'blunder' ? 'Patzer' : 'Fehler'));
    row.appendChild(h('span', '', ` ${Math.ceil(m.ply / 2)}. ${m.san} → besser ${m.bestSan ?? '?'} · ${CATEGORY_LABEL[m.category!]}`));
    row.addEventListener('click', () => show(m));
    left.appendChild(row);
  }

  layout.append(left, boardWrap);
  els.out.appendChild(layout);
  const first = worst[0] ?? moves[0];
  if (first) show(first);

  const actions = h('div', 'row');
  const done = h('button', 'primary', 'Fertig: Fotos löschen');
  done.addEventListener('click', async () => {
    await clearFrames();
    frameCount = 0;
    els.frames.textContent = '';
    els.pgn.value = '';
    done.disabled = true;
    done.textContent = 'Fotos gelöscht, nur die Fehler bleiben gespeichert';
  });
  const toReport = h('button', '', 'Zu den Berichten');
  toReport.addEventListener('click', () => goTab('reports'));
  actions.append(done, toReport);
  if (!isNew) actions.appendChild(h('span', 'muted', 'Schon gespeichert.'));
  els.out.appendChild(actions);
  els.out.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

void showFrames();
refresh();
