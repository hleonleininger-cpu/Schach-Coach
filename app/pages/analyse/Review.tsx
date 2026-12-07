import { useEffect, useMemo, useState } from 'preact/hooks';
import type { StoredMove } from '../../../core/gamereview';
import { parseGame } from '../../../core/review';
import { addActivity, db, type GameRow } from '../../services/db';
import { analyzeGames, setColor } from '../../services/games';
import { Board } from '../../ui/Board';
import { MistakeDrill } from '../../ui/MistakeDrill';
import { SEV_LABEL, Tabs, when } from './shared';

function EvalGraph({ wins, cursor, moves, onPick }: { wins: number[]; cursor: number; moves: StoredMove[]; onPick: (ply: number) => void }) {
  const W = 400;
  const H = 90;
  const n = wins.length - 1;
  const x = (i: number) => (n ? (i / n) * W : 0);
  const y = (w: number) => H - (w / 100) * H;
  const line = wins.map((w, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(w).toFixed(1)}`).join(' ');
  return (
    <svg
      class="evalgraph"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label="Verlauf der Bewertung"
      onClick={(e) => {
        const r = (e.currentTarget as SVGElement).getBoundingClientRect();
        onPick(Math.round(((e.clientX - r.left) / r.width) * n));
      }}
    >
      <rect x="0" y="0" width={W} height={H} class="eg-bg" />
      <path d={`${line} L${W},${H} L0,${H} Z`} class="eg-area" />
      <path d={line} class="eg-line" fill="none" />
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} class="eg-mid" />
      {moves
        .filter((m) => m.sev === 'mistake' || m.sev === 'blunder')
        .map((m) => (
          <circle key={m.ply} cx={x(m.ply)} cy={y(wins[m.ply])} r="3.2" class={m.sev === 'blunder' ? 'eg-dot bad' : 'eg-dot warn'} />
        ))}
      <line x1={x(cursor)} x2={x(cursor)} y1="0" y2={H} class="eg-cursor" />
    </svg>
  );
}

export function Review({ id }: { id: string }) {
  const [game, setGame] = useState<GameRow | null | undefined>(undefined);
  const [cursor, setCursor] = useState(0);
  const [showBest, setShowBest] = useState(true);
  const [flipped, setFlipped] = useState<boolean | null>(null);
  const [drill, setDrill] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState('');

  const reload = () => db.games.get(id).then((g) => setGame(g ?? null));
  useEffect(() => {
    void reload();
  }, [id]);

  const parsed = useMemo(() => {
    if (!game) return null;
    try {
      return parseGame(game.pgn);
    } catch {
      return null;
    }
  }, [game?.pgn]);

  if (game === undefined) return <section class="page"><h1>Partie</h1></section>;
  if (!game || !parsed) {
    return (
      <section class="page">
        <h1>Partie</h1>
        <div class="card">
          <p>Diese Partie gibt es nicht.</p>
          <a class="button" href="#/analyse">
            Zu den Partien
          </a>
        </div>
      </section>
    );
  }

  const rv = game.review;
  const orient = flipped ?? game.color === 'b';
  const fen = parsed.fens[cursor];
  const lastMove = cursor > 0 ? ([parsed.ucis[cursor - 1].slice(0, 2), parsed.ucis[cursor - 1].slice(2, 4)] as [string, string]) : null;
  const cur: StoredMove | undefined = cursor > 0 ? rv?.moves[cursor - 1] : undefined;
  const flawed = cur && (cur.sev === 'inaccuracy' || cur.sev === 'mistake' || cur.sev === 'blunder');
  const arrows = rv && showBest && cursor < parsed.sans.length ? (() => {
    const next = rv.moves[cursor];
    return next?.bestUci && (next.sev === 'inaccuracy' || next.sev === 'mistake' || next.sev === 'blunder') ? [{ from: next.bestUci.slice(0, 2), to: next.bestUci.slice(2, 4), color: 'rgba(60,190,110,.9)' }] : [];
  })() : [];

  const mine = (m: StoredMove) => game.color !== null && m.ply % 2 === (game.color === 'w' ? 1 : 0);
  const key = rv ? [...rv.moves].filter((m) => m.sev === 'mistake' || m.sev === 'blunder').sort((a, b) => b.drop - a.drop).slice(0, 6).sort((a, b) => a.ply - b.ply) : [];

  async function pickColor(c: 'w' | 'b') {
    await setColor(game!.id, c);
    await reload();
  }
  async function analyze() {
    setBusy(true);
    try {
      await analyzeGames([game!.id], 12, (p) => setProg(`${p.done} / ${p.total}`), () => false);
    } finally {
      setBusy(false);
      setProg('');
      await reload();
    }
  }

  const moveLabel = (i: number) => `${Math.floor(i / 2) + 1}${i % 2 === 0 ? '.' : '...'}`;

  if (drill !== null && rv && game.color) {
    const m = rv.moves[drill - 1];
    return (
      <section class="page wide">
        <div class="row between">
          <h1>Fehler lösen</h1>
          <button onClick={() => setDrill(null)}>Zurück zur Partie</button>
        </div>
        <MistakeDrill
          key={drill}
          item={{ fen: parsed.fens[drill - 1], color: game.color, bestUci: m.bestUci!, bestSan: m.bestSan!, playedSan: m.san, winBefore: game.color === 'w' ? rv.wins[drill - 1] : 100 - rv.wins[drill - 1], notes: m.notes ?? [] }}
          onDone={() => void addActivity({ xp: 3 })}
          next={() => setDrill(null)}
          nextLabel="Zurück zur Partie"
        />
      </section>
    );
  }

  return (
    <section class="page wide">
      <div class="row between">
        <h1>
          {game.white} – {game.black}
        </h1>
        <a href="#/analyse" class="small">
          Alle Partien
        </a>
      </div>
      <Tabs active="" />
      <p class="muted small">
        {when(game.date)} · {game.result ?? '*'}
        {game.opening ? ` · ${game.opening.eco} ${game.opening.name}` : ''}
        {game.url ? (
          <>
            {' · '}
            <a href={game.url} target="_blank" rel="noopener noreferrer">
              Original
            </a>
          </>
        ) : null}
      </p>

      {!game.color && (
        <div class="card">
          <p>Welche Seite hast du gespielt? Dann kann ich deine Fehler und Statistiken zuordnen.</p>
          <div class="row wrap">
            <button onClick={() => void pickColor('w')}>Weiß ({game.white})</button>
            <button onClick={() => void pickColor('b')}>Schwarz ({game.black})</button>
          </div>
        </div>
      )}

      <div class="split">
        <div class="board-col">
          <Board fen={fen} orientation={orient ? 'b' : 'w'} lastMove={lastMove} arrows={arrows} animateKey={cursor} label="Partiebrett" />
          <div class="row wrap">
            <button onClick={() => setCursor(0)} disabled={cursor === 0} aria-label="Zum Anfang">⏮</button>
            <button onClick={() => setCursor(Math.max(0, cursor - 1))} disabled={cursor === 0} aria-label="Zurück">◀</button>
            <button onClick={() => setCursor(Math.min(parsed.sans.length, cursor + 1))} disabled={cursor >= parsed.sans.length} aria-label="Vor">▶</button>
            <button onClick={() => setCursor(parsed.sans.length)} disabled={cursor >= parsed.sans.length} aria-label="Zum Ende">⏭</button>
            <button onClick={() => setFlipped(!orient)}>Drehen</button>
          </div>
          {rv && (
            <label class="check small">
              <input type="checkbox" checked={showBest} onChange={(e) => setShowBest((e.target as HTMLInputElement).checked)} /> Besten Zug als Pfeil zeigen
            </label>
          )}
        </div>

        <div class="side-col">
          {!rv ? (
            <div class="card">
              <p>Diese Partie ist noch nicht ausgewertet.</p>
              <button class="primary" disabled={busy} onClick={() => void analyze()}>
                {busy ? `Auswerten ${prog}` : 'Jetzt auswerten'}
              </button>
              {game.status === 'error' && <p class="status bad">{game.error}</p>}
            </div>
          ) : (
            <>
              <div class="card">
                <div class="row between">
                  <span>
                    Weiß <strong>{Math.round(rv.accW)} %</strong>
                  </span>
                  <span class="muted small">Genauigkeit</span>
                  <span>
                    Schwarz <strong>{Math.round(rv.accB)} %</strong>
                  </span>
                </div>
                <EvalGraph wins={rv.wins} cursor={cursor} moves={rv.moves} onPick={setCursor} />
              </div>

              <div class="card" aria-live="polite">
                {cur ? (
                  <>
                    <p>
                      <strong>
                        {moveLabel(cursor - 1)} {cur.san}
                      </strong>{' '}
                      <span class={`sev ${cur.sev}`}>{SEV_LABEL[cur.sev]}</span>
                      {flawed && <span class="muted small"> (−{Math.round(cur.drop)} Prozentpunkte)</span>}
                    </p>
                    {flawed && cur.notes?.map((n, i) => <p key={i} class="small">{n}</p>)}
                    {flawed && mine(cur) && cur.bestUci && (
                      <button onClick={() => setDrill(cur.ply)}>Selbst besser spielen</button>
                    )}
                  </>
                ) : (
                  <p class="muted">Klicke einen Zug an oder nutze die Pfeiltasten unter dem Brett.</p>
                )}
              </div>

              {key.length > 0 && (
                <div class="card">
                  <h2>Schlüsselmomente</h2>
                  <ul class="list">
                    {key.map((m) => (
                      <li key={m.ply}>
                        <button class="linkish" onClick={() => setCursor(m.ply)}>
                          {moveLabel(m.ply - 1)} {m.san}
                        </button>{' '}
                        <span class={`sev ${m.sev}`}>{SEV_LABEL[m.sev]}</span> <span class="muted small">{m.ply % 2 === 1 ? 'Weiß' : 'Schwarz'}{mine(m) ? ' (du)' : ''}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div class="card">
                <h2>Züge</h2>
                <div class="moves">
                  {rv.moves.map((m, i) => (
                    <button key={m.ply} class={`chip sev-${m.sev} ${cursor === m.ply ? 'on' : ''}`} onClick={() => setCursor(m.ply)}>
                      {i % 2 === 0 ? `${i / 2 + 1}. ` : ''}
                      {m.san}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
