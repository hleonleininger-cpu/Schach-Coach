import { Chess } from 'chess.js';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { applyUci, destsOf, uci } from '../../../core/board';
import { formatEval, winPercent, type Line } from '../../../core/engine';
import { pvToSan } from '../../../core/position';
import { getEngine } from '../../services/engine';
import { sound } from '../../services/sound';
import { Board } from '../../ui/Board';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

interface Ply {
  fen: string;
  san: string;
  move: [string, string];
}

export function Brett() {
  const [start, setStart] = useState(START_FEN);
  const [plies, setPlies] = useState<Ply[]>([]);
  const [cursor, setCursor] = useState(0); // 0 = Ausgangsstellung, n = nach n Zügen
  const [flipped, setFlipped] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [engineOn, setEngineOn] = useState(false);
  const [engineMsg, setEngineMsg] = useState('');
  const [fenInput, setFenInput] = useState('');
  const runId = useRef(0);

  const fen = cursor === 0 ? start : plies[cursor - 1].fen;
  const last = cursor === 0 ? null : plies[cursor - 1].move;
  const dests = useMemo(() => destsOf(fen), [fen]);
  const status = useMemo(() => {
    try {
      const c = new Chess(fen);
      if (c.isCheckmate()) return c.turn() === 'w' ? 'Schwarz gewinnt durch Matt.' : 'Weiß gewinnt durch Matt.';
      if (c.isStalemate()) return 'Patt.';
      if (c.isDraw()) return 'Remis.';
      return c.turn() === 'w' ? 'Weiß ist am Zug.' : 'Schwarz ist am Zug.';
    } catch {
      return '';
    }
  }, [fen]);

  function play(from: string, to: string, promotion?: string) {
    const r = applyUci(fen, uci(from, to, promotion));
    if (!r) return;
    (r.check ? sound.check : r.capture ? sound.capture : sound.move)();
    setPlies([...plies.slice(0, cursor), { fen: r.fen, san: r.san, move: [from, to] }]);
    setCursor(cursor + 1);
  }

  useEffect(() => {
    if (!engineOn) {
      setLines([]);
      return;
    }
    const id = ++runId.current;
    setEngineMsg('Engine startet ...');
    let cancelled = false;
    (async () => {
      try {
        const e = await getEngine();
        if (cancelled) return;
        setEngineMsg('');
        await e.analyze(fen, {
          depth: 16,
          multipv: 3,
          onUpdate: (ls) => {
            if (!cancelled && id === runId.current) setLines(ls);
          },
        });
      } catch (err) {
        if (!cancelled) setEngineMsg(err instanceof Error ? err.message : String(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [engineOn, fen]);

  function loadFen() {
    const f = fenInput.trim();
    try {
      new Chess(f);
    } catch {
      setEngineMsg('Diese FEN ist ungültig.');
      return;
    }
    setPlies([]);
    setCursor(0);
    setStart(f);
    setEngineMsg('');
  }

  const top = lines[0];
  const white = top ? winPercent(top) : 50;
  const arrows = top?.pv[0] ? [{ from: top.pv[0].slice(0, 2), to: top.pv[0].slice(2, 4) }] : [];

  return (
    <section class="page wide">
      <h1>Analyse-Brett</h1>
      <div class="split">
        <div class="board-col">
          <div class="board-wrap">
            <div class="evalbar" title={top ? formatEval(top) : ''}>
              <div class="evalfill" style={{ height: `${white}%` }} />
            </div>
            <Board fen={fen} orientation={flipped ? 'b' : 'w'} dests={dests} lastMove={last} arrows={engineOn ? arrows : []} onMove={play} animateKey={cursor} />
          </div>
          <p class="status">{status}</p>
          <div class="row wrap">
            <button onClick={() => setCursor(0)} disabled={cursor === 0} aria-label="Zum Anfang">⏮</button>
            <button onClick={() => setCursor(Math.max(0, cursor - 1))} disabled={cursor === 0} aria-label="Zurück">◀</button>
            <button onClick={() => setCursor(Math.min(plies.length, cursor + 1))} disabled={cursor >= plies.length} aria-label="Vor">▶</button>
            <button onClick={() => setCursor(plies.length)} disabled={cursor >= plies.length} aria-label="Zum Ende">⏭</button>
            <button onClick={() => setFlipped(!flipped)}>Drehen</button>
            <button
              onClick={() => {
                setPlies([]);
                setCursor(0);
              }}
            >
              Neu
            </button>
          </div>
        </div>
        <div class="side-col">
          <div class="card">
            <label class="check">
              <input type="checkbox" checked={engineOn} onChange={(e) => setEngineOn((e.target as HTMLInputElement).checked)} /> Engine einschalten (Stockfish)
            </label>
            {engineMsg && <p class="muted small">{engineMsg}</p>}
            {engineOn && lines.length > 0 && (
              <ol class="lines">
                {lines.map((l) => (
                  <li key={l.multipv}>
                    <strong>{formatEval(l)}</strong> <span class="muted">{pvToSan(fen, l.pv, 6).join(' ')}</span>
                  </li>
                ))}
              </ol>
            )}
            {engineOn && <p class="muted small">Tiefe {lines[0]?.depth ?? 0}</p>}
          </div>
          <div class="card">
            <h2>Züge</h2>
            <div class="moves">
              {plies.length === 0 && <span class="muted">Zieh eine Figur, um zu beginnen.</span>}
              {plies.map((p, i) => (
                <button key={i} class={`chip ${i + 1 === cursor ? 'on' : ''}`} onClick={() => setCursor(i + 1)}>
                  {i % 2 === 0 ? `${i / 2 + 1}. ` : ''}
                  {p.san}
                </button>
              ))}
            </div>
          </div>
          <div class="card">
            <label>
              Stellung laden (FEN)
              <input value={fenInput} onInput={(e) => setFenInput((e.target as HTMLInputElement).value)} placeholder="FEN einfügen" spellcheck={false} />
            </label>
            <button onClick={loadFen}>Laden</button>
          </div>
        </div>
      </div>
    </section>
  );
}
