import { useEffect, useRef, useState } from 'preact/hooks';
import { fromRow, type Puzzle, type PuzzleRow } from '../../../core/puzzle';
import { pickPuzzle, rushTarget, themesOf } from '../../../core/puzzle-select';
import { RUSH_CONFIG, fmtClock, rushStart, rushStep, secondsLeft, type RushMode, type RushState } from '../../../core/rush';
import { XP } from '../../../core/progress';
import { addActivity, kvGet, kvSet } from '../../services/db';
import { loadPool, recordAttempt } from '../../services/puzzles';
import { sound } from '../../services/sound';
import { PuzzleSolver, type SolverResult } from '../../ui/PuzzleSolver';

type Best = Partial<Record<RushMode, number>>;

export function Rush({ mode }: { mode: RushMode }) {
  const cfg = RUSH_CONFIG[mode];
  const [stage, setStage] = useState<'ready' | 'loading' | 'play' | 'over'>('ready');
  const [state, setState] = useState<RushState>(rushStart());
  const [item, setItem] = useState<{ row: PuzzleRow; puzzle: Puzzle } | null>(null);
  const [left, setLeft] = useState<number | null>(cfg.seconds);
  const [best, setBest] = useState<Best>({});
  const [newBest, setNewBest] = useState(false);
  const [err, setErr] = useState('');
  const startedAt = useRef(0);
  const used = useRef(new Set<string>());
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    kvGet<Best>('rushBest', {}).then(setBest);
  }, []);

  // Uhr
  useEffect(() => {
    if (stage !== 'play' || cfg.seconds === null) return;
    const t = setInterval(() => {
      const s = secondsLeft(mode, startedAt.current, Date.now());
      setLeft(s);
      if (s === 0) void finish();
    }, 250);
    return () => clearInterval(t);
  }, [stage, mode]);

  async function nextPuzzle(solved: number) {
    const target = rushTarget(solved);
    const { rows } = await loadPool(target, 200);
    const row = pickPuzzle(rows, {
      rating: target,
      spread: 100,
      exclude: used.current,
      filter: (r) => {
        const t = themesOf(r);
        return t.includes('short') || t.includes('oneMove');
      },
    });
    if (!row) throw new Error('Keine passende Aufgabe gefunden.');
    used.current.add(row[0]);
    setItem({ row, puzzle: fromRow(row) });
  }

  async function start() {
    setStage('loading');
    setErr('');
    used.current = new Set();
    setState(rushStart());
    setNewBest(false);
    try {
      await nextPuzzle(0);
      startedAt.current = Date.now();
      setLeft(cfg.seconds);
      setStage('play');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setStage('ready');
    }
  }

  async function finish() {
    if (stage === 'over') return;
    setStage('over');
    const score = stateRef.current.solved;
    sound.done();
    if (score > 0) await addActivity({ xp: score * XP.rushPer });
    const prev = (await kvGet<Best>('rushBest', {}))[mode] ?? 0;
    if (score > prev) {
      const all = { ...(await kvGet<Best>('rushBest', {})), [mode]: score };
      await kvSet('rushBest', all);
      setBest(all);
      setNewBest(prev > 0 || score > 0);
    }
  }

  async function onResult(r: SolverResult) {
    if (!item) return;
    void recordAttempt(item.row, item.puzzle, r, 'rush', false);
    const next = rushStep(stateRef.current, mode, r.ok);
    setState(next);
    stateRef.current = next;
  }

  async function onComplete() {
    const s = stateRef.current;
    if (s.over) {
      await finish();
      return;
    }
    if (cfg.seconds !== null && secondsLeft(mode, startedAt.current, Date.now()) === 0) return;
    try {
      await nextPuzzle(s.solved);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      await finish();
    }
  }

  return (
    <section class="page wide">
      <div class="row between">
        <h1>Puzzle Rush: {cfg.label}</h1>
        <a href="#/puzzles" class="small">
          Zurück
        </a>
      </div>

      {(stage === 'ready' || stage === 'loading') && (
        <div class="card">
          <p>
            {cfg.seconds ? `Löse in ${cfg.label.toLowerCase()} so viele Aufgaben wie möglich.` : 'Löse so viele Aufgaben wie möglich, ohne Zeitlimit.'} Du hast {cfg.maxStrikes} Fehler frei. Die Aufgaben starten leicht und werden schwerer.
          </p>
          <p class="muted">Bestwert: {best[mode] ?? 0}</p>
          {err && <p class="status bad">{err}</p>}
          <button class="primary" onClick={start} disabled={stage === 'loading'}>
            {stage === 'loading' ? 'Lade ...' : 'Los geht’s'}
          </button>
        </div>
      )}

      {stage === 'play' && item && (
        <div>
          <div class="rush-bar">
            <div class="rush-score">
              <strong>{state.solved}</strong> <span class="muted small">gelöst</span>
            </div>
            {left !== null && <div class={`rush-clock ${left <= 10 ? 'low' : ''}`}>{fmtClock(left)}</div>}
            <div class="strikes" aria-label={`${state.strikes} von ${cfg.maxStrikes} Fehlern`}>
              {Array.from({ length: cfg.maxStrikes }, (_, i) => (
                <span key={i} class={i < state.strikes ? 'x on' : 'x'}>
                  ✕
                </span>
              ))}
            </div>
          </div>
          <PuzzleSolver key={item.puzzle.id} puzzle={item.puzzle} strict showExplanation={false} onResult={onResult} onComplete={() => void onComplete()} />
        </div>
      )}

      {stage === 'over' && (
        <div class="card center">
          <h2>{state.solved} gelöst</h2>
          {newBest && state.solved > 0 && <p class="status ok">Neuer Bestwert.</p>}
          <p class="muted">Bestwert {cfg.label}: {best[mode] ?? 0}</p>
          <p class="muted small">+{state.solved * XP.rushPer} XP</p>
          <div class="row wrap center-row">
            <button class="primary" onClick={start}>
              Nochmal
            </button>
            <a class="button" href="#/puzzles">
              Zurück
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
