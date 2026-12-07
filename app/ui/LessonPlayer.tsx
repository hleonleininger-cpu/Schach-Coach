import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { destsOf, turnOf, type Color } from '../../core/board';
import { checkMove, sanToMove, starsFor, type ArrowDef, type Lesson, type Step } from '../../core/lesson';
import { sound } from '../services/sound';
import { Board, type Arrow, type Mark } from './Board';

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const COLORS: Record<string, string | undefined> = { g: 'rgba(60,190,110,.9)', r: 'rgba(225,70,70,.85)', b: undefined };

function toArrows(list?: ArrowDef[]): Arrow[] {
  return (list ?? []).map((a) => ({ from: a[0], to: a[1], color: COLORS[a[2] ?? 'b'] }));
}
function toMarks(list?: string[]): Mark[] {
  return (list ?? []).map((sq) => ({ sq, kind: 'hint' as const }));
}

export interface LessonResult {
  stars: 1 | 2 | 3;
  mistakes: number;
  hints: number;
}

interface Props {
  lesson: Lesson;
  onFinish: (r: LessonResult) => void;
  onExit: () => void;
}

export function LessonPlayer({ lesson, onFinish, onExit }: Props) {
  const [idx, setIdx] = useState(0);
  const step = lesson.steps[idx];
  const mistakes = useRef(0);
  const hints = useRef(0);

  function next() {
    if (idx + 1 >= lesson.steps.length) onFinish({ stars: starsFor(mistakes.current, hints.current), mistakes: mistakes.current, hints: hints.current });
    else setIdx(idx + 1);
  }

  return (
    <section class="page wide">
      <div class="row between">
        <h1>{lesson.title}</h1>
        <button onClick={onExit} class="small">
          Beenden
        </button>
      </div>
      <div class="dots" aria-label={`Schritt ${idx + 1} von ${lesson.steps.length}`}>
        {lesson.steps.map((_, i) => (
          <span key={i} class={i < idx ? 'dot done' : i === idx ? 'dot now' : 'dot'} />
        ))}
      </div>
      <StepView key={`${lesson.id}-${idx}`} step={step} last={idx + 1 >= lesson.steps.length} next={next} onMistake={() => (mistakes.current += 1)} onHint={() => (hints.current += 1)} />
    </section>
  );
}

function StepView({ step, last, next, onMistake, onHint }: { step: Step; last: boolean; next: () => void; onMistake: () => void; onHint: () => void }) {
  if (step.t === 'info') return <InfoView step={step} last={last} next={next} />;
  if (step.t === 'quiz') return <QuizView step={step} last={last} next={next} onMistake={onMistake} />;
  return <MoveView step={step} last={last} next={next} onMistake={onMistake} onHint={onHint} />;
}

function InfoView({ step, last, next }: { step: Extract<Step, { t: 'info' }>; last: boolean; next: () => void }) {
  const fen = step.fen ?? START;
  const orient: Color = step.flip ? 'b' : 'w';
  return (
    <div class={step.fen ? 'solver' : 'solver single'}>
      {step.fen && (
        <div class="solver-board">
          <Board fen={fen} orientation={orient} arrows={toArrows(step.arrows)} marks={toMarks(step.marks)} label="Lektionsbrett" />
        </div>
      )}
      <div class="solver-panel">
        <div class="card lesson-text">
          {step.title && <h2>{step.title}</h2>}
          <p>{step.text}</p>
        </div>
        <button class="primary" onClick={next} autofocus>
          {last ? 'Fertig' : 'Weiter'}
        </button>
      </div>
    </div>
  );
}

