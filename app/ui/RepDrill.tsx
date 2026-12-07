import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { destsOf, parseUci, turnOf } from '../../core/board';
import { nameFor, type OpeningIndex } from '../../core/openings';
import { checkMove, sanToMove } from '../../core/lesson';
import type { RepCard } from '../../core/repertoire';
import type { Grade } from '../../core/srs';
import { sound } from '../services/sound';
import { Board, type Arrow, type Mark } from './Board';

interface Props {
  card: RepCard;
  color: 'w' | 'b';
  index: OpeningIndex | null;
  /** Wird mit der Note aufgerufen, wenn der Zug geklärt ist (richtig oder aufgelöst). */
  onGraded: (grade: Grade) => void;
  next: () => void;
  nextLabel: string;
}

/** Eine Wiederholkarte: Stellung zeigen, Zug verlangen, bewerten. */
export function RepDrill({ card, color, index, onGraded, next, nextLabel }: Props) {
  const [fen, setFen] = useState(card.fen);
  const [msg, setMsg] = useState('');
  const [state, setState] = useState<'ask' | 'right' | 'wrong'>('ask');
  const [marks, setMarks] = useState<Mark[]>([]);
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [last, setLast] = useState<[string, string] | null>(null);
  const fails = useRef(0);
  const graded = useRef(false);
  const dests = useMemo(() => (state === 'ask' ? destsOf(fen) : undefined), [fen, state]);
  const opening = index ? nameFor(index, [...card.path, ...card.expected.slice(0, 1)]) : null;

  useEffect(() => {
    // Zug des Gegners davor kurz zeigen
    const prev = card.path[card.path.length - 1];
    if (!prev) return;
    // Letzten Zug nur als Markierung anzeigen: Stellung davor nachspielen
    try {
      let f = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
      for (let i = 0; i < card.path.length - 1; i++) f = sanToMove(f, card.path[i])!.fenAfter;
      const m = sanToMove(f, prev);
      if (m) setLast([m.from, m.to]);
    } catch {
      /* Markierung ist nur Zierde */
    }
  }, [card.id]);

  function grade(g: Grade) {
    if (graded.current) return;
    graded.current = true;
    onGraded(g);
  }

  function onMove(from: string, to: string, promotion?: string) {
    if (state !== 'ask') return;
    const res = checkMove(fen, from, to, promotion, card.expected);
    if (!res.legal) return;
    if (res.correct) {
      sound.move();
      setFen(res.fenAfter!);
      setLast([from, to]);
      setState('right');
      setMsg(fails.current === 0 ? 'Richtig.' : 'Richtig, aber nicht im ersten Anlauf.');
      grade(fails.current === 0 ? 4 : 3);
    } else {
      sound.wrong();
      fails.current += 1;
      setMarks([{ sq: to, kind: 'bad' }]);
      setTimeout(() => setMarks([]), 700);
      if (fails.current >= 2) {
        showAnswer();
      } else {
        setMsg('Das ist nicht der Repertoirezug. Versuch es noch einmal.');
      }
    }
  }

  function showAnswer() {
    const first = sanToMove(card.fen, card.expected[0]);
    if (first) setArrows([{ from: first.from, to: first.to, color: 'rgba(60,190,110,.9)' }]);
    setState('wrong');
    setMsg(`Im Repertoire: ${card.expected.join(' oder ')}.`);
    grade(1);
  }

  return (
    <div class="solver">
      <div class="solver-board">
        <Board fen={fen} orientation={color} dests={dests} lastMove={last} marks={marks} arrows={arrows} onMove={onMove} animateKey={fen} label="Repertoire" />
      </div>
      <div class="solver-panel">
        <div class="card lesson-text">
          <p class="muted small">{opening ? `${opening.eco} · ${opening.name}` : 'Eröffnung'}</p>
          <p>
            {turnOf(card.fen) === 'w' ? 'Weiß' : 'Schwarz'} am Zug. Welchen Zug spielst du laut Repertoire?
          </p>
          <p class="muted small">{card.lineNames.join(', ')}</p>
        </div>
        <p class={`solver-msg ${state === 'right' ? 'good' : state === 'wrong' || fails.current > 0 ? 'bad' : ''}`} role="status">
          {msg}
        </p>
        {state === 'ask' && (
          <button onClick={showAnswer} class="small">
            Zug zeigen
          </button>
        )}
        {state !== 'ask' && (
          <button class="primary" onClick={next} autofocus>
            {nextLabel}
          </button>
        )}
      </div>
    </div>
  );
}

export { parseUci };
