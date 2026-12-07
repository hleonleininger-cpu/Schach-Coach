import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { destsOf, turnOf } from '../../core/board';
import { checkMove, sanToMove } from '../../core/lesson';
import { nameFor, type OpeningIndex } from '../../core/openings';
import { buildCards, importPgn, positionKey, toPgn, walkLine, type RepCard, type RepLine, type Repertoire } from '../../core/repertoire';
import { XP } from '../../core/progress';
import { isDue, isNew, type Grade } from '../../core/srs';
import { addActivity } from '../services/db';
import { cardsOf, deleteCustom, gradeCard, loadOpeningIndex, loadRepertoires, loadSrs, saveCustom, statsFor, type SrsMap } from '../services/repertoires';
import { sound } from '../services/sound';
import { Board, type Arrow, type Mark } from '../ui/Board';
import { RepDrill } from '../ui/RepDrill';
import { go } from '../router';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const NEW_PER_SESSION = 10;

function useData() {
  const [reps, setReps] = useState<Repertoire[] | null>(null);
  const [srs, setSrs] = useState<SrsMap>({});
  const [index, setIndex] = useState<OpeningIndex | null>(null);
  const reload = async () => {
    setReps(await loadRepertoires());
    setSrs(await loadSrs());
  };
  useEffect(() => {
    void reload();
    void loadOpeningIndex().then(setIndex);
  }, []);
  return { reps, srs, index, reload };
}

export function Eroeffnungen({ params }: { params: string[] }) {
  const d = useData();
  const reps = d.reps;
  if (!reps) return <section class="page"><h1>Eröffnungen</h1><p class="muted">Lade ...</p></section>;
  switch (params[0]) {
    case 'ueben':
      return <Session reps={reps} srs={d.srs} index={d.index} only={params[1]} onDone={d.reload} />;
    case 'rep': {
      const rep = reps.find((r) => r.id === params[1]);
      if (!rep) return <Hub reps={reps} srs={d.srs} />;
      return params[2] ? <LineTrainer rep={rep} lineId={params[2]} index={d.index} onDone={d.reload} /> : <RepView rep={rep} srs={d.srs} index={d.index} onChange={d.reload} />;
    }
    case 'import':
      return <ImportView onDone={d.reload} />;
    default:
      return <Hub reps={reps} srs={d.srs} />;
  }
}

function Hub({ reps, srs }: { reps: Repertoire[]; srs: SrsMap }) {
  const all = useMemo(() => cardsOf(reps), [reps]);
  const total = statsFor(all, srs);
  return (
    <section class="page">
      <h1>Eröffnungen</h1>
      <p class="muted">Jede Stellung, in der du am Zug bist, ist eine Karte. Du wiederholst sie in wachsenden Abständen, bis du die Züge im Schlaf spielst.</p>
      <div class="card">
        <h2>Heute</h2>
        <p>
          <strong>{total.due}</strong> fällig · <strong>{total.fresh}</strong> neu · {total.learned} von {total.total} gelernt
        </p>
        <button class="primary" disabled={total.due + total.fresh === 0} onClick={() => go('eroeffnungen/ueben')}>
          {total.due > 0 ? 'Fällige Karten üben' : 'Neue Karten lernen'}
        </button>
      </div>
      <div class="grid">
        {reps.map((r) => {
          const st = statsFor(buildCards(r), srs);
          return (
            <button key={r.id} class="tile" onClick={() => go(`eroeffnungen/rep/${r.id}`)}>
              <strong>{r.name}</strong>
              <span>{r.about ?? `${r.lines.length} Linien`}</span>
              <span class="small">
                {st.learned} / {st.total} gelernt · {st.due} fällig
              </span>
            </button>
          );
        })}
      </div>
      <a class="button" href="#/eroeffnungen/import">
        Eigenes Repertoire aus PGN importieren
      </a>
    </section>
  );
}

