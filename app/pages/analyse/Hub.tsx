import { useEffect, useRef, useState } from 'preact/hooks';
import type { GameRow } from '../../services/db';
import { analyzeGames, deleteGame, fetchChessCom, fetchLichess, fromPastedPgn, ImportError, listGames, loadNames, saveGames, saveNames, type Progress } from '../../services/games';
import { Tabs, when } from './shared';

const DEPTHS = [
  { v: 10, label: 'Schnell (Tiefe 10)' },
  { v: 12, label: 'Normal (Tiefe 12)' },
  { v: 16, label: 'Gründlich (Tiefe 16, langsamer)' },
];

export function Hub() {
  const [games, setGames] = useState<GameRow[] | null>(null);
  const [cc, setCc] = useState('');
  const [li, setLi] = useState('');
  const [pgn, setPgn] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [depth, setDepth] = useState(12);
  const [prog, setProg] = useState<Progress | null>(null);
  const [result, setResult] = useState('');
  const stop = useRef(false);

  const refresh = () => listGames().then(setGames);
  useEffect(() => {
    void refresh();
    void loadNames().then((n) => {
      setCc(n.chesscom);
      setLi(n.lichess);
    });
  }, []);

  const names = () => [cc, li].map((x) => x.trim()).filter(Boolean);

  async function importFrom(kind: 'chesscom' | 'lichess') {
    setErr('');
    setMsg('');
    const user = (kind === 'chesscom' ? cc : li).trim();
    if (!user) {
      setErr('Gib zuerst den Benutzernamen ein.');
      return;
    }
    setBusy(true);
    try {
      await saveNames({ chesscom: cc.trim(), lichess: li.trim() });
      const list = kind === 'chesscom' ? (await fetchChessCom(user, 2)).sort((a, b) => b.date - a.date).slice(0, 50) : await fetchLichess(user, 40);
      if (!list.length) setMsg('Dort wurden keine Partien gefunden.');
      else {
        const r = await saveGames(list, names());
        setMsg(`${r.added} neue Partien geladen${r.skipped ? `, ${r.skipped} waren schon da` : ''}.`);
      }
      await refresh();
    } catch (e) {
      setErr(e instanceof ImportError ? e.message : 'Das hat nicht geklappt: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  }

  async function addPgn() {
    setErr('');
    setMsg('');
    const list = fromPastedPgn(pgn);
    if (!list.length) {
      setErr('Im Text wurde keine gültige Partie gefunden (mindestens zwei Züge).');
      return;
    }
    await saveNames({ chesscom: cc.trim(), lichess: li.trim() });
    const r = await saveGames(list, names());
    setMsg(`${r.added} Partien hinzugefügt${r.skipped ? `, ${r.skipped} waren schon da` : ''}.`);
    setPgn('');
    await refresh();
  }

  async function onFile(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f) setPgn(await f.text());
  }

  async function run(ids: string[]) {
    if (!ids.length) return;
    stop.current = false;
    setBusy(true);
    setResult('');
    setErr('');
    try {
      const r = await analyzeGames(ids, depth, setProg, () => stop.current);
      setResult(`${r.ok} Partien ausgewertet${r.failed ? `, ${r.failed} ohne Ergebnis` : ''}${stop.current ? ' (abgebrochen)' : ''}.`);
    } catch (e) {
      setErr('Auswertung nicht möglich: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setProg(null);
      setBusy(false);
      await refresh();
    }
  }

  const fresh = (games ?? []).filter((g) => g.status !== 'done');

  return (
    <section class="page">
      <h1>Partien</h1>
      <Tabs active="" />

      <div class="card">
        <h2>Partien holen</h2>
        <p class="muted small">Es werden nur öffentliche Partien gelesen. Dein Name wird nur auf diesem Gerät (und bei Konto-Abgleich in deinem Konto) gespeichert.</p>
        <div class="form">
          <label>
            Benutzername bei Chess.com
            <input type="text" value={cc} onInput={(e) => setCc((e.target as HTMLInputElement).value)} autocapitalize="off" autocomplete="off" />
          </label>
          <button disabled={busy} onClick={() => void importFrom('chesscom')}>
            Von Chess.com laden (letzte 2 Monate)
          </button>
          <label>
            Benutzername bei Lichess
            <input type="text" value={li} onInput={(e) => setLi((e.target as HTMLInputElement).value)} autocapitalize="off" autocomplete="off" />
          </label>
          <button disabled={busy} onClick={() => void importFrom('lichess')}>
            Von Lichess laden (letzte 40)
          </button>
        </div>
        <details>
          <summary>PGN einfügen oder Datei wählen</summary>
          <div class="form">
            <textarea rows={6} placeholder="PGN hier einfügen, mehrere Partien sind möglich" value={pgn} onInput={(e) => setPgn((e.target as HTMLTextAreaElement).value)} />
            <input type="file" accept=".pgn,text/plain" onChange={(e) => void onFile(e)} aria-label="PGN-Datei wählen" />
            <button disabled={!pgn.trim()} onClick={() => void addPgn()}>
              Hinzufügen
            </button>
          </div>
        </details>
        {msg && <p class="status ok">{msg}</p>}
        {err && <p class="status bad">{err}</p>}
      </div>

      <div class="card">
        <h2>Auswerten</h2>
        <p class="muted small">Stockfish läuft auf deinem Gerät. Eine Partie braucht je nach Tiefe und Gerät etwa 10 bis 60 Sekunden. Lass die Seite offen.</p>
        <div class="row wrap">
          <select value={depth} onChange={(e) => setDepth(Number((e.target as HTMLSelectElement).value))} disabled={busy} aria-label="Tiefe">
            {DEPTHS.map((d) => (
              <option key={d.v} value={d.v}>
                {d.label}
              </option>
            ))}
          </select>
          <button class="primary" disabled={busy || fresh.length === 0} onClick={() => void run(fresh.map((g) => g.id))}>
            Alle neuen auswerten ({fresh.length})
          </button>
          {prog && <button onClick={() => (stop.current = true)}>Abbrechen</button>}
        </div>
        {prog && (
          <div class="queue" role="status">
            <div>
              Partie {prog.game} von {prog.games}: {prog.title}
            </div>
            <progress max={prog.total} value={prog.done} />
          </div>
        )}
        {result && <p class="status ok">{result}</p>}
      </div>

      <div class="card">
        <h2>Meine Partien</h2>
        {games === null ? (
          <p class="muted">Lade ...</p>
        ) : games.length === 0 ? (
          <p class="muted">Noch keine Partien. Hole sie oben von Chess.com oder Lichess oder füge ein PGN ein.</p>
        ) : (
          <ul class="list games">
            {games.map((g) => (
              <li key={g.id} class="row between">
                <a href={`#/analyse/partie/${encodeURIComponent(g.id)}`} class="game-link">
                  <span>
                    <strong>{g.white}</strong> – <strong>{g.black}</strong> <span class="muted small">{g.result ?? '*'}</span>
                  </span>
                  <span class="muted small">
                    {when(g.date)}
                    {g.timeClass ? ` · ${g.timeClass}` : ''}
                    {g.color ? ` · du: ${g.color === 'w' ? 'Weiß' : 'Schwarz'}` : ' · Farbe offen'}
                    {g.status === 'done' && g.review ? ` · Genauigkeit ${Math.round(g.color === 'b' ? g.review.accB : g.review.accW)} %` : g.status === 'error' ? ' · Fehler bei der Auswertung' : ' · noch nicht ausgewertet'}
                  </span>
                </a>
                <span class="row">
                  {g.status !== 'done' && (
                    <button disabled={busy} onClick={() => void run([g.id])}>
                      Auswerten
                    </button>
                  )}
                  <button aria-label="Partie löschen" disabled={busy} onClick={() => void deleteGame(g.id).then(refresh)}>
                    ✕
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
