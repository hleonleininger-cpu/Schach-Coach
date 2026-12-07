import { Chess } from 'chess.js';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { applyUci, destsOf } from '../../../core/board';
import { formatEval, winPercent, type Line } from '../../../core/engine';
import { addMove, deleteBranch, loadText, mainLine, newTree, pathTo, plyLabel, promote, toPgn, type Tree } from '../../../core/movetree';
import { fetchCloud, fetchTablebase, pieceCount, resultText, tablebaseText, type Tablebase } from '../../../core/online';
import { pvToSan } from '../../../core/position';
import { getEngine } from '../../services/engine';
import { sound } from '../../services/sound';
import { Board } from '../../ui/Board';

function MoveChip({ tree, id, ply, force, cur, onPick }: { tree: Tree; id: number; ply: number; force: boolean; cur: number; onPick: (id: number) => void }) {
  const n = tree.nodes[id];
  return (
    <button class={`chip ${id === cur ? 'on' : ''}`} onClick={() => onPick(id)} data-node={id}>
      {plyLabel(tree.start, ply, force)}
      {n.san}
    </button>
  );
}

/** Zugliste mit eingerückten Varianten. */
function Seq({ tree, parent, ply, force, cur, onPick }: { tree: Tree; parent: number; ply: number; force: boolean; cur: number; onPick: (id: number) => void }) {
  const kids = tree.nodes[parent].children;
  if (!kids.length) return null;
  const main = kids[0];
  return (
    <>
      <MoveChip tree={tree} id={main} ply={ply} force={force} cur={cur} onPick={onPick} />
      {kids.slice(1).map((alt) => (
        <span class="variation" key={alt}>
          (<MoveChip tree={tree} id={alt} ply={ply} force={true} cur={cur} onPick={onPick} />
          <Seq tree={tree} parent={alt} ply={ply + 1} force={false} cur={cur} onPick={onPick} />)
        </span>
      ))}
      <Seq tree={tree} parent={main} ply={ply + 1} force={kids.length > 1} cur={cur} onPick={onPick} />
    </>
  );
}

