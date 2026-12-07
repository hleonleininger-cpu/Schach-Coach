import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { applyUci, destsOf, parseUci, uci } from '../../core/board';
import { PuzzleRun, type Puzzle } from '../../core/puzzle';
import { explainable, THEME_INFO, themeName } from '../../core/themes';
import { sound } from '../services/sound';
import { Board, type Arrow, type Mark } from './Board';

export interface SolverResult {
  ok: boolean; // erster Anlauf, fehlerfrei und ohne Hilfe
  mistakes: number;
  hints: number;
  ms: number;
}

interface Props {
  puzzle: Puzzle;
  /** Rush: Ein Fehler beendet die Aufgabe sofort, es gibt keine Hinweise. */
  strict?: boolean;
  onResult: (r: SolverResult) => void;
  onComplete: (solved: boolean, firstTry: boolean) => void;
  next?: { label: string; run: () => void };
  /** Zusätzlicher Inhalt oberhalb der Knöpfe, z. B. Wertung. */
  children?: ComponentChildren;
  showExplanation?: boolean;
}

type Phase = 'intro' | 'solving' | 'solved' | 'revealed';

function playSound(r: { capture: boolean; check: boolean } | null): void {
  if (!r) return;
  (r.check ? sound.check : r.capture ? sound.capture : sound.move)();
}

