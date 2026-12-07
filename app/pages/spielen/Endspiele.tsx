import { Chess } from 'chess.js';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ENDGAMES } from '../../../content/endgames';
import { destsOf } from '../../../core/board';
import { levelById } from '../../../core/bot';
import { judge, type Endgame, type Verdict } from '../../../core/endgame';
import { addActivity, kvGet, kvSet } from '../../services/db';
import { botMove } from '../../services/bot';
import { getEngine } from '../../services/engine';
import { sound } from '../../services/sound';
import { Board, type Arrow } from '../../ui/Board';

type Done = Record<string, { at: number }>;
const KEY = 'endgames';
const LEVEL_NAME = { 1: 'Leicht', 2: 'Mittel', 3: 'Schwer' } as const;

export function Endspiele({ id }: { id?: string }) {
  const [done, setDone] = useState<Done | null>(null);
  useEffect(() => {
    void kvGet<Done>(KEY, {}).then(setDone);
  }, [id]);
  const game = ENDGAMES.find((g) => g.id === id);
  if (game) return <EndgamePlay key={game.id} game={game} onDone={async () => {
    const all = await kvGet<Done>(KEY, {});
    if (!all[game.id]) {
      all[game.id] = { at: Date.now() };
      await kvSet(KEY, all);
      await addActivity({ xp: 15 });
    }
  }} />;
  return (
    <section class="page">
      <div class="row between">
        <h1>Endspiele</h1>
        <a href="#/spielen" class="small">
          Zurück
        </a>
      </div>
      <p class="muted">Du spielst gegen die Engine in voller Stärke. Löse die Aufgabe: gewinnen oder Remis halten.</p>
      {([1, 2, 3] as const).map((lv) => (
        <div class="card" key={lv}>
          <h2>{LEVEL_NAME[lv]}</h2>
          <ul class="list">
            {ENDGAMES.filter((g) => g.level === lv).map((g) => (
              <li key={g.id} class="row between">
                <span>
                  {done?.[g.id] ? '✓ ' : ''}
                  {g.title} <span class="muted small">{g.goal === 'win' ? 'Gewinnen' : 'Remis halten'}</span>
                </span>
                <a class="button" href={`#/spielen/endspiele/${g.id}`}>
                  Üben
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

function EndgamePlay({ game, onDone }: { game: Endgame; onDone: () => Promise<void> }) {
  const color = game.fen.split(' ')[1] === 'b' ? 'b' : 'w';
  const chess = useRef(new Chess(game.fen));
  const [fen, setFen] = useState(game.fen);
  const [last, setLast] = useState<[string, string] | null>(null);
  const [busy, setBusy] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [msg, setMsg] = useState('');
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [showIdea, setShowIdea] = useState(false);
  const [run, setRun] = useState(0);
  const myMoves = useRef(0);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  const dests = useMemo(() => (!busy && !verdict ? destsOf(fen) : undefined), [fen, busy, verdict]);

  function reset() {
    chess.current = new Chess(game.fen);
    myMoves.current = 0;
    setFen(game.fen);
    setLast(null);
    setVerdict(null);
    setMsg('');
    setArrows([]);
    setBusy(false);
    setRun(run + 1);
  }

  function finish(v: Verdict) {
    setVerdict(v);
    setMsg(v.kind === 'continue' ? '' : v.text);
    if (v.kind === 'success') {
      sound.done();
      void onDone();
    } else sound.wrong();
  }

  async function onMove(from: string, to: string, promotion?: string) {
    if (busy || verdict) return;
    let m;
    try {
      m = chess.current.move({ from, to, promotion });
    } catch {
      return;
    }
    (chess.current.inCheck() ? sound.check : m.captured ? sound.capture : sound.move)();
    setFen(chess.current.fen());
    setLast([from, to]);
    setArrows([]);
    setMsg('');
    myMoves.current += 1;
    setBusy(true);
    try {
      let cp: number | undefined;
      let mate: number | undefined;
      if (!chess.current.isGameOver()) {
        const e = await getEngine();
        const ls = await e.analyze(chess.current.fen(), { depth: 12, multipv: 1 });
        cp = ls[0]?.cp;
        mate = ls[0]?.mate;
      }
      const v = judge({ game, color, chess: chess.current, myMoves: myMoves.current, promoted: !!m.promotion, cp, mate });
      if (v.kind !== 'continue') {
        finish(v);
        return;
      }
      const uci = await botMove(chess.current.fen(), { ...levelById('max-engine'), depth: 12 });
      if (!alive.current) return;
      const om = chess.current.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      setFen(chess.current.fen());
      setLast([om.from, om.to]);
      (chess.current.inCheck() ? sound.check : om.captured ? sound.capture : sound.move)();
      if (chess.current.isGameOver()) {
        if (chess.current.isCheckmate()) finish({ kind: 'fail', text: 'Matt gegen dich.' });
        else finish(game.goal === 'draw' ? { kind: 'success', text: 'Remis. Das war das Ziel.' } : { kind: 'fail', text: 'Remis. Der Gewinn ist weg.' });
      }
    } catch (err) {
      setMsg('Die Engine antwortet nicht: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  async function hint() {
    setMsg('Denke nach ...');
    try {
      const e = await getEngine();
      const ls = await e.analyze(chess.current.fen(), { depth: 14, multipv: 1 });
      const pv = ls[0]?.pv[0];
      if (pv) {
        setArrows([{ from: pv.slice(0, 2), to: pv.slice(2, 4) }]);
        setMsg('Der Pfeil zeigt den besten Zug.');
      }
    } catch {
      setMsg('Hinweis nicht möglich.');
    }
  }

  return (
    <section class="page wide">
      <div class="row between">
        <h1>{game.title}</h1>
        <a href="#/spielen/endspiele" class="small">
          Alle Endspiele
        </a>
      </div>
      <div class="solver">
        <div class="solver-board">
          <Board key={run} fen={fen} orientation={color} dests={dests} lastMove={last} arrows={arrows} onMove={(f, t, p) => void onMove(f, t, p)} animateKey={fen} label="Endspielbrett" />
        </div>
        <div class="solver-panel">
          <div class="card lesson-text">
            <p>
              <strong>{game.goal === 'win' ? 'Ziel: Gewinnen' : 'Ziel: Remis halten'}.</strong> {game.task}
            </p>
            <p class="muted small">Du spielst {color === 'w' ? 'Weiß' : 'Schwarz'}.</p>
          </div>
          <p class={`solver-msg ${verdict?.kind === 'success' ? 'good' : verdict?.kind === 'fail' ? 'bad' : ''}`} role="status">
            {busy && !verdict ? 'Der Gegner antwortet ...' : msg}
          </p>
          <div class="row wrap">
            {!verdict && (
              <button onClick={() => void hint()} disabled={busy}>
                Hinweis
              </button>
            )}
            <button onClick={reset}>{verdict ? 'Noch einmal' : 'Neu starten'}</button>
            <button onClick={() => setShowIdea(!showIdea)}>{showIdea ? 'Idee verbergen' : 'Idee zeigen'}</button>
          </div>
          {showIdea && (
            <div class="card small">
              <p>{game.idea}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