export function Brett() {
  const [tree, setTree] = useState<Tree>(() => newTree());
  const [cur, setCur] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [drawMode, setDrawMode] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [engineOn, setEngineOn] = useState(false);
  const [engineMsg, setEngineMsg] = useState('');
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [tb, setTb] = useState<Tablebase | null>(null);
  const [cloud, setCloud] = useState<Line[] | 'none' | null>(null);
  const [netMsg, setNetMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const runId = useRef(0);

  const node = tree.nodes[cur];
  const fen = node.fen;
  const prev = node.parent === null ? null : tree.nodes[node.parent];
  const last: [string, string] | null = node.uci ? [node.uci.slice(0, 2), node.uci.slice(2, 4)] : null;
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
  const pieces = pieceCount(fen);

  // Ergebnisse der Online-Abfragen gelten nur für die Stellung, für die sie geholt wurden
  useEffect(() => {
    setTb(null);
    setCloud(null);
    setNetMsg('');
  }, [fen]);

  function play(from: string, to: string, promotion?: string) {
    const r = addMove(tree, cur, from, to, promotion);
    if (!r) return;
    const a = applyUci(fen, from + to + (promotion ?? ''));
    if (a) (a.check ? sound.check : a.capture ? sound.capture : sound.move)();
    setTree(r.tree);
    setCur(r.id);
  }

  function toStart() {
    setCur(0);
  }
  function back() {
    if (prev) setCur(prev.id);
  }
  function forward() {
    if (node.children.length) setCur(node.children[0]);
  }
  function toEnd() {
    let n = node;
    while (n.children.length) n = tree.nodes[n.children[0]];
    setCur(n.id);
  }

  useEffect(() => {
    function key(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT') return;
      if (e.key === 'ArrowLeft') back();
      else if (e.key === 'ArrowRight') forward();
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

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

  function load() {
    const r = loadText(text);
    if (!r.ok) {
      setMsg(r.error);
      return;
    }
    setTree(r.tree);
    setCur(0);
    setMsg(Object.keys(r.tree.nodes).length > 1 ? `${Object.keys(r.tree.nodes).length - 1} Züge geladen.` : 'Stellung geladen.');
  }

  async function copyPgn() {
    const pgn = toPgn(tree);
    setText(pgn);
    try {
      await navigator.clipboard.writeText(pgn);
      setMsg('PGN kopiert.');
    } catch {
      setMsg('Kopieren nicht möglich, das PGN steht im Feld und lässt sich dort markieren.');
    }
  }

  async function copyFen() {
    setText(fen);
    try {
      await navigator.clipboard.writeText(fen);
      setMsg('FEN kopiert.');
    } catch {
      setMsg('Kopieren nicht möglich, die FEN steht im Feld.');
    }
  }

  async function askTablebase() {
    setBusy(true);
    setNetMsg('');
    try {
      setTb(await fetchTablebase(fen));
    } catch (e) {
      setNetMsg(e instanceof TypeError ? 'Keine Verbindung. Die Tablebase braucht Internet.' : e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function askCloud() {
    setBusy(true);
    setNetMsg('');
    try {
      const r = await fetchCloud(fen);
      setCloud(r ?? 'none');
    } catch (e) {
      setNetMsg(e instanceof TypeError ? 'Keine Verbindung. Die Cloud-Bewertung braucht Internet.' : e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function removeBranch() {
    if (node.parent === null) return;
    const p = node.parent;
    setTree(deleteBranch(tree, cur));
    setCur(p);
  }

  const shown = engineOn ? lines : [];
  const top = lines[0];
  const white = top ? winPercent(top) : 50;
  const arrows = engineOn && top?.pv[0] ? [{ from: top.pv[0].slice(0, 2), to: top.pv[0].slice(2, 4) }] : [];
  const isMain = node.parent === null || pathTo(tree, cur).every((n, i) => mainLine(tree)[i]?.id === n.id);
  const total = Object.keys(tree.nodes).length - 1;

  return (
    <section class="page wide">
      <h1>Analyse-Brett</h1>
      <div class="split">
        <div class="board-col">
          <div class="board-wrap">
            <div class="evalbar" title={top ? formatEval(top) : ''}>
              <div class="evalfill" style={{ height: `${white}%` }} />
            </div>
            <Board fen={fen} orientation={flipped ? 'b' : 'w'} dests={drawMode ? undefined : dests} lastMove={last} arrows={arrows} onMove={play} animateKey={cur} allowDraw drawMode={drawMode} />
          </div>
          <p class="status">{status}</p>
          <div class="row wrap">
            <button onClick={toStart} disabled={cur === 0} aria-label="Zum Anfang">⏮</button>
            <button onClick={back} disabled={!prev} aria-label="Zurück">◀</button>
            <button onClick={forward} disabled={!node.children.length} aria-label="Vor">▶</button>
            <button onClick={toEnd} disabled={!node.children.length} aria-label="Zum Ende">⏭</button>
            <button onClick={() => setFlipped(!flipped)}>Drehen</button>
            <button class={drawMode ? 'on' : ''} aria-pressed={drawMode} onClick={() => setDrawMode(!drawMode)} title="Ziehen zeichnet Pfeile, Tippen einen Kreis">
              Zeichnen
            </button>
          </div>
          <p class="muted small">Pfeile und Kreise: Rechtsklick oder Zeichnen-Modus. Umschalt = rot, Strg = blau, Alt = gelb.</p>
        </div>
        <div class="side-col">
          <div class="card">
            <label class="check">
              <input type="checkbox" checked={engineOn} onChange={(e) => setEngineOn((e.target as HTMLInputElement).checked)} /> Engine einschalten (Stockfish)
            </label>
            {engineMsg && <p class="muted small">{engineMsg}</p>}
            {shown.length > 0 && (
              <ol class="lines">
                {shown.map((l) => (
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
            <div class="moves tree" data-testid="tree">
              {total === 0 && <span class="muted">Zieh eine Figur, um zu beginnen. Ein anderer Zug an einer früheren Stelle legt eine Variante an.</span>}
              <Seq tree={tree} parent={0} ply={0} force={true} cur={cur} onPick={setCur} />
            </div>
            {cur !== 0 && (
              <div class="row wrap">
                <button onClick={() => setTree(promote(tree, cur))} disabled={isMain}>
                  Zur Hauptvariante
                </button>
                <button onClick={removeBranch}>Zug und Folgezüge löschen</button>
              </div>
            )}
          </div>
          <div class="card">
            <h2>Online (optional)</h2>
            <div class="row wrap">
              <button onClick={askTablebase} disabled={busy || pieces > 7} title={pieces > 7 ? 'Nur bis 7 Steine' : ''}>
                Tablebase
              </button>
              <button onClick={askCloud} disabled={busy}>
                Cloud-Bewertung
              </button>
            </div>
            {pieces > 7 && <p class="muted small">Die Tablebase gilt ab 7 Steinen, hier liegen {pieces} auf dem Brett.</p>}
            {netMsg && <p class="muted small" role="status">{netMsg}</p>}
            {tb && (
              <div data-testid="tb">
                <p>
                  <strong>{tablebaseText(fen, tb)}</strong>
                </p>
                <ul class="plain">
                  {tb.moves.slice(0, 5).map((m) => (
                    <li key={m.uci}>
                      {m.san} <span class="muted">{resultText(m.result)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {cloud === 'none' && <p class="muted small">Zu dieser Stellung gibt es keine gespeicherte Bewertung.</p>}
            {Array.isArray(cloud) && (
              <ol class="lines" data-testid="cloud">
                {cloud.map((l) => (
                  <li key={l.multipv}>
                    <strong>{formatEval(l)}</strong> <span class="muted">{pvToSan(fen, l.pv, 6).join(' ')}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <div class="card">
            <label>
              PGN oder FEN
              <textarea rows={4} value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} placeholder="PGN oder FEN einfügen" spellcheck={false} />
            </label>
            <div class="row wrap">
              <button onClick={load}>Laden</button>
              <button onClick={copyPgn}>PGN kopieren</button>
              <button onClick={copyFen}>FEN kopieren</button>
              <button
                onClick={() => {
                  setTree(newTree());
                  setCur(0);
                  setMsg('');
                }}
              >
                Neu
              </button>
            </div>
            {msg && <p class="muted small" role="status">{msg}</p>}
            <p class="muted small">Beim Laden eines PGN kommt nur die Hauptvariante an. Beim Kopieren stehen alle Varianten drin.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
