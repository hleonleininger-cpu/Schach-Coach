import { useEffect, useRef, useState } from 'preact/hooks';
import { fromRow, type Puzzle, type PuzzleRow } from '../../core/puzzle';
import { pickPuzzle } from '../../core/puzzle-select';
import { PLACEMENT_ROUNDS, placementResult, placementStart, placementStep, placementTarget, stageOf, type PlacementState } from '../../core/path';
import { go } from '../router';
import { applyPlacement } from '../services/path';
import { loadPool, recordAttempt, seenIds } from '../services/puzzles';
import { PuzzleSolver, type SolverResult } from '../ui/PuzzleSolver';

interface Item {
  row: PuzzleRow;
  puzzle: Puzzle;
}

export function Einstufung() {
  const [state, setState] = useState<PlacementState | null>(null);
  const [item, setItem] = useState<Item | null>(null);
  const [err, setErr] = useState('');
  const [final, setFinal] = useState<{ rating: number } | null>(null);
  const used = useRef(new Set<string>());
  const stateRef = useRef<PlacementState | null>(null);

  async function load(s: PlacementState) {
    setItem(null);
    setErr('');
    try {
      const target = placementTarget(s);
      const { rows } = await loadPool(target, 250);
      const exclude = await seenIds();
      for (const id of used.current) exclude.add(id);
      const row = pickPuzzle(rows, { rating: target, spread: 120, exclude });
      if (!row) throw new Error('Keine passende Aufgabe gefunden.');
      used.current.add(row[0]);
      setItem({ row, puzzle: fromRow(row) });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  function begin() {
    const s = placementStart();
    stateRef.current = s;
    setState(s);
    void load(s);
  }

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  async function onResult(r: SolverResult) {
    if (!item || !stateRef.current) return;
    await recordAttempt(item.row, item.puzzle, r, 'custom', false);
    const next = placementStep(stateRef.current, item.puzzle.rating, r.ok);
    stateRef.current = next;
    setState(next);
  }

  async function advance() {
    const s = stateRef.current;
    if (!s) return;
    if (s.round >= PLACEMENT_ROUNDS) {
      const res = placementResult(s);
      await applyPlacement(res.rating, res.rd, res.games);
      setFinal({ rating: res.rating });
      return;
    }
    await load(s);
  }

  if (final) {
    const st = stageOf(final.rating);
    return (
      <section class="page">
        <h1>Dein Ergebnis</h1>
        <div class="card center">
          <p class="muted">Startwertung für die Aufgaben</p>
          <p class="big-number" data-testid="placement-result">{final.rating}</p>
          <h2>Stufe {st.index + 1}: {st.name}</h2>
          <p>{st.about}</p>
          <p class="muted small">Die Wertung passt sich in den nächsten Aufgaben weiter an. Sie ist eine Schätzung, kein Urteil.</p>
          <button class="primary" onClick={() => go('heute')}>
            Zum Tagesprogramm
          </button>
        </div>
      </section>
    );
  }

  if (!state) {
    return (
      <section class="page">
        <h1>Einstufungstest</h1>
        <div class="card">
          <p>
            {PLACEMENT_ROUNDS} Aufgaben, die sich an deine Antworten anpassen. Daraus schätzt die App deine Startwertung und legt deine Stufe fest. Das dauert etwa 15 Minuten.
          </p>
          <ul>
            <li>Rechne jede Aufgabe in Ruhe durch, bevor du ziehst.</li>
            <li>Hinweise und die Lösungsansicht zählen als verpasst.</li>
            <li>Du kannst den Test jederzeit wiederholen. Dann wird die Wertung neu gesetzt.</li>
          </ul>
          <button class="primary" onClick={begin}>
            Test starten
          </button>
        </div>
      </section>
    );
  }

  const done = state.round;
  return (
    <section class="page wide">
      <div class="row between">
        <h1>Einstufungstest</h1>
        <span class="muted" data-testid="placement-round">
          Aufgabe {Math.min(done + 1, PLACEMENT_ROUNDS)} von {PLACEMENT_ROUNDS}
        </span>
      </div>
      <div class="progress" role="progressbar" aria-valuenow={done} aria-valuemin={0} aria-valuemax={PLACEMENT_ROUNDS}>
        <div style={{ width: `${(done / PLACEMENT_ROUNDS) * 100}%` }} />
      </div>
      {err && (
        <div class="card">
          <p>{err}</p>
          <button onClick={() => stateRef.current && void load(stateRef.current)}>Nochmal versuchen</button>
        </div>
      )}
      {!item && !err && <p class="muted">Lade Aufgabe ...</p>}
      {item && (
        <PuzzleSolver key={item.puzzle.id} puzzle={item.puzzle} onResult={onResult} onComplete={() => {}} showExplanation={false} next={{ label: done >= PLACEMENT_ROUNDS ? 'Ergebnis zeigen' : 'Nächste Aufgabe', run: () => void advance() }} />
      )}
    </section>
  );
}
