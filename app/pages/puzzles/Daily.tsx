import { useEffect, useState } from 'preact/hooks';
import { dayKey, streakOf } from '../../../core/progress';
import { fromRow, type Puzzle, type PuzzleRow } from '../../../core/puzzle';
import { dailyIndex } from '../../../core/puzzle-select';
import { db, useLive } from '../../services/db';
import { loadDaily, recordAttempt, recordDaily } from '../../services/puzzles';
import { PuzzleSolver, type SolverResult } from '../../ui/PuzzleSolver';

function lastDays(n: number): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) out.push(dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12)));
  return out;
}

export function Daily() {
  const today = dayKey();
  const [day, setDay] = useState(today);
  const [pool, setPool] = useState<PuzzleRow[] | null>(null);
  const [err, setErr] = useState('');
  const rows = useLive(() => db.daily.toArray(), [], []) ?? [];

  useEffect(() => {
    loadDaily().then(setPool).catch((e) => setErr(e instanceof Error ? e.message : String(e)));
  }, []);

  const doneDays = new Set(rows.filter((r) => r.solved).map((r) => r.day));
  const streak = streakOf(
    rows.filter((r) => r.solved).map((r) => ({ day: r.day, xp: 1, puzzles: 0, lessons: 0, reviews: 0 })),
    today,
  );
  const row = pool ? pool[dailyIndex(day, pool.length)] : null;
  const puzzle: Puzzle | null = row ? fromRow(row) : null;
  const solvedToday = doneDays.has(day);

  async function onResult(r: SolverResult) {
    if (!row || !puzzle) return;
    await recordAttempt(row, puzzle, r, 'daily', false);
  }

  return (
    <section class="page wide">
      <div class="row between">
        <h1>Tagesrätsel</h1>
        <a href="#/puzzles" class="small">
          Zurück
        </a>
      </div>
      <p class="muted">Jeden Tag eine Aufgabe, für alle Spieler dieselbe. Serie: <strong>{streak}</strong> {streak === 1 ? 'Tag' : 'Tage'}.</p>
      <div class="calendar" aria-label="Letzte 28 Tage">
        {lastDays(28).map((d) => (
          <button key={d} class={`cal-day ${doneDays.has(d) ? 'done' : ''} ${d === day ? 'sel' : ''}`} onClick={() => setDay(d)} title={d} aria-label={d}>
            {Number(d.slice(8))}
          </button>
        ))}
      </div>
      {err && <p class="status bad">{err}</p>}
      {!puzzle && !err && <p class="muted">Lade ...</p>}
      {puzzle && row && (
        <PuzzleSolver
          key={`${day}-${puzzle.id}`}
          puzzle={puzzle}
          onResult={onResult}
          onComplete={(solved, first) => void recordDaily(day, puzzle.id, solved, first)}
        >
          <p class="small muted">
            {day === today ? 'Heute' : day}
            {solvedToday ? ' · schon gelöst' : ''}
          </p>
        </PuzzleSolver>
      )}
    </section>
  );
}
