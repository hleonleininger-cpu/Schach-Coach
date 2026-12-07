import { Chess } from 'chess.js';
import { useMemo, useRef, useState } from 'preact/hooks';
import { destsOf } from '../../core/board';
import { winPercent } from '../../core/engine';
import type { Grade } from '../../core/srs';
import { getEngine } from '../services/engine';
import { sound } from '../services/sound';
import { Board, type Arrow, type Mark } from './Board';

export interface DrillItem {
  fen: string;
  color: 'w' | 'b';
  bestUci: string;
  bestSan: string;
  playedSan: string;
  /** Gewinnchance des Spielers vor dem Zug in Prozent. */
  winBefore: number;
  notes: string[];
}

interface Props {
  item: DrillItem;
  onDone: (grade: Grade) => void;
  next: () => void;
  nextLabel: string;
}

/** Eigene Fehlerstellung noch einmal lösen. Ein anderer Zug zählt, wenn die Engine ihn fast so gut findet. */
export function MistakeDrill({ item, onDone, next, nextLabel }: Props) {
  const [state, setState] = useState<'ask' | 'busy' | 'right' | 'gave'>('ask');
  const [fen, setFen] = useState(item.fen);
  const [msg, setMsg] = useState('');
  const [marks, setMarks] = useState<Mark[]>([]);
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [last, setLast] = useState<[string, string] | null>(null);
  const fails = useRef(0);
  const graded = useRef(false);
  const dests = useMemo(() => (state === 'ask' ? destsOf(fen) : undefined), [fen, state]);

  function finish(grade: Grade) {
    if (graded.current) return;
    graded.current = true;
    onDone(grade);
  }

  async function onMove(from: string, to: string, promotion?: string) {
    if (state !== 'ask') return;
    const c = new Chess(item.fen);
    let m;
    try {
      m = c.move({ from, to, promotion });
    } catch {
      return;
    }
    const uci = from + to + (promotion ?? '');
    if (uci === item.bestUci) return solved(c.fen(), [from, to], 'Das ist der beste Zug.');
    setState('busy');
    setMsg('Prüfe deinen Zug ...');
    let winAfter = 0;
    if (c.isCheckmate()) winAfter = 100;
    else if (c.isDraw()) winAfter = 50;
    else {
      try {
        const e = await getEngine();
        await e.setMultiPV(1);
        const lines = await e.analyze(c.fen(), { depth: 12, multipv: 1 });
        const w = lines[0] ? winPercent(lines[0]) : 50;
        winAfter = item.color === 'w' ? w : 100 - w;
      } catch {
        winAfter = 0;
      }
    }
    if (item.winBefore - winAfter < 8) return solved(c.fen(), [from, to], `${m.san} ist ebenfalls stark. Die Engine sieht kaum einen Unterschied.`);
    fails.current += 1;
    sound.wrong();
    setMarks([{ sq: to, kind: 'bad' }]);
    setTimeout(() => setMarks([]), 700);
    if (fails.current >= 2) {
      reveal();
      return;
    }
    setState('ask');
    setMsg(`${m.san} verliert deutlich an Wert. Versuch es noch einmal.`);
  }

  function solved(fenAfter: string, mv: [string, string], text: string) {
    sound.correct();
    setFen(fenAfter);
    setLast(mv);
    setState('right');
    setMsg(text);
    finish(fails.current === 0 ? 4 : 3);
  }

  function reveal() {
    setState('gave');
    setArrows([{ from: item.bestUci.slice(0, 2), to: item.bestUci.slice(2, 4) }]);
    setMsg(`Gesucht war ${item.bestSan}.`);
    finish(1);
  }

  return (
    <div class="solver">
      <div class="solver-board">
        <Board fen={fen} orientation={item.color} dests={dests} lastMove={last} marks={marks} arrows={arrows} onMove={(f, t, p) => void onMove(f, t, p)} animateKey={fen} label="Fehlerstellung" />
      </div>
      <div class="solver-panel">
        <div class="card lesson-text">
          <p>
            In deiner Partie hast du hier <strong>{item.playedSan}</strong> gespielt. Das war ein Fehler. Finde einen besseren Zug.
          </p>
        </div>
        <p class={`solver-msg ${state === 'right' ? 'good' : state === 'gave' ? 'bad' : ''}`} role="status">
          {msg}
        </p>
        {(state === 'right' || state === 'gave') && item.notes.length > 0 && (
          <div class="card small">
            {item.notes.map((n, i) => (
              <p key={i}>{n}</p>
            ))}
          </div>
        )}
        {state === 'ask' && (
          <div class="row wrap">
            <button onClick={reveal}>Lösung zeigen</button>
          </div>
        )}
        {(state === 'right' || state === 'gave') && (
          <button class="primary" onClick={next} autofocus>
            {nextLabel}
          </button>
        )}
      </div>
    </div>
  );
}

