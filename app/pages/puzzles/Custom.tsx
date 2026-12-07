import { useEffect, useState } from 'preact/hooks';
import { fromRow, type Puzzle, type PuzzleRow } from '../../../core/puzzle';
import { pickPuzzle } from '../../../core/puzzle-select';
import { THEME_GROUPS, themeName } from '../../../core/themes';
import { getRatings, loadPool, recordAttempt, recordLateSolve, seenIds } from '../../services/puzzles';
import { db } from '../../services/db';
import { PuzzleSolver, type SolverResult } from '../../ui/PuzzleSolver';

const LEVELS = [
  { label: 'Deutlich leichter', offset: -400 },
  { label: 'Etwas leichter', offset: -200 },
  { label: 'Passend zu meiner Wertung', offset: 0 },
  { label: 'Etwas schwerer', offset: 200 },
  { label: 'Deutlich schwerer', offset: 400 },
];

interface Item {
  row: PuzzleRow;
  puzzle: Puzzle;
}

/** Themen aus dem Link (#/puzzles/custom?themes=fork,pin) vorwählen. */
function presetThemes(): string[] {
  const q = location.hash.split('?')[1];
  const t = q ? new URLSearchParams(q).get('themes') : null;
  return t ? t.split(',').filter(Boolean).slice(0, 8) : [];
}

export function Custom() {
  const [themes, setThemes] = useState<string[]>(presetThemes);
  const [level, setLevel] = useState(2);
  const [running, setRunning] = useState(false);
  const [item, setItem] = useState<Item | null>(null);
  const [err, setErr] = useState('');
  const [count, setCount] = useState({ ok: 0, total: 0 });
  const [center, setCenter] = useState(1200);

  const toggle = (t: string) => setThemes(themes.includes(t) ? themes.filter((x) => x !== t) : [...themes, t]);

  async function nextFor(ctr: number, th: string[]) {
    setItem(null);
    setErr('');
    try {
      let { rows } = await loadPool(ctr, 200);
      let row = pickPuzzle(rows, { rating: ctr, spread: 150, themes: th, exclude: await seenIds() });
      if (!row && th.length > 0) {
        ({ rows } = await loadPool(ctr, 600)); // seltene Themen brauchen einen breiteren Bereich
        row = pickPuzzle(rows, { rating: ctr, spread: 300, themes: th, exclude: await seenIds() });
      }
      if (!row) throw new Error('Für diese Auswahl gibt es keine Aufgabe. Wähle weniger oder andere Themen.');
      setItem({ row, puzzle: fromRow(row) });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  async function start() {
    const r = await getRatings();
    const c = Math.round(r.overall.rating + LEVELS[level].offset);
    setCenter(c);
    setCount({ ok: 0, total: 0 });
    setRunning(true);
    await nextFor(c, themes);
  }

  async function onResult(r: SolverResult) {
    if (!item) return;
    await recordAttempt(item.row, item.puzzle, r, 'custom', false);
    setCount((c) => ({ ok: c.ok + (r.ok ? 1 : 0), total: c.total + 1 }));
  }

  if (!running) {
    return (
      <section class="page">
        <div class="row between">
          <h1>Eigenes Training</h1>
          <a href="#/puzzles" class="small">
            Zurück
          </a>
        </div>
        <div class="card">
          <h2>Themen</h2>
          <p class="muted small">Ohne Auswahl bekommst du gemischte Aufgaben. Mehrere Themen werden gemischt.</p>
          {THEME_GROUPS.map((g) => (
            <div key={g.title}>
              <h3 class="group-title">{g.title}</h3>
              <div class="chips">
                {g.ids.map((t) => (
                  <button key={t} class={`chip ${themes.includes(t) ? 'on' : ''}`} onClick={() => toggle(t)} aria-pressed={themes.includes(t)}>
                    {themeName(t)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div class="card">
          <label>
            Schwierigkeit
            <select value={String(level)} onChange={(e) => setLevel(Number((e.target as HTMLSelectElement).value))}>
              {LEVELS.map((l, i) => (
                <option key={i} value={i}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
          <p class="muted small">Diese Aufgaben zählen nicht für deine Wertung, bringen aber XP.</p>
          <button class="primary" onClick={start}>
            Training starten
          </button>
        </div>
      </section>
    );
  }

  return (
    <section class="page wide">
      <div class="row between">
        <h1>Eigenes Training</h1>
        <button onClick={() => setRunning(false)}>Auswahl ändern</button>
      </div>
      {themes.length > 0 && <p class="muted small">Themen: {themes.map(themeName).join(', ')}</p>}
      {err && (
        <div class="card">
          <p>{err}</p>
          <button onClick={() => setRunning(false)}>Zurück zur Auswahl</button>
        </div>
      )}
      {!item && !err && <p class="muted">Lade Aufgabe ...</p>}
      {item && (
        <PuzzleSolver
          key={item.puzzle.id}
          puzzle={item.puzzle}
          onResult={onResult}
          onComplete={(solved, first) => solved && !first && void recordLateSolve()}
          next={{ label: 'Nächste Aufgabe', run: () => void nextFor(center, themes) }}
        >
          <p class="muted small">
            Diese Runde: {count.ok} von {count.total} im ersten Anlauf gelöst
          </p>
        </PuzzleSolver>
      )}
    </section>
  );
}

/** Aufgaben, die beim letzten Versuch nicht im ersten Anlauf gelöst wurden. Funktioniert ohne Netz. */
export function Missed() {
  const [queue, setQueue] = useState<PuzzleRow[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState(0);

  async function load() {
    const rows = await db.missed.orderBy('at').toArray();
    setQueue(rows.map((r) => r.row));
    setIdx(0);
  }
  useEffect(() => {
    void load();
  }, []);
  if (queue === null) {
    return (
      <section class="page">
        <p class="muted">Lade ...</p>
      </section>
    );
  }
  const row = queue[idx];
  return (
    <section class="page wide">
      <div class="row between">
        <h1>Verpasste Aufgaben</h1>
        <a href="#/puzzles" class="small">
          Zurück
        </a>
      </div>
      {!row ? (
        <div class="card">
          <p>{queue.length === 0 ? 'Keine verpassten Aufgaben. Gut gemacht.' : 'Alle durch. Gut gemacht.'}</p>
          <a class="button" href="#/puzzles">
            Zurück
          </a>
        </div>
      ) : (
        <PuzzleSolver
          key={row[0]}
          puzzle={fromRow(row)}
          onResult={(r) => void recordAttempt(row, fromRow(row), r, 'missed', false).then(() => r.ok && setDone((d) => d + 1))}
          onComplete={() => undefined}
          next={{ label: idx + 1 < queue.length ? 'Weiter' : 'Fertig', run: () => setIdx(idx + 1) }}
        >
          <p class="muted small">
            Aufgabe {idx + 1} von {queue.length} · {done} im Wiederholen gelöst
          </p>
        </PuzzleSolver>
      )}
    </section>
  );
}
