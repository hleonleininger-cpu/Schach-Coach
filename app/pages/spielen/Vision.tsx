import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { addActivity, kvGet, kvSet } from '../../services/db';
import { blindTask, knightMoves, knightPair, randomSquare, rngFrom, squareColor, type BlindTask } from '../../../core/vision';
import { sound } from '../../services/sound';
import { Board, type Mark } from '../../ui/Board';

const EMPTY = '8/8/8/8/8/8/8/8 w - - 0 1';
const KEY = 'visionBest';
type Best = Record<string, number>;

export function Vision({ mode }: { mode?: string }) {
  const [best, setBest] = useState<Best>({});
  useEffect(() => {
    void kvGet<Best>(KEY, {}).then(setBest);
  }, [mode]);
  async function record(key: string, score: number) {
    const all = await kvGet<Best>(KEY, {});
    const isBest = score > (all[key] ?? 0);
    if (isBest) {
      all[key] = score;
      await kvSet(KEY, all);
      setBest({ ...all });
    }
    if (score > 0) await addActivity({ xp: Math.min(20, 3 + Math.floor(score / 2)) });
    return isBest;
  }
  if (mode === 'koordinaten') return <Coordinates best={best.koordinaten ?? 0} onEnd={(s) => record('koordinaten', s)} />;
  if (mode === 'farben') return <Colors best={best.farben ?? 0} onEnd={(s) => record('farben', s)} />;
  if (mode === 'springer') return <KnightRoute best={best.springer ?? 0} onEnd={(s) => record('springer', s)} />;
  if (mode === 'blind') return <Blind best={best.blind ?? 0} onEnd={(s) => record('blind', s)} />;
  const items: [string, string, string, number | undefined][] = [
    ['koordinaten', 'Koordinaten', 'Tippe das genannte Feld an. 60 Sekunden.', best.koordinaten],
    ['farben', 'Feldfarben', 'Hell oder dunkel? 60 Sekunden.', best.farben],
    ['springer', 'Springerwege', 'Finde den kürzesten Weg von Feld zu Feld.', best.springer],
    ['blind', 'Blindschach', 'Verfolge eine Figur durch eine Zugfolge, ohne Brett.', best.blind],
  ];
  return (
    <section class="page">
      <div class="row between">
        <h1>Brett-Sicht</h1>
        <a href="#/spielen" class="small">
          Zurück
        </a>
      </div>
      <p class="muted">Gute Spieler sehen das Brett vor sich, auch ohne Figuren. Diese Übungen trainieren genau das.</p>
      <div class="tiles">
        {items.map(([k, t, d, b]) => (
          <a key={k} class="tile" href={`#/spielen/vision/${k}`}>
            <strong>{t}</strong>
            <span class="muted small">{d}</span>
            <span class="small">{b ? `Bestwert: ${b}` : 'Noch kein Wert'}</span>
          </a>
        ))}
      </div>
    </section>
  );
}

function useTimer(seconds: number, running: boolean, onEnd: () => void) {
  const [left, setLeft] = useState(seconds);
  const t0 = useRef(0);
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => {
    if (!running) return;
    t0.current = Date.now();
    setLeft(seconds);
    const t = setInterval(() => {
      const l = Math.max(0, Math.ceil(seconds - (Date.now() - t0.current) / 1000));
      setLeft(l);
      if (l === 0) {
        clearInterval(t);
        end.current();
      }
    }, 200);
    return () => clearInterval(t);
  }, [running]);
  return left;
}

function Shell({ title, children }: { title: string; children: preact.ComponentChildren }) {
  return (
    <section class="page wide">
      <div class="row between">
        <h1>{title}</h1>
        <a href="#/spielen/vision" class="small">
          Alle Übungen
        </a>
      </div>
      {children}
    </section>
  );
}

function Result({ score, best, isBest, again }: { score: number; best: number; isBest: boolean; again: () => void }) {
  return (
    <div class="card center">
      <h2>{score} Punkte</h2>
      <p class="muted small">{isBest ? 'Neuer Bestwert!' : `Bestwert: ${best}`}</p>
      <button class="primary" onClick={again}>
        Noch einmal
      </button>
    </div>
  );
}