function QuizView({ step, last, next, onMistake }: { step: Extract<Step, { t: 'quiz' }>; last: boolean; next: () => void; onMistake: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [wrong, setWrong] = useState<number[]>([]);
  const solved = picked === step.answer;
  function pick(i: number) {
    if (solved) return;
    if (i === step.answer) {
      sound.correct();
      setPicked(i);
    } else {
      sound.wrong();
      onMistake();
      setWrong([...wrong, i]);
    }
  }
  return (
    <div class={step.fen ? 'solver' : 'solver single'}>
      {step.fen && (
        <div class="solver-board">
          <Board fen={step.fen} orientation={step.flip ? 'b' : turnOf(step.fen)} arrows={toArrows(step.arrows)} marks={toMarks(step.marks)} label="Lektionsbrett" />
        </div>
      )}
      <div class="solver-panel">
        <div class="card lesson-text">
          <p>
            <strong>{step.q}</strong>
          </p>
          <div class="options">
            {step.options.map((o, i) => (
              <button key={i} class={`option ${solved && i === step.answer ? 'good' : wrong.includes(i) ? 'bad' : ''}`} disabled={wrong.includes(i) || solved} onClick={() => pick(i)}>
                {o}
              </button>
            ))}
          </div>
        </div>
        {wrong.length > 0 && !solved && <p class="solver-msg bad">Nicht ganz. Versuch es noch einmal.</p>}
        {solved && (
          <>
            <p class="solver-msg good">Richtig. {step.why}</p>
            <button class="primary" onClick={next} autofocus>
              {last ? 'Fertig' : 'Weiter'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function MoveView({ step, last, next, onMistake, onHint }: { step: Extract<Step, { t: 'move' | 'line' }>; last: boolean; next: () => void; onMistake: () => void; onHint: () => void }) {
  const isLine = step.t === 'line';
  const [fen, setFen] = useState(step.fen);
  const [pos, setPos] = useState(0); // Index des nächsten eigenen Zugs in moves (nur bei line)
  const [lastMove, setLastMove] = useState<[string, string] | null>(null);
  const [msg, setMsg] = useState('');
  const [bad, setBad] = useState(false);
  const [done, setDone] = useState(false);
  const [fails, setFails] = useState(0);
  const [hintLevel, setHintLevel] = useState(0);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [arrows, setArrows] = useState<Arrow[]>(toArrows(step.arrows));
  const timers = useRef<number[]>([]);
  const color: Color = step.flip ? 'b' : turnOf(step.fen);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const accepted = useMemo(() => (isLine ? [(step as Extract<Step, { t: 'line' }>).moves[0]] : (step as Extract<Step, { t: 'move' }>).ok), [step]);
  const dests = useMemo(() => (done ? undefined : destsOf(fen)), [fen, done]);

  function expectedNow(): string[] {
    return isLine ? [(step as Extract<Step, { t: 'line' }>).moves[pos]] : accepted;
  }

  function onMove(from: string, to: string, promotion?: string) {
    if (done) return;
    const res = checkMove(fen, from, to, promotion, expectedNow());
    if (!res.legal) return;
    setMarks([]);
    if (!res.correct) {
      sound.wrong();
      onMistake();
      setBad(true);
      setFails(fails + 1);
      const wrong = step.t === 'move' ? step.wrong : undefined;
      const special = wrong && res.san ? wrong[Object.keys(wrong).find((k) => k.replace(/[+#]/g, '') === res.san!.replace(/[+#]/g, '')) ?? ''] : undefined;
      setMsg(special ?? 'Das ist es nicht. Schau noch einmal genau hin.');
      // Stellung bleibt, der Zug wird zurückgenommen (fen ändert sich nicht)
      setMarks([{ sq: to, kind: 'bad' }]);
      timers.current.push(window.setTimeout(() => setMarks([]), 700));
      return;
    }
    sound.move();
    setBad(false);
    setArrows([]);
    setFen(res.fenAfter!);
    setLastMove([from, to]);
    if (!isLine) {
      setDone(true);
      setMsg((step as Extract<Step, { t: 'move' }>).done ?? 'Richtig.');
      sound.correct();
      return;
    }
    const moves = (step as Extract<Step, { t: 'line' }>).moves;
    const replyIdx = pos + 1;
    if (replyIdx >= moves.length) {
      setDone(true);
      setMsg((step as Extract<Step, { t: 'line' }>).done ?? 'Richtig.');
      sound.correct();
      return;
    }
    setMsg('Richtig. Weiter.');
    timers.current.push(
      window.setTimeout(() => {
        const r = sanToMove(res.fenAfter!, moves[replyIdx]);
        if (!r) return;
        setFen(r.fenAfter);
        setLastMove([r.from, r.to]);
        sound.move();
        setPos(replyIdx + 1);
        if (replyIdx + 1 >= moves.length) {
          // Letzter Eintrag war eine Antwort: kann nicht vorkommen (ungerade Länge), Sicherheitsnetz.
          setDone(true);
        }
      }, 420),
    );
  }

  function hint() {
    onHint();
    const m = sanToMove(fen, expectedNow()[0]);
    if (!m) return;
    if (hintLevel === 0) {
      setMarks([{ sq: m.from, kind: 'hint' }]);
      setMsg(step.hint ?? 'Diese Figur musst du ziehen. Ein weiterer Klick zeigt den Zug.');
    } else {
      setArrows([{ from: m.from, to: m.to }]);
      setMsg('So geht der Zug. Mit Hinweis zählt der Schritt nicht ganz.');
    }
    setHintLevel(hintLevel + 1);
  }

  return (
    <div class="solver">
      <div class="solver-board">
        <Board fen={fen} orientation={color} dests={dests} lastMove={lastMove} marks={[...toMarks(step.marks), ...marks]} arrows={arrows} onMove={onMove} animateKey={fen} label="Lektionsbrett" />
      </div>
      <div class="solver-panel">
        <div class="card lesson-text">
          <p>{step.text}</p>
        </div>
        <p class={`solver-msg ${done ? 'good' : bad ? 'bad' : ''}`} role="status">
          {msg}
        </p>
        {!done && (
          <div class="row wrap">
            <button onClick={hint} disabled={hintLevel >= 2}>
              Hinweis
            </button>
          </div>
        )}
        {done && (
          <button class="primary" onClick={next} autofocus>
            {last ? 'Fertig' : 'Weiter'}
          </button>
        )}
        {fails >= 3 && !done && hintLevel < 2 && <p class="small muted">Tipp: Der Hinweis zeigt dir erst die Figur, dann den Zug.</p>}
      </div>
    </div>
  );
}
