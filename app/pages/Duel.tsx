import { useEffect, useRef, useState } from 'preact/hooks';
import { DUEL_SECONDS, duelIndex, duelOutcome } from '../../core/duel';
import { fmtClock } from '../../core/rush';
import { XP } from '../../core/progress';
import { fromRow, type Puzzle, type PuzzleRow } from '../../core/puzzle';
import { themesOf } from '../../core/puzzle-select';
import { account, supabase } from '../services/cloud';
import { addActivity } from '../services/db';
import { loadBucket, recordAttempt } from '../services/puzzles';
import { sound } from '../services/sound';
import { useAtom } from '../services/store';
import { PuzzleSolver, type SolverResult } from '../ui/PuzzleSolver';
import { go } from '../router';

interface Duel {
  id: string;
  a: string;
  b: string;
  seed: number;
  band: number;
  status: 'pending' | 'active' | 'declined';
  started_at: string | null;
  score_a: number;
  score_b: number;
}

type Stage = 'loading' | 'wait' | 'invite' | 'play' | 'over' | 'gone';

export function DuelPage({ id }: { id: string }) {
  const acc = useAtom(account);
  const me = acc.id;
  const [duel, setDuel] = useState<Duel | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [stage, setStage] = useState<Stage>('loading');
  const [pool, setPool] = useState<PuzzleRow[]>([]);
  const [n, setN] = useState(0);
  const [left, setLeft] = useState(DUEL_SECONDS);
  const [mine, setMine] = useState(0);
  const [err, setErr] = useState('');
  const t0 = useRef(0);
  const mineRef = useRef(0);
  const finished = useRef(false);
  const duelRef = useRef<Duel | null>(null);
  duelRef.current = duel;

  // Duell-Zeile regelmäßig abfragen (kein Realtime nötig).
  useEffect(() => {
    if (!me) return;
    let stop = false;
    async function poll() {
      const { data, error } = await supabase.from('chess_duels').select('*').eq('id', id).maybeSingle();
      if (stop) return;
      if (error) {
        setErr(error.message);
        return;
      }
      if (!data) {
        if (!finished.current) setStage('gone');
        return;
      }
      setDuel(data as Duel);
    }
    void poll();
    const t = setInterval(() => void poll(), 2000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [id, me]);

  // Namen der Beteiligten
  useEffect(() => {
    if (!duel) return;
    void supabase
      .from('chess_profiles')
      .select('id,name')
      .in('id', [duel.a, duel.b])
      .then(({ data }) => setNames(Object.fromEntries((data ?? []).map((p) => [p.id as string, p.name as string]))));
  }, [duel?.a, duel?.b]);

  // Zustandswechsel anhand der Zeile
  useEffect(() => {
    if (!duel || !me) return;
    if (stage === 'play' || stage === 'over') return;
    if (duel.status === 'declined') setStage('gone');
    else if (duel.status === 'pending') setStage(duel.b === me ? 'invite' : 'wait');
    else if (duel.status === 'active') void beginPlay(duel);
  }, [duel?.status, me]);

  async function beginPlay(d: Duel) {
    if (finished.current || t0.current) return;
    t0.current = -1; // Laden läuft
    try {
      const all = await loadBucket(d.band);
      const short = all.filter((r) => {
        const t = themesOf(r);
        return t.includes('short') || t.includes('oneMove');
      });
      const rows = short.length >= 30 ? short : all;
      const now = Date.now();
      const started = d.started_at ? Date.parse(d.started_at) : now;
      // Abweichende Uhren ausgleichen: Start liegt höchstens 4 s in der Vergangenheit.
      t0.current = Math.min(now, Math.max(started, now - 4000));
      setPool(rows);
      setN(0);
      setLeft(DUEL_SECONDS);
      setStage('play');
    } catch {
      t0.current = 0;
      setErr('Die Aufgaben konnten nicht geladen werden. Prüfe dein Netz.');
    }
  }

  // Uhr
  useEffect(() => {
    if (stage !== 'play') return;
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil(DUEL_SECONDS - (Date.now() - t0.current) / 1000));
      setLeft(s);
      if (s === 0) void finish();
    }, 250);
    return () => clearInterval(t);
  }, [stage]);

  async function finish() {
    if (finished.current) return;
    finished.current = true;
    setStage('over');
    sound.done();
    if (mineRef.current > 0) await addActivity({ xp: mineRef.current * XP.rushPer });
    // Letzten Stand des Gegners abwarten
    setTimeout(async () => {
      const { data } = await supabase.from('chess_duels').select('*').eq('id', id).maybeSingle();
      if (data) setDuel(data as Duel);
    }, 3000);
  }

  async function accept() {
    const { error } = await supabase.from('chess_duels').update({ status: 'active' }).eq('id', id);
    if (error) setErr(error.message);
  }
  async function decline() {
    await supabase.from('chess_duels').update({ status: 'declined' }).eq('id', id);
    go('freunde');
  }
  async function cancel() {
    await supabase.from('chess_duels').delete().eq('id', id);
    go('freunde');
  }

  const row = pool.length && duel ? pool[duelIndex(duel.seed, n, pool.length)] : null;
  const puzzle: Puzzle | null = row ? fromRow(row) : null;

  async function onResult(r: SolverResult) {
    if (!row || !puzzle || !duel || !me) return;
    void recordAttempt(row, puzzle, r, 'rush', false);
    if (r.ok) {
      mineRef.current += 1;
      setMine(mineRef.current);
      const col = duel.a === me ? 'score_a' : 'score_b';
      void supabase.from('chess_duels').update({ [col]: mineRef.current }).eq('id', id);
    }
  }

  function onComplete() {
    if (finished.current) return;
    setN((x) => x + 1);
  }

  if (!me) {
    return (
      <section class="page">
        <h1>Duell</h1>
        <div class="card">
          <p>Dafür musst du angemeldet sein.</p>
          <a class="button primary" href="#/konto">
            Zum Konto
          </a>
        </div>
      </section>
    );
  }

  const opp = duel ? (duel.a === me ? duel.b : duel.a) : '';
  const oppName = names[opp] ?? 'Gegner';
  const oppScore = duel ? (duel.a === me ? duel.score_b : duel.score_a) : 0;

  return (
    <section class="page wide">
      <div class="row between">
        <h1>Duell{duel ? ` gegen ${oppName}` : ''}</h1>
        <a href="#/freunde" class="small">
          Zurück
        </a>
      </div>
      {err && <p class="status bad">{err}</p>}

      {stage === 'loading' && <p class="muted">Lade ...</p>}
      {stage === 'gone' && (
        <div class="card">
          <p>Dieses Duell gibt es nicht mehr oder wurde abgelehnt.</p>
          <a class="button" href="#/freunde">
            Zu den Freunden
          </a>
        </div>
      )}
      {stage === 'wait' && (
        <div class="card">
          <p>Warte, bis {oppName} das Duell annimmt. Lass diese Seite offen.</p>
          <button onClick={() => void cancel()}>Zurückziehen</button>
        </div>
      )}
      {stage === 'invite' && (
        <div class="card">
          <p>
            {oppName} fordert dich zu einem Duell heraus: {Math.floor(DUEL_SECONDS / 60)} Minuten, dieselben Aufgaben für beide. Wer mehr löst, gewinnt. Ein Fehler beendet nur die jeweilige Aufgabe.
          </p>
          <div class="row wrap">
            <button class="primary" onClick={() => void accept()}>
              Los geht’s
            </button>
            <button onClick={() => void decline()}>Ablehnen</button>
          </div>
        </div>
      )}
      {stage === 'play' && puzzle && (
        <div>
          <div class="rush-bar">
            <div class="rush-score">
              <strong>{mine}</strong> <span class="muted small">du</span>
              <span class="muted"> : </span>
              <strong>{oppScore}</strong> <span class="muted small">{oppName}</span>
            </div>
            <div class={`rush-clock ${left <= 10 ? 'low' : ''}`}>{fmtClock(left)}</div>
          </div>
          <PuzzleSolver key={`${n}-${puzzle.id}`} puzzle={puzzle} strict showExplanation={false} onResult={(r) => void onResult(r)} onComplete={onComplete} />
        </div>
      )}
      {stage === 'over' && duel && (
        <div class="card center">
          {(() => {
            const o = duelOutcome(mine, oppScore);
            return <h2>{o === 'win' ? 'Gewonnen' : o === 'lose' ? 'Verloren' : 'Unentschieden'}</h2>;
          })()}
          <p>
            Du {mine} : {oppScore} {oppName}
          </p>
          <p class="muted small">Der Stand des Gegners kann sich in den letzten Sekunden noch ändern.</p>
          <div class="row wrap center-row">
            <a class="button primary" href="#/freunde">
              Zu den Freunden
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