function Coordinates({ best, onEnd }: { best: number; onEnd: (s: number) => Promise<boolean> }) {
  const [phase, setPhase] = useState<'ready' | 'run' | 'over'>('ready');
  const [flip, setFlip] = useState(false);
  const rng = useRef(rngFrom(Date.now()));
  const [target, setTarget] = useState('e4');
  const [score, setScore] = useState(0);
  const [miss, setMiss] = useState(0);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [isBest, setIsBest] = useState(false);
  const left = useTimer(60, phase === 'run', () => {
    setPhase('over');
    void onEnd(score).then(setIsBest);
  });
  const scoreRef = useRef(0);
  scoreRef.current = score;
  function start() {
    setScore(0);
    setMiss(0);
    setTarget(randomSquare(rng.current));
    setPhase('run');
  }
  function tap(sq: string) {
    if (phase !== 'run') return;
    if (sq === target) {
      sound.correct();
      setScore(score + 1);
      setMarks([{ sq, kind: 'good' }]);
      setTarget(randomSquare(rng.current, target));
    } else {
      sound.wrong();
      setMiss(miss + 1);
      setMarks([{ sq, kind: 'bad' }]);
    }
    setTimeout(() => setMarks([]), 250);
  }
  return (
    <Shell title="Koordinaten">
      <div class="solver">
        <div class="solver-board">
          <Board fen={EMPTY} orientation={flip ? 'b' : 'w'} marks={marks} onSquare={tap} label="Übungsbrett" />
        </div>
        <div class="solver-panel">
          {phase === 'ready' && (
            <div class="card">
              <p>Du bekommst ein Feld genannt und tippst es auf dem Brett an. Die Koordinaten am Rand sind ausgeblendet, wenn du sie in den Einstellungen ausschaltest.</p>
              <label class="check">
                <input type="checkbox" checked={flip} onChange={(e) => setFlip((e.target as HTMLInputElement).checked)} /> Brett aus Sicht von Schwarz
              </label>
              <button class="primary" onClick={start}>
                Start
              </button>
            </div>
          )}
          {phase === 'run' && (
            <div class="card center">
              <p class="big-square" aria-live="polite">
                {target}
              </p>
              <p class="muted">
                {score} richtig · {miss} daneben · {left} s
              </p>
            </div>
          )}
          {phase === 'over' && <Result score={score} best={best} isBest={isBest} again={start} />}
        </div>
      </div>
    </Shell>
  );
}

function Colors({ best, onEnd }: { best: number; onEnd: (s: number) => Promise<boolean> }) {
  const [phase, setPhase] = useState<'ready' | 'run' | 'over'>('ready');
  const rng = useRef(rngFrom(Date.now() + 1));
  const [sq, setSq] = useState('e4');
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [isBest, setIsBest] = useState(false);
  const left = useTimer(60, phase === 'run', () => {
    setPhase('over');
    void onEnd(Math.max(0, score - wrong)).then(setIsBest);
  });
  function start() {
    setScore(0);
    setWrong(0);
    setSq(randomSquare(rng.current));
    setPhase('run');
  }
  function answer(a: 'dark' | 'light') {
    if (a === squareColor(sq)) {
      sound.correct();
      setScore(score + 1);
    } else {
      sound.wrong();
      setWrong(wrong + 1);
    }
    setSq(randomSquare(rng.current, sq));
  }
  return (
    <Shell title="Feldfarben">
      <div class="card center">
        {phase === 'ready' && (
          <>
            <p>Du bekommst ein Feld genannt. Ist es hell oder dunkel? Ohne Brett, aus dem Kopf. Fehler ziehen Punkte ab.</p>
            <button class="primary" onClick={start}>
              Start
            </button>
          </>
        )}
        {phase === 'run' && (
          <>
            <p class="big-square" aria-live="polite">
              {sq}
            </p>
            <div class="row center-row">
              <button onClick={() => answer('light')}>Hell</button>
              <button onClick={() => answer('dark')}>Dunkel</button>
            </div>
            <p class="muted">
              {score} richtig · {wrong} falsch · {left} s
            </p>
          </>
        )}
        {phase === 'over' && <Result score={Math.max(0, score - wrong)} best={best} isBest={isBest} again={start} />}
      </div>
    </Shell>
  );
}

