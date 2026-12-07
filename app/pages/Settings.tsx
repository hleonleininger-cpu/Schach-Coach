import { useEffect, useState } from 'preact/hooks';
import { exportAll, importAll } from '../services/db';
import { BOARD_COLORS, changeSettings, settings, type Settings as S } from '../services/settings';
import { sound } from '../services/sound';
import { useAtom } from '../services/store';
import { Board } from '../ui/Board';

const START = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';

export function Settings() {
  const s = useAtom(settings);
  const [msg, setMsg] = useState('');
  const [persisted, setPersisted] = useState<boolean | null>(null);

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
  }, []);

  async function persist() {
    const ok = (await navigator.storage?.persist?.()) ?? false;
    setPersisted(ok);
    setMsg(ok ? 'Dauerhafter Speicher ist aktiv.' : 'Der Browser hat den dauerhaften Speicher nicht erlaubt. Installiere die App auf dem Home-Bildschirm und sichere deine Daten regelmäßig.');
  }

  async function download() {
    const blob = new Blob([await exportAll()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `schach-coach-sicherung-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function upload(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const n = await importAll(await file.text());
      setMsg(`${n} Einträge wiederhergestellt.`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : String(err));
    }
  }

  const set = <K extends keyof S>(k: K, v: S[K]) => changeSettings({ [k]: v } as Partial<S>);

  return (
    <section class="page">
      <h1>Einstellungen</h1>

      <div class="card">
        <h2>Aussehen</h2>
        <div class="settings-grid">
          <label>
            Design
            <select value={s.theme} onChange={(e) => set('theme', (e.target as HTMLSelectElement).value as S['theme'])}>
              <option value="auto">Automatisch</option>
              <option value="dark">Dunkel</option>
              <option value="light">Hell</option>
            </select>
          </label>
          <label>
            Brettfarben
            <select value={s.boardColors} onChange={(e) => set('boardColors', (e.target as HTMLSelectElement).value as S['boardColors'])}>
              {Object.entries(BOARD_COLORS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Figuren
            <select value={s.pieceStyle} onChange={(e) => set('pieceStyle', (e.target as HTMLSelectElement).value as S['pieceStyle'])}>
              <option value="klassisch">Klassisch</option>
              <option value="kraeftig">Kräftig (mehr Kontrast)</option>
            </select>
          </label>
          <label class="check">
            <input type="checkbox" checked={s.moveDots} onChange={(e) => set('moveDots', (e.target as HTMLInputElement).checked)} /> Mögliche Züge als Punkte zeigen
          </label>
          <label class="check">
            <input type="checkbox" checked={s.coords} onChange={(e) => set('coords', (e.target as HTMLInputElement).checked)} /> Koordinaten anzeigen
          </label>
          <label class="check">
            <input type="checkbox" checked={s.animate} onChange={(e) => set('animate', (e.target as HTMLInputElement).checked)} /> Züge animieren
          </label>
          <label class="check">
            <input
              type="checkbox"
              checked={s.sound}
              onChange={(e) => {
                set('sound', (e.target as HTMLInputElement).checked);
                setTimeout(sound.move, 50);
              }}
            />{' '}
            Töne
          </label>
        </div>
        <div class="preview">
          <Board fen={START} label="Vorschau" />
        </div>
      </div>

      <div class="card">
        <h2>Training</h2>
        <label>
          Tagesziel (XP)
          <select value={String(s.dailyGoal)} onChange={(e) => set('dailyGoal', Number((e.target as HTMLSelectElement).value))}>
            {[20, 50, 100, 200, 400].map((n) => (
              <option key={n} value={n}>
                {n} XP
              </option>
            ))}
          </select>
        </label>
        <p class="muted small">Ein gelöstes Puzzle bringt 10 bis 15 XP, eine Lektion 25 XP.</p>
      </div>

      <div class="card">
        <h2>Konto</h2>
        <p class="muted">Mit einem Konto gleichen sich Fortschritt und Wertung zwischen deinen Geräten ab. Außerdem gibt es Freunde, Wochenliga und Duelle.</p>
        <a class="button" href="#/konto">
          Konto öffnen
        </a>
      </div>

      <div class="card">
        <h2>Daten</h2>
        <p class="muted">Ohne Konto liegt alles nur auf diesem Gerät. Auf dem iPhone und iPad löscht Safari die Daten von Web-Seiten, die nicht auf dem Home-Bildschirm installiert sind, nach etwa sieben Tagen ohne Besuch. Installiere die App und sichere die Daten ab und zu.</p>
        <div class="row wrap">
          <button onClick={persist}>Dauerhaften Speicher anfragen</button>
          <a class="button" href="#/installieren">
            App installieren
          </a>
          <button onClick={download}>Sicherung herunterladen</button>
          <label class="button">
            Sicherung einspielen
            <input type="file" accept="application/json" hidden onChange={upload} />
          </label>
        </div>
        <p class="small muted">Speicher: {persisted === null ? 'unbekannt' : persisted ? 'dauerhaft' : 'nicht garantiert'}</p>
        {msg && <p class="status">{msg}</p>}
      </div>

      <div class="card small muted">
        <h2>Quellen</h2>
        <p>Figuren: „cburnett“ von Colin M. L. Burnett (BSD-Lizenz). Schach-Engine: Stockfish (GPL). Aufgaben und Eröffnungsnamen: Lichess Open Database (CC0).</p>
      </div>
    </section>
  );
}
