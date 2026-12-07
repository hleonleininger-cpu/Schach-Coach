import { Chess } from 'chess.js';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { HANDICAP_LABEL, LEVELS, levelById, pgnOf, resultOf, startFen, type BotLevel, type Handicap } from '../../../core/bot';
import { destsOf } from '../../../core/board';
import { addActivity, db, kvGet, kvSet } from '../../services/db';
import { botMove } from '../../services/bot';
import { getEngine } from '../../services/engine';
import { sound } from '../../services/sound';
import { Board, type Arrow } from '../../ui/Board';
import { go } from '../../router';

interface Setup {
  level: string;
  color: 'w' | 'b' | 'r';
  handicap: Handicap;
  practice: boolean;
}
const SETUP_KEY = 'botSetup';
const DEFAULT: Setup = { level: 'clara', color: 'w', handicap: 'none', practice: true };

export function Bot() {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [game, setGame] = useState<{ level: BotLevel; me: 'w' | 'b'; start: string; practice: boolean } | null>(null);
  useEffect(() => {
    void kvGet<Setup>(SETUP_KEY, DEFAULT).then((s) => setSetup({ ...DEFAULT, ...s }));
  }, []);
  if (!setup) return <section class="page"><h1>Gegen Bots spielen</h1></section>;

  if (game) return <Play key={game.start + game.level.id + game.me} {...game} onExit={() => setGame(null)} />;

  const set = (patch: Partial<Setup>) => setSetup({ ...setup, ...patch });
  const level = levelById(setup.level);
  function start() {
    void kvSet(SETUP_KEY, setup);
    const me = setup!.color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : setup!.color;
    setGame({ level, me, start: startFen(setup!.handicap, me === 'w' ? 'b' : 'w'), practice: setup!.practice });
  }

  return (
    <section class="page">
      <div class="row between">
        <h1>Gegen Bots spielen</h1>
        <a href="#/spielen" class="small">
          Zurück
        </a>
      </div>
      <div class="card">
        <h2>Gegner</h2>
        <div class="bots">
          {LEVELS.map((l) => (
            <button key={l.id} class={`bot ${l.id === setup.level ? 'on' : ''}`} onClick={() => set({ level: l.id })} aria-pressed={l.id === setup.level}>
              <strong>{l.name}</strong>
              <span class="muted small">{l.elo}</span>
            </button>
          ))}
        </div>
        <p class="small">{level.about}</p>
        {level.mode === 'limit' && level.elo < 2800 && <p class="muted small">Gespielt mit der Stärkebegrenzung der Engine. Echte Spielstärke schwankt je nach Gerät.</p>}
      </div>
      <div class="card">
        <h2>Einstellungen</h2>
        <div class="settings-grid">
          <label>
            Deine Farbe
            <select value={setup.color} onChange={(e) => set({ color: (e.target as HTMLSelectElement).value as Setup['color'] })}>
              <option value="w">Weiß</option>
              <option value="b">Schwarz</option>
              <option value="r">Zufall</option>
            </select>
          </label>
          <label>
            Vorgabe (dem Bot fehlt)
            <select value={setup.handicap} onChange={(e) => set({ handicap: (e.target as HTMLSelectElement).value as Handicap })}>
              {(Object.keys(HANDICAP_LABEL) as Handicap[]).map((h) => (
                <option key={h} value={h}>
                  {HANDICAP_LABEL[h]}
                </option>
              ))}
            </select>
          </label>
          <label class="check">
            <input type="checkbox" checked={setup.practice} onChange={(e) => set({ practice: (e.target as HTMLInputElement).checked })} /> Übungsmodus (Hinweis und Zug zurück)
          </label>
        </div>
        <button class="primary" onClick={start}>
          Partie starten
        </button>
      </div>
    </section>
  );
}

type Over = { result: '1-0' | '0-1' | '1/2-1/2'; why: string };