function KnightRoute({ best, onEnd }: { best: number; onEnd: (s: number) => Promise<boolean> }) {
  const ROUNDS = 8;
  const rng = useRef(rngFrom(Date.now() + 2));
  const [round, setRound] = useState(0);
  const [pair, setPair] = useState(() => knightPair(rng.current, 2, 3));
  const [at, setAt] = useState(pair.from);
  const [steps, setSteps] = useState(0);
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState('');
  const [over, setOver] = useState(false);
  const [isBest, setIsBest] = useState(false);
  const fen = useMemo(() => `8/8/8/8/8/8/8/8 w - - 0 1`.replace('8/8/8/8/8/8/8/8', placeKnight(at)), [at]);
  const marks: Mark[] = [{ sq: pair.to, kind: 'hint' }];
  function next(points: number) {
    const total = score + points;
    setScore(total);
    if (round + 1 >= ROUNDS) {
      setOver(true);
      void onEnd(total).then(setIsBest);
      return;
    }
    const p = knightPair(rng.current, 2, Math.min(5, 3 + Math.floor((round + 1) / 3)));
    setRound(round + 1);
    setPair(p);
    setAt(p.from);
    setSteps(0);
  }
  function tap(sq: string) {
    if (over) return;
    if (!knightMoves(at).includes(sq)) {
      sound.wrong();
      setMsg('So zieht der Springer nicht.');
      return;
    }
    setMsg('');
    sound.move();
    setAt(sq);
    const n = steps + 1;
    setSteps(n);
    if (sq === pair.to) {
      const extra = n - pair.dist;
      setMsg(extra <= 0 ? 'Kürzester Weg.' : `Geschafft, aber es ging in ${pair.dist}.`);
      setTimeout(() => next(extra <= 0 ? 2 : extra === 1 ? 1 : 0), 600);
    }
  }
  function again() {
    const p = knightPair(rng.current, 2, 3);
    setRound(0);
    setScore(0);
    setPair(p);
    setAt(p.from);
    setSteps(0);
    setMsg('');
    setOver(false);
  }
  return (
    <Shell title="Springerwege">
      <div class="solver">
        <div class="solver-board">
          <Board fen={fen} marks={marks} onSquare={tap} label="Springerbrett" />
        </div>
        <div class="solver-panel">
          {over ? (
            <Result score={score} best={best} isBest={isBest} again={again} />
          ) : (
            <div class="card">
              <p>
                Runde {round + 1} von {ROUNDS}: Bring den Springer von <strong>{pair.from}</strong> nach <strong>{pair.to}</strong> (markiert). Tippe nacheinander die Felder an. Der kürzeste Weg gibt 2 Punkte.
              </p>
              <p class="muted small">Züge bisher: {steps}</p>
              <p class="solver-msg" role="status">
                {msg}
              </p>
              <p class="muted small">Punkte: {score}</p>
            </div>
          )}
        </div>
      </div>
    </Shell>
  );
}

/** FEN-Brettteil mit einem weißen Springer auf `sq`. */
function placeKnight(sq: string): string {
  const f = 'abcdefgh'.indexOf(sq[0]);
  const r = 8 - Number(sq[1]);
  const rows = Array.from({ length: 8 }, (_, i) => (i === r ? (f ? String(f) : '') + 'N' + (7 - f ? String(7 - f) : '') : '8'));
  return rows.join('/');
}

function Blind({ best, onEnd }: { best: number; onEnd: (s: number) => Promise<boolean> }) {
  const ROUNDS = 5;
  const rng = useRef(rngFrom(Date.now() + 3));
  const [round, setRound] = useState(0);
  const [task, setTask] = useState<BlindTask>(() => blindTask(rng.current));
  const [shown, setShown] = useState(0);
  const [answered, setAnswered] = useState<null | boolean>(null);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const [isBest, setIsBest] = useState(false);
  const ready = shown >= task.sans.length;

  useEffect(() => {
    if (shown >= task.sans.length) return;
    const t = setTimeout(() => setShown(shown + 1), 1100);
    return () => clearTimeout(t);
  }, [shown, task]);

  function reply(sq: string | null) {
    if (!ready || answered !== null) return;
    const ok = sq === task.answer;
    setAnswered(ok);
    ok ? sound.correct() : sound.wrong();
    if (ok) setScore(score + 1);
  }
  function next() {
    if (round + 1 >= ROUNDS) {
      setOver(true);
      void onEnd(score).then(setIsBest);
      return;
    }
    setRound(round + 1);
    setTask(blindTask(rng.current));
    setShown(0);
    setAnswered(null);
  }
  function again() {
    setRound(0);
    setScore(0);
    setTask(blindTask(rng.current));
    setShown(0);
    setAnswered(null);
    setOver(false);
  }
  const sans = task.sans.slice(0, shown);
  return (
    <Shell title="Blindschach">
      {over ? (
        <Result score={score} best={best} isBest={isBest} again={again} />
      ) : (
        <div class="solver">
          <div class="solver-board">
            <Board fen={EMPTY} onSquare={reply} label="Leeres Brett für die Antwort" />
          </div>
          <div class="solver-panel">
            <div class="card">
              <p class="muted small">
                Runde {round + 1} von {ROUNDS}. Die Züge laufen nacheinander ein. Das Brett bleibt leer.
              </p>
              <p class="moves-text" aria-live="polite">
                {sans.map((s, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${s}` : s)).join(' ') || '…'}
              </p>
              {ready ? (
                <p>
                  <strong>Wo steht jetzt der {task.piece}?</strong> Tippe das Feld auf dem Brett an.
                </p>
              ) : (
                <p class="muted">Folge den Zügen ...</p>
              )}
              {ready && (
                <button onClick={() => reply(null)} disabled={answered !== null}>
                  Wurde geschlagen
                </button>
              )}
              {answered !== null && (
                <>
                  <p class={`solver-msg ${answered ? 'good' : 'bad'}`}>{answered ? 'Richtig.' : `Falsch. Richtig war ${task.answer ?? 'geschlagen'}.`}</p>
                  <button class="primary" onClick={next}>
                    {round + 1 >= ROUNDS ? 'Ergebnis' : 'Weiter'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </Shell>
  );
}
