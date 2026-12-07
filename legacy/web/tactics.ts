import { Chess } from 'chess.js';
import { THEMES, themeById } from '../../core/knowledge';
import { PuzzleRun, fromLichess, updateRating, type Puzzle } from '../../core/puzzle';
import { bundledForThemes } from '../../core/puzzles-bundled';
import { drawBoard } from './boardview';
import { $, bus, store } from './shared';

const els = {
  theme: $<HTMLSelectElement>('t-theme'),
  lesson: $<HTMLDivElement>('t-lesson'),
  next: $<HTMLButtonElement>('t-next'),
  rating: $<HTMLSpanElement>('t-rating'),
  stats: $<HTMLSpanElement>('t-stats'),
  board: $<HTMLDivElement>('t-board'),
  msg: $<HTMLParagraphElement>('t-msg'),
  hint1: $<HTMLButtonElement>('t-hint1'),
  hint2: $<HTMLButtonElement>('t-hint2'),
  show: $<HTMLButtonElement>('t-show'),
  source: $<HTMLSpanElement>('t-source'),
};

let run: PuzzleRun | null = null;
let chess: Chess | null = null;
let selected: string | null = null;
let last: string | null = null;
let hintSq: string | null = null;
let finished = false;
let weakThemes: string[] = store.reports().at(-1)?.themes ?? [];
let busy = false;

// Themen-Auswahl: "Meine Schwächen" und "Gemischt" zuerst
function fillThemes() {
  els.theme.textContent = '';
  const add = (v: string, t: string) => {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = t;
    els.theme.appendChild(o);
  };
  add('weak', 'Meine Schwächen');
  add('mixed', 'Gemischt');
  for (const t of THEMES) add(t.id, t.name);
}

function themesFor(sel: string): string[] {
  if (sel === 'weak') return weakThemes;
  if (sel === 'mixed') return [];
  return [sel];
}

function updateStatsUi() {
  els.rating.textContent = String(store.puzzleRating());
  const s = store.puzzleStats();
  els.stats.textContent = `${s.solved} gelöst · ${s.failed} nicht gelöst`;
}

function updateLesson() {
  const sel = els.theme.value;
  els.lesson.textContent = '';
  const themes = themesFor(sel);
  const first = themeById(sel) ?? themeById(themes[0] ?? '');
  if (sel === 'weak' && !weakThemes.length) {
    els.lesson.textContent = 'Noch keine Auswertung vorhanden. Bis dahin gibt es gemischte Aufgaben. Nach deinem ersten Bericht richtet sich das Training nach deinen Fehlern.';
  } else if (first) {
    const b = document.createElement('strong');
    b.textContent = first.name + ': ';
    els.lesson.append(b, first.lesson);
  } else {
    els.lesson.textContent = 'Gemischte Aufgaben aus allen Themen. Suche zuerst Schach, Schlagzüge und Drohungen.';
  }
}

function redraw() {
  if (!run || !chess) return;
  const targets = selected
    ? chess.moves({ square: selected as never, verbose: true }).map((m) => m.to)
    : [];
  drawBoard(els.board, chess.fen(), {
    flip: run.solverColor === 'b',
    selected,
    targets,
    last,
    best: hintSq ? hintSq + hintSq : null,
    onSquare: finished || busy ? undefined : onSquare,
  });
}

function setMsg(t: string, kind: '' | 'ok' | 'bad' = '') {
  els.msg.textContent = t;
  els.msg.className = 'status ' + kind;
}

async function fetchPuzzle(angle: string | null): Promise<{ p: Puzzle; src: string }> {
  try {
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 6000);
    const url = 'https://lichess.org/api/puzzle/next' + (angle ? `?angle=${encodeURIComponent(angle)}` : '');
    const res = await fetch(url, { headers: { accept: 'application/json' }, signal: ctl.signal });
    clearTimeout(to);
    if (!res.ok) throw new Error(String(res.status));
    return { p: fromLichess(await res.json()), src: 'Lichess' };
  } catch {
    const pool = bundledForThemes(angle ? [angle] : []);
    return { p: pool[Math.floor(Math.random() * pool.length)], src: 'Starteraufgabe (offline)' };
  }
}