function Play({ level, me, start, practice, onExit }: { level: BotLevel; me: 'w' | 'b'; start: string; practice: boolean; onExit: () => void }) {
  const chess = useRef(new Chess(start));
  const [fen, setFen] = useState(start);
  const [last, setLast] = useState<[string, string] | null>(null);
  const [thinking, setThinking] = useState(false);
  const [over, setOver] = useState<Over | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [hint, setHint] = useState<Arrow[]>([]);
  const [hintMsg, setHintMsg] = useState('');
  const [sans, setSans] = useState<string[]>([]);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  const myTurn = chess.current.turn() === me;
  const dests = useMemo(() => (myTurn && !over && !thinking ? destsOf(fen) : undefined), [fen, myTurn, over, thinking]);

  function sync(move?: { from: string; to: string; san: string; captured?: string }) {
    setFen(chess.current.fen());
    setSans(chess.current.history());
    if (move) {
      setLast([move.from, move.to]);
      (chess.current.inCheck() ? sound.check : move.captured ? sound.capture : sound.move)();
    }
    setHint([]);
    setHintMsg('');
    const r = resultOf(chess.current);
    if (r) {
      const c = chess.current;
      setOver({ result: r, why: c.isCheckmate() ? 'Matt' : c.isStalemate() ? 'Patt' : c.isThreefoldRepetition() ? 'Dreifache Stellungswiederholung' : c.isInsufficientMaterial() ? 'Zu wenig Material' : 'Remis nach 50-Züge-Regel' });
      sound.done();
    }
  }

  async function bot() {
    if (chess.current.isGameOver()) return;
    setThinking(true);
    const t0 = Date.now();
    try {
      const uci = await botMove(chess.current.fen(), level);
      const wait = Math.max(0, 450 - (Date.now() - t0));
      if (wait) await new Promise((r) => setTimeout(r, wait));
      if (!alive.current) return;
      const m = chess.current.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      sync(m);
    } catch (e) {
      setHintMsg('Die Engine antwortet nicht: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      if (alive.current) setThinking(false);
    }
  }

  useEffect(() => {
    if (chess.current.turn() !== me) void bot();
  }, []);

  function onMove(from: string, to: string, promotion?: string) {
    if (!myTurn || over || thinking) return;
    let m;
    try {
      m = chess.current.move({ from, to, promotion });
    } catch {
      return;
    }
    sync(m);
    if (!chess.current.isGameOver()) void bot();
  }

  async function askHint() {
    setHintMsg('Denke nach ...');
    try {
      const e = await getEngine();
      const lines = await e.analyze(chess.current.fen(), { depth: 12, multipv: 1 });
      const pv = lines[0]?.pv[0];
      if (pv) {
        setHint([{ from: pv.slice(0, 2), to: pv.slice(2, 4) }]);
        setHintMsg('Der Pfeil zeigt einen starken Zug.');
      } else setHintMsg('');
    } catch {
      setHintMsg('Hinweis nicht möglich.');
    }
  }

  function takeBack() {
    if (thinking || over) return;
    const n = chess.current.turn() === me ? 2 : 1;
    for (let i = 0; i < n; i++) chess.current.undo();
    setLast(null);
    sync();
  }

  function resign() {
    if (over) return;
    setOver({ result: me === 'w' ? '0-1' : '1-0', why: 'Aufgabe' });
  }

  // Ergebnis speichern
  useEffect(() => {
    if (!over || saved) return;
    const white = me === 'w' ? 'Du' : level.name;
    const black = me === 'b' ? 'Du' : level.name;
    const id = `bot-${Date.now()}`;
    const hist = chess.current.history();
    if (hist.length < 2) return;
    setSaved(id);
    void db.games.put({
      id,
      source: 'pgn',
      date: Date.now(),
      pgn: pgnOf(start, hist, white, black, over.result),
      white,
      black,
      result: over.result,
      color: me,
      status: 'new',
      timeClass: 'übung',
    });
    const won = (over.result === '1-0' && me === 'w') || (over.result === '0-1' && me === 'b');
    void addActivity({ xp: won ? 30 : over.result === '1/2-1/2' ? 20 : 12 });
  }, [over]);

  const meWon = over && ((over.result === '1-0' && me === 'w') || (over.result === '0-1' && me === 'b'));
  const draw = over?.result === '1/2-1/2';

  return (
    <section class="page wide">
      <div class="row between">
        <h1>
          Du gegen {level.name} ({level.elo})
        </h1>
        <button onClick={onExit}>Beenden</button>
      </div>
      <div class="split">
        <div class="board-col">
          <Board fen={fen} orientation={me} dests={dests} lastMove={last} arrows={hint} onMove={onMove} animateKey={sans.length} label="Partiebrett" />
          <p class="status" role="status">
            {over ? '' : thinking ? `${level.name} denkt nach ...` : myTurn ? 'Du bist am Zug.' : ''}
            {hintMsg && ` ${hintMsg}`}
          </p>
        </div>
        <div class="side-col">
          {over ? (
            <div class="card center">
              <h2>{draw ? 'Remis' : meWon ? 'Gewonnen' : 'Verloren'}</h2>
              <p class="muted small">{over.why}</p>
              <div class="row wrap center-row">
                {saved && (
                  <button class="primary" onClick={() => go(`analyse/partie/${saved}`)}>
                    Partie auswerten
                  </button>
                )}
                <button onClick={onExit}>Neue Partie</button>
              </div>
            </div>
          ) : (
            <div class="card">
              <div class="row wrap">
                {practice && (
                  <>
                    <button onClick={() => void askHint()} disabled={!myTurn || thinking}>
                      Hinweis
                    </button>
                    <button onClick={takeBack} disabled={thinking || sans.length <= (me === 'w' ? 0 : 1)}>
                      Zug zurück
                    </button>
                  </>
                )}
                <button onClick={resign}>Aufgeben</button>
              </div>
            </div>
          )}
          <div class="card">
            <h2>Züge</h2>
            <div class="moves">
              {sans.length === 0 && <span class="muted">Noch keine Züge.</span>}
              {sans.map((s, i) => (
                <span key={i} class="chip">
                  {i % 2 === 0 ? `${i / 2 + 1}. ` : ''}
                  {s}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
