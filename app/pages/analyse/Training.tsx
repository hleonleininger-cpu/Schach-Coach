import { useEffect, useRef, useState } from 'preact/hooks';
import { CATEGORY_THEMES } from '../../../core/knowledge';
import { buildReport, type GameRecord, type MistakeRecord, type Report } from '../../../core/report';
import type { Category, Phase } from '../../../core/motifs';
import type { MistakeCard } from '../../../core/gamereview';
import { themeName } from '../../../core/themes';
import { addActivity, db } from '../../services/db';
import { dueMistakes, gradeMistake, mistakeStats } from '../../services/games';
import { sound } from '../../services/sound';
import { Board } from '../../ui/Board';
import { MistakeDrill } from '../../ui/MistakeDrill';
import { Tabs } from './shared';

const REPORT_GAMES = 10;

async function loadReport(): Promise<Report | null> {
  const rows = (await db.games.where('status').equals('done').toArray()).filter((g) => g.review && g.color).sort((a, b) => b.date - a.date).slice(0, REPORT_GAMES);
  if (!rows.length) return null;
  const games: GameRecord[] = [];
  const mistakes: MistakeRecord[] = [];
  for (const g of rows) {
    const r = g.review!;
    const color = g.color!;
    const mine = r.moves.filter((m) => m.ply % 2 === (color === 'w' ? 1 : 0));
    games.push({
      id: g.id,
      date: g.date,
      color,
      result: g.result,
      accuracy: color === 'w' ? r.accW : r.accB,
      moves: mine.length,
      inaccuracies: mine.filter((m) => m.sev === 'inaccuracy').length,
      mistakes: mine.filter((m) => m.sev === 'mistake').length,
      blunders: mine.filter((m) => m.sev === 'blunder').length,
      reported: false,
    });
    for (const m of mine) {
      if (m.sev !== 'inaccuracy' && m.sev !== 'mistake' && m.sev !== 'blunder') continue;
      mistakes.push({ gameId: g.id, date: g.date, ply: m.ply, color, phase: m.phase as Phase, category: (m.cat ?? 'positional') as Category, severity: m.sev, fen: '', played: m.san, best: m.bestSan ?? '', drop: m.drop });
    }
  }
  return buildReport(games, mistakes, Date.now());
}

export function Training({ params }: { params: string[] }) {
  if (params[0] === 'review') return <BlunderReview />;
  if (params[0] === 'check') return <BlunderCheck />;
  return <Hub />;
}