async function nextPuzzle() {
  busy = true;
  els.next.disabled = true;
  setMsg('Lade Aufgabe ...');
  const themes = themesFor(els.theme.value);
  const angle = themes.length ? themes[Math.floor(Math.random() * themes.length)] : null;
  const { p, src } = await fetchPuzzle(angle);
  run = new PuzzleRun(p);
  chess = new Chess(p.fen);
  selected = null;
  last = null;
  hintSq = null;
  finished = false;
  busy = false;
  els.source.textContent = `${src} · Wertung ${p.rating}`;
  els.next.disabled = false;
  for (const b of [els.hint1, els.hint2, els.show]) b.disabled = false;
  const me = run.solverColor === 'w' ? 'Weiß' : 'Schwarz';
  setMsg(`${me} am Zug. Finde den besten Zug.`);
  redraw();
}

function finish(success: boolean) {
  if (!run || finished) return;
  finished = true;
  // Gewertet wird nur ohne Fehlversuch und ohne Hinweis
  const clean = success && run.mistakes === 0 && run.hintsUsed === 0;
  store.setPuzzleRating(updateRating(store.puzzleRating(), run.puzzle.rating, clean));
  const s = store.puzzleStats();
  store.setPuzzleStats(clean ? { ...s, solved: s.solved + 1 } : { ...s, failed: s.failed + 1 });
  updateStatsUi();
  for (const b of [els.hint1, els.hint2, els.show]) b.disabled = true;
  if (success) setMsg(clean ? 'Richtig gelöst.' : 'Gelöst, aber mit Hilfe oder Fehlversuchen. Zählt nicht als sauber gelöst.', clean ? 'ok' : '');
  redraw();
}

function onSquare(sq: string) {
  if (!run || !chess || finished || busy) return;
  const piece = chess.get(sq as never);
  if (selected && selected !== sq) {
    const legal = chess.moves({ square: selected as never, verbose: true }).find((m) => m.to === sq);
    if (legal) {
      const uci = selected + sq + (legal.promotion ? 'q' : '');
      selected = null;
      play(uci);
      return;
    }
  }
  selected = piece && piece.color === run.solverColor ? sq : null;
  hintSq = null;
  redraw();
}

function play(uci: string) {
  if (!run || !chess) return;
  const r = run.tryMove(uci);
  if (r.status === 'wrong') {
    setMsg('Nicht der beste Zug. Versuche es noch einmal.', 'bad');
    redraw();
    return;
  }
  chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  last = uci;
  hintSq = null;
  setMsg('Richtig.', 'ok');
  redraw();
  if (r.solved) return finish(true);
  if (r.reply) {
    busy = true;
    setTimeout(() => {
      chess!.move({ from: r.reply!.slice(0, 2), to: r.reply!.slice(2, 4), promotion: r.reply![4] });
      last = r.reply!;
      busy = false;
      setMsg('Weiter. Finde den nächsten Zug.');
      redraw();
    }, 450);
  }
}

els.hint1.addEventListener('click', () => {
  if (!run || finished) return;
  hintSq = run.hintSquare();
  setMsg('Hinweis: Diese Figur musst du bewegen.');
  redraw();
});
els.hint2.addEventListener('click', () => {
  if (!run || finished) return;
  const u = run.hintMove();
  if (u) {
    hintSq = null;
    drawBoard(els.board, chess!.fen(), { flip: run.solverColor === 'b', best: u, last });
    setMsg('Hinweis: Der Zug ist blau markiert.');
  }
});
els.show.addEventListener('click', () => {
  if (!run || !chess || finished) return;
  const u = run.puzzle.solution.slice(0, 1)[0];
  drawBoard(els.board, chess.fen(), { flip: run.solverColor === 'b', best: u, last });
  finish(false);
  setMsg(`Lösung: ${new Chess(chess.fen()).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san}. Zählt als nicht gelöst.`, 'bad');
});
els.next.addEventListener('click', () => void nextPuzzle());
els.theme.addEventListener('change', () => { updateLesson(); void nextPuzzle(); });

bus.addEventListener('tab', (e) => {
  const d = (e as CustomEvent).detail as { name: string; detail?: { themes?: string[] } };
  if (d.name === 'tactics') {
    if (d.detail?.themes) {
      weakThemes = d.detail.themes;
      els.theme.value = 'weak';
      updateLesson();
      void nextPuzzle();
    } else if (!run) {
      void nextPuzzle();
    }
  }
});

export function setWeakThemes(themes: string[]) {
  weakThemes = themes;
}

fillThemes();
updateStatsUi();
updateLesson();