export function PuzzleSolver({ puzzle, strict, onResult, onComplete, next, children, showExplanation = true }: Props) {
  const run = useMemo(() => new PuzzleRun(puzzle), [puzzle]);
  const [fen, setFen] = useState(puzzle.prevFen ?? puzzle.fen);
  const [last, setLast] = useState<[string, string] | null>(null);
  const [phase, setPhase] = useState<Phase>(puzzle.setupMove ? 'intro' : 'solving');
  const [marks, setMarks] = useState<Mark[]>([]);
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [msg, setMsg] = useState('');
  const [failed, setFailed] = useState(false);
  const reported = useRef(false);
  const startedAt = useRef(Date.now());
  const timers = useRef<number[]>([]);
  const color = run.solverColor;

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Einleitungszug des Gegners
  useEffect(() => {
    startedAt.current = Date.now();
    if (!puzzle.setupMove) {
      setMsg(color === 'w' ? 'Du spielst Weiß. Finde den besten Zug.' : 'Du spielst Schwarz. Finde den besten Zug.');
      return;
    }
    const t = window.setTimeout(() => {
      const m = parseUci(puzzle.setupMove!);
      setFen(puzzle.fen);
      setLast([m.from, m.to]);
      sound.move();
      setPhase('solving');
      setMsg(color === 'w' ? 'Du spielst Weiß. Finde den besten Zug.' : 'Du spielst Schwarz. Finde den besten Zug.');
    }, 550);
    return () => clearTimeout(t);
  }, [puzzle]);

  function report(ok: boolean): void {
    if (reported.current) return;
    reported.current = true;
    onResult({ ok, mistakes: run.mistakes, hints: run.hintsUsed, ms: Date.now() - startedAt.current });
  }

  function finish(solved: boolean): void {
    setPhase(solved ? 'solved' : 'revealed');
    onComplete(solved, !failed && run.mistakes === 0 && run.hintsUsed === 0);
  }

  function onMove(from: string, to: string, promotion?: string) {
    if (phase !== 'solving') return;
    const u = uci(from, to, promotion);
    const before = fen;
    const expected = run.remaining()[0];
    const res = run.tryMove(u);
    setMarks([]);
    setArrows([]);
    if (res.status === 'wrong') {
      sound.wrong();
      setFailed(true);
      report(false);
      setMarks([{ sq: to, kind: 'bad' }]);
      if (strict) {
        setPhase('revealed');
        setArrows([{ from: expected.slice(0, 2), to: expected.slice(2, 4), color: 'rgba(60,190,110,.9)' }]);
        setMsg('Falsch.');
        later(() => onComplete(false, false), 900);
      } else {
        setMsg('Das ist nicht der richtige Zug. Versuch es noch einmal.');
        later(() => setMarks([]), 700);
      }
      return;
    }
    const mine = applyUci(before, u);
    if (!mine) return;
    setFen(mine.fen);
    setLast([from, to]);
    playSound(mine);
    if (res.reply) {
      const reply = res.reply;
      later(() => {
        const m = parseUci(reply);
        const r = applyUci(mine.fen, reply);
        setFen(run.fen);
        setLast([m.from, m.to]);
        playSound(r);
        setMsg('Richtig. Weiter.');
        if (res.solved) afterSolved();
      }, 380);
    } else {
      setMsg('Richtig.');
      afterSolved();
    }
  }

  function afterSolved() {
    const clean = !failed && run.mistakes === 0 && run.hintsUsed === 0;
    report(clean);
    sound.correct();
    setMarks([]);
    setMsg(clean ? 'Gelöst. Sauber, ohne Fehler und Hilfe.' : 'Gelöst, aber nicht im ersten Anlauf.');
    finish(true);
  }

  function hint() {
    if (phase !== 'solving' || strict) return;
    report(false);
    setFailed(true);
    if (run.hintsUsed === 0) {
      const sq = run.hintSquare();
      if (sq) setMarks([{ sq, kind: 'hint' }]);
      setMsg('Diese Figur musst du bewegen. Ein weiterer Klick zeigt den Zug.');
    } else {
      const m = run.hintMove();
      if (m) setArrows([{ from: m.slice(0, 2), to: m.slice(2, 4) }]);
      setMsg('Mit Hinweis zählt die Aufgabe nicht als gelöst.');
    }
  }

  function reveal() {
    if (phase !== 'solving') return;
    report(false);
    setFailed(true);
    setPhase('revealed');
    setMarks([]);
    const moves = run.remaining();
    let cur = fen;
    setMsg('So geht die Lösung:');
    moves.forEach((m, i) => {
      later(() => {
        const r = applyUci(cur, m);
        if (!r) return;
        cur = r.fen;
        setFen(r.fen);
        const p = parseUci(m);
        setLast([p.from, p.to]);
        playSound(r);
        if (i === moves.length - 1) onComplete(false, false);
      }, 500 + i * 900);
    });
  }

  const dests = useMemo(() => (phase === 'solving' ? destsOf(fen) : undefined), [fen, phase]);
  const done = phase === 'solved' || phase === 'revealed';
  const themeIds = explainable(puzzle.themes);

  return (
    <div class="solver" data-puzzle-id={puzzle.id} data-themes={puzzle.themes.join(" ")} data-phase={phase}>
      <div class="solver-board">
        <Board fen={fen} orientation={color} dests={dests} lastMove={last} marks={marks} arrows={arrows} onMove={onMove} animateKey={fen} label="Aufgabe" />
      </div>
      <div class="solver-panel">
        {children}
        <p class={`solver-msg ${phase === 'solved' ? 'good' : failed && !done ? 'bad' : ''}`} role="status">
          {msg}
        </p>
        {!done && !strict && (
          <div class="row wrap">
            <button onClick={hint} disabled={phase !== 'solving'}>
              Hinweis
            </button>
            <button onClick={reveal} disabled={phase !== 'solving'}>
              Lösung zeigen
            </button>
          </div>
        )}
        {done && showExplanation && (
          <div class="explain">
            <div class="muted small">Wertung der Aufgabe: {puzzle.rating}</div>
            {themeIds.slice(0, 3).map((t) => (
              <div key={t} class="theme-note">
                <strong>{themeName(t)}</strong>
                {THEME_INFO[t]?.text && <p>{THEME_INFO[t].text}</p>}
              </div>
            ))}
            <a class="small" href={`https://lichess.org/training/${puzzle.id}`} target="_blank" rel="noopener noreferrer">
              Aufgabe auf Lichess ansehen
            </a>
          </div>
        )}
        {done && next && (
          <button class="primary" onClick={next.run} autofocus>
            {next.label}
          </button>
        )}
      </div>
    </div>
  );
}