function Session({ reps, srs, index, only, onDone }: { reps: Repertoire[]; srs: SrsMap; index: OpeningIndex | null; only?: string; onDone: () => Promise<void> }) {
  const colorOf = (c: RepCard) => reps.find((r) => r.id === c.repId)!.color;
  const queue = useRef<RepCard[] | null>(null);
  if (!queue.current) {
    const pool = cardsOf(only ? reps.filter((r) => r.id === only) : reps);
    const due = pool.filter((c) => !isNew(srs[c.id]) && isDue(srs[c.id]!)).sort((a, b) => srs[a.id]!.due - srs[b.id]!.due);
    const fresh = pool.filter((c) => isNew(srs[c.id]));
    // Neue Karten in der Reihenfolge der Linien: kurze Wege zuerst.
    fresh.sort((a, b) => a.path.length - b.path.length);
    queue.current = [...due, ...fresh.slice(0, NEW_PER_SESSION)];
  }
  const [pos, setPos] = useState(0);
  const [stats, setStats] = useState({ right: 0, wrong: 0 });
  const requeued = useRef(new Set<string>());
  const q = queue.current!;
  const card = q[pos];

  async function onGraded(g: Grade) {
    await gradeCard(card.id, g);
    setStats((s) => (g >= 3 ? { ...s, right: s.right + 1 } : { ...s, wrong: s.wrong + 1 }));
    if (g < 3 && !requeued.current.has(card.id)) {
      requeued.current.add(card.id);
      q.push(card);
    }
  }
  async function finish() {
    if (stats.right + stats.wrong > 0) await addActivity({ xp: Math.min(60, (stats.right + stats.wrong) * 2) + 0 * XP.reviewDone, reviews: 1 });
    await onDone();
  }
  useEffect(() => {
    if (!card) void finish();
  }, [card]);

  if (!card) {
    return (
      <section class="page">
        <div class="card center">
          <h2>{q.length === 0 ? 'Nichts zu üben' : 'Fertig für heute'}</h2>
          {q.length > 0 && (
            <p>
              {stats.right} richtig, {stats.wrong} falsch
            </p>
          )}
          <a class="button primary" href="#/eroeffnungen">
            Zurück zu den Eröffnungen
          </a>
        </div>
      </section>
    );
  }
  return (
    <section class="page wide">
      <div class="row between">
        <h1>Eröffnungen üben</h1>
        <span class="muted small">
          Karte {pos + 1} von {q.length}
        </span>
      </div>
      <RepDrill key={`${card.id}-${pos}`} card={card} color={colorOf(card)} index={index} onGraded={(g) => void onGraded(g)} next={() => setPos(pos + 1)} nextLabel={pos + 1 >= q.length ? 'Fertig' : 'Weiter'} />
    </section>
  );
}

