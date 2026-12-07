import { useEffect, useRef, useState } from 'preact/hooks';
import { fromRow, type Puzzle, type PuzzleRow } from '../../../core/puzzle';
import { pickPuzzle } from '../../../core/puzzle-select';
import { shown } from '../../../core/rating';
import { getRatings, loadPool, recordAttempt, recordLateSolve, seenIds, type RatingsDoc } from '../../services/puzzles';
import { PuzzleSolver, type SolverResult } from '../../ui/PuzzleSolver';

interface Item {
  row: PuzzleRow;
  puzzle: Puzzle;
}

export function Rated() {
  const [ratings, setRatings] = useState<RatingsDoc | null>(null);
  const [item, setItem] = useState<Item | null>(null);
  const [delta, setDelta] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [offline, setOffline] = useState(false);
  const [session, setSession] = useState({ solved: 0, failed: 0 });
  const ratingsRef = useRef<RatingsDoc | null>(null);

  async function loadNext() {
    setItem(null);
    setDelta(null);
    setErr('');
    try {
      const r = ratingsRef.current ?? (await getRatings());
      ratingsRef.current = r;
      setRatings(r);
      const target = r.overall.rating - 20;
      const { rows, offlineFallback } = await loadPool(target, 250);
      setOffline(offlineFallback);
      const row = pickPuzzle(rows, { rating: target, spread: 90, exclude: await seenIds() });
      if (!row) throw new Error('Keine passende Aufgabe gefunden.');
      setItem({ row, puzzle: fromRow(row) });
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  }

  useEffect(() => {
    void loadNext();
  }, []);

  async function onResult(r: SolverResult) {
    if (!item) return;
    const { before, after } = await recordAttempt(item.row, item.puzzle, r, 'rated', true);
    setDelta(Math.round(after) - Math.round(before));
    setSession((s) => ({ solved: s.solved + (r.ok ? 1 : 0), failed: s.failed + (r.ok ? 0 : 1) }));
    ratingsRef.current = await getRatings();
    setRatings(ratingsRef.current);
  }

  return (
    <section class="page wide">
      <div class="row between">
        <h1>Puzzles mit Wertung</h1>
        <a href="#/puzzles" class="small">
          Zurück
        </a>
      </div>
      {err && (
        <div class="card">
          <p>{err}</p>
          <button onClick={loadNext}>Nochmal versuchen</button>
        </div>
      )}
      {!item && !err && <p class="muted">Lade Aufgabe ...</p>}
      {offline && <p class="muted small">Du bist offline oder die Pakete sind noch nicht geladen. Es gibt Aufgaben aus dem Startpaket.</p>}
      {item && (
        <PuzzleSolver key={item.puzzle.id} puzzle={item.puzzle} onResult={onResult} onComplete={(solved, first) => solved && !first && void recordLateSolve()} next={{ label: 'Nächste Aufgabe', run: loadNext }}>
          <div class="rating-box">
            <div>
              <div class="muted small">Deine Wertung</div>
              <strong class="rating-num">{ratings ? shown(ratings.overall) : '…'}</strong>
              {ratings && ratings.overall.rd > 110 && <span class="muted small" title="Unsicherheit: sinkt mit jeder Aufgabe"> ±{Math.round(ratings.overall.rd)}</span>}
              {delta !== null && <span class={`delta ${delta >= 0 ? 'up' : 'down'}`}>{delta >= 0 ? `+${delta}` : delta}</span>}
            </div>
            <div class="muted small">
              Diese Runde: {session.solved} gelöst, {session.failed} verpasst
            </div>
          </div>
        </PuzzleSolver>
      )}
    </section>
  );
}