function Hub() {
  const [report, setReport] = useState<Report | null | undefined>(undefined);
  const [stats, setStats] = useState<{ total: number; due: number; fresh: number } | null>(null);
  useEffect(() => {
    void loadReport().then(setReport);
    void mistakeStats().then(setStats);
  }, []);
  return (
    <section class="page">
      <h1>Training</h1>
      <Tabs active="training" />
      <div class="card">
        <h2>Meine Fehler wiederholen</h2>
        {stats === null ? (
          <p class="muted">Lade ...</p>
        ) : stats.total === 0 ? (
          <p class="muted">Sobald du Partien mit bekannter Farbe ausgewertet hast, landen deine Fehler hier als Wiederholungskarten.</p>
        ) : (
          <>
            <p>
              {stats.total} Fehlerstellungen, davon {stats.due} fällig und {stats.fresh} neu.
            </p>
            <div class="row wrap">
              <a class="button primary" href="#/analyse/training/review">
                Fehler-Wiederholung starten
              </a>
              <a class={`button ${stats.total < 3 ? 'disabled' : ''}`} href="#/analyse/training/check" aria-disabled={stats.total < 3}>
                Blunder-Check (ist der Zug sicher?)
              </a>
            </div>
          </>
        )}
      </div>
      <div class="card">
        <h2>Plan nach deinen letzten Partien</h2>
        {report === undefined ? (
          <p class="muted">Lade ...</p>
        ) : report === null ? (
          <p class="muted">Dafür brauche ich ausgewertete Partien mit bekannter Farbe.</p>
        ) : (
          <>
            {report.summary.split('\n\n').map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            {report.categories.slice(0, 2).map((c) => {
              const themes = CATEGORY_THEMES[c.category];
              return (
                <div key={c.category} class="row between plan-row">
                  <span>
                    <strong>{c.label}</strong>
                    <span class="muted small"> · passende Aufgaben: {themes.slice(0, 3).map(themeName).join(', ')}</span>
                  </span>
                  <a class="button" href={`#/puzzles/custom?themes=${themes.slice(0, 3).join(',')}`}>
                    Üben
                  </a>
                </div>
              );
            })}
          </>
        )}
      </div>
    </section>
  );
}

function BlunderReview() {
  const [queue, setQueue] = useState<MistakeCard[] | null>(null);
  const [i, setI] = useState(0);
  const [done, setDone] = useState(0);
  useEffect(() => {
    void dueMistakes(10).then(setQueue);
  }, []);
  if (queue === null) return <section class="page"><h1>Fehler-Wiederholung</h1></section>;
  if (queue.length === 0 || i >= queue.length) {
    return (
      <section class="page">
        <h1>Fehler-Wiederholung</h1>
        <div class="card center">
          <h2>{queue.length ? 'Geschafft' : 'Nichts fällig'}</h2>
          <p>{queue.length ? `${done} Fehlerstellungen wiederholt.` : 'Es gibt gerade keine Fehlerstellungen zu wiederholen.'}</p>
          <a class="button primary" href="#/analyse/training">
            Zurück
          </a>
        </div>
      </section>
    );
  }
  const m = queue[i];
  return (
    <section class="page wide">
      <div class="row between">
        <h1>
          Fehler-Wiederholung {i + 1}/{queue.length}
        </h1>
        <a href="#/analyse/training" class="small">
          Beenden
        </a>
      </div>
      <MistakeDrill
        key={m.id}
        item={{ fen: m.fen, color: m.color, bestUci: m.bestUci, bestSan: m.best, playedSan: m.played, winBefore: m.winBefore, notes: m.notes }}
        onDone={(g) => {
          setDone((d) => d + 1);
          void gradeMistake(m.id, g);
        }}
        next={() => setI(i + 1)}
        nextLabel={i + 1 >= queue.length ? 'Fertig' : 'Nächste Stellung'}
      />
    </section>
  );
}

interface CheckItem {
  card: MistakeCard;
  /** Der gezeigte Zug war der Fehler (sonst der beste Zug). */
  bad: boolean;
}

function shuffle<T>(a: T[]): T[] {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}

function BlunderCheck() {
  const [items, setItems] = useState<CheckItem[] | null>(null);
  const [i, setI] = useState(0);
  const [answer, setAnswer] = useState<boolean | null>(null);
  const score = useRef(0);
  useEffect(() => {
    void db.mistakes.toArray().then((all) => {
      const pick = shuffle(all).slice(0, 10);
      setItems(shuffle(pick.flatMap((card, k) => [{ card, bad: k % 2 === 0 }])));
    });
  }, []);
  const item = items?.[i];
  const finished = !!items && !item;
  useEffect(() => {
    if (finished) void addActivity({ xp: score.current * 3 });
  }, [finished]);
  if (!items) return <section class="page"><h1>Blunder-Check</h1></section>;
  if (!item) {
    return (
      <section class="page">
        <h1>Blunder-Check</h1>
        <div class="card center">
          <h2>
            {score.current} von {items.length} richtig
          </h2>
          <p class="muted small">Die Frage vor jedem Zug: Was kann der Gegner danach schlagen oder mit Schach erzwingen?</p>
          <a class="button primary" href="#/analyse/training">
            Zurück
          </a>
        </div>
      </section>
    );
  }
  const uci = item.bad ? item.card.playedUci : item.card.bestUci;
  const san = item.bad ? item.card.played : item.card.best;
  const right = answer !== null && answer === !item.bad;
  function pick(safe: boolean) {
    if (answer !== null) return;
    setAnswer(safe);
    const ok = safe === !item!.bad;
    if (ok) score.current += 1;
    ok ? sound.correct() : sound.wrong();
  }
  return (
    <section class="page wide">
      <div class="row between">
        <h1>
          Blunder-Check {i + 1}/{items.length}
        </h1>
        <a href="#/analyse/training" class="small">
          Beenden
        </a>
      </div>
      <div class="solver">
        <div class="solver-board">
          <Board fen={item.card.fen} orientation={item.card.color} arrows={[{ from: uci.slice(0, 2), to: uci.slice(2, 4), color: 'rgba(225,160,50,.9)' }]} label="Blunder-Check" />
        </div>
        <div class="solver-panel">
          <div class="card lesson-text">
            <p>
              Du spielst <strong>{san}</strong>. Ist der Zug sicher oder ein Fehler?
            </p>
          </div>
          {answer === null ? (
            <div class="row wrap">
              <button class="primary" onClick={() => pick(true)}>
                Sicher
              </button>
              <button onClick={() => pick(false)}>Fehler</button>
            </div>
          ) : (
            <>
              <p class={`solver-msg ${right ? 'good' : 'bad'}`}>{right ? 'Richtig.' : 'Leider nicht.'} {item.bad ? `${san} war ein Fehler.` : `${san} war der beste Zug.`}</p>
              {item.bad && item.card.notes.length > 0 && (
                <div class="card small">
                  {item.card.notes.map((n, k) => (
                    <p key={k}>{n}</p>
                  ))}
                </div>
              )}
              <button
                class="primary"
                onClick={() => {
                  setAnswer(null);
                  setI(i + 1);
                }}
                autofocus
              >
                {i + 1 >= items.length ? 'Ergebnis' : 'Weiter'}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