function RepView({ rep, srs, index, onChange }: { rep: Repertoire; srs: SrsMap; index: OpeningIndex | null; onChange: () => Promise<void> }) {
  const cards = useMemo(() => buildCards(rep), [rep]);
  const st = statsFor(cards, srs);
  function exportPgn() {
    const blob = new Blob([toPgn(rep)], { type: 'application/x-chess-pgn' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${rep.id}.pgn`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <section class="page">
      <div class="row between">
        <h1>{rep.name}</h1>
        <a href="#/eroeffnungen" class="small">
          Alle Repertoires
        </a>
      </div>
      {rep.about && <p class="muted">{rep.about}</p>}
      <div class="card">
        <p>
          {st.learned} / {st.total} Stellungen gelernt · {st.due} fällig · {st.fresh} neu
        </p>
        <div class="row wrap">
          <button class="primary" disabled={st.due + st.fresh === 0} onClick={() => go(`eroeffnungen/ueben/${rep.id}`)}>
            Dieses Repertoire üben
          </button>
          <button onClick={exportPgn}>Als PGN speichern</button>
          {rep.custom && (
            <button
              onClick={async () => {
                if (confirm('Dieses Repertoire löschen?')) {
                  await deleteCustom(rep.id);
                  await onChange();
                  go('eroeffnungen');
                }
              }}
            >
              Löschen
            </button>
          )}
        </div>
      </div>
      <ol class="lessons">
        {rep.lines.map((l) => {
          const name = index ? nameFor(index, l.moves) : null;
          return (
            <li key={l.id}>
              <a class="lesson-row" href={`#/eroeffnungen/rep/${rep.id}/${l.id}`}>
                <span class="num">▶</span>
                <span class="lt">
                  <strong>{l.name}</strong>
                  <span class="muted small">{name ? `${name.eco} · ${name.name}` : ''}</span>
                  <span class="small moves-text">{movesText(l.moves)}</span>
                  {l.note && <span class="muted small">{l.note}</span>}
                </span>
                <span class="muted small">üben</span>
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function movesText(moves: string[]): string {
  return moves.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${m}` : m)).join(' ');
}

/** Eine Linie von Anfang bis Ende spielen. Die Antworten des Gegners kommen automatisch. */
function LineTrainer({ rep, lineId, index, onDone }: { rep: Repertoire; lineId: string; index: OpeningIndex | null; onDone: () => Promise<void> }) {
  const line = rep.lines.find((l) => l.id === lineId) as RepLine | undefined;
  const steps = useMemo(() => (line ? walkLine(line) : null), [line]);
  const [i, setI] = useState(0); // Index des nächsten Zugs in der Linie
  const [fen, setFen] = useState(START_FEN);
  const [last, setLast] = useState<[string, string] | null>(null);
  const [msg, setMsg] = useState('');
  const [marks, setMarks] = useState<Mark[]>([]);
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [finished, setFinished] = useState(false);
  const clean = useRef(true);
  const failsHere = useRef(0);
  const firstTry = useRef<Record<string, boolean>>({});
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const mineAt = (k: number) => (k % 2 === 0) === (rep.color === 'w');

  // Gegnerzüge am Anfang (bei Schwarz) und nach jedem eigenen Zug automatisch abspielen
  useEffect(() => {
    if (!line || !steps) return;
    if (i >= line.moves.length) {
      if (!finished) void finish();
      return;
    }
    if (!mineAt(i)) {
      const t = window.setTimeout(() => {
        const r = sanToMove(fen, line.moves[i]);
        if (!r) return;
        setFen(r.fenAfter);
        setLast([r.from, r.to]);
        sound.move();
        setI(i + 1);
      }, i === 0 ? 400 : 500);
      timers.current.push(t);
    }
  }, [i, line]);

  async function finish() {
    setFinished(true);
    sound.done();
    const cards = buildCards({ ...rep, lines: [line!] });
    for (const c of cards) await gradeCard(c.id, firstTry.current[c.id] === false ? 3 : 4);
    await addActivity({ xp: XP.reviewDone, reviews: 1 });
    await onDone();
  }

  if (!line || !steps) return <section class="page"><p>Diese Linie gibt es nicht.</p><a href="#/eroeffnungen">Zurück</a></section>;
  const dests = i < line.moves.length && mineAt(i) && !finished ? destsOf(fen) : undefined;
  const name = index ? nameFor(index, line.moves.slice(0, i)) : null;

  function onMove(from: string, to: string, promotion?: string) {
    if (!line || !mineAt(i) || finished) return;
    const res = checkMove(fen, from, to, promotion, [line.moves[i]]);
    if (!res.legal) return;
    const key = `${rep.id}|${positionKey(fen)}`;
    if (res.correct) {
      sound.move();
      setFen(res.fenAfter!);
      setLast([from, to]);
      setArrows([]);
      setMsg('');
      failsHere.current = 0;
      setI(i + 1);
    } else {
      sound.wrong();
      firstTry.current[key] = false;
      clean.current = false;
      failsHere.current += 1;
      setMarks([{ sq: to, kind: 'bad' }]);
      timers.current.push(window.setTimeout(() => setMarks([]), 700));
      if (failsHere.current >= 2) {
        const m = sanToMove(fen, line.moves[i]);
        if (m) setArrows([{ from: m.from, to: m.to, color: 'rgba(60,190,110,.9)' }]);
        setMsg(`Der Linienzug ist ${line.moves[i]}.`);
      } else setMsg('Nicht der Zug der Linie. Versuch es noch einmal.');
    }
  }

  return (
    <section class="page wide">
      <div class="row between">
        <h1>{line.name}</h1>
        <a href={`#/eroeffnungen/rep/${rep.id}`} class="small">
          Zurück
        </a>
      </div>
      <div class="solver">
        <div class="solver-board">
          <Board fen={fen} orientation={rep.color} dests={dests} lastMove={last} marks={marks} arrows={arrows} onMove={onMove} animateKey={fen} label="Linie üben" />
        </div>
        <div class="solver-panel">
          <div class="card lesson-text">
            <p class="muted small">{name ? `${name.eco} · ${name.name}` : rep.name}</p>
            <p>{finished ? 'Linie geschafft.' : i >= line.moves.length ? '' : mineAt(i) ? `${turnOf(fen) === 'w' ? 'Weiß' : 'Schwarz'}: dein Zug.` : 'Der Gegner zieht ...'}</p>
            <p class="small moves-text">{movesText(line.moves.slice(0, i))}</p>
            {line.note && <p class="muted small">{line.note}</p>}
          </div>
          <p class="solver-msg bad" role="status">
            {msg}
          </p>
          {finished && (
            <div class="row wrap">
              <button class="primary" onClick={() => go(`eroeffnungen/rep/${rep.id}`)}>
                Zurück zum Repertoire
              </button>
              <button
                onClick={() => {
                  setI(0);
                  setFen(START_FEN);
                  setLast(null);
                  setFinished(false);
                  clean.current = true;
                  firstTry.current = {};
                }}
              >
                Nochmal
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function ImportView({ onDone }: { onDone: () => Promise<void> }) {
  const [text, setText] = useState('');
  const [name, setName] = useState('Mein Repertoire');
  const [color, setColor] = useState<'w' | 'b'>('w');
  const [err, setErr] = useState('');
  async function save() {
    const id = `eigen-${Date.now().toString(36)}`;
    const rep = importPgn(text, color, id, name.trim() || 'Mein Repertoire');
    // Linien, die nicht mit einem eigenen Zug enden, bis dahin kürzen
    for (const l of rep.lines) if ((l.moves.length % 2 === 0) === (color === 'w')) l.moves = l.moves.slice(0, -1);
    rep.lines = rep.lines.filter((l) => l.moves.length >= 1);
    if (rep.lines.length === 0) {
      setErr('Es wurden keine Züge gefunden. Füge die Partien im PGN-Format ein, zum Beispiel "1. e4 e5 2. Nf3 Nc6".');
      return;
    }
    await saveCustom(rep);
    await onDone();
    go(`eroeffnungen/rep/${id}`);
  }
  return (
    <section class="page">
      <div class="row between">
        <h1>Repertoire importieren</h1>
        <a href="#/eroeffnungen" class="small">
          Zurück
        </a>
      </div>
      <div class="card form">
        <label>
          Name
          <input type="text" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} maxLength={60} />
        </label>
        <label>
          Du spielst
          <select value={color} onChange={(e) => setColor((e.target as HTMLSelectElement).value as 'w' | 'b')}>
            <option value="w">Weiß</option>
            <option value="b">Schwarz</option>
          </select>
        </label>
        <label>
          PGN (eine oder mehrere Partien oder Linien, Kommentare und Varianten werden ignoriert)
          <textarea rows={10} value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} placeholder="1. e4 e5 2. Nf3 Nc6 3. Bb5 a6" style={{ width: '100%', font: 'inherit' }} />
        </label>
        <label class="button">
          PGN-Datei laden
          <input type="file" accept=".pgn,text/plain" hidden onChange={async (e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) setText(await f.text()); }} />
        </label>
        {err && <p class="status bad">{err}</p>}
        <button class="primary" onClick={() => void save()} disabled={!text.trim()}>
          Importieren
        </button>
      </div>
    </section>
  );
}
